// Pure scroll maths. A section's scroll span is split in two: a rest part where the
// camera is still and the text is sharp, then a transition part toward the next section.

export const REST_END = 0.4;
export const LAST = 6;
/** The fade-in ends this much before rest, so a scroll that stops a sub-pixel short still shows sharp text. */
const SETTLE = 0.01;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smoothstep = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/**
 * Fraction of a section [0, 1] reached `d` pixels into a span of `span` pixels. With `rest` (px),
 * the rest part keeps that length whatever the span, and a longer span only lengthens the transition.
 */
function fraction(d: number, span: number, rest?: number): number {
  if (rest === undefined || rest >= span) return d / span;
  if (d <= rest) return (d / rest) * REST_END;
  return REST_END + ((d - rest) / (span - rest)) * (1 - REST_END);
}

/** Scroll position → progress in [0, 6]; `tops` are the sections' document offsets; `rest` see `fraction`. */
export function progressFromScroll(scrollY: number, tops: number[], rest?: number): number {
  if (scrollY <= tops[0]) return 0;
  for (let i = 0; i < tops.length - 1; i++) {
    if (scrollY < tops[i + 1]) return i + fraction(scrollY - tops[i], tops[i + 1] - tops[i], rest);
  }
  return tops.length - 1;
}

/** Where to scroll so that section `index` is at rest. */
export function restScrollY(index: number, tops: number[]): number {
  return tops[clamp(index, 0, tops.length - 1)];
}

/** The text stays on screen during the journey that follows its section; near the journey's end it
 *  hands over to the next section's text, which comes in line by line (see `itemReveal`). */
export const HAND_OVER = 0.88;
const OUT = 0.06;
/** Postes leaves early: on the way to Contact the camera closes in on the screen, where Contact's page already is. */
const handOver = (i: number) => (i === LAST - 1 ? 0.5 : HAND_OVER);
const IN_SPAN = 0.1; // the next text's lines come in over [i - IN_SPAN, i - SETTLE]

/** Opacity of section `index`'s text at progress `p`: in (line by line) over [i-IN_SPAN, i-SETTLE],
 *  out over [i-1+HAND_OVER-OUT, i-1+HAND_OVER] of the following journey. */
export function textOpacity(index: number, p: number): number {
  const fadeIn = index === 0 ? 1 : clamp((p - (index - IN_SPAN)) / (IN_SPAN - SETTLE), 0, 1);
  const fadeOut = index === LAST ? 1 : clamp((index + handOver(index) - p) / OUT, 0, 1);
  return Math.min(fadeIn, fadeOut);
}

/** Whether section `index`'s text is on screen at all at `p` (its lines may still be coming in). */
export function textShown(index: number, p: number): boolean {
  return (index === 0 || p > index - IN_SPAN) && (index === LAST || p < index + handOver(index));
}

/** Opacity of line `k` of `n` of section `index`'s text: the lines come in one after another. */
export function itemReveal(index: number, k: number, n: number, p: number): number {
  if (index === 0) return 1;
  const len = 0.03;
  const start = index - IN_SPAN + (k / Math.max(1, n)) * (IN_SPAN - SETTLE - len);
  return clamp((p - start) / len, 0, 1);
}

/** Which transition is playing at `p`, and how far along it is (0 at rest, eased 0..1 during it). */
export function transitionPhase(p: number): { from: number; t: number } {
  const q = clamp(p, 0, LAST);
  const from = Math.min(Math.floor(q), LAST);
  const f = q - from;
  return { from, t: f <= REST_END ? 0 : smoothstep((f - REST_END) / (1 - REST_END)) };
}

/** Inverse of progressFromScroll: the scroll position for progress `p`. */
export function scrollYForProgress(p: number, tops: number[], rest?: number): number {
  const q = clamp(p, 0, tops.length - 1);
  const i = Math.min(Math.floor(q), tops.length - 2);
  const f = q - i;
  const span = tops[i + 1] - tops[i];
  if (rest === undefined || rest >= span) return tops[i] + f * span;
  if (f <= REST_END) return tops[i] + (f / REST_END) * rest;
  return tops[i] + rest + ((f - REST_END) / (1 - REST_END)) * (span - rest);
}

/** The progress at which transition `from` (eased) reaches `t`: the inverse of transitionPhase. */
export function progressFor(from: number, t: number): number {
  // Inverse of smoothstep on [0, 1]: x = 0.5 - sin(asin(1 - 2t) / 3).
  const x = 0.5 - Math.sin(Math.asin(1 - 2 * clamp(t, 0, 1)) / 3);
  return from + REST_END + x * (1 - REST_END);
}
