// Around the hero server: the cabling of its rack and the server hall it stands in.
// Everything here is in model units (metres), inside the server room group (scaled by SERVER_SCALE).
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry,
  DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace,
  TubeGeometry, Vector3, type Texture,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { QualityTier } from '../types';

const U = 0.04445;
const H = 2 * U;
/** The raised floor, just under the racks. */
export const HALL_FLOOR = -8 * U - 0.002;
const RACK_TOP = H + 9 * U;
/** Centre of the cable managers' channels, on each side of the hero rack. */
const MANAGER_X = 0.217 + 0.0075 + 0.034 + 0.045;

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Patch cord colours: calm, like a tidy rack (blue for servers, grey, sage, a few amber uplinks). */
const CORDS = ['#2E5F8E', '#6F7A7E', '#5F8A6C', '#2E5F8E', '#9AA4A7', '#B07A2C'].map((c) => new Color(c));
const TIE = new Color('#0B0D0E');

function painted(g: BufferGeometry, color: Color): BufferGeometry {
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new Float32BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

function cord(points: Vector3[], color: Color, segments: number, radial: number, r = 0.0021): BufferGeometry {
  return painted(new TubeGeometry(new CatmullRomCurve3(points, false, 'centripetal'), segments, r, radial, false), color);
}

/** A run straight down the manager, with the small sag a real bundle has. */
function drop(x: number, z: number, fromY: number, seed: number): Vector3[] {
  const pts: Vector3[] = [];
  for (let y = fromY, i = 0; y > HALL_FLOOR + 0.02; y -= 0.11, i++) {
    pts.push(new Vector3(x + (hash(seed, i) - 0.5) * 0.0018, y, z + (hash(i, seed) - 0.5) * 0.0018));
  }
  pts.push(new Vector3(x, HALL_FLOOR + 0.01, z), new Vector3(x, HALL_FLOOR - 0.03, z - 0.04));
  return pts;
}

/**
 * The cabling of a rack: short patch cords from the patch panel to the switch above it and, on the
 * hero, the cords of the other jacks and the uplinks, tied in bundles down the cable managers.
 */
export function cabling(rack: Object3D, room: Group, tier: QualityTier, bundles: boolean): void {
  const radial = tier === 'high' ? 7 : 5;
  rack.updateWorldMatrix(true, true);
  const at = (name: string) => {
    const o = rack.getObjectByName(name);
    return o ? room.worldToLocal(o.getWorldPosition(new Vector3())) : null;
  };
  const parts: BufferGeometry[] = [];
  const boot = new BoxGeometry(0.0104, 0.0084, 0.014);
  const plug = (p: Vector3, color: Color) => parts.push(painted(boot.clone().translate(p.x, p.y, p.z + 0.0075), color));

  for (let k = 0; k < 12; k++) {
    const a = at(`anchor_pp_${String(k).padStart(2, '0')}`);
    const b = at(`anchor_sw_${String(k).padStart(2, '0')}`);
    if (!a || !b) return;
    const color = CORDS[k % CORDS.length];
    const mid = a.clone().lerp(b, 0.5).add(new Vector3(0, 0, 0.026 + 0.005 * (k % 3)));
    parts.push(cord([a, a.clone().add(new Vector3(0, 0.001, 0.013)), mid, b.clone().add(new Vector3(0, -0.001, 0.013)), b], color, 20, radial));
    plug(a, color); plug(b, color);
  }

  if (bundles) {
    // Right: the other twelve jacks, then four uplinks from above, all into one bundle.
    const slot = (i: number) => [MANAGER_X - 0.0235 + (i % 4) * 0.0056, -0.05 + Math.floor(i / 4) * 0.0072] as const;
    for (let k = 12; k < 24; k++) {
      const a = at(`anchor_pp_${String(k).padStart(2, '0')}`);
      if (!a) break;
      const [bx, bz] = slot(k - 12);
      const color = CORDS[(k * 5) % CORDS.length];
      const entry = MANAGER_X - 0.0045 + ((k % 3) - 1) * 0.004;
      parts.push(cord([
        a, a.clone().add(new Vector3(0, 0, 0.013)),
        new Vector3((a.x + entry) / 2, a.y - 0.004, 0.026 + (k % 4) * 0.003),
        new Vector3(entry, a.y - 0.014, 0.006),
        new Vector3(bx, a.y - 0.05, bz),
        ...drop(bx, bz, a.y - 0.12, k),
      ], color, 64, radial));
      plug(a, color);
    }
    for (let i = 12; i < 16; i++) {
      const [bx, bz] = slot(i);
      parts.push(cord([new Vector3(bx, RACK_TOP + 0.12, bz), ...drop(bx, bz, RACK_TOP, i)], CORDS[i % 2 ? 1 : 0], 70, radial));
    }
    // Left: uplinks and power, straight down.
    for (let i = 0; i < 10; i++) {
      const bx = -MANAGER_X - 0.012 + (i % 4) * 0.0062; const bz = -0.05 + Math.floor(i / 4) * 0.0075;
      const color = i % 3 === 0 ? new Color('#151819') : CORDS[(i * 2) % CORDS.length];
      parts.push(cord([new Vector3(bx, RACK_TOP + 0.12, bz), ...drop(bx, bz, RACK_TOP, 40 + i)], color, 70, radial, i % 3 === 0 ? 0.0032 : 0.0021));
    }
    // Hook-and-loop ties every few units, on both bundles.
    const tie = new CylinderGeometry(0.0145, 0.0145, 0.007, 14, 1, true);
    for (const [x, from] of [[MANAGER_X - 0.0151, 8 * U], [-MANAGER_X - 0.0027, RACK_TOP]] as const) {
      for (let y = HALL_FLOOR + 0.07; y < from - 0.03; y += 3 * U) parts.push(painted(tie.clone().translate(x, y, -0.04), TIE));
    }
  }

  const mesh = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }));
  mesh.name = 'cabling';
  room.add(mesh);
}

