// Around the workstation: a small open-space office. Maxime's desk is in the middle of a bench of
// six, three facing three, a fabric divider between the rows; two smaller benches on either side.
// The other desks are copies of his (desk.glb's frame, monitor and keyboard, some with a tower from
// tower.glb): their screens show a generic, text-free desktop, or are off. Around them: carpet tiles,
// light walls, tall windows full of daylight at the back, a suspended ceiling with its light panels,
// office chairs, low storage cabinets, plants. Nothing glows brightly, nothing blinks.
// Everything here is in model units (metres), in the desk room (scaled by DESK_SCALE), Maxime's desk
// at the origin, facing +z.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, IcosahedronGeometry, Material, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { QualityTier } from '../types';
import { box, cyl, painted, plaster, seeded, tile } from './firewall-room';

/** One desk of the open space: its centre (x, z), and which way its user faces (+1: towards +z, the visitor). */
export interface OfficeDesk { x: number; z: number; facing: 1 | -1; screenOn: boolean; tower: boolean }
/** A divider between two rows of desks facing each other: along x, from x0 to x1, at z. */
export interface Divider { x0: number; x1: number; z: number }

const DESK_W = 1.4; const DESK_D = 0.7;
const TOP = 0.765;            // the desks' top (desk.py)
const ROW_GAP = DESK_D + 0.04; // between the centres of two desks facing each other

/** The room's walls and ceiling (model units). */
export const OFFICE_ROOM = { left: -7.6, right: 7.6, back: -3.7, front: 5.2, height: 2.8 } as const;

function bench(xs: number[], screens: boolean[], towers: boolean[]): OfficeDesk[] {
  const out: OfficeDesk[] = [];
  xs.forEach((x, i) => out.push({ x, z: 0, facing: 1, screenOn: screens[i] ?? true, tower: towers[i] ?? false }));
  xs.forEach((x, i) => out.push({ x, z: -ROW_GAP, facing: -1, screenOn: screens[xs.length + i] ?? true, tower: towers[xs.length + i] ?? false }));
  return out;
}

/** Maxime's desk first (it is desk.glb itself); then the others. */
export const OFFICE_DESKS: OfficeDesk[] = [
  ...bench([0, -DESK_W, DESK_W], [true, true, false, true, true, true], [true, true, false, true, false, true]),
  ...bench([-4.5, -4.5 - DESK_W], [true, false, true, true], [true, false, false, true]),
  ...bench([4.5, 4.5 + DESK_W], [false, true, true, false], [false, true, true, false]),
].map((d, i) => (i === 0 ? { ...d, x: 0, z: 0 } : d));

export const DIVIDERS: Divider[] = [
  { x0: -DESK_W * 1.5, x1: DESK_W * 1.5, z: -ROW_GAP / 2 },
  { x0: -4.5 - DESK_W * 1.5, x1: -4.5 + DESK_W / 2, z: -ROW_GAP / 2 },
  { x0: 4.5 - DESK_W / 2, x1: 4.5 + DESK_W * 1.5, z: -ROW_GAP / 2 },
];

/** An office chair at the origin, its user facing -z: five-star base, gas lift, seat, back, armrests. */
function chair(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const dark = '#24292b'; const fabric = '#30373a'; const metal = '#8d9496';
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5;
    parts.push(painted(new BoxGeometry(0.3, 0.03, 0.045).translate(0.15, 0.075, 0).rotateY(a), new Color(dark)));
    parts.push(cyl(0.025, 0.04, Math.cos(a) * 0.29, 0.025, -Math.sin(a) * 0.29, '#15191a'));
  }
  parts.push(cyl(0.045, 0.06, 0, 0.09, 0, dark));
  parts.push(cyl(0.022, 0.32, 0, 0.27, 0, metal));
  parts.push(box(0.5, 0.075, 0.48, 0, 0.465, 0, fabric));
  parts.push(box(0.2, 0.04, 0.2, 0, 0.42, 0, dark));
  parts.push(box(0.46, 0.56, 0.06, 0, 0.83, 0.25, fabric));
  parts.push(box(0.06, 0.3, 0.04, 0, 0.6, 0.27, dark));
  for (const s of [-1, 1]) {
    parts.push(box(0.03, 0.2, 0.04, s * 0.25, 0.6, 0.02, dark));
    parts.push(box(0.07, 0.025, 0.24, s * 0.25, 0.71, -0.02, dark));
  }
  return mergeGeometries(parts);
}
/** A potted plant: a pot and a few clumps of leaves. */
function plant(x: number, z: number, h: number, seed: number): BufferGeometry[] {
  const rand = seeded(seed);
  const parts = [cyl(0.17, 0.36, x, 0.18, z, '#6f7672'), cyl(0.155, 0.02, x, 0.355, z, '#2d2622')];
  for (let i = 0; i < 7; i++) {
    const r = 0.13 + rand() * 0.1;
    const leaf = new IcosahedronGeometry(r, 0).scale(1, 1.3, 1)
      .translate(x + (rand() - 0.5) * 0.3, 0.4 + (h - 0.4) * (0.3 + 0.7 * rand()), z + (rand() - 0.5) * 0.3);
    parts.push(painted(leaf, new Color(rand() < 0.5 ? '#4d6a4a' : '#5d7b52')));
  }
  return parts;
}

