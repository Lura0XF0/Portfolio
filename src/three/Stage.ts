// The decor: one full-screen canvas behind the HTML. It only receives a progress value (0..6)
// and never touches the content. Any failure falls back to a static background.
import {
  ACESFilmicToneMapping, Clock, Color, FogExp2, HemisphereLight, PerspectiveCamera, PMREMGenerator,
  Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SECTIONS } from '../content/site';
import { loadModel } from './assets';
import { createFiber, FIBER_RADIUS, fiberToInternet } from './fiber';
import { SCENE_CENTERS } from './layout';
import { QUALITY } from './quality';
import { buildRoute } from './route';
import { createPlaceholder } from './scenes/placeholder';
import { createAccueil, createServer } from './scenes/server';
import { intoFiber, pullBack } from './transitions';
import type { CameraKey, QualityTier, SceneModule } from './types';

export interface Stage { setProgress(p: number): void; dispose(): void }
export interface StageOptions { tier: QualityTier; reducedMotion: boolean; onLost?: () => void }

function createScenes(tier: QualityTier): SceneModule[] {
  return [
    createAccueil(),
    createServer(tier),
    createPlaceholder('formation', SCENE_CENTERS.globe),
    createPlaceholder('securite', SCENE_CENTERS.firewall),
    createPlaceholder('infra', SCENE_CENTERS.network),
    createPlaceholder('postes', SCENE_CENTERS.desk),
  ];
}

const blankKey = (): CameraKey => ({ position: new Vector3(), target: new Vector3() });

export async function createStage(canvas: HTMLCanvasElement, opts: StageOptions): Promise<Stage> {
  const { tier, reducedMotion } = opts;
  const q = QUALITY[tier];
  const renderer = new WebGLRenderer({ canvas, antialias: tier === 'high', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  // The page background (a CSS token) is also the background and fog of the 3D.
  const BG = new Color(getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim() || '#111413');
  const scene = new Scene();
  scene.background = BG;
  scene.fog = new FogExp2(BG, 0.035);
  scene.add(new HemisphereLight(0x9fdfff, BG, 0.35));
  // Soft studio reflections for the metal, generated here (nothing downloaded).
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const camera = new PerspectiveCamera(tier === 'low' ? 52 : 42, innerWidth / innerHeight, 0.02, 400);
  const scenes = createScenes(tier);
  for (const s of scenes) scene.add(s.group);
  const fiber = createFiber();
  scene.add(fiber.group);
  // The home is the server: wait for it before showing the decor.
  scenes[1].attachModel?.(await loadModel('server'));
  const last = scenes[scenes.length - 1];
  const keys = SECTIONS.map((sec, i) =>
    i < scenes.length ? scenes[i].key(sec.side, tier) : (last.contactKey?.(tier) ?? last.key('center', tier)));
  const route = buildRoute(keys, { 0: pullBack(), 1: intoFiber(fiberToInternet, FIBER_RADIUS) });

  let composer: EffectComposer | null = null;
  if (q.bloom) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new Vector2(innerWidth, innerHeight), 0.5, 0.4, 0.9));
    composer.addPass(new OutputPass());
  }

  const flashEl = document.querySelector<HTMLElement>('.stage-flash');
  const key = blankKey();
  const look = new Vector3();
  const pointer = new Vector2();
  const clock = new Clock();
  let progress = 0;
  let raf = 0;
  const blurMax = tier === 'high' ? 7 : 0;
  let lastBlur = -1;
  let parallax = 0;
  let running = false;

  const render = () => { if (composer) composer.render(); else renderer.render(scene, camera); };

  const frame = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    const { flash } = route.sample(progress, key);
    const resting = progress - Math.floor(progress) < 0.4;
    parallax += ((resting && tier === 'high' ? 1 : 0) - parallax) * Math.min(1, dt * 3);
    camera.position.set(key.position.x + pointer.x * 0.18 * parallax, key.position.y - pointer.y * 0.1 * parallax, key.position.z);
    look.copy(key.target);
    camera.lookAt(look);
    fiber.update(time, camera.position);
    for (const s of scenes) s.group.visible = fiber.inside < 0.99; // inside the glass, nothing else shows
    scenes.forEach((s, i) => s.update(time, dt, Math.abs(progress - i) < 1.3 || (i === scenes.length - 1 && progress > 5), camera.position));
    // Accueil: the LEDs start out of focus and sharpen as the camera backs away.
    const blur = blurMax * (1 - Math.min(1, Math.max(0, (progress - 0.4) / 0.6)));
    if (Math.abs(blur - lastBlur) > 0.05) { canvas.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : ''; lastBlur = blur; }
    if (flashEl) flashEl.style.opacity = flash > 0 ? String(flash) : '';
    render();
    if (running) raf = requestAnimationFrame(frame);
  };

  const start = () => { if (!running && !reducedMotion) { running = true; clock.getDelta(); raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  const onResize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    composer?.setSize(innerWidth, innerHeight);
    if (reducedMotion) frame();
  };
  const onPointer = (e: PointerEvent) => { pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
  const onVisibility = () => (document.hidden ? stop() : start());
  const onLost = (e: Event) => { e.preventDefault(); stop(); opts.onLost?.(); };

  addEventListener('resize', onResize);
  addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onLost);

  frame(); // first frame right away (and the only one when motion is reduced)
  start();

  return {
    setProgress(p) { progress = p; },
    dispose() {
      stop();
      removeEventListener('resize', onResize);
      removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLost);
      composer?.dispose();
      renderer.dispose();
    },
  };
}