/** Rack unit numbers, printed on the outer edge of the hero's posts, from 1 at the bottom. */
export function unitNumbers(room: Group): void {
  const units = Math.round((RACK_TOP - -8 * U) / U);
  const c = document.createElement('canvas');
  c.width = 32; c.height = units * 48;
  const g = c.getContext('2d')!;
  g.fillStyle = '#C9D1D3'; g.font = '600 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let n = 1; n <= units; n++) g.fillText(String(n), 16, c.height - (n - 0.5) * 48);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  const mat = new MeshBasicMaterial({ map, transparent: true, color: new Color(0.32, 0.36, 0.37), depthWrite: false });
  const geo = new PlaneGeometry(0.0046, RACK_TOP + 8 * U);
  for (const side of [-1, 1]) {
    const m = new Mesh(geo, mat);
    m.position.set(side * (0.217 + 0.0075 + 0.034 - 0.0027), (RACK_TOP - 8 * U) / 2, -0.0021);
    room.add(m);
  }
}

/** A tile of the raised floor: 60 cm, perforated in the cold aisle. */
function floorTexture(): CanvasTexture {
  const n = 512;
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3A4245'; g.fillRect(0, 0, n, n);
  g.fillStyle = '#0D1112';
  for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) {
    g.beginPath(); g.arc(46 + x * 20 + (y % 2) * 10, 46 + y * 20, 6, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = '#0A0D0E'; g.lineWidth = 8; g.strokeRect(0, 0, n, n);
  g.strokeStyle = '#4A5357'; g.lineWidth = 2; g.strokeRect(6, 6, n - 12, n - 12);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8;
  return t;
}

/** The perforated front door of a cabinet. */
function doorTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#20272A'; g.fillRect(0, 0, 128, 256);
  g.fillStyle = '#050707';
  for (let y = 0; y < 64; y++) for (let x = 0; x < 31; x++) g.fillRect(3 + x * 4 + (y % 2) * 2, 2 + y * 4, 2.4, 2.4);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1, 4); t.anisotropy = 4;
  return t;
}

export interface Hall { group: Group; update(time: number): void }

/**
 * The hall: the row the hero's rack belongs to goes on with closed cabinets, whose LEDs blink
 * through the perforated doors, on a raised floor of perforated tiles. The fog of the scene
 * softens them with distance.
 */
