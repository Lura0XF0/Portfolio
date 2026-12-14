// Sécurité réseau and Infrastructure: three racks in a company's server room
// (src/assets/models/firewall.glb), against a wall (firewall-room.ts). The camera first faces the
// firewall in the middle rack. Scrolling on, it comes close to the firewall's small screen, which
// turns green (« paquet accepté »), then rises to the switch at the top of the rack: its patch
// cords go up to the patch panel, each VLAN in its own colour, with calm glows running down them
// and the switch's port LEDs steady, each blinking very rarely. The camera then goes into one of those cords (lan.ts).
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, CatmullRomCurve3, Color, DirectionalLight,
  DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { progressFor } from '../../scripts/scroll/progress';
import { SCENE_CENTERS } from '../layout';
import type { Ambience, CameraKey, QualityTier, SceneModule } from '../types';
import { glowTexture } from './server';
import { firewallRoom } from './firewall-room';

export const FIREWALL_SCALE = 10;
export const FIREWALL_CENTER = SCENE_CENTERS.firewall.clone();
const at = (x: number, y: number, z: number) => FIREWALL_CENTER.clone().add(new Vector3(x, y, z));
/** From model units (metres, the firewall's front bottom edge at 0) to the world. */
const world = (v: Vector3) => v.clone().multiplyScalar(FIREWALL_SCALE).add(FIREWALL_CENTER);

// The layout of the middle rack, as in firewall.py.
const U = 0.04445;
const W_BODY = 0.434;
const SWITCH_U = 5;
const RINGS_U = [1, 4, 6];
const PATCH_U = [7, 3];

/** Port `n` (0..23) of the switch: three blocks of four columns, two rows (model units). */
export function switchPortLocal(n: number): Vector3 {
  const block = Math.floor(n / 8); const k = Math.floor((n % 8) / 2); const row = n % 2;
  const x = -0.083 + block * 0.0715 + k * 0.0158;
  return new Vector3(x, SWITCH_U * U + U / 2 + (row === 0 ? 0.0076 : -0.0076) - 0.0006, 0.004);
}
/** Jack `k` (0..23) of patch panel `panel` (0, the lower one, or 1), in model units. */
export function patchJackLocal(panel: number, k: number): Vector3 {
  return new Vector3(jackX(k), PATCH_U[panel] * U + U / 2 - 0.0038, 0.004);
}
const jackX = (k: number) => -0.19 + k * 0.0165 + (k >= 12 ? 0.006 : 0);
/** The switch's twelve port columns (x, left to right): the cable managers' slots are there too (firewall.py). */
export const SW_COLUMNS = Array.from({ length: 12 }, (_, c) => -0.083 + Math.floor(c / 4) * 0.0715 + (c % 4) * 0.0158);
/** Each column's jack: the nearest one above it, left to right, so that no two cords cross. */
const COLUMN_JACK = (() => {
  const out: number[] = []; let prev = -1;
  for (const x of SW_COLUMNS) {
    let best = prev + 1;
    for (let k = prev + 1; k < 24; k++) if (Math.abs(jackX(k) - x) < Math.abs(jackX(best) - x)) best = k;
    out.push(best); prev = best;
  }
  return out;
})();
/** Where switch port `n`'s cord goes: the top row up to the patch panel above the switch, the bottom row down to
 *  the one below it, each straight in line with its column (as in a real rack: no cord crosses another). */
export function jackOf(n: number): { panel: number; k: number } {
  return { panel: n % 2, k: COLUMN_JACK[Math.floor(n / 8) * 4 + Math.floor((n % 8) / 2)] };
}
const jackLocalOf = (n: number) => { const j = jackOf(n); return patchJackLocal(j.panel, j.k); };

