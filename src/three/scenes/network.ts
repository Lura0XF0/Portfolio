// Infrastructure: the internal network. A 48-port switch in a small two-post rack, and behind it
// three VLANs of two computers each, separated by glass partitions. The computers exchange
// packets through the switch; a packet for another VLAN stops at the switch and fades out.
// Models: public/models/network.glb (switch, rack, one tower copied six times).
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, DoubleSide, DynamicDrawUsage,
  EdgesGeometry, Group, InstancedBufferAttribute, InstancedMesh, LineBasicMaterial, LineSegments, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SCENE_CENTERS } from '../layout';
import type { CameraKey, QualityTier, SceneModule } from '../types';
import { glowTexture } from './server';

export const NETWORK_SCALE = 10;
export const NETWORK_CENTER = SCENE_CENTERS.network.clone();
const at = (x: number, y: number, z: number) => NETWORK_CENTER.clone().add(new Vector3(x, y, z));
/** The floor, under the rack (world units, relative to the centre). */
export const FLOOR = -2.7;

/** Where port `i` of the switch is, relative to the centre (same layout as network.py). */
export function portPosition(i: number): Vector3 {
  const g = Math.floor(i / 12); const c = Math.floor((i % 12) / 2); const bottom = i % 2 === 1;
  const x = -0.168 + g * 0.0885 + c * 0.0143;
  return new Vector3(x, bottom ? 0.0146 : 0.03, 0.006).multiplyScalar(NETWORK_SCALE);
}

export interface Vlan { id: number; color: Color; x: number; machines: number; ports: number[] }
/** Three zones behind the rack, left to right. */
export const VLANS: Vlan[] = [
  { id: 10, color: new Color(0x9fbba6), x: -8.6, machines: 2, ports: [0, 2] },
  { id: 20, color: new Color(0x7fa7c9), x: 0, machines: 2, ports: [14, 16] },
  { id: 30, color: new Color(0xc9a46f), x: 8.6, machines: 2, ports: [28, 30] },
];
/** The port whose cable leads to the workstation (the next scene). */
export const DESK_PORT = 41;
const TOWER_Z = -5.5; // the towers' fronts
const TOWER_DEPTH = 4.3;
const TOWER_GAP = 1.55;

interface Machine { vlan: Vlan; x: number; port: number; cable: CatmullRomCurve3; length: number; led: number }

/** A cable from a switch port, down the rack, under it, along the floor to the back of a tower. */
function cableTo(port: number, towerX: number): CatmullRomCurve3 {
  const p = portPosition(port);
  const backZ = TOWER_Z - TOWER_DEPTH - 0.25;
  // Along the floor in front of the towers (where the packets show), then along the tower's inner side.
  const side = towerX + (towerX > 0.5 ? -1.25 : 1.25);
  const y = FLOOR + 0.04;
  const rough = new CatmullRomCurve3([
    p, p.clone().add(new Vector3(0, -0.02, 0.35)), new Vector3(p.x * 1.02, p.y - 0.6, 0.75),
    new Vector3(p.x * 1.05, y, 1.2), new Vector3(p.x * 0.5 + side * 0.5, y, -1.6),
    new Vector3(side, y, TOWER_Z + 0.6), new Vector3(side, y, backZ + 0.4),
    new Vector3(towerX + 0.3, y, backZ), new Vector3(towerX + 0.3, FLOOR + 1.2, backZ + 0.15), new Vector3(towerX + 0.3, FLOOR + 1.6, backZ + 0.24),
  ], false, 'centripetal');
  // Resampled and kept above the floor (the spline would dip into it where the cable turns).
  const pts = rough.getSpacedPoints(160).map((v) => { v.y = Math.max(v.y, FLOOR + 0.035); return v.add(NETWORK_CENTER); });
  return new CatmullRomCurve3(pts, false, 'centripetal');
}

