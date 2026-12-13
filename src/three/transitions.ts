// Camera moves between two resting keys. Each writes the camera into `out` and returns the
// strength (0..1) of the light flash over the screen.
import { Vector3, type Curve } from 'three';
import type { Transition } from './route';
import { SERVER_FOCUS } from './scenes/server';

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

/** Into the cable at its start, along it, and out at its end. */
export function intoFiber(curve: Curve<Vector3>, radius: number): Transition {
  const IN = 0.28; const OUT = 0.82;
  const start = curve.getPointAt(0); const startLook = start.clone().addScaledVector(curve.getTangentAt(0), radius * 4);
  const end = curve.getPointAt(1); const endLook = end.clone().addScaledVector(curve.getTangentAt(1), radius * 4);
  const look = new Vector3();
  return (t, from, to, out) => {
    if (t <= IN) {
      const s = smooth(0, IN, t);
      out.position.lerpVectors(from.position, start, s);
      // Look at the cable while flying to it, then along it as the camera goes in.
      out.target.lerpVectors(from.target, start, smooth(0, 0.6, s));
      if (s > 0.6) out.target.lerp(startLook, smooth(0.6, 1, s));
    } else if (t < OUT) {
      const u = smooth(IN, OUT, t);
      out.position.copy(curve.getPointAt(u));
      look.copy(curve.getTangentAt(u));
      out.target.copy(out.position).addScaledVector(look, radius * 4);
    } else {
      const s = smooth(OUT, 1, t);
      out.position.lerpVectors(end, to.position, s);
      out.target.lerpVectors(endLook, to.target, s);
    }
    return 0; // no flash: it hurt the eyes
  };
}
