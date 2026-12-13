// Camera moves between two resting keys. Each writes the camera into `out` and returns the
// strength (0..1) of a dark veil over the scene (to hide a cut), 0 almost always.
import { CatmullRomCurve3, Vector3, type Curve } from 'three';
import type { Transition } from './route';
import { FIBER_ENTRY, FIBER_EXIT, fiberWarp } from './fiber';
import { EARTH_CENTER, EARTH_RADIUS, FRANCE_LAT_LON, FRANCE_SPIN, geoToWorld, SEA_POINT } from './scenes/earth';
import { ACCEPT_ENTRY, acceptLane, CUT_PROGRESS } from './scenes/firewall';
import { SERVER_FOCUS } from './scenes/server';
import { TOWER_AT } from './scenes/desk';
import { LAN_ENTRY, LAN_EXIT } from './lan';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Accueil → Akelion: the camera backs away from the LEDs to show the whole server. */
export function pullBack(focus: Vector3 = SERVER_FOCUS): Transition {
  const a = new Vector3(); const b = new Vector3();
  return (t, from, to, out) => {
    a.copy(from.position).sub(focus); b.copy(to.position).sub(focus);
    const d = a.length() + (b.length() - a.length()) * t;
    a.normalize().lerp(b.normalize(), t).normalize();
    out.position.copy(focus).addScaledVector(a, d);
    out.target.lerpVectors(from.target, to.target, t);
    return 0;
  };
}

/** Distance travelled inside the fibre (world units): half from the server, half to the sea. */
const TRAVEL = 70;

/** When each part of the trip to the Earth plays, as fractions of the transition. */
export const PHASES = { approach: [0, 0.2], tunnel: [0.2, 0.5], water: [0.5, 0.68], rise: [0.68, 1] } as const;

/**
 * Akelion → Formation: into the patch cable, along the fibre across the world, out of the
 * submarine cable on the seabed, up through the sea, then away until the whole Earth shows.
 */
export function fiberToEarth(curve: Curve<Vector3>, radius: number): Transition {
  const [, A0] = PHASES.approach; const [, T0] = PHASES.tunnel;
  const strict = (t: number) => smooth(A0 - 0.12, A0, t) * (1 - smooth(T0, T0 + 0.18, t));
  return Object.assign(fiberMove(curve, radius), { strict });
}

function fiberMove(curve: Curve<Vector3>, radius: number): Transition {
  const start = curve.getPointAt(FIBER_ENTRY); const along = curve.getTangentAt(FIBER_ENTRY);
  // The approach rises in front of the rack, then glides along the fibre's own axis into it.
  const onAxis = start.clone().addScaledVector(along, -3);
  let rise: CatmullRomCurve3 | null = null; let riseFrom = NaN;
  const look = new Vector3(); const keyLook = new Vector3();
  const end = curve.getPointAt(FIBER_EXIT);
  // Under the water: the camera looks up inside the cable, the cable dissolves, and it rises straight up.
  const up = end.clone().sub(EARTH_CENTER).normalize();
  const ahead = SEA_POINT.clone().add(new Vector3(0, 0, -14));
  const surfaceFrom = end.clone().addScaledVector(up, -(end.distanceTo(EARTH_CENTER) - EARTH_RADIUS) - 0.25);
  const lookUp = new Vector3();
  const length = curve.getLength();
  // Ahead, along the cable on the seabed, kept level.
  const forward = curve.getTangentAt(FIBER_EXIT).clone();
  forward.addScaledVector(up, -forward.dot(up)).normalize();
  const dir0 = surfaceFrom.clone().sub(EARTH_CENTER).normalize();
  const a0 = surfaceFrom.distanceTo(EARTH_CENTER) - EARTH_RADIUS;
  const dir = new Vector3(); const dir1 = new Vector3(); const tmp = new Vector3();
  return (t, from, to, out) => {
    const [, A] = PHASES.approach; const [, T] = PHASES.tunnel; const [, W] = PHASES.water;
    if (t <= A) {
      const s = smooth(0, A, t);
      const key = from.position.x + from.position.y * 7 + from.position.z * 13;
      if (!rise || riseFrom !== key) {
        riseFrom = key;
        rise = new CatmullRomCurve3([from.position.clone(), from.position.clone().lerp(onAxis, 0.5).add(new Vector3(0, 0.6, 0.8)), onAxis, start], false, 'centripetal');
      }
      rise.getPointAt(s, out.position);
      // The view turns from the server to the fibre's axis (both face north: it barely turns).
      keyLook.copy(from.target).sub(from.position).normalize();
      look.copy(keyLook).lerp(along, smooth(0, 0.8, s)).normalize();
      const reach = from.target.distanceTo(from.position) * (1 - s) + radius * 4 * s;
      out.target.copy(out.position).addScaledVector(look, reach);
    } else if (t <= T) {
      // Only the two straight runs at the ends of the fibre are travelled, slowly: the stretch across
      // the world is cut out. Both runs head the same way, so the cut, mid-way, is invisible.
      const x = fiberWarp(smooth(A, T, t)) * TRAVEL;
      const u = x <= TRAVEL / 2 ? FIBER_ENTRY + x / length : FIBER_EXIT - (TRAVEL - x) / length;
      out.position.copy(curve.getPointAt(u));
      out.target.copy(out.position).addScaledVector(curve.getTangentAt(u, tmp), radius * 4);
    } else if (t <= W) {
      const s = smooth(T, W, t);
      // The camera rises straight up out of the cable and through the water, still looking ahead.
      out.position.lerpVectors(end, surfaceFrom, s * s * (3 - 2 * s));
      lookUp.copy(out.position).addScaledVector(forward, radius * 4);
      out.target.lerpVectors(lookUp, ahead, smooth(0.55, 1, s));
    } else {
      const s = (t - W) / (1 - W);
      // Altitude grows exponentially (a steady feeling of acceleration), from under the surface to the key.
      dir1.copy(to.position).sub(EARTH_CENTER);
      const a1 = dir1.length() - EARTH_RADIUS; dir1.normalize();
      const k = Math.log((a1 + 1) / 0.5);
      const f = (Math.exp(k * s) - 1) / (Math.exp(k) - 1);
      const alt = a0 + (a1 - a0) * f;
      dir.copy(dir0).lerp(dir1, smooth(0.05, 1, s)).normalize();
      out.position.copy(EARTH_CENTER).addScaledVector(dir, EARTH_RADIUS + alt);
      out.target.lerpVectors(ahead, to.target, smooth(0.12, 1, s));
    }
    return 0;
  };
}