function label(text: string, color: string): Mesh | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  g.font = `500 60px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 64);
  const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(2.4, 0.6), new MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.6,
  }));
}

const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const LED = { green: new Color(0x38ff8a), amber: new Color(0xffa12e), white: new Color(0xd8f0ff) };
const BLOCKED = new Color(0xd0675d);

interface Packet { from: number; to: number; s: number; speed: number; wait: number }

export function createNetwork(tier: QualityTier = 'high'): SceneModule {
  const group = new Group();
  group.position.copy(NETWORK_CENTER);
  const room = new Group();
  room.scale.setScalar(NETWORK_SCALE);
  group.add(room);

  const key = new DirectionalLight(0xcfe8ff, 1.1); key.position.set(-6, 12, 10); group.add(key, key.target);
  const rim = new DirectionalLight(0x9fbba6, 0.5); rim.position.set(8, 6, -14); group.add(rim, rim.target);

  // Floor: dark, slightly glossy concrete.
  const floor = new Mesh(new PlaneGeometry(80, 60), new MeshStandardMaterial({ color: 0x1a1f20, roughness: 0.55, metalness: 0.15 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, -8);
  group.add(floor);

  // The zones: a faint tint on the floor, a light above, glass partitions between them, a label.
  const machines: Machine[] = [];
  const glass = new MeshStandardMaterial({
    color: 0x8fb3bd, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.06, depthWrite: false, side: DoubleSide,
  });
  VLANS.forEach((v, k) => {
    const tint = new Mesh(new PlaneGeometry(7.2, 9), new MeshBasicMaterial({ color: v.color.clone().multiplyScalar(0.05), transparent: true, blending: AdditiveBlending, depthWrite: false }));
    tint.rotation.x = -Math.PI / 2; tint.position.set(v.x, FLOOR + 0.01, TOWER_Z - 2.6);
    group.add(tint);
    const lamp = new PointLight(v.color, 2.2, 10, 1.6); lamp.position.set(v.x, FLOOR + 6, TOWER_Z - 1);
    group.add(lamp);
    const l = label(`VLAN ${v.id}`, `#${v.color.getHexString()}`);
    if (l) { l.position.set(v.x, FLOOR + 5.4, TOWER_Z - 2.2); group.add(l); }
    for (let m = 0; m < v.machines; m++) {
      const x = v.x + (m === 0 ? -TOWER_GAP : TOWER_GAP);
      const cable = cableTo(v.ports[m], x);
      machines.push({ vlan: v, x, port: v.ports[m], cable, length: cable.getLength(), led: 0 });
    }
    if (k < VLANS.length - 1) {
      const px = (v.x + VLANS[k + 1].x) / 2;
      const pane = new Mesh(new BoxGeometry(0.06, 5.2, 9.5), glass);
      pane.position.set(px, FLOOR + 2.6, TOWER_Z - 2.4);
      group.add(pane);
      const edges = new LineSegments(new EdgesGeometry(pane.geometry), new LineBasicMaterial({
        color: 0x6f8f96, transparent: true, opacity: 0.35, depthWrite: false }));
      edges.position.copy(pane.position);
      group.add(edges);
    }
  });
  for (const m of machines) {
    group.add(new Mesh(new TubeGeometry(m.cable, 140, 0.03, 8, false).translate(-NETWORK_CENTER.x, -NETWORK_CENTER.y, -NETWORK_CENTER.z),
      new MeshStandardMaterial({ color: m.vlan.color.clone().multiplyScalar(0.55), roughness: 0.5 })));
  }

  // Packets between the machines (a few at a time, calm).
  const count = tier === 'high' ? 22 : 12;
  const packets: Packet[] = Array.from({ length: count }, (_, i) => ({ from: 0, to: 1, s: 0, speed: 2.4, wait: i * 0.25 }));
  const pick = (pk: Packet, n: number) => {
    pk.from = Math.floor(hash(n, 1) * machines.length) % machines.length;
    pk.to = (pk.from + 1 + Math.floor(hash(n, 2) * (machines.length - 1))) % machines.length;
    // Most traffic stays inside a VLAN; now and then a machine tries another one and is refused.
    if (hash(n, 3) < 0.6) pk.to = machines.findIndex((m, j) => j !== pk.from && m.vlan === machines[pk.from].vlan);
    pk.s = 0; pk.speed = 2.2 + hash(n, 4) * 0.8;
  };
  let picks = 0;
  // Spread along their trips from the start, so the network is busy as soon as it shows.
  packets.forEach((pk, i) => { pick(pk, picks++); pk.wait = 0; pk.s = (i / count) * machines[pk.from].length * 1.6; });
  const dots = new InstancedMesh(new PlaneGeometry(0.6, 0.6), new MeshBasicMaterial({
    map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  }), count);
  dots.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
  dots.instanceColor.setUsage(DynamicDrawUsage);
  dots.frustumCulled = false;
  group.add(dots);

  const leds: { name: string; port: number; tower: number }[] = [];
  let lights: InstancedMesh | null = null;
  let halos: InstancedMesh | null = null;
  const o = new Object3D(); const p = new Vector3(); const color = new Color(); const cam = new Vector3();
  const portLed = new Map<number, number>(); // port -> activity (0..1)

  const module: SceneModule = {
    id: 'infra', group,
    key: (_side, t): CameraKey => ({ position: at(0, 3.4, t === 'low' ? 16 : 13), target: at(0, -0.4, -3) }),

    attachModel(gltf: GLTF) {
      const tower = gltf.scene.getObjectByName('tower');
      tower?.removeFromParent();
      room.add(gltf.scene);
      const positions: Vector3[] = [];
      room.updateWorldMatrix(true, true);
      gltf.scene.traverse((ob) => {
        const m = /^led_(port_(\d+)|sys|fan|psu)$/.exec(ob.name);
        if (!m) return;
        leds.push({ name: m[2] ? 'port' : m[1], port: m[2] ? Number(m[2]) : -1, tower: -1 });
        positions.push(group.worldToLocal(ob.getWorldPosition(new Vector3())));
      });
      if (tower) {
        tower.position.set(0, 0, 0);
        machines.forEach((m, i) => {
          const copy = tower.clone(true);
          copy.scale.setScalar(NETWORK_SCALE);
          copy.position.set(m.x, FLOOR, TOWER_Z);
          group.add(copy);
          copy.updateWorldMatrix(true, true);
          copy.traverse((ob) => {
            const l = /^led_tower_(power|disk)$/.exec(ob.name);
            if (!l) return;
            leds.push({ name: l[1], port: -1, tower: i });
            positions.push(group.worldToLocal(ob.getWorldPosition(new Vector3())));
          });
        });
      }
      const n = leds.length;
      lights = new InstancedMesh(new PlaneGeometry(0.028, 0.02), new MeshBasicMaterial({ toneMapped: false }), n);
      halos = new InstancedMesh(new PlaneGeometry(0.14, 0.14), new MeshBasicMaterial({
        map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.3,
      }), n);
      positions.forEach((q, i) => {
        o.position.copy(q).add(new Vector3(0, 0, 0.006)); o.updateMatrix(); lights!.setMatrixAt(i, o.matrix);
        o.position.z += 0.01; o.updateMatrix(); halos!.setMatrixAt(i, o.matrix);
      });
      for (const mesh of [lights, halos]) {
        mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
        mesh.instanceColor.setUsage(DynamicDrawUsage);
        mesh.frustumCulled = false;
        group.add(mesh);
      }
    },

    update(time, dt, active, camera) {
      if (!active) return;
      if (camera) cam.copy(camera);
      for (const [port, a] of portLed) portLed.set(port, Math.max(0, a - dt * 3));
      packets.forEach((pk, i) => {
        if (pk.wait > 0) { pk.wait -= dt; o.scale.setScalar(0); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); return; }
        const a = machines[pk.from]; const b = machines[pk.to];
        const allowed = a.vlan === b.vlan;
        const total = a.length + (allowed ? b.length : 1.2);
        pk.s += dt * pk.speed;
        let fade = 1;
        if (pk.s < a.length) {
          a.cable.getPointAt(1 - pk.s / a.length, p); // from the tower to the switch
          color.copy(a.vlan.color);
          if (pk.s > a.length - 0.4) portLed.set(a.port, 1);
        } else if (allowed) {
          const d = pk.s - a.length;
          b.cable.getPointAt(Math.min(1, d / b.length), p);
          color.copy(b.vlan.color);
          if (d < 0.4) portLed.set(b.port, 1);
        } else {
          // Refused: the packet stops at the switch and fades out, in red.
          const k = (pk.s - a.length) / 1.2;
          a.cable.getPointAt(0.002, p);
          color.copy(a.vlan.color).lerp(BLOCKED, Math.min(1, k * 3));
          fade = 1 - k;
        }
        if (pk.s >= total) { pick(pk, picks++); pk.wait = 0.4 + hash(picks, 9) * 1.6; }
        o.position.copy(p).sub(NETWORK_CENTER);
        o.lookAt(cam.x - NETWORK_CENTER.x, cam.y - NETWORK_CENTER.y, cam.z - NETWORK_CENTER.z);
        o.scale.setScalar(Math.max(0, fade));
        o.updateMatrix();
        dots.setMatrixAt(i, o.matrix);
        dots.setColorAt(i, color.multiplyScalar(2.2 * Math.max(0, fade)));
      });
      dots.instanceMatrix.needsUpdate = true;
      dots.instanceColor!.needsUpdate = true;
      if (!lights || !halos) return;
      const used = new Set([...machines.map((m) => m.port), DESK_PORT]);
      leds.forEach((l, i) => {
        if (l.name === 'port') {
          if (!used.has(l.port)) color.setRGB(0, 0, 0);
          else color.copy(LED.green).multiplyScalar(0.7).lerp(LED.amber, portLed.get(l.port) ?? 0);
        } else if (l.name === 'power') color.copy(LED.white).multiplyScalar(0.7);
        else if (l.name === 'disk') color.copy(LED.amber).multiplyScalar(hash(Math.floor(time * 0.9), l.tower) > 0.6 ? 0.9 : 0.05);
        else color.copy(LED.green).multiplyScalar(0.8);
        lights!.setColorAt(i, color);
        halos!.setColorAt(i, color.multiplyScalar(0.5));
      });
      lights.instanceColor!.needsUpdate = true;
      halos.instanceColor!.needsUpdate = true;
    },
  };
  return module;
}
