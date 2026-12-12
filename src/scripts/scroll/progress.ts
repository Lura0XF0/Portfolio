// Pure scroll maths. A section's scroll span is split in two: a rest part where the
// camera is still and the text is sharp, then a transition part toward the next section.

export const REST_END = 0.4;
export const FADE = 0.08;
export const LAST = 6;
/** The fade-in ends this much before rest, so a scroll that stops a sub-pixel short still shows sharp text. */
const SETTLE = 0.01;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smoothstep = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

/** Scroll position → progress in [0, 6]; `tops` are the sections' document offsets. */
export function progressFromScroll(scrollY: number, tops: number[]): number {
  if (scrollY <= tops[0]) return 0;
  for (let i = 0; i < tops.length - 1; i++) {
    if (scrollY < tops[i + 1]) return i + (scrollY - tops[i]) / (tops[i + 1] - tops[i]);
  }
  return tops.length - 1;
}

/** Where to scroll so that section `index` is at rest. */
export function restScrollY(index: number, tops: number[]): number {
  return tops[clamp(index, 0, tops.length - 1)];
}

/** Opacity of section `index`'s text at progress `p`: in over [i-FADE, i-SETTLE], out over [i+REST_END-FADE, i+REST_END]. */
export function textOpacity(index: number, p: number): number {
  const fadeIn = index === 0 ? 1 : clamp((p - (index - FADE)) / (FADE - SETTLE), 0, 1);
  const fadeOut = index === LAST ? 1 : clamp((index + REST_END - p) / FADE, 0, 1);
  return Math.min(fadeIn, fadeOut);
}

/** Which transition is playing at `p`, and how far along it is (0 at rest, eased 0..1 during it). */
export function transitionPhase(p: number): { from: number; t: number } {
  const q = clamp(p, 0, LAST);
  const from = Math.min(Math.floor(q), LAST);
  const f = q - from;
  return { from, t: f <= REST_END ? 0 : smoothstep((f - REST_END) / (1 - REST_END)) };
}

/** Inverse of progressFromScroll: the scroll position for progress `p`. */
export function scrollYForProgress(p: number, tops: number[]): number {
  const q = clamp(p, 0, tops.length - 1);
  const i = Math.min(Math.floor(q), tops.length - 2);
  return tops[i] + (q - i) * (tops[i + 1] - tops[i]);
}
