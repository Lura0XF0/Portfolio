// Around the racks: a company's server room, not a datacenter. A painted wall right behind the
// three racks, a vinyl tile floor, a suspended ceiling with its light panels, a cable ladder
// above the racks with the bundles dropping into them, the air conditioner on the wall, the
// electrical board, an extinguisher, a spares cabinet and the door.
// Everything here is in model units (metres), inside the firewall room group (scaled by FIREWALL_SCALE).
// The racks' fronts are at z = 0 and they reach back to z = -0.96.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { QualityTier } from '../types';

/** The wall behind the racks. */
export const WALL_Z = -1.1;
const LEFT = -2.4; const RIGHT = 2.4; const FRONT = 3.2;
/** Height of the room, floor to suspended ceiling. */
const HEIGHT = 2.8;
/** The top of the racks (from firewall.py). */
const RACK_TOP = 0.63;

export function painted(g: BufferGeometry, color: Color): BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  const n = g2.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3);
  g2.setAttribute('color', new Float32BufferAttribute(c, 3));
  g2.deleteAttribute('uv');
  return g2;
}
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) =>
  painted(new BoxGeometry(w, h, d).translate(x, y, z), new Color(color));
export const cyl = (r: number, h: number, x: number, y: number, z: number, color: string) =>
  painted(new CylinderGeometry(r, r, h, 16).translate(x, y, z), new Color(color));
const tube = (points: Vector3[], r: number, color: string, segments = 40) =>
  painted(new TubeGeometry(new CatmullRomCurve3(points, false, 'centripetal'), segments, r, 6, false), new Color(color));

export function seeded(seed: number) {
  let s = seed * 9301 + 7;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Painted plaster: a soft mottle. */
export function plaster(base: string, n = 512, seed = 1): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  const rand = seeded(seed);
  for (let i = 0; i < 700; i++) {
    const v = rand() < 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.01 + rand() * 0.018})`;
    g.beginPath(); g.arc(rand() * n, rand() * n, 6 + rand() * 50, 0, Math.PI * 2); g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** A square tile (floor or ceiling): the tile's face with a soft mottle, its joint along two edges. */
export function tile(base: string, joint: string, n = 256, seed = 1): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  const rand = seeded(seed);
  for (let i = 0; i < 240; i++) {
    const v = rand() < 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.012 + rand() * 0.02})`;
    g.fillRect(rand() * n, rand() * n, 2 + rand() * 30, 1 + rand() * 3);
  }
  g.fillStyle = joint; g.fillRect(0, 0, n, 3); g.fillRect(0, 0, 3, n);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return t;
}

export interface FirewallRoom { group: Group }