/** When, in the Earth → firewall transition, the view cuts from the sky of France to the firewall room. */
export const CUT = CUT_PROGRESS;
/** Altitude above France when the veil is fully closed (world units). */
const FRANCE_LOW = 10;

/**
 * Formation → Sécurité réseau: the globe has turned France towards the camera; the camera dives
 * towards it, a dark veil closes over the sky of France, and opens again in the firewall room,
 * the camera gliding up to the rack.
 */
export function earthToFirewall(): Transition {
  const france = geoToWorld(...FRANCE_LAT_LON, 0, FRANCE_SPIN);
  const up = france.clone().sub(EARTH_CENTER).normalize();
  // Looking down at France, the screen's up turns to the north: France stays the right way up.
  const north = geoToWorld(FRANCE_LAT_LON[0] + 0.5, FRANCE_LAT_LON[1], 0, FRANCE_SPIN).sub(france).normalize();
  const screenUp = new Vector3();
  const dir = new Vector3(); const dir0 = new Vector3(); const start = new Vector3();
  return (t, from, to, out) => {
    if (t <= CUT) {
      const s = t / CUT;
      dir0.copy(from.position).sub(EARTH_CENTER);
      const a0 = dir0.length() - EARTH_RADIUS; dir0.normalize();
      // Steady in feel: the altitude shrinks geometrically, the direction swings over to France.
      const alt = a0 * Math.pow(FRANCE_LOW / a0, Math.pow(s, 1.6)); // slow at first, while the globe turns
      dir.copy(dir0).lerp(up, smooth(0, 0.85, s)).normalize();
      out.position.copy(EARTH_CENTER).addScaledVector(dir, EARTH_RADIUS + alt);
      out.target.lerpVectors(from.target, france, smooth(0, 0.6, s));
      out.up = screenUp.set(0, 1, 0).lerp(north, smooth(0, 0.7, s)).normalize();
      return smooth(CUT - 0.12, CUT, t);
    }
    const s = (t - CUT) / (1 - CUT);
    start.copy(to.position).add(new Vector3(0, 2.5, 14));
    const k = 1 - (1 - s) * (1 - s);
    out.position.lerpVectors(start, to.position, k);
    out.target.copy(to.target).add(new Vector3(0, 0.6 * (1 - k), 0));
    return 1 - smooth(CUT, CUT + 0.18, t);
  };
}

/** Sécurité réseau → Infrastructure: into the « accepté » lane, along it behind the rack, out into the network. */
export function firewallToNetwork(): Transition {
  const approach = ACCEPT_ENTRY.clone().add(new Vector3(0, 0, 2.4));
  const path = new CatmullRomCurve3([approach, ...acceptLane.points.slice(1)], false, 'centripetal');
  const ahead = new Vector3(); const p = new Vector3();
  const IN = 0.22; const OUT = 0.86;
  return (t, from, to, out) => {
    if (t <= IN) {
      const s = smooth(0, IN, t);
      out.position.lerpVectors(from.position, approach, s);
      out.target.lerpVectors(from.target, ACCEPT_ENTRY, s);
    } else if (t <= OUT) {
      const s = smooth(IN, OUT, t);
      const u = 0.5 * s + 0.5 * s * s * (3 - 2 * s); // gentle at the entrance, still moving at the exit
      path.getPointAt(u, out.position);
      path.getPointAt(Math.min(1, u + 0.03), ahead);
      if (u + 0.03 > 1) ahead.copy(out.position).addScaledVector(path.getTangentAt(1, p), 2);
      out.target.copy(ahead);
      if (t < IN + 0.04) out.target.lerpVectors(ACCEPT_ENTRY, ahead, smooth(IN, IN + 0.04, t));
    } else {
      const s = smooth(OUT, 1, t);
      path.getPointAt(1, p);
      out.position.lerpVectors(p, to.position, s);
      ahead.copy(p).addScaledVector(path.getTangentAt(1), 2);
      out.target.lerpVectors(ahead, to.target, s);
    }
    return 0;
  };
}

