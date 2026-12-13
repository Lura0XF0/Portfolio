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
import { createFiber, FIBER_RADIUS, fiberToSea, TUNNEL_FAR } from './fiber';
import { QUALITY } from './quality';
import { buildRoute } from './route';
import { createAccueil, createServer } from './scenes/server';
import { createEarth, EARTH_TEXTURES, loadEarthTextures } from './scenes/earth';
import { earthToFirewall, fiberToEarth, firewallToNetwork, networkToDesk, pullBack } from './transitions';
import { createFirewall } from './scenes/firewall';
import { createNetwork } from './scenes/network';
import { createDesk, SCREEN_CENTER, SCREEN_H, SCREEN_W } from './scenes/desk';
import { createLan, LAN_FAR, lanToDesk } from './lan';
import type { Ambience, CameraKey, QualityTier, SceneModule } from './types';

export interface Stage { setProgress(p: number): void; dispose(): void }
export interface StageOptions { tier: QualityTier; reducedMotion: boolean; onLost?: () => void }

function createScenes(tier: QualityTier, earth: SceneModule, desk: SceneModule): SceneModule[] {
  return [
    createAccueil(),
    createServer(tier),
    earth,
    createFirewall(tier),
    createNetwork(tier),
    desk,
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
  const background = BG.clone();
  const fog = new FogExp2(BG, 0.035);
  scene.background = background;
  scene.fog = fog;
  const air: Ambience = { background: new Color(), fog: 0 };
  // The tunnel shader writes its colours as they are (no conversion): match them on screen.
  const tunnelBg = new Color().setRGB(TUNNEL_FAR.r, TUNNEL_FAR.g, TUNNEL_FAR.b, SRGBColorSpace);
  const lanBg = new Color().setRGB(LAN_FAR.r, LAN_FAR.g, LAN_FAR.b, SRGBColorSpace);
  scene.add(new HemisphereLight(0x9fdfff, BG, 0.35));
  // Soft studio reflections for the metal, generated here (nothing downloaded).
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const camera = new PerspectiveCamera(tier === 'low' ? 52 : 42, innerWidth / innerHeight, 0.02, 400);
  const earth = createEarth(tier);
  const desk = createDesk(tier);
  const scenes = createScenes(tier, earth, desk);
  for (const s of scenes) scene.add(s.group);
  const fiber = createFiber();
  scene.add(fiber.group);
  // The home is the server: wait for it before showing the decor.
  const lan = createLan(tier);
  scene.add(lan.group);
  const [serverModel, firewallModel, networkModel, deskModel] = await Promise.all([
    loadModel('server'), loadModel('firewall'), loadModel('network'), loadModel('desk')]);
  const tower = networkModel.scene.getObjectByName('tower');
  if (tower) desk.setTower(tower.clone(true));
  desk.attachModel?.(deskModel);
  scenes[1].attachModel?.(serverModel);
  scenes[3].attachModel?.(firewallModel);
  scenes[4].attachModel?.(networkModel);
  // The Earth's maps come later, in the background; until then the globe is plain ocean blue.
  if (EARTH_TEXTURES) loadEarthTextures(tier).then(([day, night, relief, clouds]) => earth.setTextures(day, night, relief, clouds)).catch(() => {});
  const last = scenes[scenes.length - 1];
  const keys = SECTIONS.map((sec, i) =>
    i < scenes.length ? scenes[i].key(sec.side, tier) : (last.contactKey?.(tier) ?? last.key('center', tier)));
  const route = buildRoute(keys, { 0: pullBack(), 1: fiberToEarth(fiberToSea, FIBER_RADIUS), 2: earthToFirewall(), 3: firewallToNetwork(), 4: networkToDesk(lanToDesk) });

  let composer: EffectComposer | null = null;
  if (q.bloom) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new Vector2(innerWidth, innerHeight), 0.5, 0.4, 0.9));
    composer.addPass(new OutputPass());
  }

  const veilEl = document.querySelector<HTMLElement>('.stage-veil');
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

  // Contact: the section's window is laid exactly over the monitor's picture (wide screens only).
  const root = document.documentElement;
  const corner = new Vector3();
  let aligned = false;
  const alignContact = () => {
    root.dataset.deskWindows = String(desk.openWindows);
    const on = progress > 5.5 && innerWidth >= 768;
    if (!on) { if (aligned) { delete root.dataset.screen; aligned = false; } return; }
    camera.updateMatrixWorld();
    let l = Infinity; let r = -Infinity; let t = Infinity; let b = -Infinity;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.copy(SCREEN_CENTER).add(new Vector3(sx * SCREEN_W / 2, sy * SCREEN_H / 2, 0)).project(camera);
      const x = (corner.x + 1) / 2 * innerWidth; const y = (1 - corner.y) / 2 * innerHeight;
      l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
    }
    root.style.setProperty('--screen-l', `${l.toFixed(1)}px`);
    root.style.setProperty('--screen-t', `${t.toFixed(1)}px`);
    root.style.setProperty('--screen-w', `${(r - l).toFixed(1)}px`);
    root.style.setProperty('--screen-h', `${(b - t).toFixed(1)}px`);
    if (!aligned) { root.dataset.screen = 'on'; aligned = true; }
  };

  const render = () => { if (composer) composer.render(); else renderer.render(scene, camera); };

  const frame = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    key.up = undefined;
    const { veil } = route.sample(progress, key);
    const resting = progress - Math.floor(progress) < 0.4;
    parallax += ((resting && tier === 'high' ? 1 : 0) - parallax) * Math.min(1, dt * 3);
    camera.position.set(key.position.x + pointer.x * 0.18 * parallax, key.position.y - pointer.y * 0.1 * parallax, key.position.z);
    look.copy(key.target);
    if (key.up) camera.up.copy(key.up); else camera.up.set(0, 1, 0);
    camera.lookAt(look);
    fiber.update(time, camera.position);
    lan.update(time, camera.position);
    const inside = Math.max(fiber.inside, lan.inside);
    // Inside the glass, nothing else shows; otherwise each scene shows around its own section.
    scenes.forEach((s, i) => {
      s.group.visible = inside < 0.99 && (s.visibleAt ? s.visibleAt(progress) : Math.abs(progress - i) < 1);
    });
    scenes.forEach((s, i) => s.update(time, dt, s.group.visible && (Math.abs(progress - i) < 1.3 || (i === scenes.length - 1 && progress > 5)), camera.position, progress));
    // The air around the camera (under the sea, in the sky) and clipping planes fitted to its scale.
    air.background.copy(BG); air.fog = 0.035;
    let clip: [number, number] | null = null;
    for (const s of scenes) {
      if (!s.group.visible) continue;
      s.ambience?.(camera.position, air);
      clip ??= s.clip?.(camera.position) ?? null;
    }
    // In the glass, its own glow; going in or out, the air of the place blends with it (the water
    // keeps its fog, so the seabed never shows hard-edged through a dissolving cable).
    if (fiber.inside > 0) air.background.lerp(tunnelBg, fiber.inside);
    if (lan.inside > 0) air.background.lerp(lanBg, lan.inside);
    background.copy(air.background); fog.color.copy(air.background); fog.density = air.fog;
    const [near, far] = clip ?? [0.02, 400];
    if (near !== camera.near || far !== camera.far) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
    // Accueil: the LEDs start out of focus and sharpen as the camera backs away.
    const blur = blurMax * (1 - Math.min(1, Math.max(0, (progress - 0.4) / 0.6)));
    if (Math.abs(blur - lastBlur) > 0.05) { canvas.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : ''; lastBlur = blur; }
    if (veilEl) veilEl.style.opacity = veil > 0 ? String(veil) : '';
    alignContact();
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
