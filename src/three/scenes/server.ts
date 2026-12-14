// Accueil and Akelion: a 2U server seen from the front, in its rack, in a dim server room.
// The model (src/assets/models/server.glb) is in metres; the room is drawn at SERVER_SCALE.
// Its LEDs are empties (led_*) in the model: this module lights them and makes them blink.
import {
  AdditiveBlending, Color, DataTexture, DirectionalLight, DynamicDrawUsage, Group, InstancedBufferAttribute,
  InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry, PointLight, RGBAFormat, Vector3,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SCENE_CENTERS } from '../layout';
import { QUALITY } from '../quality';
import { cabling, serverHall, unitNumbers, type Hall } from './server-room';
import type { CameraKey, QualityTier, SceneModule } from '../types';

export const SERVER_SCALE = 10;
export const SERVER_CENTER = SCENE_CENTERS.serverRoom.clone();
const U = 0.04445;
const H = 2 * U;
/** The middle of the hero server's front panel. */
export const SERVER_FOCUS = SERVER_CENTER.clone().add(new Vector3(0, (H / 2) * SERVER_SCALE, 0));
/** Where the optical fibre leaves the rack (the model's anchor_cable, in world units). */
export const CABLE_START = new Vector3(0.326, 0.22225, -0.02).multiplyScalar(SERVER_SCALE).add(SERVER_CENTER);

/** Servers of the room, in model units: [x, y] of each server; the first is the hero. */
const SLOTS: [number, number][] = [
  [0, 0], [0, 3 * U], [0, -3 * U], [0, 5 * U], [0, -5 * U], [0, -7 * U], // the hero's rack
  [-0.62, 0], [-0.62, 3 * U], [0.62, 0], [0.62, -3 * U], [0.62, 3 * U], [-0.62, -3 * U], // the racks on each side
];

const key = (offset: [number, number, number], look: [number, number, number]): CameraKey => ({
  position: SERVER_FOCUS.clone().add(new Vector3(...offset)),
  target: SERVER_FOCUS.clone().add(new Vector3(...look)),
});

/** Accueil: a close, slanted look along the drive bays, where the LEDs blur into light. */
export function createAccueil(): SceneModule {
  return {
    id: 'accueil', group: new Group(),
    key: (_side, tier) => (tier === 'low' ? key([-0.9, 0.2, 1.6], [0.3, 0.05, 0]) : key([-1.35, 0.25, 1.1], [0.6, 0.05, 0])),
    update() {},
  };
}

type Kind = 'act' | 'flt' | 'power' | 'uid' | 'health' | 'nic' | 'temp' | 'psu' | 'sw' | 'tor';
interface Led { kind: Kind; server: number; seed: number }

const C = {
  green: new Color(0x38ff8a), blue: new Color(0x3f9dff), amber: new Color(0xffa12e),
  cyan: new Color(0x3fe0ff), off: new Color(0x000000),
};

/** Deterministic noise in 0..1. */
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The colour (times its brightness) of an LED at a given time, like a real busy server. */
function ledColor(led: Led, time: number, out: Color): Color {
  const { kind, server, seed } = led;
  switch (kind) {
    case 'act': { // disk activity: calm, a change every second or so, never a strobe
      const on = hash(seed + 7, Math.floor(time * (0.6 + seed * 0.8) + seed * 5)) < 0.55;
      return out.copy(server % 3 === 1 ? C.blue : C.green).multiplyScalar(on ? 1.3 : 0.15);
    }
    case 'flt': { // status: a quiet blue, one drive rebuilding (amber, slow pulse)
      if (server === 0 && seed > 0.9) return out.copy(C.amber).multiplyScalar(0.5 + 0.8 * (0.5 + 0.5 * Math.sin(time * 1.3)));
      return out.copy(C.blue).multiplyScalar(0.35);
    }
    case 'power': return out.copy(C.green).multiplyScalar(0.9);
    case 'uid': return out.copy(C.blue).multiplyScalar(server === 0 ? 0.3 + 0.9 * (0.5 + 0.5 * Math.sin(time * 0.9)) : 0.06);
    case 'nic': return out.copy(C.green).multiplyScalar(hash(seed, Math.floor(time * 1.5)) < 0.6 ? 1.1 : 0.2);
    case 'health': return out.copy(server === 6 ? C.amber : C.green).multiplyScalar(0.8);
    case 'sw': { // switch ports: link on the cabled ones, calm activity
      if (seed < 0.35) return out.setRGB(0, 0, 0);
      return out.copy(hash(seed, Math.floor(time * (0.8 + seed))) < 0.3 ? C.amber : C.green).multiplyScalar(0.8);
    }
    default: return out.copy(C.green).multiplyScalar(0.7);
  }
}

