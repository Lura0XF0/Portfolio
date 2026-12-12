import { expect, it } from 'vitest';
import { QUALITY } from '../../src/three/quality';

it('high tier keeps the full scene', () => {
  expect(QUALITY.high).toEqual({ maxDpr: 1.75, constellationPoints: 1800, bloom: true });
});

it('low tier is lighter: capped pixel ratio, fewer points, no bloom', () => {
  expect(QUALITY.low).toEqual({ maxDpr: 1.25, constellationPoints: 800, bloom: false });
});
