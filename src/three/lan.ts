// The network cable that carries the visitor from the switch to the workstation. Outside, a grey
// patch cable. Inside (drawn only once the camera is in), the jacket's inner wall and the four
// twisted pairs of copper wires, each in its colour, winding around the camera.
import {
  CatmullRomCurve3, Color, Curve, DoubleSide, Group, Mesh, MeshStandardMaterial, ShaderMaterial, TubeGeometry, Vector3,
} from 'three';
import { SCENE_CENTERS } from './layout';
import type { QualityTier } from './types';
import { DESK_PORT, FLOOR, NETWORK_CENTER, portPosition } from './scenes/network';
import { TOWER_PORT } from './scenes/desk';

/** Radius of the inside of the cable, as the camera sees it (world units). */
export const LAN_RADIUS = 0.5;

const n = (x: number, y: number, z: number) => NETWORK_CENTER.clone().add(new Vector3(x, y, z));
const port = portPosition(DESK_PORT).add(NETWORK_CENTER);
const DESK = SCENE_CENTERS.desk;

/** From the switch port, down the rack, along the floor and out of the room, to the workstation. */
export const lanToDesk = new CatmullRomCurve3([
  port,
  port.clone().add(new Vector3(0, -0.02, 0.6)),
  port.clone().add(new Vector3(0.2, -0.8, 1.4)),
  n(1.9, FLOOR + 0.25, 2.4),
  n(5, FLOOR + 0.2, 1.5),
  n(16, FLOOR + 0.5, -14),
  DESK.clone().add(new Vector3(-14, 0.15, 22)),
  DESK.clone().add(new Vector3(-7, 0.15, 6)),
  DESK.clone().add(new Vector3(-1, 0.15, -3.2)),
  TOWER_PORT.clone().setY(DESK.y + 0.15).add(new Vector3(0, 0, -1.6)),
  TOWER_PORT.clone().add(new Vector3(0, -0.6, -0.7)),
  TOWER_PORT.clone().add(new Vector3(0, 0, -0.25)),
  TOWER_PORT,
], false, 'centripetal');

/** The camera's background inside the cable: the jacket's grey, far away. */
export const LAN_FAR = new Color(0.006, 0.008, 0.009);
const FAR = `vec3(${LAN_FAR.r.toFixed(4)}, ${LAN_FAR.g.toFixed(4)}, ${LAN_FAR.b.toFixed(4)})`;

const SEGMENTS = 1600;

/** A wire of a pair: it winds around its partner, and the pair winds around the cable's axis. */
class Wire extends Curve<Vector3> {
  private readonly frames: ReturnType<Curve<Vector3>['computeFrenetFrames']>;
  constructor(private readonly base: CatmullRomCurve3, private readonly pair: number, private readonly side: number, private readonly length: number) {
    super();
    this.frames = base.computeFrenetFrames(SEGMENTS, false);
  }
  getPoint(t: number, out = new Vector3()) {
    const i = Math.min(SEGMENTS, Math.round(t * SEGMENTS));
    const along = t * this.length;
    const lay = this.pair * Math.PI / 2 + along * 0.18; // the pairs around the axis
    const twist = along * (3.6 + this.pair * 0.45) + this.side * Math.PI; // each pair, its own lay length
    const cx = Math.cos(lay) * 0.31 + Math.cos(lay + twist) * 0.05;
    const cy = Math.sin(lay) * 0.31 + Math.sin(lay + twist) * 0.05;
    this.base.getPointAt(t, out);
    return out.addScaledVector(this.frames.normals[i], cx).addScaledVector(this.frames.binormals[i], cy);
  }
  getPointAt(t: number, out = new Vector3()) { return this.getPoint(t, out); }
}

// T-568B: orange, green, blue, brown; each with its white-striped partner.
const PAIRS = [new Color(0xd9822b), new Color(0x3f9c5a), new Color(0x3d6fb3), new Color(0x7a5230)];

