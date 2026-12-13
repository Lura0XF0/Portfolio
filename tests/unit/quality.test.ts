import { expect, it } from 'vitest';
import { QUALITY } from '../../src/three/quality';

it('high tier keeps the full scene: bloom, a full server room', () => {
  expect(QUALITY.high).toEqual({ maxDpr: 1.75, bloom: true, servers: 12 });
});

it('low tier is lighter: capped pixel ratio, no bloom, a full rack around the hero server only', () => {
  expect(QUALITY.low).toEqual({ maxDpr: 1.25, bloom: false, servers: 6 });
});