/** A generic desktop, no text: a soft wallpaper, two or three blank windows, a taskbar. */
function screenTexture(seed: number): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 256; c.height = 144;
  const g = c.getContext('2d')!;
  const rand = seeded(seed);
  const bg = g.createLinearGradient(0, 0, 256, 144);
  bg.addColorStop(0, ['#1d2a2e', '#22262f', '#1f2b26'][seed % 3]); bg.addColorStop(1, '#141a1b');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 144);
  for (let i = 0; i < 2 + (seed % 2); i++) {
    const w = 70 + rand() * 70; const h = 40 + rand() * 50;
    g.fillStyle = 'rgba(205,215,214,0.16)'; g.fillRect(10 + rand() * (236 - w), 8 + rand() * (120 - h), w, h);
  }
  g.fillStyle = 'rgba(8,10,10,0.8)'; g.fillRect(0, 136, 256, 8);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

/** Daylight through the windows: a pale sky, brighter towards the top, nothing outside to read. */
function daylight(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 16; c.height = 128;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#dfe9ea'); sky.addColorStop(0.65, '#c3d2d3'); sky.addColorStop(1, '#a9b8b5');
  g.fillStyle = sky; g.fillRect(0, 0, 16, 128);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

/**
 * The copies of the furniture, merged: one mesh per material for all the desks together (a few
 * draws instead of hundreds). The models' attributes are quantized: they are read back as floats.
 */
function mergeByMaterial(root: Object3D): Group {
  root.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<Material, BufferGeometry[]>();
  const m = new Matrix4();
  root.traverse((ob) => {
    const mesh = ob as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const pos = src.getAttribute('position'); const nor = src.getAttribute('normal');
    const g = new BufferGeometry();
    const p = new Float32Array(pos.count * 3); const n = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p.set([pos.getX(i), pos.getY(i), pos.getZ(i)], i * 3);
      if (nor) n.set([nor.getX(i), nor.getY(i), nor.getZ(i)], i * 3);
    }
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('normal', new BufferAttribute(n, 3));
    g.applyMatrix4(m.multiplyMatrices(inverse, mesh.matrixWorld));
    const list = buckets.get(mesh.material) ?? [];
    list.push(g); buckets.set(mesh.material, list);
  });
  const out = new Group();
  for (const [material, list] of buckets) {
    const merged = mergeGeometries(list);
    if (merged) out.add(new Mesh(merged, material));
  }
  return out;
}

export interface Office {
  group: Group;
  /** Places copies of the workstation's furniture (from desk.glb and tower.glb) at the other desks. */
  furnish(parts: { frame?: Object3D; monitor?: Object3D; keyboard?: Object3D; tower?: Object3D }): void;
}

/** Screen of desk.glb's monitor, in the desk's own frame (same as desk.py). */
const SCREEN = { w: 0.597, h: 0.336, y: 0.765 + 0.115 + 0.19, z: -(0.13 - 0.0078) + 0.003 };

