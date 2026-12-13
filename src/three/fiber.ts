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

const above = (x: number, y: number, z: number) => CABLE_START.clone().add(new Vector3(x, y, z));
/** Height of the fibre's run above the rack, over the cable start (world units). */
const RUN = 3.58;

/**
 * The route of the fibre: up the cable manager, a gentle bend over the rack, then a long straight
 * run heading north (-z), where the camera goes in; across the world (never travelled: cut out of
 * the trip), down into the sea, and a long straight run on the seabed, also heading north, to the
 * exit. Both runs the camera travels are straight and parallel, so the cut between them is unseen.
 */
export const fiberToSea = new CatmullRomCurve3([
  CABLE_START,
  above(0, 1.6, 0),
  above(0, 2.9, -0.15),
  above(0, 3.45, -0.9),
  above(0, RUN, -2.2),
  above(0, RUN, -5),
  above(0, RUN, -30),
  above(0, RUN, -60), // collinear points: a spline is only straight between straight neighbours
  above(0, RUN, -90),
  new Vector3(25, 12, -200),
  new Vector3(14, 6, -300),
  sea(0, 160).setY(SEA_POINT.y + 1),
  sea(0, 100),
  sea(0, 60),
  SEA_CABLE.points[1].clone().add(SEA_POINT),
  SEA_CABLE.points[2].clone().add(SEA_POINT),
  SEA_CABLE.getPoint(0.5).add(SEA_POINT),
  // The tunnel goes on beyond the exit, along the cable, so its end is never in sight.
  SEA_CABLE.getPoint(0.75).add(SEA_POINT),
  SEA_CABLE.getPoint(1).add(SEA_POINT),
], false, 'centripetal');

const nearestU = (curve: Curve<Vector3>, p: Vector3) => {
  let best = 0; let bestD = Infinity;
  for (let i = 0; i <= 20000; i++) {
    const d = curve.getPointAt(i / 20000).distanceToSquared(p);
    if (d < bestD) { bestD = d; best = i / 20000; }
  }
  return best;
};

/** Where the camera goes into the fibre (fraction of it): above the rack, where the run is already straight. */
export const FIBER_ENTRY = nearestU(fiberToSea, above(0, RUN, -3.2));

/** Where the camera leaves the tunnel (fraction of the fibre): on the seabed, in the middle of the sea scene. */
export const FIBER_EXIT = nearestU(fiberToSea, SEA_CABLE.getPoint(0.5).add(SEA_POINT));

/**
 * The camera's (and the tunnel's) schedule along the fibre: slow near both ends, where there is
 * something to see, very fast across the world in between.
 */
export const fiberWarp = (s: number) => 0.12 * s + 0.88 * (0.5 - 0.5 * Math.cos(Math.PI * s));

/** The fibre re-timed by `fiberWarp`, so the tunnel has dense rings where the camera goes slowly. */
/** The tunnel goes on this far (world units) below the cable's start, so its open end is never in view. */
const PRE_LENGTH = 4;
/** The share of the tunnel mesh taken by that extension. */
const PRE = 0.004;

class Warped extends Curve<Vector3> {
  constructor(private readonly base: Curve<Vector3>) { super(); }
  getPoint(t: number, out = new Vector3()) { return this.base.getPointAt(fiberWarp(t), out); }
  getPointAt(t: number, out = new Vector3()) { return this.getPoint(t, out); }
  getTangentAt(t: number, out = new Vector3()) { return this.base.getTangentAt(fiberWarp(t), out); }
  getTangent(t: number, out = new Vector3()) { return this.getTangentAt(t, out); }
}

