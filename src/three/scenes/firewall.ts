// Sécurité réseau: a 1U firewall appliance in its rack (public/models/firewall.glb), and above
// it a hologram that sorts the incoming requests: they come down into a decision point, then go
// into the « accepté » lane (towards the network, behind the rack) or the « refusé » lane, where
// they stop and fade. The camera later flies into the « accepté » lane.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DirectionalLight, DoubleSide,
  DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, LineBasicMaterial,
  LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, ShaderMaterial,
  SRGBColorSpace, TubeGeometry, Vector3,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { progressFor } from '../../scripts/scroll/progress';
import { SCENE_CENTERS } from '../layout';
import type { CameraKey, QualityTier, SceneModule } from '../types';
import { glowTexture } from './server';

export const FIREWALL_SCALE = 10;
export const FIREWALL_CENTER = SCENE_CENTERS.firewall.clone();
const at = (x: number, y: number, z: number) => FIREWALL_CENTER.clone().add(new Vector3(x, y, z));

/** Radius of the hologram's lanes (world units). */
export const LANE_RADIUS = 0.32;
/** The decision point, where each request goes one way or the other. */
const SPLIT = at(0, 2.55, 0.4);
/** Where the lanes open on the hologram. */
export const ACCEPT_ENTRY = at(-1.1, 2.05, 0.4);
export const REFUSE_ENTRY = at(1.1, 2.05, 0.4);

/** Requests come down from above, into the decision point. */
const inbound = new CatmullRomCurve3([at(0, 6.2, 3.2), at(0, 4.4, 1.0), at(0, 3.3, 0.45), SPLIT]);
/** « accepté »: through the rack and far behind it, to the network. */
export const acceptLane = new CatmullRomCurve3([
  SPLIT, ACCEPT_ENTRY, at(-1.1, 2.05, -1.6), at(-1.3, 2.0, -6), at(-4, 1.6, -14), at(-14, 0.8, -28), at(-30, 0.4, -46),
], false, 'centripetal');
/** « refusé »: a short dead end. */
const refuseLane = new CatmullRomCurve3([SPLIT, REFUSE_ENTRY, at(1.1, 2.05, -1.2), at(1.15, 2.0, -2.6)], false, 'centripetal');

/** The fraction of `curve` closest to `point`. */
function fractionAt(curve: CatmullRomCurve3, point: Vector3): number {
  let best = 0; let bestD = Infinity;
  for (let i = 0; i <= 2000; i++) {
    const d = curve.getPointAt(i / 2000).distanceToSquared(point);
    if (d < bestD) { bestD = d; best = i / 2000; }
  }
  return best;
}

/** The part of the « accepté » lane where its packets are still drawn (world units from the split). */
const ACCEPT_SHOWN = 16;

const COL = {
  request: new Color(0.55, 0.75, 0.85).multiplyScalar(0.7),
  accept: new Color(0x9fbba6).multiplyScalar(1.1),
  refuse: new Color(0xd0675d),
  frame: new Color(0x6f8f96),
};

/** Texture of a short label, drawn in the page's own font. */
function label(text: string, color: string): Mesh | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
  g.font = `500 64px ${family}`;
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 64);
  const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
  return new Mesh(new PlaneGeometry(1.6, 0.4), new MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.85,
  }));
}