/** The room around the racks; `floorY` is the floor under them (model units). */
export function firewallRoom(tier: QualityTier, floorY: number): FirewallRoom {
  const group = new Group();
  group.name = 'server-room';
  const F = floorY; const C = floorY + HEIGHT;
  const W = RIGHT - LEFT; const D = FRONT - WALL_Z; const MZ = (FRONT + WALL_Z) / 2;

  // Floor: light grey vinyl tiles, 60 cm. Walls: light painted plaster. Ceiling: white tiles. No black anywhere.
  const floorTex = tile('#6d7272', '#596060', 256, 3); floorTex.repeat.set(W / 0.6, D / 0.6);
  const floor = new Mesh(new PlaneGeometry(W, D).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0.0 }));
  floor.position.set(0, F, MZ);
  group.add(floor);
  const wallTex = plaster('#9a9e98', 512, 7); wallTex.repeat.set(3, 1.5);
  const wallMat = new MeshStandardMaterial({ map: wallTex, roughness: 0.92 });
  const back = new Mesh(new PlaneGeometry(W, HEIGHT), wallMat);
  back.position.set(0, F + HEIGHT / 2, WALL_Z);
  group.add(back);
  for (const side of [-1, 1]) {
    const wall = new Mesh(new PlaneGeometry(D, HEIGHT), wallMat);
    wall.rotation.y = -side * Math.PI / 2;
    wall.position.set(side < 0 ? LEFT : RIGHT, F + HEIGHT / 2, MZ);
    group.add(wall);
  }
  const ceilTex = tile('#b9bcb8', '#8d918e', 256, 5); ceilTex.repeat.set(W / 0.6, D / 0.6);
  const ceiling = new Mesh(new PlaneGeometry(W, D).rotateX(Math.PI / 2), new MeshStandardMaterial({ map: ceilTex, roughness: 0.95 }));
  ceiling.position.set(0, C, MZ);
  group.add(ceiling);

  const parts: BufferGeometry[] = [];
  // Skirting.
  parts.push(box(W, 0.07, 0.012, 0, F + 0.035, WALL_Z + 0.006, '#4a5051'));
  for (const x of [LEFT + 0.006, RIGHT - 0.006]) parts.push(box(0.012, 0.07, D, x, F + 0.035, MZ, '#4a5051'));

  // The cable ladder above the racks, hung from the ceiling, and the bundles dropping into each rack.
  const trayY = RACK_TOP + 0.32; const trayZ = -0.45; const trayW = 0.3;
  for (const dz of [-trayW / 2, trayW / 2]) parts.push(box(W, 0.05, 0.008, 0, trayY, trayZ + dz, '#9aa3a6'));
  for (let x = LEFT + 0.1; x < RIGHT; x += 0.25) parts.push(box(0.02, 0.008, trayW, x, trayY - 0.02, trayZ, '#9aa3a6'));
  for (const x of [-1.6, -0.3, 0.9, 2.0]) {
    for (const dz of [-trayW / 2 - 0.02, trayW / 2 + 0.02]) parts.push(box(0.01, C - trayY, 0.01, x, (C + trayY) / 2, trayZ + dz, '#7b8487'));
  }
  const rand = seeded(17);
  const bundleColours = ['#7f8a8f', '#7f8a8f', '#2f5f99', '#3f8a55', '#b7832c', '#c8ccca'];
  // Along the ladder: the long runs to the offices, leaving through the side walls.
  for (let i = 0; i < 14; i++) {
    const z = trayZ - trayW / 2 + 0.03 + (i % 7) * 0.035; const y = trayY - 0.008 + Math.floor(i / 7) * 0.012;
    parts.push(tube([new Vector3(LEFT, y, z), new Vector3(0, y + (rand() - 0.5) * 0.006, z + (rand() - 0.5) * 0.01), new Vector3(RIGHT, y, z)],
      0.0055, bundleColours[i % bundleColours.length], 24));
  }
  // Into each rack's top, through its cable entry.
  for (const rx of [-0.62, 0, 0.62]) {
    parts.push(box(0.16, 0.012, 0.08, rx, RACK_TOP + 0.006, -0.45, '#2b3133'));
    for (let k = 0; k < (rx === 0 ? 9 : 5); k++) {
      const x = rx - 0.05 + (k % 5) * 0.025; const z = -0.47 + Math.floor(k / 5) * 0.03;
      parts.push(tube([new Vector3(x + 0.08, trayY - 0.01, z), new Vector3(x + 0.01, trayY - 0.05, z),
        new Vector3(x, RACK_TOP + 0.12, z), new Vector3(x, RACK_TOP - 0.02, z)], 0.0055, bundleColours[k % bundleColours.length], 16));
    }
  }

  // On the wall, left: the split air conditioner, high, with its pipe trunking going up.
  parts.push(box(0.95, 0.3, 0.22, -1.55, C - 0.42, WALL_Z + 0.11, '#e4e6e2'));
  parts.push(box(0.88, 0.02, 0.03, -1.55, C - 0.55, WALL_Z + 0.215, '#c9ccc8'));
  for (let i = 0; i < 6; i++) parts.push(box(0.84, 0.004, 0.01, -1.55, C - 0.545 + i * 0.006, WALL_Z + 0.205, '#a9aeaa'));
  parts.push(box(0.08, 0.27, 0.06, -1.0, C - 0.135, WALL_Z + 0.03, '#d9dcd8'));
  // On the wall, right: the electrical board, a grey enclosure with its door seam, and a warning-free label.
  parts.push(box(0.6, 0.8, 0.16, 1.62, F + 1.45, WALL_Z + 0.08, '#b2b6b1'));
  parts.push(box(0.004, 0.74, 0.004, 1.62, F + 1.45, WALL_Z + 0.161, '#7c807c'));
  parts.push(box(0.02, 0.08, 0.02, 1.86, F + 1.45, WALL_Z + 0.17, '#5f6360'));
  parts.push(box(0.1, 0.9, 0.06, 1.62, C - 0.45 + 0.0, WALL_Z + 0.03, '#d9dcd8'));
  parts.push(box(0.1, F + 1.05 - F, 0.06, 1.62, F + 0.525, WALL_Z + 0.03, '#d9dcd8'));
  // A CO2 extinguisher on its bracket, near the door.
  parts.push(cyl(0.075, 0.52, 2.15, F + 0.62, WALL_Z + 0.1, '#a8322b'));
  parts.push(cyl(0.03, 0.08, 2.15, F + 0.92, WALL_Z + 0.1, '#2b2f30'));
  parts.push(box(0.03, 0.12, 0.2, 2.21, F + 0.98, WALL_Z + 0.16, '#2b2f30'));
  parts.push(box(0.12, 0.04, 0.03, 2.15, F + 0.75, WALL_Z + 0.015, '#3b4041'));
  // Left of the racks: a tall spares cabinet, two doors and handles.
  parts.push(box(0.9, 1.95, 0.5, -1.65, F + 0.975, WALL_Z + 0.26, '#5d6668'));
  parts.push(box(0.003, 1.85, 0.003, -1.65, F + 0.98, WALL_Z + 0.511, '#3b4244'));
  for (const dx of [-0.04, 0.04]) parts.push(box(0.012, 0.16, 0.02, -1.65 + dx, F + 1.05, WALL_Z + 0.52, '#b9bec0'));
  for (let i = 0; i < 5; i++) parts.push(box(0.38, 0.003, 0.004, -1.87, F + 1.6 + i * 0.02, WALL_Z + 0.512, '#4a5254'));
  // The door, on the right wall.
  parts.push(box(0.04, 2.1, 0.95, RIGHT - 0.02, F + 1.05, 1.3, '#56707a'));
  for (const dz of [-0.5, 0.5]) parts.push(box(0.05, 2.15, 0.05, RIGHT - 0.025, F + 1.075, 1.3 + dz, '#a1a8aa'));
  parts.push(box(0.05, 0.05, 1.05, RIGHT - 0.025, F + 2.15, 1.3, '#a1a8aa'));
  parts.push(box(0.06, 0.02, 0.14, RIGHT - 0.06, F + 1.0, 0.95, '#c4c8c6'));
  // The earthing bar and a trunking along the wall at the skirting.
  parts.push(box(W - 0.2, 0.06, 0.04, 0, F + 0.22, WALL_Z + 0.02, '#d5d8d4'));

  group.add(new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 })));

  // What glows: the ceiling's light panels, the air conditioner's display, calm and steady.
  const glow: BufferGeometry[] = [];
  for (const [x, z] of [[-1.2, 0.7], [1.2, 0.7], [-1.2, 2.2], [1.2, 2.2], [0, -0.6]] as const) {
    glow.push(box(0.58, 0.004, 0.58, x, C - 0.003, z, '#fff4e4'));
  }
  glow.push(box(0.04, 0.012, 0.004, -1.25, C - 0.38, WALL_Z + 0.222, '#7fd9ff'));
  if (tier === 'high') glow.push(box(0.012, 0.012, 0.004, 1.82, F + 1.7, WALL_Z + 0.162, '#5dff9a'));
  group.add(new Mesh(mergeGeometries(glow), new MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  return { group };
}