export function glowTexture(): DataTexture {
  const n = 64; const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
    const a = Math.max(0, 1 - d) ** 2.2;
    data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
  }
  const t = new DataTexture(data, n, n, RGBAFormat); t.needsUpdate = true;
  return t;
}

export function createServer(tier: QualityTier = 'high'): SceneModule {
  const group = new Group();
  group.position.copy(SERVER_CENTER);
  const room = new Group();
  room.scale.setScalar(SERVER_SCALE);
  group.add(room);

  // Cold light from the ceiling, and a cyan glow from the aisle behind the camera.
  const top = new DirectionalLight(0xbfe6ff, 1.4); top.position.set(-2, 8, 6); group.add(top); top.target.position.set(0, 0, 0); group.add(top.target);
  const aisle = new PointLight(0x3fe0ff, 2.5, 14, 1.6); aisle.position.set(3.5, 2.5, 4); group.add(aisle);
  // The cold light of the aisle, high above it: pools on the floor tiles, sheen on the cabinet doors.
  const ceiling = new PointLight(0xd8ecff, 4, 40, 1.4); ceiling.position.set(-4, 16, 9); group.add(ceiling);

  let hall: Hall | null = null; // built with the model: its textures need a page (not there in unit tests)

  const leds: Led[] = [];
  let lights: InstancedMesh | null = null;
  let halos: InstancedMesh | null = null;
  const color = new Color();

  const module: SceneModule = {
    id: 'experience', group,
    visibleAt: (p) => p < 1.7, // the home looks at this server too
    key: (_side, t) => (t === 'low' ? key([0, 0.25, 6.4], [0, 0.05, 0]) : key([0, 0.3, 5.1], [0, 0.04, 0])),

    attachModel(gltf: GLTF) {
      const positions: Vector3[] = [];
      const slots = SLOTS.slice(0, QUALITY[tier].servers);
      slots.forEach(([x, y], s) => {
        const copy = s === 0 ? gltf.scene : gltf.scene.clone(true);
        // Servers stacked in a rack reuse its posts, top of rack and cable managers: drop theirs.
        const ownRack = s === 0 || (x !== 0 && y === 0);
        if (!ownRack) {
          for (const part of ['rack', 'top_of_rack']) copy.getObjectByName(part)?.removeFromParent();
          copy.traverse((o) => { if (/^led_(sw|tor)_/.test(o.name)) o.name = ''; });
        }
        if (s > 0) copy.getObjectByName('manager')?.removeFromParent(); // only the hero's rack has them
        copy.position.set(x, y, 0);
        room.add(copy);
        room.updateWorldMatrix(true, true);
        if (ownRack) cabling(copy, room, tier, s === 0);
        copy.traverse((o: Object3D) => {
          const m = /^led_(act|flt|power|uid|health|nic|temp|psu|sw|tor)/.exec(o.name);
          if (!m) return;
          leds.push({ kind: m[1] as Kind, server: s, seed: hash(leds.length, s) });
          positions.push(room.worldToLocal(o.getWorldPosition(new Vector3())));
        });
      });

      unitNumbers(room);
      hall = serverHall(tier, glowTexture());
      room.add(hall.group);
      const n = leds.length;
      const dot = new MeshBasicMaterial({ toneMapped: false });
      lights = new InstancedMesh(new PlaneGeometry(0.0032, 0.0022), dot, n);
      halos = new InstancedMesh(new PlaneGeometry(0.016, 0.016), new MeshBasicMaterial({
        map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.35,
      }), n);
      const o = new Object3D();
      positions.forEach((p, i) => {
        o.position.copy(p).add(new Vector3(0, 0, 0.0006)); o.updateMatrix(); lights!.setMatrixAt(i, o.matrix);
        o.position.z += 0.001; o.updateMatrix(); halos!.setMatrixAt(i, o.matrix);
      });
      for (const mesh of [lights, halos]) {
        mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
        mesh.instanceColor.setUsage(DynamicDrawUsage);
        mesh.frustumCulled = false;
        room.add(mesh);
      }
      module.update(0, 0, true, new Vector3());
    },

    update(time, _dt, active) {
      if (!active) return;
      hall?.update(time);
      if (!lights || !halos) return;
      for (let i = 0; i < leds.length; i++) {
        ledColor(leds[i], time, color);
        lights.setColorAt(i, color);
        halos.setColorAt(i, color.multiplyScalar(0.5));
      }
      lights.instanceColor!.needsUpdate = true;
      halos.instanceColor!.needsUpdate = true;
    },
  };
  return module;
}
