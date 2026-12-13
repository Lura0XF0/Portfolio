// The optical fibre that carries the visitor from the server room to the Pacific, off Hawaii.
// Outside, a yellow single-mode patch cable runs up the rack. Inside, a glass tunnel where pulses
// of light travel: it is drawn only once the camera has entered it. It ends inside the submarine
// cable lying on the seabed.
import {
  CatmullRomCurve3, Color, Curve, DoubleSide, Group, Mesh, MeshStandardMaterial, ShaderMaterial, TubeGeometry, Vector3,
} from 'three';
import { EARTH_CENTER, SEA_POINT } from './scenes/earth';
import { CABLE_START } from './scenes/server';
import { SEA_CABLE } from './scenes/undersea';

/** Radius of the tunnel the camera travels in (world units). */
export const FIBER_RADIUS = 0.5;

const sea = (x: number, z: number) => SEA_POINT.clone().add(new Vector3(x, SEA_CABLE.points[0].y, z));

/** The route of the fibre: up the rack, across the world, down to the seabed, along the cable. */
export const fiberToSea = new CatmullRomCurve3([
  CABLE_START,
  CABLE_START.clone().add(new Vector3(0, 1.6, 0)),
  CABLE_START.clone().add(new Vector3(0.05, 3.4, -0.4)),
  CABLE_START.clone().add(new Vector3(0.5, 4.7, -2.2)),
  CABLE_START.clone().add(new Vector3(1.8, 5.4, -5)),
  new Vector3(14, 9, -30),
  new Vector3(30, 14, -200),
  new Vector3(12, 4, -420),
  sea(0.9, 70).setY(SEA_POINT.y + 5),
  sea(0.75, 34),
  SEA_CABLE.getPoint(0.24).add(SEA_POINT),
  SEA_CABLE.points[2].clone().add(SEA_POINT),
  SEA_CABLE.getPoint(0.5).add(SEA_POINT),
  // The tunnel goes on beyond the exit, along the cable, so its end is never in sight.
  SEA_CABLE.getPoint(0.75).add(SEA_POINT),
  SEA_CABLE.getPoint(1).add(SEA_POINT),
], false, 'centripetal');

/** Where the camera leaves the tunnel (fraction of the fibre): on the seabed, in the middle of the sea scene. */
export const FIBER_EXIT = (() => {
  const exit = SEA_CABLE.getPoint(0.5).add(SEA_POINT);
  let best = 0; let bestD = Infinity;
  for (let i = 0; i <= 20000; i++) {
    const d = fiberToSea.getPointAt(i / 20000).distanceToSquared(exit);
    if (d < bestD) { bestD = d; best = i / 20000; }
  }
  return best;
})();

/**
 * The camera's (and the tunnel's) schedule along the fibre: slow near both ends, where there is
 * something to see, very fast across the world in between.
 */
export const fiberWarp = (s: number) => 0.12 * s + 0.88 * (0.5 - 0.5 * Math.cos(Math.PI * s));

/** The fibre re-timed by `fiberWarp`, so the tunnel has dense rings where the camera goes slowly. */
class Warped extends Curve<Vector3> {
  constructor(private readonly base: Curve<Vector3>) { super(); }
  getPoint(t: number, out = new Vector3()) { return this.base.getPointAt(fiberWarp(t), out); }
  getPointAt(t: number, out = new Vector3()) { return this.getPoint(t, out); }
  getTangentAt(t: number, out = new Vector3()) { return this.base.getTangentAt(fiberWarp(t), out); }
  getTangent(t: number, out = new Vector3()) { return this.getTangentAt(t, out); }
}

/** The visible cable: it comes from behind the rack, rises along its side, and leaves by the ceiling. */
const jacketCurve = new CatmullRomCurve3([
  CABLE_START.clone().add(new Vector3(0, -1.7, -2.5)),
  CABLE_START.clone().add(new Vector3(0, -1.2, -0.6)),
  ...fiberToSea.points.slice(0, 6),
], false, 'centripetal');

/** The glow at the far end of the tunnel; also the background while the camera is inside. */
export const TUNNEL_FAR = new Color(0.006, 0.026, 0.034);
const FAR = { r: TUNNEL_FAR.r.toFixed(4), g: TUNNEL_FAR.g.toFixed(4), b: TUNNEL_FAR.b.toFixed(4) };

const tunnelShader = {
  uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uLength: { value: 1 }, uCalm: { value: 1 }, uCore: { value: new Color(0x3fe0ff) } },
  vertexShader: /* glsl */`
    varying vec2 vUv; varying float vDist;
    void main() {
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform float uTime, uFade, uLength, uCalm; uniform vec3 uCore;
    varying vec2 vUv; varying float vDist;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    const vec3 TUNNEL_FAR = vec3(${FAR.r}, ${FAR.g}, ${FAR.b});
    void main() {
      float s = vUv.x;
      float along = (0.12 * s + 0.88 * (0.5 - 0.5 * cos(3.14159265 * s))) * uLength; // fiberWarp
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
      vec3 col = vec3(0.0015, 0.007, 0.01) + uCore * strands * 0.2 + hue * pulse * 0.32 * uCalm;
      // Far down the tunnel, the walls melt into a faint glow (the same colour as the background
      // in there), so there is never a black hole at the end of the view.
      col = mix(col, TUNNEL_FAR, smoothstep(3.0, 40.0, vDist));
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

  const uniforms = { ...tunnelShader.uniforms, uLength: { value: fiberToSea.getLength() } };
  const tunnel = new Mesh(
    new TubeGeometry(new Warped(fiberToSea), 1400, FIBER_RADIUS, 24, false),
    new ShaderMaterial({ ...tunnelShader, uniforms, side: DoubleSide, transparent: true, depthWrite: true, fog: false, toneMapped: false }),
  );
  tunnel.visible = false;
  tunnel.frustumCulled = false;
  group.add(tunnel);

  // Coarse samples of the curve, to tell whether the camera is inside.
  const warped = new Warped(fiberToSea);
  const samples = Array.from({ length: 1500 }, (_, i) => warped.getPoint(i / 1499));
  const last = new Vector3();
  let speed = 0;
  const exit = fiberToSea.getPointAt(FIBER_EXIT);
  const up = exit.clone().sub(EARTH_CENTER).normalize();
  const rise = new Vector3();

  const fiber: Fiber = {
    group, inside: 0,
    update(time, camera) {
      let d = Infinity; let nearest = 0;
      samples.forEach((p, i) => { const q = p.distanceToSquared(camera); if (q < d) { d = q; nearest = i; } });
      d = Math.sqrt(d);
      // Opaque as soon as the camera is in: the rooms around never show through the glass.
      let fade = Math.min(1, Math.max(0, (FIBER_RADIUS * 0.98 - d) / (FIBER_RADIUS * 0.12)));
      // At the exit, under the sea, the cable dissolves as the camera starts rising out of it.
      const h = rise.copy(camera).sub(exit).dot(up);
      if (h > 0.06 && fiberWarp(nearest / (samples.length - 1)) >= FIBER_EXIT - 0.0005) {
        fade = Math.min(fade, 1 - Math.min(1, (h - 0.06) / 0.4));
      }
      tunnel.visible = fade > 0;
      jacket.visible = fade < 1;
      uniforms.uFade.value = fade;
      uniforms.uTime.value = time;
      // Crossing the world very fast, the pulses would strobe: they fade with the camera's speed.
      speed += (camera.distanceTo(last) - speed) * 0.2; last.copy(camera);
      uniforms.uCalm.value = 1 / (1 + speed * 0.25);
      fiber.inside = fade;
    },
  };
  return fiber;
}