export interface Vlan { color: Color; ports: number[] }
/** The VLANs, told apart only by the colour of their cords: offices, servers, telephony. */
export const VLANS: Vlan[] = [
  { color: new Color(0x3d72c4), ports: [0, 1, 2, 3, 4, 5, 6] },
  { color: new Color(0x3f9c5a), ports: [8, 9, 10, 11, 12, 14] },
  { color: new Color(0xd18f2c), ports: [16, 17, 18, 19, 20] },
];
/** The two uplinks, down to the firewall's LAN ports. */
const UPLINKS = [21, 23];
/** The cord the camera goes into: switch port 10 to jack 10 of the lower patch panel. */
export const DESK_PORT = 10;
/** Where that cord plugs into the patch panel (world units): the camera goes in there. */
export const DESK_JACK = world(jackLocalOf(DESK_PORT));
/** The end of that cord's boot, in front of the jack. */
export const DESK_PLUG_END = world(jackLocalOf(DESK_PORT).add(new Vector3(0, 0, 0.036)));
/** The firewall's small screen, and the switch (world units). */
export const LCD_AT = world(new Vector3(-W_BODY / 2 + 0.091, U / 2 + 0.002, 0.0031));
export const SWITCH_AT = world(new Vector3(0, SWITCH_U * U + U / 2, 0));
const FIREWALL_AT = world(new Vector3(0, U / 2, 0));
/** What the Infrastructure view is centred on: the switch, a little higher to show its cords. */
const SWITCH_VIEW = SWITCH_AT.clone().add(new Vector3(0, 0.25, 0));
/** The camera straight in front of `point`, close, a touch above it (the same framing on both keys). */
function frontOf(point: Vector3, tier: QualityTier): CameraKey {
  const d = tier === 'low' ? 4.4 : 3.7;
  return { position: point.clone().add(new Vector3(0, 0.25, d)), target: point.clone() };
}

/** The firewall's screen says « paquet accepté » once the visitor scrolls on from Sécurité réseau. */
export const packetAccepted = (progress: number) => progress >= progressFor(3, 0.1);

/** When, in the Earth → firewall transition, the view cuts from France to the firewall. */
export const CUT_PROGRESS = 0.45;

const ROOM_AIR = new Color(0x2a3133);

/** How far in front of the racks the cords run (inside the fingers of the cable managers, 64 mm deep). */
const LANE = 0.05;
/** Out of a plug straight, then a quarter turn towards `up` (+1 or -1), into the lane. */
function bend(p: Vector3, up: number): Vector3[] {
  const r = LANE - 0.044;
  return [
    p.clone().add(new Vector3(0, 0, 0.036)), p.clone().add(new Vector3(0, 0, 0.044)),
    new Vector3(p.x, p.y + up * r * 0.29, 0.044 + r * 0.71),
    new Vector3(p.x, p.y + up * r, LANE),
  ];
}
/** The same at the far end of a cord: the points in the order the cord arrives. */
const arrive = (p: Vector3, from: number) => bend(p, from).reverse();

/** A cord from switch port `sw` to its jack: out of the plug, a quarter turn, straight up (or down) in line
 *  with its column, so between two fingers of the cable manager, and only past the manager a slight slant
 *  to the jack. Listed from the jack to the switch (the way the glows run). */
export function riser(sw: Vector3, jack: Vector3): CatmullRomCurve3 {
  const up = Math.sign(jack.y - sw.y);
  // The edge of the patch panel, where the cord leaves the cable manager.
  const edge = up > 0 ? PATCH_U[0] * U - 0.002 : (PATCH_U[1] + 1) * U + 0.002;
  const points = [
    ...bend(sw, up),
    new Vector3(sw.x, sw.y + up * 0.02, LANE),
    new Vector3(sw.x, edge, LANE),
    ...arrive(jack, -up),
  ];
  return new CatmullRomCurve3(points.reverse(), false, 'centripetal');
}

/** An uplink: down from the switch in line with its column, into the open band of the lower cable manager,
 *  sideways along it, out through the slot above the firewall's port (`slot`), into the port. */
function uplink(from: Vector3, to: Vector3, band: number, slot: number): CatmullRomCurve3 {
  const top = (RINGS_U[0] + 1) * U; const bottom = RINGS_U[0] * U;
  return new CatmullRomCurve3([
    ...bend(from, -1),
    new Vector3(from.x, top + 0.01, LANE),
    new Vector3(from.x, top - 0.012, LANE),
    new Vector3(from.x - 0.01, band, 0.046),
    new Vector3(slot + 0.01, band, 0.046),
    new Vector3(slot, bottom + 0.012, LANE),
    new Vector3(slot, bottom - 0.002, LANE),
    ...arrive(to, 1),
  ], false, 'centripetal');
}

