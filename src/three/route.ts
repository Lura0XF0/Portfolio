// Camera route: still on each section's key while reading, a transition between keys.
import { transitionPhase } from '../scripts/scroll/progress';
import type { CameraKey } from './types';

/** Writes the camera at transition progress `t` (0..1, eased) into `out`; returns the flash strength 0..1. */
export type Transition = (t: number, from: CameraKey, to: CameraKey, out: CameraKey) => number;

export interface Route { sample(p: number, out: CameraKey): { flash: number } }

export const lerpTransition: Transition = (t, from, to, out) => {
  out.position.lerpVectors(from.position, to.position, t);
  out.target.lerpVectors(from.target, to.target, t);
  out.packet.lerpVectors(from.packet, to.packet, t);
  return 0;
};

const copyKey = (k: CameraKey, out: CameraKey) => {
  out.position.copy(k.position); out.target.copy(k.target); out.packet.copy(k.packet);
};

/** `keys` has one entry per section (7); `transitions[i]` plays between section i and i+1. */
export function buildRoute(keys: CameraKey[], transitions: Partial<Record<number, Transition>> = {}): Route {
  return {
    sample(p, out) {
      const { from, t } = transitionPhase(p);
      if (t <= 0 || from >= keys.length - 1) { copyKey(keys[Math.min(from, keys.length - 1)], out); return { flash: 0 }; }
      const flash = (transitions[from] ?? lerpTransition)(t, keys[from], keys[from + 1], out);
      return { flash };
    },
  };
}
