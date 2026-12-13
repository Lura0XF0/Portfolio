import { CatmullRomCurve3, Vector3, type Curve } from 'three';
import { describe, expect, it } from 'vitest';
import { FIBER_RADIUS, fiberToInternet } from '../../src/three/fiber';
import { createAccueil, createServer, SERVER_FOCUS } from '../../src/three/scenes/server';
import { intoFiber, pullBack } from '../../src/three/transitions';
import type { CameraKey } from '../../src/three/types';

const blank = (): CameraKey => ({ position: new Vector3(), target: new Vector3() });
const key = (p: [number, number, number], t: [number, number, number]): CameraKey => ({ position: new Vector3(...p), target: new Vector3(...t) });

function distToCurve(curve: Curve<Vector3>, p: Vector3): number {
  let best = Infinity;
  for (let i = 0; i <= 4000; i++) best = Math.min(best, curve.getPointAt(i / 4000).distanceTo(p));
  return best;
}

function endsOnKeys(tr: (t: number, a: CameraKey, b: CameraKey, o: CameraKey) => number, from: CameraKey, to: CameraKey) {
  const a = blank(); tr(0, from, to, a);
  expect(a.position.distanceTo(from.position)).toBeLessThan(1e-6);
  expect(a.target.distanceTo(from.target)).toBeLessThan(1e-6);
  const b = blank(); tr(1, from, to, b);
  expect(b.position.distanceTo(to.position)).toBeLessThan(1e-6);
  expect(b.target.distanceTo(to.target)).toBeLessThan(1e-6);
}

describe('accueil → serveur (pullBack)', () => {
  const from = createAccueil().key('center', 'high');
  const to = createServer().key('center', 'high');
  const tr = pullBack();

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('backs away from the server steadily', () => {
    let last = -Infinity;
    for (let t = 0; t <= 1; t += 0.05) {
      const out = blank(); tr(t, from, to, out);
      const d = out.position.distanceTo(SERVER_FOCUS);
      expect(d).toBeGreaterThanOrEqual(last - 1e-9);
      last = d;
    }
  });
});

describe('serveur → Internet (intoFiber)', () => {
  const from = createServer().key('center', 'high');
  const to = key([42, 9, -50], [40, 8, -60]);
  const tr = intoFiber(fiberToInternet, FIBER_RADIUS);

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('is inside the fibre for the middle of the transition', () => {
    for (let t = 0.3; t <= 0.8; t += 0.01) {
      const out = blank(); tr(t, from, to, out);
      expect(distToCurve(fiberToInternet, out.position), `t=${t.toFixed(2)}`).toBeLessThan(FIBER_RADIUS * 0.6);
    }
  });

  it('looks along the fibre while inside', () => {
    const out = blank(); tr(0.55, from, to, out);
    const look = out.target.clone().sub(out.position).normalize();
    const u = (fiberToInternet as CatmullRomCurve3).getUtoTmapping(0, 0); void u;
    let best = 0; let bestU = 0;
    for (let i = 0; i <= 2000; i++) {
      const d = fiberToInternet.getPointAt(i / 2000).distanceTo(out.position);
      if (i === 0 || d < best) { best = d; bestU = i / 2000; }
    }
    expect(look.dot(fiberToInternet.getTangentAt(bestU))).toBeGreaterThan(0.9);
  });
});