/** A lane of light: a glass tube with faint rings and lines, brighter at its edges. */
function lane(curve: CatmullRomCurve3, color: Color, from: number, segments: number): Mesh {
  const part = new CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => curve.getPointAt(from + (1 - from) * i / 39)), false, 'centripetal');
  return new Mesh(new TubeGeometry(part, segments, LANE_RADIUS, 20, false), new ShaderMaterial({
    uniforms: { uColor: { value: color }, uTime: { value: 0 }, uLength: { value: part.getLength() } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDist;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
        vDist = length(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uTime, uLength;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDist;
      void main() {
        float along = vUv.x * uLength;
        float edge = pow(1.0 - abs(dot(normalize(vN), vV)), 2.0);
        float rings = smoothstep(0.92, 1.0, fract(along * 1.2 - uTime * 0.35)) * 0.5;
        float lines = pow(abs(sin(vUv.y * 3.14159 * 8.0)), 40.0) * 0.4;
        float fade = 1.0 - smoothstep(0.75, 1.0, vUv.x);
        // Soft: from inside, the walls fill the view, so they stay faint.
        // Far parts of the lane, seen through its near walls, add up: they fade with distance.
        float near = 0.25 + 0.75 * exp(-vDist * 0.12);
        gl_FragColor = vec4(uColor * (0.015 + edge * 0.06 + rings * 0.1 + lines * 0.05) * fade * near, 1.0);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false,
  }));
}

/** Outline of a rectangle in the plane z = const (local), as line segments. */
function rect(cx: number, cy: number, w: number, h: number, z: number, out: number[]) {
  const x0 = cx - w / 2; const x1 = cx + w / 2; const y0 = cy - h / 2; const y1 = cy + h / 2;
  out.push(x0, y0, z, x1, y0, z, x1, y0, z, x1, y1, z, x1, y1, z, x0, y1, z, x0, y1, z, x0, y0, z);
}

type LedKind = 'link' | 'act' | 'sys' | 'alarm' | 'ha' | 'power' | 'sfp';
const LED = { green: new Color(0x38ff8a), amber: new Color(0xffa12e), blue: new Color(0x3f9dff) };
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

function ledColor(kind: LedKind, seed: number, plugged: boolean, time: number, out: Color): Color {
  switch (kind) {
    case 'link': return plugged ? out.copy(LED.green).multiplyScalar(0.9) : out.setRGB(0, 0, 0);
    case 'act': {
      if (!plugged) return out.setRGB(0, 0, 0);
      const on = hash(Math.floor(time * (0.7 + seed)), seed * 31) > 0.45; // calm, about once a second
      return out.copy(LED.amber).multiplyScalar(on ? 1.1 : 0.12);
    }
    case 'sys': return out.copy(LED.green).multiplyScalar(0.8);
    case 'ha': return out.copy(LED.green).multiplyScalar(0.35 + 0.25 * Math.sin(time * 0.8));
    case 'alarm': return out.setRGB(0, 0, 0);
    case 'power': return out.copy(LED.blue).multiplyScalar(0.9);
    case 'sfp': return seed < 0.5 ? out.copy(LED.green).multiplyScalar(0.8) : out.setRGB(0, 0, 0);
  }
}

interface Packet { s: number; speed: number; accepted: boolean }

export function createFirewall(tier: QualityTier = 'high'): SceneModule {
  const group = new Group();
  group.position.copy(FIREWALL_CENTER);
  const room = new Group();
  room.scale.setScalar(FIREWALL_SCALE);
  group.add(room);

  // Light: cold from above, a little of the hologram's colour on the rack.
  const top = new DirectionalLight(0xbfe6ff, 1.2); top.position.set(-2, 8, 6); group.add(top, top.target);
  const holo = new PointLight(0x9fbba6, 1.6, 9, 1.6); holo.position.set(0, 2.6, 1.2); group.add(holo);

  // The hologram: a faint panel with its frame, the two lane openings and the decision point.
  const toLocal = (v: Vector3) => v.clone().sub(FIREWALL_CENTER);
  const s = toLocal(SPLIT); const a = toLocal(ACCEPT_ENTRY); const r = toLocal(REFUSE_ENTRY);
  const board = new Group();
  group.add(board);
  const panel = new Mesh(new PlaneGeometry(4.0, 2.6), new ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec2 vUv;
      void main() {
        float scan = 0.6 + 0.4 * sin(vUv.y * 180.0 - uTime * 1.5);
        float grid = max(pow(abs(sin(vUv.x * 3.14159 * 20.0)), 60.0), pow(abs(sin(vUv.y * 3.14159 * 13.0)), 60.0));
        float vignette = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
        gl_FragColor = vec4(vec3(0.25, 0.42, 0.45) * (0.05 * scan + grid * 0.06) * vignette, 1.0);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false,
  }));
  panel.position.set(0, 2.65, 0.38);
  board.add(panel);
  const frame: number[] = [];
  rect(0, 2.65, 4.0, 2.6, 0.4, frame);
  const frameLines = new LineSegments(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(frame, 3)),
    new LineBasicMaterial({ color: COL.frame.clone().multiplyScalar(0.6), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  board.add(frameLines);
  for (const [p, col] of [[a, COL.accept], [r, COL.refuse]] as const) {
    const o: number[] = [];
    rect(p.x, p.y, LANE_RADIUS * 2.4, LANE_RADIUS * 2.4, 0.41, o);
    board.add(new LineSegments(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(o, 3)),
      new LineBasicMaterial({ color: col.clone().multiplyScalar(0.8), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false })));
  }
  const node = new Mesh(new PlaneGeometry(0.16, 0.16), new MeshBasicMaterial({ color: COL.request, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.7 }));
  node.position.set(s.x, s.y, 0.42); node.rotation.z = Math.PI / 4;
  board.add(node);
  for (const [text, color, x, y] of [['accepté', '#9fbba6', a.x, a.y + 0.62], ['refusé', '#d0675d', r.x, r.y + 0.62], ['requêtes', '#8fb3bd', 0.95, 3.6]] as const) {
    const l = label(text, color);
    if (l) { l.position.set(x, y, 0.42); l.scale.setScalar(0.9); board.add(l); }
  }

  // The lanes, drawn in the world (they reach far behind the rack).
  // They start just behind the hologram's openings; in front of it, requests travel on its surface.
  const acceptMesh = lane(acceptLane, COL.accept, fractionAt(acceptLane, ACCEPT_ENTRY) + 0.002, tier === 'high' ? 600 : 300);
  const refuseMesh = lane(refuseLane, COL.refuse, fractionAt(refuseLane, REFUSE_ENTRY) + 0.02, 60);
  for (const m of [acceptMesh, refuseMesh]) { m.position.sub(FIREWALL_CENTER); m.frustumCulled = false; group.add(m); }

  // The requests: small cubes of light, about two in three accepted.
  const count = tier === 'high' ? 36 : 22;
  const packets: Packet[] = Array.from({ length: count }, (_, i) => ({
    s: i / count, speed: 0.9 + hash(i, 3) * 0.3, accepted: hash(i, 7) > 0.33,
  }));
  const cubes = new InstancedMesh(new PlaneGeometry(0.1, 0.1), new MeshBasicMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide,
  }), count);
  cubes.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
  cubes.instanceColor.setUsage(DynamicDrawUsage);
  cubes.frustumCulled = false;
  group.add(cubes);
  const inLen = inbound.getLength(); const okLen = ACCEPT_SHOWN; const noLen = refuseLane.getLength();
  const okU = ACCEPT_SHOWN / acceptLane.getLength();

  const leds: { kind: LedKind; seed: number; plugged: boolean }[] = [];
  let lights: InstancedMesh | null = null;
  let halos: InstancedMesh | null = null;
  const o = new Object3D(); const p = new Vector3(); const color = new Color();

  const module: SceneModule = {
    id: 'securite', group,
    key: (_side, t): CameraKey => ({ position: at(0, 1.9, t === 'low' ? 10.5 : 7.8), target: at(0, 1.6, 0) }),
    visibleAt: (prog) => prog > progressFor(2, CUT_PROGRESS) - 0.004 && prog < 3.97,

    attachModel(gltf: GLTF) {
      room.add(gltf.scene);
      room.updateWorldMatrix(true, true);
      const positions: Vector3[] = [];
      const plugged = new Set<number>();
      gltf.scene.traverse((ob: Object3D) => {
        const port = /^anchor_port_(\d)$/.exec(ob.name);
        if (port) plugged.add(Number(port[1]));
      });
      // Patch cables from the plugged ports, curving down and out of sight.
      gltf.scene.traverse((ob: Object3D) => {
        const port = /^anchor_port_(\d)$/.exec(ob.name);
        if (!port) return;
        const start = room.worldToLocal(ob.getWorldPosition(new Vector3()));
        const curve = new CatmullRomCurve3([
          start, start.clone().add(new Vector3(0, -0.004, 0.03)), start.clone().add(new Vector3(start.x * -0.15, -0.06, 0.07)),
          start.clone().add(new Vector3(start.x * -0.3, -0.25, 0.06)), start.clone().add(new Vector3(start.x * -0.4, -0.6, -0.02)),
        ]);
        const wan = port[1] === '0';
        room.add(new Mesh(new TubeGeometry(curve, 40, 0.0028, 8, false),
          new MeshStandardMaterial({ color: wan ? 0xc9a227 : 0x2e5e8c, roughness: 0.55 })));
      });
      gltf.scene.traverse((ob: Object3D) => {
        const m = /^led_(link|act|sys|alarm|ha|power|sfp)(?:_(\d+))?$/.exec(ob.name);
        if (!m) return;
        const index = m[2] === undefined ? -1 : Number(m[2]);
        leds.push({ kind: m[1] as LedKind, seed: hash(leds.length, 5) + (m[1] === 'sfp' && index === 0 ? -1 : 0), plugged: plugged.has(index) });
        positions.push(room.worldToLocal(ob.getWorldPosition(new Vector3())));
      });
      const n = leds.length;
      lights = new InstancedMesh(new PlaneGeometry(0.0028, 0.002), new MeshBasicMaterial({ toneMapped: false }), n);
      halos = new InstancedMesh(new PlaneGeometry(0.014, 0.014), new MeshBasicMaterial({
        map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.3,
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

    update(time, dt, active) {
      if (!active) return;
      (panel.material as ShaderMaterial).uniforms.uTime.value = time;
      for (const m of [acceptMesh, refuseMesh]) (m.material as ShaderMaterial).uniforms.uTime.value = time;
      node.material.opacity = 0.5 + 0.2 * Math.sin(time * 2.0);
      packets.forEach((pk, i) => {
        const total = inLen + (pk.accepted ? okLen : noLen);
        pk.s += (dt * pk.speed) / total;
        if (pk.s >= 1) { pk.s -= 1; pk.accepted = hash(i, Math.floor(time)) > 0.33; }
        const d = pk.s * total;
        let fade = 1;
        if (d < inLen) {
          inbound.getPointAt(d / inLen, p);
          color.copy(COL.request);
          fade = Math.min(1, d / 1.2);
        } else if (pk.accepted) {
          const u = ((d - inLen) / okLen) * okU;
          acceptLane.getPointAt(u, p);
          color.copy(COL.accept);
          fade = 1 - Math.max(0, (d - inLen - okLen * 0.6) / (okLen * 0.4));
        } else {
          const u = (d - inLen) / noLen;
          refuseLane.getPointAt(u, p);
          color.copy(COL.refuse);
          fade = 1 - Math.max(0, (u - 0.55) / 0.45);
        }
        o.position.copy(p).sub(FIREWALL_CENTER);
        o.rotation.set(0, 0, Math.PI / 4);
        o.scale.setScalar(0.6 + 0.4 * fade);
        o.updateMatrix();
        cubes.setMatrixAt(i, o.matrix);
        cubes.setColorAt(i, color.multiplyScalar(0.9 * fade));
      });
      cubes.instanceMatrix.needsUpdate = true;
      cubes.instanceColor!.needsUpdate = true;
      if (!lights || !halos) return;
      leds.forEach((l, i) => {
        ledColor(l.kind, l.seed, l.plugged, time, color);
        lights!.setColorAt(i, color);
        halos!.setColorAt(i, color.multiplyScalar(0.5));
      });
      lights.instanceColor!.needsUpdate = true;
      halos.instanceColor!.needsUpdate = true;
    },
  };
  return module;
}

/** When, in the Earth → firewall transition, the view cuts from France to the firewall. */
export const CUT_PROGRESS = 0.6;
