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
import { SECTION_IDS, SECTIONS } from '../content/site';
import { loadModel } from './assets';
import { createFiber, FIBER_RADIUS, fiberToSea, TUNNEL_FAR } from './fiber';
import { QUALITY } from './quality';
import { buildRoute } from './route';
import { createAccueil, createServer } from './scenes/server';
import { createEarth, EARTH_CENTER, EARTH_RADIUS, EARTH_TEXTURES, loadEarthTextures } from './scenes/earth';
import { earthToFirewall, fiberToEarth, firewallToSwitch, networkToDesk, pullBack } from './transitions';
import { createFirewall, createInfra } from './scenes/firewall';
import { createDesk, SCREEN_CENTER, SCREEN_H, SCREEN_W } from './scenes/desk';
import { BROWSER_H, BROWSER_W } from './scenes/browser';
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
    createInfra(),
    desk,
  ];
}

const blankKey = (): CameraKey => ({ position: new Vector3(), target: new Vector3() });

export async function createStage(canvas: HTMLCanvasElement, opts: StageOptions): Promise<Stage> {
  const { tier, reducedMotion } = opts;
  const q = QUALITY[tier];
  // The canvas's own size: the viewport less any classic scrollbar (innerWidth would count it,
  // which shifts everything laid over the picture by the scrollbar's width).
  const vw = () => canvas.clientWidth || innerWidth;
  const vh = () => canvas.clientHeight || innerHeight;
  const renderer = new WebGLRenderer({ canvas, antialias: tier === 'high', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
  renderer.setSize(vw(), vh(), false);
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

  const camera = new PerspectiveCamera(tier === 'low' ? 52 : 42, vw() / vh(), 0.02, 400);
  const earth = createEarth(tier);
  const desk = createDesk(tier);
  const scenes = createScenes(tier, earth, desk);
  for (const s of scenes) scene.add(s.group);
  const fiber = createFiber();
  scene.add(fiber.group);
  // The home is the server: wait for it before showing the decor.
  const lan = createLan(tier);
  scene.add(lan.group);
  const [serverModel, firewallModel, towerModel, deskModel] = await Promise.all([
    loadModel('server'), loadModel('firewall'), loadModel('tower'), loadModel('desk')]);
  const tower = towerModel.scene.getObjectByName('tower');
  if (tower) desk.setTower(tower.clone(true));
  desk.attachModel?.(deskModel);
  scenes[1].attachModel?.(serverModel);
  scenes[3].attachModel?.(firewallModel);
  // The Earth's maps come later, in the background; until then the globe is plain ocean blue.
  if (EARTH_TEXTURES) loadEarthTextures(tier).then(([day, night, relief, clouds]) => earth.setTextures(day, night, relief, clouds)).catch(() => {});
  const last = scenes[scenes.length - 1];
  const keys = SECTIONS.map((sec, i) =>
    i < scenes.length ? scenes[i].key(sec.side, tier) : (last.contactKey?.(tier, vw() / vh()) ?? last.key('center', tier)));
  // A category's details: the camera moves to another view of its scene, turned aside and closer.
  const detailKeys = keys.map((k, i): CameraKey | null => {
    if (i === 0 || i >= scenes.length - 1) return null; // the welcome, Contact (its details: the screen)
    const own = scenes[i].detailKey?.(tier);
    if (own) return own;
    const dir = k.position.clone().sub(k.target).applyAxisAngle(new Vector3(0, 1, 0), 0.42).multiplyScalar(0.62);
    return { position: k.target.clone().add(dir), target: k.target.clone(), up: k.up };
  });
  const route = buildRoute(keys, { 0: pullBack(), 1: fiberToEarth(fiberToSea, FIBER_RADIUS), 2: earthToFirewall(), 3: firewallToSwitch(), 4: networkToDesk(lanToDesk) });

  let composer: EffectComposer | null = null;
  if (q.bloom) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(devicePixelRatio, q.maxDpr));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new Vector2(vw(), vh()), 0.5, 0.4, 0.9));
    composer.addPass(new OutputPass());
  }

  const veilEl = document.querySelector<HTMLElement>('.stage-veil');
  const key = blankKey();
  const look = new Vector3();
  const pointer = new Vector2();
  const clock = new Clock();
  let progress = 0;
  let raf = 0;
  const blurMax = tier === 'high' ? 7 : 4;
  let lastBlur = -1;
  let parallax = 0;
  let running = false;

  // Contact: once the site has loaded in the monitor's browser, the same page, in HTML, is laid
  // exactly over the picture (wide screens only), so it can be used from then on. A projective
  // transform maps it onto the screen's four corners as projected this frame, so it follows the
  // camera (and the pointer's parallax) exactly.
  const root = document.documentElement;
  const corner = new Vector3();
  const quad = [0, 0, 0, 0, 0, 0, 0, 0];
  let aligned = false;
  const alignContact = () => {
    root.dataset.deskTab = desk.browserSite ? 'site' : 'portail';
    const on = desk.browserSite && innerWidth >= 768;
    if (!on) { if (aligned) { delete root.dataset.screen; aligned = false; } return; }
    camera.updateMatrixWorld();
    let l = Infinity; let r = -Infinity; let t = Infinity; let b = -Infinity;
    // Top left, top right, bottom right, bottom left.
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], k) => {
      corner.copy(SCREEN_CENTER).add(new Vector3(sx * SCREEN_W / 2, sy * SCREEN_H / 2, 0)).project(camera);
      const x = (corner.x + 1) / 2 * vw(); const y = (1 - corner.y) / 2 * vh();
      quad[k * 2] = x; quad[k * 2 + 1] = y;
      l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
    });
    const w = r - l; const h = b - t;
    // The page keeps one size (the picture's, so 1cqw = 10.24 px) and the homography alone lays it
    // on the screen in perspective: moving the mouse turns it, it never reflows.
    root.style.setProperty('--screen-l', `${l.toFixed(1)}px`);
    root.style.setProperty('--screen-t', `${t.toFixed(1)}px`);
    root.style.setProperty('--screen-w', `${w.toFixed(1)}px`);
    root.style.setProperty('--screen-h', `${h.toFixed(1)}px`);
    root.style.setProperty('--screen-m', screenMatrix(quad, BROWSER_W, BROWSER_H));
    if (!aligned) { root.dataset.screen = 'on'; aligned = true; }
  };

  let detailIndex = -1; let detailT = 0;
  const side = new Vector3(); const shifted = new Vector3(); const Y = new Vector3(0, 1, 0);

  const render = () => { if (composer) composer.render(); else renderer.render(scene, camera); };

  const frame = () => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    key.up = undefined;
    const { veil } = route.sample(progress, key);
    // Details: ease toward that category's other view; the text lies on the left, so the view's
    // subject is set off to the right.
    const want = SECTION_IDS.indexOf(root.dataset.detail as (typeof SECTION_IDS)[number]);
    if (want >= 0 && detailKeys[want]) detailIndex = want;
    detailT = Math.min(1, Math.max(0, detailT + (want >= 0 ? dt : -dt) / 1.3));
    const d = detailT * detailT * (3 - 2 * detailT);
    const dk = detailIndex >= 0 ? detailKeys[detailIndex] : null;
    if (dk && d > 0) {
      const dist = dk.position.distanceTo(dk.target);
      side.subVectors(dk.target, dk.position).cross(dk.up ?? Y).normalize()
        .multiplyScalar(-0.45 * dist * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
      key.position.lerp(shifted.copy(dk.position).add(side), d);
      key.target.lerp(shifted.copy(dk.target).add(side), d);
      if (dk.up && !key.up) key.up = dk.up;
    }
    const resting = progress - Math.floor(progress) < 0.4;
    parallax += ((resting && tier === 'high' ? 1 - d : 0) - parallax) * Math.min(1, dt * 3);
    camera.position.set(key.position.x + pointer.x * 0.18 * parallax, key.position.y - pointer.y * 0.1 * parallax, key.position.z);
    look.copy(key.target);
    if (key.up) camera.up.copy(key.up); else camera.up.set(0, 1, 0);
    camera.lookAt(look);
    fiber.update(time, camera.position);
    // Out of the sea and up in orbit, the cable the camera came through is left behind: from afar it
    // would only be a thin line across space.
    fiber.group.visible = fiber.inside > 0 || progress < 1.5
      || camera.position.distanceTo(EARTH_CENTER) < EARTH_RADIUS + 40;
    lan.update(time, camera.position);
    // The network cable to the workstation belongs to the end of the journey: elsewhere (from the
    // globe, say) it would only be a thin line across the view.
    lan.group.visible = lan.inside > 0 || progress > 3.5;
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
    // The decor stays out of focus behind the text; it sharpens only for Contact's screen.
    const blur = blurMax * decorBlur(progress) * (1 - d);
    if (Math.abs(blur - lastBlur) > 0.05) { canvas.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : ''; lastBlur = blur; }
    if (veilEl) veilEl.style.opacity = veil > 0 ? String(veil) : '';
    alignContact();
    render();
    if (running) raf = requestAnimationFrame(frame);
  };

  const start = () => { if (!running && !reducedMotion) { running = true; clock.getDelta(); raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  const onResize = () => {
    camera.aspect = vw() / vh();
    camera.updateProjectionMatrix();
    renderer.setSize(vw(), vh(), false);
    composer?.setSize(vw(), vh());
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

/** The CSS matrix3d that maps a w × h box (origin top left) onto the quad (four x, y pairs: top left,
 *  top right, bottom right, bottom left), by the square-to-quad homography. */
export function screenMatrix(q: number[], w: number, h: number): string {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q;
  const dx1 = x1 - x2; const dx2 = x3 - x2; const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2; const dy2 = y3 - y2; const dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = den ? (dx3 * dy2 - dx2 * dy3) / den : 0;
  const k = den ? (dx1 * dy3 - dx3 * dy1) / den : 0;
  const a = x1 - x0 + g * x1; const b = x3 - x0 + k * x3;
  const d = y1 - y0 + g * y1; const e = y3 - y0 + k * y3;
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map((v) => +v.toPrecision(8)).join(',')})`;
}

/** How out of focus the decor is (0..1) at scroll progress `p`: always, behind the text and on the
 *  way between sections; sharp only on the way to the contact page on the monitor, once the Contact
 *  text has left (5.5). */
export function decorBlur(p: number): number {
  return 1 - Math.min(1, Math.max(0, (p - 5.5) / 0.1));
}
