import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { REST_END } from '../../src/scripts/scroll/progress';
import { buildRoute, type Transition } from '../../src/three/route';
import type { CameraKey } from '../../src/three/types';

const key = (x: number): CameraKey => ({
  position: new Vector3(x, 1, 10), target: new Vector3(x, 0, 0), packet: new Vector3(x, 0.5, 0),
});
const keys = [0, 20, 40, 60, 80, 100, 110].map(key);
const blank = (): CameraKey => ({ position: new Vector3(), target: new Vector3(), packet: new Vector3() });

describe('buildRoute', () => {
  const route = buildRoute(keys);

  it('holds the camera still on each section while reading', () => {
    for (let i = 0; i <= 6; i++) {
      for (const p of [i, Math.min(6, i + REST_END)]) {
        const out = blank();
        route.sample(p, out);
        expect(out.position.distanceTo(keys[i].position), `p=${p}`).toBeLessThan(1e-9);
        expect(out.target.distanceTo(keys[i].target)).toBeLessThan(1e-9);
        expect(out.packet.distanceTo(keys[i].packet)).toBeLessThan(1e-9);
      }
    }
  });

  it('lands on the next key at the end of a transition', () => {
    for (let i = 0; i < 6; i++) {
      const out = blank();
      route.sample(i + 1 - 1e-6, out);
      expect(out.position.distanceTo(keys[i + 1].position)).toBeLessThan(0.01);
    }
  });

  it('never teleports', () => {
    let prev: Vector3 | null = null;
    for (let n = 0; n <= 600; n++) {
      const out = blank();
      route.sample((n / 600) * 6, out);
      if (prev) expect(out.position.distanceTo(prev)).toBeLessThan(2);
      prev = out.position.clone();
    }
  });

  it('has no flash outside transitions', () => {
    for (const p of [0, 1.2, 3, 6]) expect(route.sample(p, blank()).flash).toBe(0);
  });

  it('uses a custom transition when one is given', () => {
    const lift: Transition = (t, from, to, out) => {
      out.position.lerpVectors(from.position, to.position, t).setY(50);
      out.target.copy(to.target); out.packet.copy(to.packet);
      return 0.5;
    };
    const custom = buildRoute(keys, { 2: lift });
    const out = blank();
    expect(custom.sample(2.7, out).flash).toBe(0.5);
    expect(out.position.y).toBe(50);
  });
});
