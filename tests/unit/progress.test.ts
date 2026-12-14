import { describe, expect, it } from 'vitest';
import { HAND_OVER, itemReveal, textShown, REST_END, progressFor, progressFromScroll, restScrollY, scrollYForProgress, textOpacity, transitionPhase } from '../../src/scripts/scroll/progress';

const tops = [0, 2400, 4800, 7200, 9600, 12000, 14400];

describe('progressFromScroll', () => {
  it('maps scroll positions to 0..6', () => {
    expect(progressFromScroll(0, tops)).toBe(0);
    expect(progressFromScroll(1200, tops)).toBe(0.5);
    expect(progressFromScroll(14400, tops)).toBe(6);
  });
  it('is clamped', () => {
    expect(progressFromScroll(99999, tops)).toBe(6);
    expect(progressFromScroll(-50, tops)).toBe(0);
  });
});

describe('a longer section (a longer journey to the next one)', () => {
  // Section 1 spans 6000 px instead of 2400: its rest keeps the usual 960 px, the transition gets the rest.
  const long = [0, 2400, 8400, 10800];
  const rest = 2400 * REST_END;
  it('keeps the usual rest length', () => {
    expect(progressFromScroll(2400 + rest / 2, long, rest)).toBeCloseTo(1 + REST_END / 2);
    expect(progressFromScroll(2400 + rest, long, rest)).toBeCloseTo(1 + REST_END);
  });
  it('spreads the transition over the extra scroll', () => {
    expect(progressFromScroll(2400 + rest + (6000 - rest) / 2, long, rest)).toBeCloseTo(1 + REST_END + (1 - REST_END) / 2);
    expect(progressFromScroll(8400, long, rest)).toBe(2);
  });
  it('is unchanged for sections of the usual length', () => {
    expect(progressFromScroll(1200, long, rest)).toBeCloseTo(0.5);
  });
  it('round-trips through scrollYForProgress', () => {
    for (const y of [300, 2400, 2900, 5000, 8000, 9000]) {
      expect(scrollYForProgress(progressFromScroll(y, long, rest), long, rest)).toBeCloseTo(y);
    }
  });
});

it('restScrollY is the section top', () => {
  expect(restScrollY(3, tops)).toBe(7200);
});

describe('textOpacity', () => {
  it('is fully visible at rest and during the journey that follows', () => {
    expect(textOpacity(2, 2)).toBe(1);
    expect(textOpacity(2, 2 + REST_END)).toBe(1);
    expect(textOpacity(2, 2.8)).toBe(1);
    expect(textOpacity(6, 6)).toBe(1);
  });
  it('hands over to the next text near the journey\'s end', () => {
    expect(textOpacity(2, 2 + HAND_OVER)).toBe(0);
    expect(textShown(2, 2 + HAND_OVER + 0.001)).toBe(false);
    expect(textShown(3, 2 + HAND_OVER + 0.03)).toBe(true);
    expect(textShown(2, 1.5)).toBe(false);
  });
  it('is already fully visible a hair before rest (sub-pixel scroll positions)', () => {
    expect(textOpacity(2, 2 - 0.005)).toBe(1);
    for (let k = 0; k < 6; k++) expect(itemReveal(2, k, 6, 2 - 0.005)).toBe(1);
  });
  it('brings the lines in one after another', () => {
    const p = 2 - 0.06;
    const r = [0, 1, 2, 3, 4, 5].map((k) => itemReveal(2, k, 6, p));
    for (let k = 1; k < 6; k++) expect(r[k]).toBeLessThanOrEqual(r[k - 1]);
    expect(r[0]).toBeGreaterThan(r[5]);
  });
});

describe('transitionPhase', () => {
  it('is at rest during reading', () => {
    expect(transitionPhase(2.2)).toEqual({ from: 2, t: 0 });
    expect(transitionPhase(3)).toEqual({ from: 3, t: 0 });
    expect(transitionPhase(6)).toEqual({ from: 6, t: 0 });
  });
  it('moves strictly between rest points', () => {
    const t = transitionPhase(2.7).t;
    expect(t).toBeGreaterThan(0);
    expect(t).toBeLessThan(1);
  });
  it('is increasing over the transition', () => {
    let last = -1;
    for (let p = 2 + REST_END; p < 3; p += 0.01) {
      const { from, t } = transitionPhase(p);
      expect(from).toBe(2);
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
  });
});

describe('scrollYForProgress', () => {
  it('is the inverse of progressFromScroll', async () => {
    const { scrollYForProgress } = await import('../../src/scripts/scroll/progress');
    for (const p of [0, 0.3, 2, 2.75, 6]) expect(progressFromScroll(scrollYForProgress(p, tops), tops)).toBeCloseTo(p, 6);
  });
});

describe('progressFor', () => {
  it('is the progress at which transition `from` reaches t', () => {
    for (const t of [0.1, 0.35, 0.6, 0.9]) {
      const p = progressFor(2, t);
      expect(transitionPhase(p).from).toBe(2);
      expect(transitionPhase(p).t).toBeCloseTo(t, 6);
    }
  });
});