/** Network → workstation: the parts of the trip, as fractions of the transition. */
export const LAN_PHASES = { approach: [0, 0.22], tunnel: [0.22, 0.84], out: [0.84, 1] } as const;
/** Distance travelled inside the cable: its middle is cut, like the fibre's. */
const LAN_TRAVEL = 46;

/** Infrastructure → Postes: into the patch cable at the switch, along its twisted pairs, out at the workstation. */
export function networkToDesk(curve: Curve<Vector3>): Transition {
  const [, A0] = LAN_PHASES.approach; const [, T0] = LAN_PHASES.tunnel;
  const strict = (t: number) => smooth(A0 - 0.16, A0, t) * (1 - smooth(T0 - 0.05, T0, t));
  return Object.assign(lanMove(curve), { strict });
}

function lanMove(curve: Curve<Vector3>): Transition {
  const length = curve.getLength();
  const nearest = (p: Vector3) => {
    let best = 0; let bestD = Infinity;
    for (let i = 0; i <= 8000; i++) { const d = curve.getPointAt(i / 8000).distanceToSquared(p); if (d < bestD) { bestD = d; best = i / 8000; } }
    return best;
  };
  const U0 = nearest(LAN_ENTRY); const U1 = nearest(LAN_EXIT);
  const start = curve.getPointAt(U0); const along = curve.getTangentAt(U0);
  // The approach comes down from the view of the switch and glides along the cable's own axis into it.
  const onAxis = start.clone().addScaledVector(along, -3);
  let dive: CatmullRomCurve3 | null = null; let diveFrom = NaN;
  const look = new Vector3(); const keyLook = new Vector3();
  const end = curve.getPointAt(1);
  const endLook = end.clone().addScaledVector(curve.getTangentAt(1), 2);
  const front = TOWER_AT.clone().add(new Vector3(0.3, 2.2, 3.2));
  let exit: CatmullRomCurve3 | null = null; let exitTo = NaN;
  const tmp = new Vector3();
  return (t, from, to, out) => {
    const [, A] = LAN_PHASES.approach; const [, T] = LAN_PHASES.tunnel;
    if (t <= A) {
      const s = smooth(0, A, t);
      const key = from.position.x + from.position.y * 7 + from.position.z * 13;
      if (!dive || diveFrom !== key) {
        diveFrom = key;
        dive = new CatmullRomCurve3([from.position.clone(), onAxis.clone().addScaledVector(along, -2.5).add(new Vector3(0, 1.2, 0)), onAxis, start], false, 'centripetal');
      }
      dive.getPointAt(s, out.position);
      keyLook.copy(from.target).sub(from.position).normalize();
      look.copy(keyLook).lerp(along, smooth(0, 0.85, s)).normalize();
      const reach = from.target.distanceTo(from.position) * (1 - s) + 2 * s;
      out.target.copy(out.position).addScaledVector(look, reach);
    } else if (t <= T) {
      const travel = Math.min(LAN_TRAVEL, length * (U1 - U0));
      const x = smooth(A, T, t) * travel;
      const u = x <= travel / 2 ? U0 + x / length : U1 - (travel - x) / length;
      out.position.copy(curve.getPointAt(u));
      out.target.copy(out.position).addScaledVector(curve.getTangentAt(u, tmp), 2);
    } else {
      // At the port, a short dark veil: the camera reappears in front of the tower and rises to the desk.
      const s = smooth(T, 1, t);
      if (!exit || exitTo !== to.position.x + to.position.y * 7 + to.position.z * 13) {
        exitTo = to.position.x + to.position.y * 7 + to.position.z * 13;
        exit = new CatmullRomCurve3([front, front.clone().add(new Vector3(-1.5, 2.6, 4)), to.position.clone()], false, 'centripetal');
      }
      exit.getPointAt(s, out.position);
      out.target.lerpVectors(TOWER_AT.clone().add(new Vector3(0, 2, 0)), to.target, smooth(0.1, 0.8, s));
      return 1 - smooth(T, T + 0.06, t);
    }
    return t > T - 0.05 ? smooth(T - 0.05, T, t) : 0;
  };
}