/** Paints every vertex of `g` with `c`. */
function paint(g: BufferGeometry, c: Color): BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  const n = g2.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g2.setAttribute('color', new Float32BufferAttribute(a, 3));
  g2.deleteAttribute('uv');
  return g2;
}

const PLUG = new Color(0xb9c4c8);
/** An RJ45 plug in a port: its clear body with the gold contacts, the latch, the snagless boot in the cord's
 *  colour, rounded, with a tapered strain relief and its rings, into the cord. */
function plug(p: Vector3, color: Color, latchUp = false): BufferGeometry[] {
  const side = latchUp ? 1 : -1;
  const dark = color.clone().multiplyScalar(0.8);
  const at = (g: BufferGeometry, y: number, z: number, c: Color) => paint(g.translate(p.x, p.y + y, p.z + z), c);
  const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, r);
  const taper = (r0: number, r1: number, len: number) => new CylinderGeometry(r1, r0, len, 12, 1).rotateX(Math.PI / 2);
  return [
    at(rounded(0.0114, 0.0080, 0.018, 0.0012), 0, 0.008, PLUG),
    at(new BoxGeometry(0.0080, 0.0006, 0.004), -side * 0.0041, 0.0155, GOLD),             // the contacts
    at(rounded(0.0046, 0.0014, 0.011, 0.0005), side * 0.0045, 0.011, PLUG),              // the latch
    at(rounded(0.0102, 0.0090, 0.016, 0.0022), 0, 0.0240, color),                        // the boot
    at(rounded(0.0066, 0.0024, 0.009, 0.0010), side * 0.0048, 0.0190, color),            // its hood over the latch
    at(taper(0.0042, 0.0030, 0.012), 0, 0.0375, color),                                  // strain relief, into the cord
    at(taper(0.0044, 0.0043, 0.0012), 0, 0.0340, dark),                                  // and its rings
    at(taper(0.0040, 0.0039, 0.0012), 0, 0.0372, dark),
    at(taper(0.0036, 0.0035, 0.0012), 0, 0.0404, dark),
  ];
}
const GOLD = new Color(0xc9a24e);

/** The firewall's small status screen: its name at rest; « paquet accepté » in green once scrolled on. */
function statusScreen(): { mesh: Mesh; set(accepted: boolean): void } | null {
  if (typeof document === 'undefined') return null;
  const draw = (accepted: boolean) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 152;
    const g = c.getContext('2d')!;
    g.fillStyle = accepted ? '#05200f' : '#06191a'; g.fillRect(0, 0, 512, 152);
    g.textBaseline = 'middle';
    if (accepted) {
      g.fillStyle = '#5dff9a'; g.font = '600 48px monospace';
      g.fillText('paquet', 28, 46); g.fillText('accepté', 28, 106);
      g.beginPath(); g.moveTo(398, 78); g.lineTo(430, 110); g.lineTo(488, 42);
      g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#5dff9a'; g.stroke();
    } else {
      g.fillStyle = '#7fe0c8'; g.font = '600 50px monospace'; g.fillText('FW-01', 28, 50);
      g.font = '38px monospace'; g.fillStyle = '#5fbfa6'; g.fillText('WAN ok', 290, 50);
      for (let i = 0; i < 44; i++) { const h = 10 + ((i * 37) % 28); g.fillRect(28 + i * 10.4, 138 - h, 7, h); }
    }
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  const idle = draw(false); const ok = draw(true);
  const material = new MeshBasicMaterial({ map: idle, toneMapped: false, color: new Color(0.8, 0.8, 0.8) });
  const mesh = new Mesh(new PlaneGeometry(0.045, 0.0134), material);
  let state = false;
  return {
    mesh,
    set(accepted) {
      if (accepted === state) return;
      state = accepted;
      material.map = accepted ? ok : idle;
    },
  };
}

type LedKind = 'link' | 'act' | 'sys' | 'alarm' | 'ha' | 'power' | 'sfp' | 'port' | 'sw_pwr' | 'sw_sys';
interface Led { kind: LedKind; index: number; plugged: boolean }
const LED = { green: new Color(0x38ff8a), amber: new Color(0xffa12e), blue: new Color(0x3f9dff) };
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** A cord a glow runs along, from the patch panel down into the switch (or up from the firewall). */
interface Run { curve: CatmullRomCurve3; color: Color; port: number; period: number; offset: number }

