// The table of contents (top right): the current category stands out, and a line runs down along
// it with the scroll, through each title as its section comes to rest.
import { TOC } from '../content/site';

/** How far the line has run (0..1) at scroll progress `p`: 0 at the first category, 1 at the last. */
export function tocFill(p: number): number {
  return Math.min(1, Math.max(0, (p - 1) / (TOC.length - 1)));
}

/** The category the visitor is in at `p` (its index in the TOC), or -1 on the welcome. */
export function tocCurrent(p: number): number {
  if (p < 0.9) return -1;
  return Math.min(TOC.length - 1, Math.floor(p - 1 + 0.12));
}

export function initToc(doc: Document, onProgress: (cb: (p: number) => void) => void): void {
  const nav = doc.getElementById('site-nav');
  if (!nav) return;
  const items = [...nav.querySelectorAll<HTMLElement>('li')];
  let last = -2;
  onProgress((p) => {
    nav.style.setProperty('--toc-fill', tocFill(p).toFixed(4));
    nav.classList.toggle('is-away', p > 5.55);
    const c = tocCurrent(p);
    if (c === last) return;
    last = c;
    items.forEach((li, i) => {
      li.classList.toggle('is-current', i === c);
      li.classList.toggle('is-past', i < c);
      const a = li.querySelector('a');
      if (a) { if (i === c) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }
    });
  });
}
