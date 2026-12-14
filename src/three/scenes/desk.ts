// Postes et identités: a workstation (src/assets/models/desk.glb, and the tower from tower.glb), in a
// small open-space office (office.ts) among the desks of colleagues. Its screen shows a web browser
// (browser.ts): a device portal, then, while Postes is read, a new tab with the site's home page. On
// Contact the camera faces the screen and the same page opens there in HTML, usable (see Stage.ts).
import {
  CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry,
  PointLight, SRGBColorSpace, Vector3,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SCENE_CENTERS } from '../layout';
import type { Ambience, CameraKey, QualityTier, SceneModule } from '../types';
import { createOffice } from './office';
import { BROWSER_H, BROWSER_W, browserState, drawBrowser } from './browser';
import { EMAIL } from '../../content/site';

export { browserState };

export const DESK_SCALE = 10;
export const DESK_CENTER = SCENE_CENTERS.desk.clone(); // on the floor, under the middle of the desk
const at = (x: number, y: number, z: number) => DESK_CENTER.clone().add(new Vector3(x, y, z));

/** The picture of the monitor (world units): its centre, width and height (same as desk.py). */
export const SCREEN_CENTER = at(0, (0.765 + 0.115 + 0.19) * DESK_SCALE, -(0.13 - 0.0078) * DESK_SCALE + 0.03); // 3 mm before the glass: no flicker from afar
export const SCREEN_W = 0.597 * DESK_SCALE;
export const SCREEN_H = 0.336 * DESK_SCALE;
/** Where the tower stands (front, bottom, centre) and where its network port is, at the back. */
export const TOWER_AT = at(0.42 * DESK_SCALE, 0, 0.3 * DESK_SCALE);
export const TOWER_PORT = TOWER_AT.clone().add(new Vector3(0.03, 0.16, -0.432).multiplyScalar(DESK_SCALE));

/** The office's air (background and fog colour). */
const OFFICE_AIR = new Color(0x56605f);

export interface DeskModule extends SceneModule {
  /** Places the tower (from tower.glb) under the desk. */
  setTower(tower: Object3D): void;
  /** Whether the browser on the screen shows the site (its new tab has loaded). */
  browserSite: boolean;
  /** The view on Contact: the screen filling the view, for a viewport of this aspect. */
  contactKey(tier: QualityTier, aspect?: number): CameraKey;
}

export function createDesk(tier: QualityTier = 'high'): DeskModule {
  const group = new Group();
  group.position.copy(DESK_CENTER);
  const room = new Group();
  room.scale.setScalar(DESK_SCALE);
  group.add(room);

  const key = new DirectionalLight(0xd6ecff, 0.9); key.position.set(-8, 18, 14); group.add(key, key.target);
  // The office around it: daylight from the windows at the back, the ceiling's light all over.
  const office = createOffice(tier);
  room.add(office.group);
  group.add(new HemisphereLight(0xe4ecec, 0x4a5254, 1.1));
  const day = new DirectionalLight(0xe8f0f2, 0.6); day.position.set(6, 22, -40); group.add(day, day.target);
  let deskParts: Parameters<typeof office.furnish>[0] | null = null; let towerModel: Object3D | null = null; let furnished = false;
  const furnish = () => {
    if (furnished || !deskParts || !towerModel) return;
    furnished = true;
    office.furnish({ ...deskParts, tower: towerModel });
  };
  // The screen lights the desk in front of it.
  const glow = new PointLight(0x9fc7c0, 2.5, 14, 1.6);
  glow.position.copy(SCREEN_CENTER).sub(DESK_CENTER).add(new Vector3(0, -0.6, 1.4));
  group.add(glow);

  // The picture: a canvas redrawn a few times a second (nothing moves fast on it).
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let ctx: CanvasRenderingContext2D | null = null;
  let texture: CanvasTexture | null = null;
  const screenMat = new MeshBasicMaterial({ color: new Color(0.55, 0.55, 0.55), toneMapped: false });
  if (canvas) {
    canvas.width = BROWSER_W; canvas.height = BROWSER_H;
    ctx = canvas.getContext('2d');
    texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    screenMat.map = texture;
  }
  const screen = new Mesh(new PlaneGeometry(SCREEN_W, SCREEN_H), screenMat);
  screen.position.copy(SCREEN_CENTER).sub(DESK_CENTER);
  group.add(screen);
  const font = typeof document !== 'undefined' ? (getComputedStyle(document.body).fontFamily || 'sans-serif') : 'sans-serif';

  let lastDraw = -1; let lastP = -1;
  const display = typeof document !== 'undefined' ? `'Sora Variable', 'Sora', ${font}` : font;
  const email = `${EMAIL.user}@${[...EMAIL.reversedDomain].reverse().join('')}`;
  // On Contact the screen fills most of the view (below the header), whatever the viewport's shape.
  const contactDist = (t: QualityTier, aspect: number) => {
    const fill = Math.min(0.8, 0.9 * aspect / (SCREEN_W / SCREEN_H));
    return (SCREEN_H / fill) / 2 / Math.tan(((t === 'low' ? 52 : 42) * Math.PI) / 360);
  };

  const module: DeskModule = {
    id: 'contact', group, browserSite: false,
    // Far enough back to see the whole bench, the colleagues' desks on either side and the windows.
    key: (_side, t): CameraKey => ({ position: at(2.5, 16.5, t === 'low' ? 46 : 38), target: at(0, 9, -2) }),
    contactKey: (t, aspect = 16 / 9): CameraKey => ({ position: SCREEN_CENTER.clone().add(new Vector3(0, 0, contactDist(t, aspect))), target: SCREEN_CENTER.clone() }),
    visibleAt: (p) => p > 4.2,
    // In the office, the air is light and clear: the windows at the back stay bright.
    ambience(camera, out: Ambience) {
      const d = camera.distanceTo(DESK_CENTER);
      if (d > 120) return false;
      const k = 1 - Math.min(1, Math.max(0, (d - 70) / 50));
      out.background.lerp(OFFICE_AIR, k); out.fog += (0.004 - out.fog) * k;
      return true;
    },

    attachModel(gltf: GLTF) {
      room.add(gltf.scene);
      const part = (name: string) => gltf.scene.getObjectByName(name);
      deskParts = { frame: part('desk_frame'), monitor: part('monitor'), keyboard: part('keyboard') };
      furnish();
    },
    setTower(tower) {
      tower.position.copy(TOWER_AT).sub(DESK_CENTER);
      tower.scale.setScalar(DESK_SCALE);
      group.add(tower);
      towerModel = tower.clone(true);
      towerModel.position.set(0, 0, 0); towerModel.scale.setScalar(1);
      furnish();
    },

    update(time, _dt, active, _camera, progress = 5) {
      module.browserSite = browserState(progress).site;
      if (!active || !ctx || !texture) return;
      // Redrawn a few times a second, and whenever the scroll moves the browser on.
      if (time - lastDraw < 0.25 && lastDraw >= 0 && Math.abs(progress - lastP) < 0.002) return;
      lastDraw = time; lastP = progress;
      drawBrowser(ctx, time, progress, { text: font, display }, email);
      texture.needsUpdate = true;
    },
  };
  return module;
}