/** The tunnel mesh: a short straight extension below the start, then the warped fibre, in one piece. */
class TunnelPath extends Curve<Vector3> {
  constructor(private readonly fibre: Warped) { super(); }
  getPoint(t: number, out = new Vector3()) {
    if (t >= PRE) return this.fibre.getPoint((t - PRE) / (1 - PRE), out);
    const start = this.fibre.getPoint(0, out);
    return start.addScaledVector(this.fibre.getTangent(0), -PRE_LENGTH * (1 - t / PRE));
  }
  getPointAt(t: number, out = new Vector3()) { return this.getPoint(t, out); }
  getTangentAt(t: number, out = new Vector3()) { return this.fibre.getTangentAt(Math.max(0, (t - PRE) / (1 - PRE)), out); }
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
  uniforms: {
    uTime: { value: 0 }, uFade: { value: 0 }, uLength: { value: 1 }, uCalm: { value: 1 }, uCore: { value: new Color(0x3fe0ff) },
    uPre: { value: PRE },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv; varying float vDist;
    void main() {
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  // Inside the glass: a deep teal core lit from one side, fine cladding strands, the faint helix of
  // light bouncing off the walls, specks in the glass that glint slowly, and the data as soft
  // comets of light with long tails, gliding forward. Nothing blinks.
  fragmentShader: /* glsl */`
    uniform float uTime, uFade, uLength, uCalm, uPre; uniform vec3 uCore;
    varying vec2 vUv; varying float vDist;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    const vec3 TUNNEL_FAR = vec3(${FAR.r}, ${FAR.g}, ${FAR.b});
    const float TAU = 6.2831853;
    void main() {
      float s = (vUv.x - uPre) / (1.0 - uPre);
      float along = s < 0.0 ? s / uPre * ${PRE_LENGTH.toFixed(1)} : (0.12 * s + 0.88 * (0.5 - 0.5 * cos(3.14159265 * s))) * uLength; // fiberWarp
      float around = vUv.y;
      // The core: darker on one side, a soft teal sheen on the other, slowly turning along the way.
      float side = 0.5 + 0.5 * sin(around * TAU + along * 0.04);
      vec3 col = mix(vec3(0.0008, 0.004, 0.007), vec3(0.002, 0.012, 0.018), side);
      // Cladding strands: thin and soft, a few brighter ones.
      float k = fract(around * 28.0) - 0.5;
      float strand = exp(-k * k * 900.0) * (0.35 + 0.65 * hash(vec2(floor(around * 28.0), 3.0)));
      col += uCore * strand * 0.012;
      // Light bouncing inside the glass: two faint helices, crossing.
      float h1 = pow(0.5 + 0.5 * sin(around * TAU * 3.0 + along * 0.55), 24.0);
      float h2 = pow(0.5 + 0.5 * sin(around * TAU * 3.0 - along * 0.55 + 1.7), 24.0);
      col += uCore * (h1 + h2) * 0.010;
      // Specks in the glass: tiny, glinting slowly.
      vec2 g = vec2(along * 1.5, around * 60.0);
      vec2 gi = floor(g); vec2 gf = fract(g) - 0.5;
      float speck = step(0.93, hash(gi)) * exp(-dot(gf, gf) * 40.0);
      col += vec3(0.6, 0.9, 1.0) * speck * (0.5 + 0.5 * sin(uTime * 0.8 + hash(gi + 7.0) * TAU)) * 0.05;
      // The data: comets of light in 12 lanes, soft across, a bright head and a long tail behind.
      float lanes = 12.0;
      float lane = floor(around * lanes);
      float across = fract(around * lanes) - 0.5;
      float width = exp(-across * across * 30.0);
      float speed = 4.0 + hash(vec2(lane, 1.0)) * 3.0;
      float x = along * 0.12 - uTime * speed * 0.12 + hash(vec2(lane, 2.0)) * 20.0;
      float cell = floor(x); float f = fract(x);
      float bit = step(0.6, hash(vec2(cell, lane)));
      float comet = bit * width * (smoothstep(0.62, 0.6, f) * exp(-(0.6 - f) * 7.0) + exp(-pow((f - 0.6) * 40.0, 2.0)) * 0.6);
      vec3 hue = mix(uCore, vec3(0.8, 0.96, 1.0), hash(vec2(lane, 5.0)) * 0.5);
      col += hue * comet * 0.16 * uCalm;
      // Far down the tunnel, the walls melt into its glow, so there is never a black hole ahead.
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
    new TubeGeometry(new TunnelPath(new Warped(fiberToSea)), 1400, FIBER_RADIUS, 24, false),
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