export function createFirewall(tier: QualityTier = 'high'): SceneModule {
  const group = new Group();
  group.position.copy(FIREWALL_CENTER);
  const room = new Group();
  room.scale.setScalar(FIREWALL_SCALE);
  group.add(room);

  // Light: the ceiling panels in front of the racks, a cool fill from the side, nothing harsh.
  const top = new DirectionalLight(0xe6eef2, 0.6); top.position.set(-3, 10, 8); group.add(top, top.target);
  const ceiling = new PointLight(0xfff2e0, 55, 60, 1.2); ceiling.position.set(0, 12, 9); group.add(ceiling);
  const fill = new PointLight(0xc4dbe6, 20, 30, 1.4); fill.position.set(-9, 5, 6); group.add(fill);

  const leds: Led[] = [];
  let lights: InstancedMesh | null = null;
  let halos: InstancedMesh | null = null;
  let glows: InstancedMesh | null = null;
  let screen: ReturnType<typeof statusScreen> = null;
  const runs: Run[] = [];
  const o = new Object3D(); const color = new Color(); const white = new Color(1, 1, 1);
  let accepted = false;

  const module: SceneModule = {
    id: 'competences', group,
    // Facing the firewall, at eye height, the rack around it.
    // Up close on the firewall: it fills the width of the view.
    key: (_side, t): CameraKey => frontOf(FIREWALL_AT, t),
    // The details (Compétences): up close on the firewall's small screen.
    detailKey: (t): CameraKey => {
      const b = frontOf(FIREWALL_AT, t);
      const back = b.position.sub(b.target).multiplyScalar(0.42);
      // The text column covers the left: the screen sits a little right of the middle (about 62 %).
      const aside = new Vector3(back.length() * 0.13, 0, 0);
      return { target: LCD_AT.clone().add(aside), position: LCD_AT.clone().add(back).add(aside) };
    },
    visibleAt: (prog) => prog > progressFor(2, CUT_PROGRESS) - 0.004 && prog < 4.99,
    // In the room, the air is a soft grey: never black.
    ambience(camera, out: Ambience) {
      const d = camera.distanceTo(FIREWALL_CENTER);
      if (d > 90) return false;
      const k = 1 - Math.min(1, Math.max(0, (d - 50) / 40));
      out.background.lerp(ROOM_AIR, k); out.fog += (0.01 - out.fog) * k;
      return true;
    },

    attachModel(gltf: GLTF) {
      room.add(gltf.scene);
      room.updateWorldMatrix(true, true);
      const local = (name: string) => {
        const ob = gltf.scene.getObjectByName(name);
        return ob ? room.worldToLocal(ob.getWorldPosition(new Vector3())) : null;
      };
      room.add(firewallRoom(tier, local('anchor_floor')?.y ?? -1.44).group);

      // The cords: each VLAN's ports up to their jacks, through the ring panel; the uplinks down to the
      // firewall; the line from the operator's box to the WAN port; one cord down to the servers.
      const parts: BufferGeometry[] = [];
      const radial = tier === 'high' ? 10 : 6;
      const add = (curve: CatmullRomCurve3, c: Color, run: { port: number } | null) => {
        parts.push(paint(new TubeGeometry(curve, 72, 0.0027, radial, false), c));
        if (run) runs.push({ curve, color: c, port: run.port, period: 3.6 + hash(run.port, 2) * 3.2, offset: hash(run.port, 9) * 7 });
      };
      // Each VLAN's ports straight up to the patch panels, through the finger panel between them.
      VLANS.forEach((v) => v.ports.forEach((port) => {
        const sw = switchPortLocal(port); const jack = jackLocalOf(port);
        add(riser(sw, jack), v.color, { port });
        parts.push(...plug(sw, v.color, port % 2 === 1), ...plug(jack, v.color));
      }));
      // The uplinks, down to the firewall's LAN ports through the lower finger panel, each out of its own slot.
      const grey = new Color(0x9aa3a6);
      const band = RINGS_U[0] * U + U / 2;
      const used = new Set<number>();
      UPLINKS.forEach((port, i) => {
        const fw = local(`anchor_port_${i + 1}`);
        if (!fw) return;
        const sw = switchPortLocal(port);
        const slot = SW_COLUMNS.filter((x) => !used.has(x)).reduce((a, b) => (Math.abs(b - fw.x) < Math.abs(a - fw.x) ? b : a));
        used.add(slot);
        add(uplink(sw, fw, band + (i - 0.5) * 0.0065, slot), grey, { port });
        parts.push(...plug(fw, grey), ...plug(sw, grey, port % 2 === 1));
      });
      const wan = local('anchor_port_0'); const ont = local('anchor_ont');
      if (wan && ont) {
        const yellow = new Color(0xc9a227);
        add(new CatmullRomCurve3([
          ont.clone().add(new Vector3(0, 0, 0.02)), ont.clone().add(new Vector3(0, 0, 0.05)),
          new Vector3((ont.x + wan.x) / 2 - 0.02, (ont.y + wan.y) / 2, 0.075),
          wan.clone().add(new Vector3(0, -0.01, 0.055)), wan.clone().add(new Vector3(0, 0, 0.036)),
        ], false, 'centripetal'), yellow, null);
        parts.push(...plug(wan, yellow), ...plug(ont, yellow));
      }
      const dmz = local('anchor_port_4');
      if (dmz) {
        add(new CatmullRomCurve3([
          dmz.clone().add(new Vector3(0, 0, 0.036)), dmz.clone().add(new Vector3(0, -0.006, 0.055)),
          new Vector3(0.1, -2 * U, 0.075), new Vector3(0.17, -3 * U + U / 2, 0.034), new Vector3(0.19, -3.6 * U, 0.03), new Vector3(0.2, -4 * U, 0.0),
        ], false, 'centripetal'), grey, null);
        parts.push(...plug(dmz, grey));
      }
      room.add(new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 })));

      // The glows along the cords: soft, slow, in their VLAN's colour.
      glows = new InstancedMesh(new PlaneGeometry(0.012, 0.012), new MeshBasicMaterial({
        map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
      }), runs.length);
      glows.instanceColor = new InstancedBufferAttribute(new Float32Array(runs.length * 3), 3);
      glows.instanceColor.setUsage(DynamicDrawUsage);
      glows.frustumCulled = false;
      room.add(glows);

      const lcd = local('anchor_lcd');
      screen = statusScreen();
      if (lcd && screen) { screen.mesh.position.copy(lcd).add(new Vector3(0, 0, 0.0004)); room.add(screen.mesh); }

      // The LEDs: the firewall's, and the switch's port LEDs (lit for the ports with a cord).
      const plugged = new Set<number>([...VLANS.flatMap((v) => v.ports), ...UPLINKS]);
      const positions: Vector3[] = [];
      gltf.scene.traverse((ob: Object3D) => {
        const m = /^led_(link|act|sys|alarm|ha|power|sfp|port|sw_pwr|sw_sys)(?:_(\d+))?$/.exec(ob.name);
        if (!m) return;
        const kind = m[1] as LedKind;
        const index = m[2] === undefined ? -1 : Number(m[2]);
        leds.push({ kind, index, plugged: kind === 'link' || kind === 'act' ? [0, 1, 2, 4].includes(index) : plugged.has(index) });
        positions.push(room.worldToLocal(ob.getWorldPosition(new Vector3())));
      });
      const n = leds.length;
      // Round lights, like the lenses they shine through.
      lights = new InstancedMesh(new CircleGeometry(0.00125, 16), new MeshBasicMaterial({ toneMapped: false }), n);
      halos = new InstancedMesh(new PlaneGeometry(0.011, 0.011), new MeshBasicMaterial({
        map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.25,
      }), n);
      positions.forEach((q, i) => {
        o.position.copy(q).add(new Vector3(0, 0, 0.0006)); o.updateMatrix(); lights!.setMatrixAt(i, o.matrix);
        o.position.z += 0.001; o.updateMatrix(); halos!.setMatrixAt(i, o.matrix);
      });
      for (const mesh of [lights, halos]) {
        mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
        mesh.instanceColor.setUsage(DynamicDrawUsage);
        mesh.frustumCulled = false;
        room.add(mesh);
      }
    },

    update(time, _dt, active, _camera, progress = 3) {
      if (!active) return;
      const now = packetAccepted(progress);
      if (now !== accepted) { accepted = now; screen?.set(accepted); }
      if (glows) {
        runs.forEach((r, i) => {
          const s = (((time + r.offset) % r.period) / r.period) / 0.45; // one glow per period, running for 45 % of it
          if (s <= 1) {
            r.curve.getPointAt(s, o.position); o.position.z += 0.003; o.updateMatrix();
            glows!.setMatrixAt(i, o.matrix);
            glows!.setColorAt(i, color.copy(r.color).lerp(white, 0.3).multiplyScalar(0.85 * Math.sin(Math.PI * Math.min(1, s * 1.15))));
          } else glows!.setColorAt(i, color.setRGB(0, 0, 0));
        });
        glows.instanceMatrix.needsUpdate = true;
        glows.instanceColor!.needsUpdate = true;
      }
      if (!lights || !halos) return;
      leds.forEach((l, i) => {
        ledColor(l, time, accepted, color);
        lights!.setColorAt(i, color);
        halos!.setColorAt(i, color.multiplyScalar(0.5));
      });
      lights.instanceColor!.needsUpdate = true;
      halos.instanceColor!.needsUpdate = true;
    },
  };
  return module;
}

