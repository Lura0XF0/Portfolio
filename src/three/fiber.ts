// The optical fibre that carries the visitor from the server room to the Internet.
// Outside, a yellow single-mode patch cable runs up the rack. Inside, a glass tunnel where pulses
// of light travel: it is drawn only once the camera has entered it.
import {
  CatmullRomCurve3, DoubleSide, Color, Group, Mesh, MeshStandardMaterial, ShaderMaterial, TubeGeometry, Vector3,
} from 'three';
import { SCENE_CENTERS } from './layout';
import { CABLE_START } from './scenes/server';

/** Radius of the tunnel the camera travels in (world units). */
export const FIBER_RADIUS = 0.5;

const G = SCENE_CENTERS.globe;
/** The route of the fibre, from the rack to just in front of the Earth. */
export const fiberToInternet = new CatmullRomCurve3([
  CABLE_START,
  CABLE_START.clone().add(new Vector3(0, 1.6, 0)),
  CABLE_START.clone().add(new Vector3(0.05, 3.4, -0.4)),
  CABLE_START.clone().add(new Vector3(0.5, 4.7, -2.2)),
  CABLE_START.clone().add(new Vector3(1.8, 5.4, -5)),
  new Vector3(12, 7.5, -17),
  new Vector3(23, 8.8, -30),
  new Vector3(33, 10, -40),
  G.clone().add(new Vector3(4, 3, 13)),
], false, 'centripetal');

/** The visible cable: it comes from behind the rack, rises along its side, and leaves by the ceiling. */
const jacketCurve = new CatmullRomCurve3([
  CABLE_START.clone().add(new Vector3(0, -1.7, -2.5)),
  CABLE_START.clone().add(new Vector3(0, -1.2, -0.6)),
  ...fiberToInternet.points.slice(0, 6),
], false, 'centripetal');

const tunnelShader = {
  uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uLength: { value: 1 }, uCore: { value: new Color(0x3fe0ff) } },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform float uTime, uFade, uLength; uniform vec3 uCore;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      float along = vUv.x * uLength;
      float around = vUv.y;
      // Cladding: faint glass strands along the tunnel.
      float strands = pow(abs(sin(around * 3.14159 * 18.0)), 30.0) * 0.18;
      // Light pulses (the data): thin streaks in 14 lanes, travelling forward at different speeds.
      float lanes = 14.0;
      float lane = floor(around * lanes);
      float inLane = smoothstep(0.0, 0.25, fract(around * lanes)) * (1.0 - smoothstep(0.55, 0.8, fract(around * lanes)));
      float speed = 6.0 + hash(vec2(lane, 1.0)) * 4.0;
      float x = along * 0.35 - uTime * speed * 0.35 + hash(vec2(lane, 2.0)) * 20.0;
      float cell = floor(x);
      float f = fract(x);
      float bit = step(0.78, hash(vec2(cell, lane)));
      float pulse = bit * inLane * smoothstep(0.0, 0.04, f) * (1.0 - smoothstep(0.05, 0.3, f));
      vec3 hue = mix(uCore, vec3(0.75, 0.95, 1.0), hash(vec2(lane, 5.0)) * 0.6);
      vec3 col = vec3(0.0015, 0.007, 0.01) + uCore * strands * 0.2 + hue * pulse * 0.32;
      gl_FragColor = vec4(col, uFade);
    }`,
};

/** `inside` (0..1): how far the camera is into the tunnel; the rooms around are hidden at 1. */
export interface Fiber { group: Group; inside: number; update(time: number, camera: Vector3): void }

export function createFiber(): Fiber {
  const group = new Group();
  const jacket = new Mesh(
    new TubeGeometry(jacketCurve, 220, 0.03, 10, false),
    new MeshStandardMaterial({ color: 0xf1c232, roughness: 0.55, metalness: 0 }),
  );
  group.add(jacket);

  const uniforms = { ...tunnelShader.uniforms, uLength: { value: fiberToInternet.getLength() } };
  const tunnel = new Mesh(
    new TubeGeometry(fiberToInternet, 700, FIBER_RADIUS, 24, false),
    new ShaderMaterial({ ...tunnelShader, uniforms, side: DoubleSide, transparent: true, depthWrite: false, fog: false, toneMapped: false }),
  );
  tunnel.visible = false;
  tunnel.frustumCulled = false;
  group.add(tunnel);

  // Coarse samples of the curve, to tell whether the camera is inside.
  const samples = Array.from({ length: 600 }, (_, i) => fiberToInternet.getPointAt(i / 599));

  const fiber: Fiber = {
    group, inside: 0,
    update(time, camera) {
      let d = Infinity;
      for (const p of samples) d = Math.min(d, p.distanceToSquared(camera));
      d = Math.sqrt(d);
      const fade = Math.min(1, Math.max(0, (FIBER_RADIUS * 1.1 - d) / (FIBER_RADIUS * 0.4)));
      tunnel.visible = fade > 0;
      jacket.visible = fade < 1;
      uniforms.uFade.value = fade;
      uniforms.uTime.value = time;
      fiber.inside = fade;
    },
  };
  return fiber;
}