function wireMaterial(color: Color, striped: boolean, length: number) {
  return new ShaderMaterial({
    uniforms: { uColor: { value: color }, uStriped: { value: striped ? 1 : 0 }, uLength: { value: length }, uTime: { value: 0 }, uFade: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDist;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uStriped, uLength, uTime, uFade;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vDist;
      void main() {
        float along = vUv.x * uLength;
        vec3 base = uColor;
        if (uStriped > 0.5) base = mix(vec3(0.55, 0.56, 0.55), uColor, step(0.62, fract(along * 1.4)));
        float nv = max(dot(normalize(vN), normalize(vV)), 0.0);
        float lit = 0.18 + 0.82 * nv * nv;
        float spec = pow(nv, 40.0) * 0.18;
        // The signal: a faint glow sliding along the copper, calm.
        float signal = smoothstep(0.85, 1.0, sin(along * 0.9 - uTime * 3.0)) * 0.04;
        vec3 col = base * lit * 0.32 + spec * 0.3 + vec3(0.9, 0.95, 1.0) * signal;
        col = mix(col, ${FAR}, smoothstep(2.0, 26.0, vDist));
        gl_FragColor = vec4(col, uFade);
      }`,
    transparent: true, depthWrite: true, fog: false, toneMapped: false,
  });
}

const jacketShader = {
  vertexShader: /* glsl */`
    varying vec2 vUv; varying float vDist;
    void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: /* glsl */`
    uniform float uFade, uLength;
    varying vec2 vUv; varying float vDist;
    void main() {
      float along = vUv.x * uLength;
      // Grey PVC: fine lengthwise grain, and the faint ridges the pairs press into it.
      float grain = pow(abs(sin(vUv.y * 3.14159 * 60.0)), 8.0) * 0.012;
      float ridge = 0.5 + 0.5 * sin(vUv.y * 6.28318 * 4.0 + along * 0.18 * 4.0);
      vec3 col = vec3(0.010, 0.012, 0.013) * (0.7 + 0.3 * ridge) + grain * 0.3;
      col = mix(col, ${FAR}, smoothstep(2.0, 26.0, vDist));
      gl_FragColor = vec4(col, uFade);
    }`,
};

export interface Lan { group: Group; inside: number; update(time: number, camera: Vector3): void }

export function createLan(tier: QualityTier = 'high'): Lan {
  const group = new Group();
  const length = lanToDesk.getLength();
  const outside = new Mesh(new TubeGeometry(lanToDesk, 600, 0.03, 8, false), new MeshStandardMaterial({ color: 0x8d969a, roughness: 0.5 }));
  group.add(outside);

  const inner = new Group();
  inner.visible = false;
  group.add(inner);
  const jacketUniforms = { uFade: { value: 0 }, uLength: { value: length } };
  const jacket = new Mesh(new TubeGeometry(lanToDesk, SEGMENTS, LAN_RADIUS, 32, false),
    new ShaderMaterial({ ...jacketShader, uniforms: jacketUniforms, side: DoubleSide, transparent: true, depthWrite: true, fog: false, toneMapped: false }));
  jacket.frustumCulled = false;
  inner.add(jacket);
  const wires: ShaderMaterial[] = [];
  PAIRS.forEach((c, k) => {
    for (const side of [0, 1]) {
      const material = wireMaterial(c, side === 1, length);
      wires.push(material);
      const mesh = new Mesh(new TubeGeometry(new Wire(lanToDesk, k, side, length), Math.round(length * (tier === 'high' ? 24 : 12)), 0.045, tier === 'high' ? 12 : 8, false), material);
      mesh.frustumCulled = false;
      inner.add(mesh);
    }
  });

  const samples = Array.from({ length: 1500 }, (_, i) => lanToDesk.getPointAt(i / 1499));
  const lan: Lan = {
    group, inside: 0,
    update(time, camera) {
      let d = Infinity; let nearest = 0;
      samples.forEach((q, i) => { const e = q.distanceToSquared(camera); if (e < d) { d = e; nearest = i; } });
      d = Math.sqrt(d);
      let fade = Math.min(1, Math.max(0, (LAN_RADIUS * 0.98 - d) / (LAN_RADIUS * 0.12)));
      // Past the far end (the tower's port), the camera is out.
      if (nearest >= samples.length - 2) {
        const pastEnd = camera.clone().sub(samples[samples.length - 1]).dot(lanToDesk.getTangentAt(1));
        if (pastEnd > 0) fade = Math.min(fade, 1 - Math.min(1, pastEnd / 0.6));
      }
      inner.visible = fade > 0;
      outside.visible = fade < 1;
      jacketUniforms.uFade.value = fade;
      for (const w of wires) { w.uniforms.uFade.value = fade; w.uniforms.uTime.value = time; }
      lan.inside = fade;
    },
  };
  return lan;
}
