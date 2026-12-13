// Postes et identités: a workstation (public/models/desk.glb, and the tower from network.glb). Its
// screen shows a generic desktop with open windows (device compliance, sign-in, a terminal). On the
// way to Contact, the windows close one by one: the Contact section then opens, in HTML, exactly
// over the screen (see Stage.ts).
import {
  CanvasTexture, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  PointLight, SRGBColorSpace, Vector3,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SCENE_CENTERS } from '../layout';
import type { CameraKey, QualityTier, SceneModule } from '../types';

export const DESK_SCALE = 10;
export const DESK_CENTER = SCENE_CENTERS.desk.clone(); // on the floor, under the middle of the desk
const at = (x: number, y: number, z: number) => DESK_CENTER.clone().add(new Vector3(x, y, z));

/** The picture of the monitor (world units): its centre, width and height (same as desk.py). */
export const SCREEN_CENTER = at(0, (0.765 + 0.115 + 0.19) * DESK_SCALE, -(0.13 - 0.0078) * DESK_SCALE + 0.004);
export const SCREEN_W = 0.597 * DESK_SCALE;
export const SCREEN_H = 0.336 * DESK_SCALE;
/** Where the tower stands (front, bottom, centre) and where its network port is, at the back. */
export const TOWER_AT = at(0.42 * DESK_SCALE, 0, 0.3 * DESK_SCALE);
export const TOWER_PORT = TOWER_AT.clone().add(new Vector3(0.03, 0.16, -0.432).multiplyScalar(DESK_SCALE));

/** On Contact, the screen fills this share of the view's height. */
const CONTACT_FILL = 0.5;
/** Progress at which the windows start closing, and the gap between two of them. */
const CLOSE_FROM = 5.04;
const CLOSE_STEP = 0.11;

const WINDOWS = ['Conformité de l’appareil', 'Connexion', 'Terminal'] as const;
const COMPLIANCE = ['Chiffrement du disque', 'Pare-feu actif', 'Mises à jour installées', 'Antivirus à jour'];
const TERMINAL = ['$ dsregcmd /status', 'AzureAdJoined : YES', 'DeviceCompliant : YES', '$ _'];

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How open window `i` is (0..1) at scroll progress `p`. */
export function windowOpen(i: number, p: number): number {
  const from = CLOSE_FROM + i * CLOSE_STEP;
  return 1 - smooth(from, from + CLOSE_STEP * 0.9, p);
}

