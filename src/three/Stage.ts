// The decor: one full-screen canvas behind the HTML. It only receives a progress value (0..6)
// and never touches the content. Any failure falls back to a static background.
import {
  ACESFilmicToneMapping, Clock, Color, DirectionalLight, FogExp2, HemisphereLight, PerspectiveCamera,
  Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SECTIONS } from '../content/site';
import { BG } from './palette';
import { createPacket } from './packet';
import { QUALITY } from './quality';
import { buildRoute } from './route';
import { createConstellation } from './scenes/constellation';
import { createPlaceholder } from './scenes/placeholder';
import type { CameraKey, QualityTier, SceneModule } from './types';

export interface Stage { setProgress(p: number): void; dispose(): void }
export interface StageOptions { tier: QualityTier; reducedMotion: boolean; onLost?: () => void }

/** Scene centres along the route, one per scene (Contact shares the desk scene). */
export const SCENE_CENTERS = {
  serverRoom: new Vector3(0, 0, 0),
  globe: new Vector3(40, 8, -60),
  firewall: new Vector3(0, 0, -130),
  network: new Vector3(-40, -4, -200),
  desk: new Vector3(0, 0, -270),
};

function createScenes(tier: QualityTier): SceneModule[] {
  return [
    createConstellation(tier),
    createPlaceholder('akelion', SCENE_CENTERS.serverRoom),
    createPlaceholder('formation', SCENE_CENTERS.globe),
    createPlaceholder('securite', SCENE_CENTERS.firewall),
    createPlaceholder('infra', SCENE_CENTERS.network),
    createPlaceholder('postes', SCENE_CENTERS.desk),
  ];
}

const blankKey = (): CameraKey => ({ position: new Vector3(), target: new Vector3(), packet: new Vector3() });

export async function createStage(canvas: HTMLCanvasElement, opts: StageOptions): Promise<Stage> {
  const { tier, reducedMotion } = opts;
  const q = QUALITY[tier];
  const renderer = new WebGLRenderer({ canvas, antialias: tier === 'high', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  scene.background = new Color(BG);
  scene.fog = new FogExp2(BG, 0.02);
  scene.add(new HemisphereLight(0x9fdfff, BG, 0.6));
  const sun = new DirectionalLight(0xcfefff, 1.1);
  sun.position.set(20, 40, 20);
  scene.add(sun);

  const camera = new PerspectiveCamera(tier === 'low' ? 52 : 42, innerWidth / innerHeight, 0.1, 400);
  const scenes = createScenes(tier);
  for (const s of scenes) scene.add(s.group);
  const last = scenes[scenes.length - 1];
  const keys = SECTIONS.map((sec, i) =>
    i < scenes.length ? scenes[i].key(sec.side, tier) : (last.contactKey?.(tier) ?? last.key('center', tier)));
  const route = buildRoute(keys);
  const packet = createPacket(scene);

  let composer: EffectComposer | null = null;
  if (q.bloom) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new Vector2(innerWidth, innerHeight), 0.8, 0.5, 0.55));
    composer.addPass(new OutputPass());
  }

  const flashEl = document.querySelector<HTMLElement>('.stage-flash');
  const key = blankKey();
  const look = new Vector3();
  const pointer = new Vector2();
  const clock = new Clock();
  let progress = 0;
  let raf = 0;
  let running = false;

  const render = () => { if (composer) composer.render(); else renderer.render(scene, camera); };

  const frame = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    const { flash } = route.sample(progress, key);
    const resting = Math.abs(progress - Math.round(progress)) < 0.4;
    const parallax = resting && tier === 'high' ? 1 : 0;
    camera.position.set(key.position.x + pointer.x * 0.5 * parallax, key.position.y - pointer.y * 0.3 * parallax, key.position.z);
    look.copy(key.target);
    camera.lookAt(look);
    packet.update(key.packet, time, resting);
    scenes.forEach((s, i) => s.update(time, dt, Math.abs(progress - i) < 1.3 || (i === scenes.length - 1 && progress > 5)));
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