/** Infrastructure: the same racks, the camera at the switch and the patch panel above the firewall. */
export function createInfra(): SceneModule {
  return {
    id: 'projets', group: new Group(),
    // The same framing as on the firewall, raised to the switch (and the cords going up to the patch panel).
    key: (_side, t): CameraKey => frontOf(SWITCH_VIEW, t),
    // The details (Projets): level with the cords, a little from the side, so they read as they run.
    detailKey: (t): CameraKey => {
      const b = frontOf(SWITCH_VIEW, t);
      const back = b.position.sub(b.target).setY(0).multiplyScalar(0.62).applyAxisAngle(new Vector3(0, 1, 0), 0.28);
      return { target: SWITCH_VIEW.clone(), position: SWITCH_VIEW.clone().add(back) };
    },
    visibleAt: () => false,
    update() {},
  };
}

/**
 * Brightness of a linked switch port's LED: steady, and now and then (every 12 to 30 s, each port its
 * own rhythm) a short dip, the way a port blinks when traffic passes. Never brighter than steady.
 */
export function switchPortLed(port: number, time: number): number {
  const period = 12 + hash(port, 4) * 18;
  const phase = (time + hash(port, 8) * period) % period;
  return phase < 0.14 ? 0.06 : 0.6;
}

function ledColor(l: Led, time: number, accepted: boolean, out: Color): Color {
  switch (l.kind) {
    case 'link': return l.plugged ? out.copy(LED.green).multiplyScalar(0.9) : out.setRGB(0, 0, 0);
    case 'act': {
      if (!l.plugged) return out.setRGB(0, 0, 0);
      const on = hash(Math.floor(time * (0.7 + l.index * 0.1)), l.index * 31) > 0.45; // calm, about once a second
      return out.copy(LED.amber).multiplyScalar(on ? 1.0 : 0.12);
    }
    case 'sys': return out.copy(LED.green).multiplyScalar(accepted ? 1.0 : 0.8);
    case 'ha': return out.copy(LED.green).multiplyScalar(0.35 + 0.2 * Math.sin(time * 0.8));
    case 'alarm': return out.setRGB(0, 0, 0);
    case 'power': return out.copy(LED.blue).multiplyScalar(0.9);
    case 'sfp': return l.index === 0 ? out.copy(LED.green).multiplyScalar(0.8) : out.setRGB(0, 0, 0);
    case 'sw_pwr': return out.copy(LED.green).multiplyScalar(0.8);
    case 'sw_sys': return out.copy(LED.green).multiplyScalar(0.55 + 0.15 * Math.sin(time * 0.9));
    case 'port': return l.plugged ? out.copy(LED.green).multiplyScalar(switchPortLed(l.index, time)) : out.setRGB(0, 0, 0);
  }
}