/** The desktop drawn on the screen: wallpaper, the windows (as open as `open` says), a taskbar. */
function drawDesktop(g: CanvasRenderingContext2D, w: number, h: number, time: number, open: number[], font: string) {
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1b2523'); bg.addColorStop(0.55, '#26332f'); bg.addColorStop(1, '#141a19');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // A faint, generic wallpaper: soft diagonal bands.
  g.globalAlpha = 0.05; g.fillStyle = '#9fbba6';
  for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(w * 0.8, h * 1.1, w * (0.25 + k * 0.12), h * (0.3 + k * 0.12), -0.4, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = '#9fbba6'; g.stroke(); }
  g.globalAlpha = 1;
  // Taskbar.
  g.fillStyle = 'rgba(10,14,13,0.82)'; g.fillRect(0, h - 34, w, 34);
  for (let k = 0; k < 5; k++) { g.fillStyle = k < 3 && open[k] > 0.5 ? 'rgba(159,187,166,0.55)' : 'rgba(220,230,228,0.18)'; g.fillRect(w / 2 - 90 + k * 38, h - 25, 24, 16); }
  g.fillStyle = 'rgba(220,230,228,0.6)'; g.font = `500 13px ${font}`; g.textAlign = 'right'; g.textBaseline = 'middle';
  g.fillText('14:20', w - 16, h - 17);

  const boxes: [number, number, number, number][] = [[70, 60, 430, 300], [560, 70, 380, 210], [520, 310, 440, 190]];
  boxes.forEach(([x, y, bw, bh], i) => {
    const o = open[i];
    if (o <= 0.01) return;
    g.save();
    g.globalAlpha = o;
    const s = 0.92 + 0.08 * o;
    g.translate(x + bw / 2, y + bh / 2); g.scale(s, s); g.translate(-bw / 2, -bh / 2);
    g.fillStyle = 'rgba(28,36,34,0.94)'; g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 1;
    g.beginPath(); g.roundRect(0, 0, bw, bh, 8); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(0, 0, bw, 30);
    g.fillStyle = 'rgba(220,230,228,0.85)'; g.font = `500 14px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(WINDOWS[i], 14, 15);
    g.strokeStyle = 'rgba(220,230,228,0.45)'; g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const cx = bw - 66 + k * 22; g.strokeRect(cx, 10, 10, 10); }
    g.textBaseline = 'alphabetic';
    if (i === 0) {
      // The checks pass one after the other, then the device is compliant; it starts over, calmly.
      const step = (time * 0.5) % 7;
      COMPLIANCE.forEach((t, k) => {
        const done = step > k + 1;
        g.fillStyle = done ? '#9fbba6' : 'rgba(220,230,228,0.25)';
        g.beginPath(); g.arc(28, 66 + k * 44, 9, 0, Math.PI * 2); g.fill();
        if (done) { g.strokeStyle = '#141a19'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(23, 66 + k * 44); g.lineTo(27, 70 + k * 44); g.lineTo(33, 61 + k * 44); g.stroke(); }
        g.fillStyle = 'rgba(220,230,228,0.85)'; g.font = `400 15px ${font}`; g.fillText(t, 48, 71 + k * 44);
      });
      const ok = step > COMPLIANCE.length + 1;
      g.fillStyle = ok ? 'rgba(159,187,166,0.18)' : 'rgba(220,230,228,0.06)';
      g.beginPath(); g.roundRect(18, bh - 52, bw - 36, 34, 6); g.fill();
      g.fillStyle = ok ? '#9fbba6' : 'rgba(220,230,228,0.5)'; g.font = `500 14px ${font}`;
      g.fillText(ok ? 'Appareil conforme' : 'Vérification…', 32, bh - 30);
    } else if (i === 1) {
      g.fillStyle = 'rgba(159,187,166,0.9)';
      g.beginPath(); g.moveTo(50, 60); g.lineTo(78, 70); g.lineTo(78, 96); g.quadraticCurveTo(78, 118, 50, 130); g.quadraticCurveTo(22, 118, 22, 96); g.lineTo(22, 70); g.closePath(); g.fill();
      g.strokeStyle = '#141a19'; g.lineWidth = 3; g.beginPath(); g.moveTo(38, 94); g.lineTo(47, 103); g.lineTo(63, 84); g.stroke();
      g.fillStyle = 'rgba(220,230,228,0.9)'; g.font = `500 17px ${font}`; g.fillText('Identité vérifiée', 100, 88);
      g.fillStyle = 'rgba(220,230,228,0.55)'; g.font = `400 14px ${font}`; g.fillText('Double authentification approuvée', 100, 112);
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.2);
      g.fillStyle = `rgba(159,187,166,${0.15 + 0.1 * pulse})`; g.beginPath(); g.roundRect(100, 140, 120, 30, 6); g.fill();
      g.fillStyle = '#9fbba6'; g.font = `500 13px ${font}`; g.fillText('Session ouverte', 112, 160);
    } else {
      g.fillStyle = '#0d1211'; g.fillRect(1, 30, bw - 2, bh - 31);
      g.font = `400 14px ui-monospace, Consolas, monospace`;
      TERMINAL.forEach((line, k) => {
        let text = line;
        if (k === TERMINAL.length - 1) text = Math.floor(time * 1.6) % 2 ? '$ _' : '$';
        g.fillStyle = line.startsWith('$') ? 'rgba(159,187,166,0.95)' : 'rgba(220,230,228,0.7)';
        g.fillText(text, 16, 58 + k * 26);
      });
    }
    g.restore();
  });
}

export interface DeskModule extends SceneModule {
  /** Places the tower (copied from the network's model) under the desk. */
  setTower(tower: Object3D): void;
  /** How many windows are open on the screen. */
  openWindows: number;
}

export function createDesk(_tier: QualityTier = 'high'): DeskModule {
  const group = new Group();
  group.position.copy(DESK_CENTER);
  const room = new Group();
  room.scale.setScalar(DESK_SCALE);
  group.add(room);

  const key = new DirectionalLight(0xd6ecff, 0.9); key.position.set(-8, 18, 14); group.add(key, key.target);
  const floor = new Mesh(new PlaneGeometry(90, 70), new MeshStandardMaterial({ color: 0x191d1e, roughness: 0.6, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -6;
  group.add(floor);
  // The screen lights the desk in front of it.
  const glow = new PointLight(0x9fc7c0, 6, 14, 1.6);
  glow.position.copy(SCREEN_CENTER).sub(DESK_CENTER).add(new Vector3(0, -0.6, 1.4));
  group.add(glow);

  // The picture: a canvas redrawn a few times a second (nothing moves fast on it).
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let ctx: CanvasRenderingContext2D | null = null;
  let texture: CanvasTexture | null = null;
  const screenMat = new MeshBasicMaterial({ color: new Color(0.55, 0.55, 0.55), toneMapped: false });
  if (canvas) {
    canvas.width = 1024; canvas.height = 576;
    ctx = canvas.getContext('2d');
    texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    screenMat.map = texture;
  }
  const screen = new Mesh(new PlaneGeometry(SCREEN_W, SCREEN_H), screenMat);
  screen.position.copy(SCREEN_CENTER).sub(DESK_CENTER);
  group.add(screen);
  const font = typeof document !== 'undefined' ? (getComputedStyle(document.body).fontFamily || 'sans-serif') : 'sans-serif';

  let lastDraw = -1;
  const open = [1, 1, 1];
  const contactDist = (t: QualityTier) => (SCREEN_H / CONTACT_FILL) / 2 / Math.tan(((t === 'low' ? 52 : 42) * Math.PI) / 360);

  const module: DeskModule = {
    id: 'postes', group, openWindows: 3,
    key: (_side, t): CameraKey => ({ position: at(0, 11.5, t === 'low' ? 21 : 17.5), target: at(0, 8.6, 0) }),
    contactKey: (t): CameraKey => ({ position: SCREEN_CENTER.clone().add(new Vector3(0, 0, contactDist(t))), target: SCREEN_CENTER.clone() }),
    visibleAt: (p) => p > 4.2,

    attachModel(gltf: GLTF) { room.add(gltf.scene); },
    setTower(tower) {
      tower.position.copy(TOWER_AT).sub(DESK_CENTER);
      tower.scale.setScalar(DESK_SCALE);
      group.add(tower);
    },

    update(time, _dt, active, _camera, progress = 5) {
      for (let i = 0; i < open.length; i++) open[i] = windowOpen(i, progress);
      module.openWindows = open.filter((o) => o > 0.01).length;
      if (!active || !ctx || !texture) return;
      if (time - lastDraw < 0.12 && lastDraw >= 0 && progress < CLOSE_FROM) return;
      lastDraw = time;
      drawDesktop(ctx, 1024, 576, time, open, font);
      texture.needsUpdate = true;
    },
  };
  return module;
}
