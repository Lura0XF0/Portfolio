// Camera route: still on each section's key while reading, a transition between keys.
import { Vector3 } from 'three';
import { REST_END, transitionPhase } from '../scripts/scroll/progress';
import type { CameraKey } from './types';

/** Writes the camera at transition progress `t` (0..1, eased) into `out`; returns the strength 0..1 of the dark veil hiding a cut. */
export type Transition = ((t: number, from: CameraKey, to: CameraKey, out: CameraKey) => number) & {
  /** How strictly (0..1) the view must follow the transition at `t`: 1 inside a cable, where the camera looks straight along it. */
  strict?: (t: number) => number;
};

export interface Route { sample(p: number, out: CameraKey): { veil: number } }

export const lerpTransition: Transition = (t, from, to, out) => {
  out.position.lerpVectors(from.position, to.position, t);
  out.target.lerpVectors(from.target, to.target, t);
  return 0;
};

const copyKey = (k: CameraKey, out: CameraKey) => {
  out.position.copy(k.position); out.target.copy(k.target);
};

/** How far (in progress) the view direction is averaged over: wide enough that no turn feels sudden. */
export const LOOK_SMOOTHING = 0.09;
/** Resolution of the precomputed directions (progress). */
const STEP = 0.0005;

interface Table { dir: Float32Array; veil: Float32Array; n: number }

/**
 * `keys` has one entry per section (7); `transitions[i]` plays between section i and i+1.
 * The camera's position follows the transition exactly, but where it looks is a Gaussian average
 * of the directions around the current progress: a sharp bend of a cable or a sudden change of
 * target becomes a slow, steady turn. A dark veil (a cut) is a wall the average never looks across.
 * Inside a cable (`strict`), the view follows the cable exactly: there, its bends are made gentle instead.
 * The directions of a transition are computed once, the first time it plays.
 */
export function buildRoute(keys: CameraKey[], transitions: Partial<Record<number, Transition>> = {}, smoothing = LOOK_SMOOTHING): Route {
  const raw = (p: number, out: CameraKey): number => {
    const { from, t } = transitionPhase(p);
    if (t <= 0 || from >= keys.length - 1) { copyKey(keys[Math.min(from, keys.length - 1)], out); return 0; }
    return (transitions[from] ?? lerpTransition)(t, keys[from], keys[from + 1], out);
  };
  const probe: CameraKey = { position: new Vector3(), target: new Vector3() };
  const tables = new Map<number, Table>();
  const table = (from: number): Table => {
    let tb = tables.get(from);
    if (tb) return tb;
    const n = Math.ceil((1 - REST_END) / STEP);
    tb = { dir: new Float32Array((n + 1) * 3), veil: new Float32Array(n + 1), n };
    for (let i = 0; i <= n; i++) {
      tb.veil[i] = raw(Math.min(from + 1 - 1e-7, from + REST_END + i * STEP), probe);
      const d = probe.target.sub(probe.position).normalize();
      tb.dir.set([d.x, d.y, d.z], i * 3);
    }
    tables.set(from, tb);
    return tb;
  };
  const startDir = new Vector3(); const endDir = new Vector3();
  const sum = new Vector3(); const dir = new Vector3();
  return {
    sample(p, out) {
      const veil = raw(p, out);
      const { from, t } = transitionPhase(p);
      if (smoothing <= 0 || t <= 0 || from >= keys.length - 1) return { veil };
      // The average widens from nothing at either end of the transition, so it joins the still keys smoothly.
      const lo = from + REST_END; const hi = from + 1;
      const strict = transitions[from]?.strict?.(t) ?? 0;
      const width = smoothing * (1 - strict) * Math.min(1, (p - lo) / (0.8 * smoothing), (hi - p) / (0.8 * smoothing));
      if (width <= 1e-6) return { veil };
      const reach = out.target.distanceTo(out.position);
      sum.copy(out.target).sub(out.position).normalize();
      // Every precomputed direction within reach counts, with a weight that slides smoothly as p moves.
      const tb = table(from);
      startDir.copy(keys[from].target).sub(keys[from].position).normalize();
      endDir.copy(keys[from + 1].target).sub(keys[from + 1].position).normalize();
      const centre = (p - lo) / STEP; const span = (2.5 * width) / STEP;
      for (const side of [-1, 1]) {
        let open = 1 - veil; // how much of this side is still in view: it closes for good at a cut
        const first = side > 0 ? Math.floor(centre) + 1 : Math.ceil(centre) - 1;
        for (let j = first; side > 0 ? j <= centre + span : j >= centre - span; j += side) {
          const x = (j - centre) / (width / STEP);
          let v = 0;
          if (j < 0) dir.copy(startDir);
          else if (j > tb.n) dir.copy(endDir);
          else { dir.set(tb.dir[j * 3], tb.dir[j * 3 + 1], tb.dir[j * 3 + 2]); v = tb.veil[j]; }
          open = Math.min(open, 1 - v);
          sum.addScaledVector(dir, Math.exp(-0.5 * x * x) * (veil < 0.98 ? open : 1));
        }
      }
      if (sum.lengthSq() > 1e-12) out.target.copy(out.position).addScaledVector(sum.normalize(), reach);
      return { veil };
    },
  };
}