export function createOffice(tier: QualityTier): Office {
  const group = new Group();
  group.name = 'office';
  const R = OFFICE_ROOM; const W = R.right - R.left; const D = R.front - R.back;
  const MX = (R.left + R.right) / 2; const MZ = (R.front + R.back) / 2;
  const desks = tier === 'low' ? OFFICE_DESKS.filter((d) => Math.abs(d.x) < 2.2) : OFFICE_DESKS;

  // Carpet tiles, light walls, a white suspended ceiling.
  const textured = typeof document !== 'undefined';
  const floorTex = textured ? tile('#4c5457', '#434a4d', 256, 11) : null; floorTex?.repeat.set(W / 0.5, D / 0.5);
  const floor = new Mesh(new PlaneGeometry(W, D).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: textured ? 0xffffff : 0x4c5457, map: floorTex, roughness: 0.95 }));
  floor.position.set(MX, 0, MZ);
  group.add(floor);
  const wallTex = textured ? plaster('#b9bdb6', 512, 21) : null; wallTex?.repeat.set(4, 1.2);
  const wallMat = new MeshStandardMaterial({ color: textured ? 0xffffff : 0xb9bdb6, map: wallTex, roughness: 0.92 });
  for (const side of [-1, 1]) {
    const wall = new Mesh(new PlaneGeometry(D, R.height), wallMat);
    wall.rotation.y = -side * Math.PI / 2;
    wall.position.set(side < 0 ? R.left : R.right, R.height / 2, MZ);
    group.add(wall);
  }
  const front = new Mesh(new PlaneGeometry(W, R.height), wallMat);
  front.rotation.y = Math.PI; front.position.set(MX, R.height / 2, R.front);
  group.add(front);
  const ceilTex = textured ? tile('#c9ccc8', '#a2a6a3', 256, 13) : null; ceilTex?.repeat.set(W / 0.6, D / 0.6);
  const ceiling = new Mesh(new PlaneGeometry(W, D).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: textured ? 0xffffff : 0xc9ccc8, map: ceilTex, roughness: 0.95 }));
  ceiling.position.set(MX, R.height, MZ);
  group.add(ceiling);

  const parts: BufferGeometry[] = [];
  // The back wall: three tall windows between plaster piers, a sill under them.
  const WIN = [-4.6, 0, 4.6]; const WIN_W = 3.2; const SILL = 0.85; const LINTEL = 2.45;
  const piers = [R.left, ...WIN.flatMap((x) => [x - WIN_W / 2, x + WIN_W / 2]), R.right];
  for (let i = 0; i < piers.length; i += 2) {
    const w = piers[i + 1] - piers[i];
    if (w > 0) parts.push(box(w, R.height, 0.2, (piers[i] + piers[i + 1]) / 2, R.height / 2, R.back - 0.1, '#b4b8b1'));
  }
  for (const x of WIN) {
    parts.push(box(WIN_W, SILL, 0.2, x, SILL / 2, R.back - 0.1, '#b4b8b1'));
    parts.push(box(WIN_W, R.height - LINTEL, 0.2, x, (R.height + LINTEL) / 2, R.back - 0.1, '#b4b8b1'));
    parts.push(box(WIN_W + 0.04, 0.03, 0.26, x, SILL + 0.015, R.back + 0.03, '#d3d6d1'));
    // The frame: outer, mullions, a transom.
    for (const dx of [-WIN_W / 2, -WIN_W / 6, WIN_W / 6, WIN_W / 2]) parts.push(box(0.05, LINTEL - SILL, 0.06, x + dx, (SILL + LINTEL) / 2, R.back - 0.06, '#3e4547'));
    for (const y of [SILL + 0.03, 1.95, LINTEL - 0.025]) parts.push(box(WIN_W, 0.05, 0.06, x, y, R.back - 0.06, '#3e4547'));
  }
  // Skirting, a trunking along the back wall with its floor boxes, a column.
  parts.push(box(W, 0.07, 0.012, MX, 0.035, R.back + 0.006, '#5b6263'));
  for (const x of [R.left + 0.006, R.right - 0.006]) parts.push(box(0.012, 0.07, D, x, 0.035, MZ, '#5b6263'));
  for (const d of DIVIDERS) parts.push(box(0.16, 0.012, 0.1, (d.x0 + d.x1) / 2, 0.006, d.z, '#6a7173'));

  // Between each pair of facing desks: a fabric divider on an aluminium frame, standing on the desks.
  for (const d of DIVIDERS) {
    const w = d.x1 - d.x0; const cx = (d.x0 + d.x1) / 2;
    parts.push(box(w, 0.42, 0.028, cx, TOP + 0.03 + 0.21, d.z, '#64716d'));
    parts.push(box(w + 0.02, 0.025, 0.036, cx, TOP + 0.03 + 0.43, d.z, '#aeb4b4'));
    for (const x of [d.x0, d.x1]) parts.push(box(0.025, 0.47, 0.036, x, TOP + 0.235, d.z, '#aeb4b4'));
    for (let x = d.x0 + DESK_W; x < d.x1 - 0.1; x += DESK_W) parts.push(box(0.012, 0.42, 0.032, x, TOP + 0.24, d.z, '#59645f'));
  }

  // Chairs: pushed in a little, each turned a little differently. Maxime's stands aside, out of the view of his screen.
  const seat = chair();
  const rand = seeded(5);
  desks.forEach((d, i) => {
    const turn = i === 0 ? 0.7 : (rand() - 0.5) * 0.6;
    const dx = i === 0 ? 0.62 : (rand() - 0.5) * 0.3;
    const dz = i === 0 ? 0.95 : 0.5 + rand() * 0.25;
    parts.push(seat.clone().rotateY((d.facing > 0 ? 0 : Math.PI) + turn).translate(d.x + dx, 0, d.z + d.facing * dz));
  });

  // Along the back wall: low cabinets with plants and binders on them; tall plants by the windows.
  for (const x of [-3.0, 3.0]) {
    parts.push(box(1.6, 0.72, 0.45, x, 0.36, R.back + 0.25, '#8b9290'));
    parts.push(box(0.004, 0.66, 0.004, x, 0.37, R.back + 0.476, '#6b7270'));
    for (const dx of [-0.03, 0.03]) parts.push(box(0.012, 0.12, 0.02, x + dx, 0.5, R.back + 0.485, '#c8cccb'));
    for (let k = 0; k < 6; k++) parts.push(box(0.05, 0.3, 0.24, x - 0.7 + k * 0.055, 0.87, R.back + 0.2, ['#3d5f7a', '#5f6b70', '#7a6a4d'][k % 3]));
  }
  parts.push(...plant(-6.6, R.back + 0.5, 1.5, 3), ...plant(6.6, R.back + 0.5, 1.3, 7), ...plant(-2.35, -1.6, 1.1, 9), ...plant(2.35, -1.6, 1.2, 4));
  parts.push(...plant(-3.0 + 0.55, R.back + 0.25, 1.05, 2).map((g) => g.translate(0, 0.72, 0)));

  group.add(new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 })));

  // The daylight in the windows and the ceiling's light panels: calm, steady.
  const sky = daylight();
  for (const x of WIN) {
    const pane = new Mesh(new PlaneGeometry(WIN_W, LINTEL - SILL), new MeshBasicMaterial({ color: sky ? 0xffffff : 0xc3d2d3, map: sky, toneMapped: false }));
    pane.position.set(x, (SILL + LINTEL) / 2, R.back - 0.09);
    group.add(pane);
  }
  const panels: BufferGeometry[] = [];
  for (let x = -6; x <= 6; x += 2.4) for (const z of [-2.4, -0.2, 2.0, 4.0]) panels.push(box(0.6, 0.006, 0.6, x, R.height - 0.004, z, '#f4f2ea'));
  group.add(new Mesh(mergeGeometries(panels), new MeshBasicMaterial({ vertexColors: true, toneMapped: false })));

  return {
    group,
    furnish({ frame, monitor, keyboard, tower }) {
      const furniture = new Group();
      desks.forEach((d, i) => {
        if (i === 0) return; // Maxime's: desk.glb itself
        const place = new Group();
        place.position.set(d.x, 0, d.z);
        place.rotation.y = d.facing > 0 ? 0 : Math.PI;
        const solid = new Group();
        for (const part of [frame, monitor, keyboard]) if (part) solid.add(part.clone(true));
        if (tower && d.tower) {
          const t = tower.clone(true);
          t.position.set(0.42, 0, 0.3);
          solid.add(t);
        }
        solid.position.copy(place.position); solid.rotation.copy(place.rotation);
        furniture.add(solid);
        if (d.screenOn) {
          const tex = screenTexture(i);
          const picture = new Mesh(new PlaneGeometry(SCREEN.w, SCREEN.h), new MeshBasicMaterial({ color: tex ? new Color(0.5, 0.5, 0.5) : 0x1d2a2e, map: tex, toneMapped: false }));
          picture.position.set(0, SCREEN.y, SCREEN.z);
          place.add(picture);
        }
        group.add(place);
      });
      group.add(mergeByMaterial(furniture));
    },
  };
}