export function serverHall(tier: QualityTier, glow: Texture): Hall {
  const group = new Group();
  group.name = 'hall';

  const floor = new Mesh(new PlaneGeometry(9, 5).rotateX(-Math.PI / 2), new MeshStandardMaterial({
    map: floorTexture(), roughness: 0.75, metalness: 0.35,
  }));
  floor.material.map!.repeat.set(9 / 0.6, 5 / 0.6);
  floor.position.set(0, HALL_FLOOR, 0.9);
  group.add(floor);

  const xs = (tier === 'high' ? [1.27, 1.92, 2.57, 3.22] : [1.27, 1.92]).flatMap((x) => [x, -x]);
  const n = xs.length;
  const place = (geo: BufferGeometry, mat: MeshStandardMaterial) => {
    const mesh = new InstancedMesh(geo, mat, n);
    const o = new Object3D();
    xs.forEach((x, i) => { o.position.set(x, HALL_FLOOR, 0.02); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    group.add(mesh);
  };
  place(new BoxGeometry(0.6, 1.95, 1.0).translate(0, 0.975, -0.5), new MeshStandardMaterial({ color: '#14191B', roughness: 0.5, metalness: 0.6 }));
  place(new PlaneGeometry(0.52, 1.82).translate(0, 0.975, 0.0015), new MeshStandardMaterial({ map: doorTexture(), roughness: 0.55, metalness: 0.5 }));
  place(new BoxGeometry(0.012, 0.16, 0.012).translate(0.235, 1.0, 0.008), new MeshStandardMaterial({ color: '#5E686C', roughness: 0.4, metalness: 0.85 }));
  place(new BoxGeometry(0.56, 0.05, 0.004).translate(0, 1.91, 0.002), new MeshStandardMaterial({ color: '#0C0F10', roughness: 0.7 }));

  // LEDs behind the doors: a few per server, servers at random heights.
  const seeds: number[] = []; const spots: Vector3[] = [];
  xs.forEach((x, c) => {
    for (let s = 0; s < 14; s++) {
      if (hash(c, s) < 0.25) continue; // an empty slot
      const y = HALL_FLOOR + 0.12 + s * 0.12 + hash(s, c) * 0.02;
      for (let l = 0; l < 3; l++) {
        spots.push(new Vector3(x - 0.2 + l * 0.012, y, 0.0045)); seeds.push(hash(c * 31 + s, l));
      }
      spots.push(new Vector3(x - 0.05 + hash(c, s * 3) * 0.2, y - 0.01, 0.0045)); seeds.push(hash(s, c * 7) * 0.5);
    }
  });
  const count = spots.length;
  const dots = new InstancedMesh(new PlaneGeometry(0.004, 0.003), new MeshBasicMaterial({ toneMapped: false }), count);
  const halos = new InstancedMesh(new PlaneGeometry(0.035, 0.035), new MeshBasicMaterial({
    map: glow, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.4,
  }), count);
  const o = new Object3D();
  spots.forEach((p, i) => {
    o.position.copy(p); o.updateMatrix(); dots.setMatrixAt(i, o.matrix);
    o.position.z += 0.002; o.updateMatrix(); halos.setMatrixAt(i, o.matrix);
  });
  for (const mesh of [dots, halos]) {
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const green = new Color(0x38ff8a); const blue = new Color(0x3f9dff); const amber = new Color(0xffa12e);
  const col = new Color();
  let last = -1;

  return {
    group,
    update(time) {
      const tick = Math.floor(time * 2); // at most two changes a second: calm, never a strobe
      if (tick === last) return;
      last = tick;
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        const base = s > 0.93 ? amber : s > 0.55 ? blue : green;
        const on = s < 0.5 ? hash(s * 97, Math.floor(time * (0.5 + s))) < 0.6 : true;
        col.copy(base).multiplyScalar(on ? 0.9 : 0.12);
        dots.setColorAt(i, col);
        halos.setColorAt(i, col.multiplyScalar(0.5));
      }
      dots.instanceColor!.needsUpdate = true;
      halos.instanceColor!.needsUpdate = true;
    },
  };
}
