// Scroll engine: Lenis smooth scrolling on GSAP's ticker, one ScrollTrigger publishing
// progress 0..6, text fades, menu jumps and keyboard focus. Never touches the content itself.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { itemReveal, progressFromScroll, REST_END, scrollYForProgress, textOpacity, textShown } from './progress';

gsap.registerPlugin(ScrollTrigger);

type Listener = (p: number) => void;
const listeners = new Set<Listener>();
let current = 0;

let lock: ((on: boolean) => void) | null = null;
/** Holds the page still (a category's details are open), or lets it scroll again. */
export function setScrollLock(on: boolean): void { lock?.(on); }

/** Subscribes to progress updates; returns the unsubscribe function. */
export function onProgress(cb: Listener): () => void {
  listeners.add(cb);
  cb(current);
  return () => listeners.delete(cb);
}

export function initScroll(doc: Document = document): void {
  const root = doc.documentElement;
  const sections = [...doc.querySelectorAll<HTMLElement>('main > .section')];
  const texts = sections.map((s) => s.querySelector<HTMLElement>('.section__text')!);
  const ids = sections.map((s) => s.id);
  // The lines of each text, in reading order: the heading, then each block, a list line by line.
  const lines = texts.map((t) => [...t.querySelectorAll<HTMLElement>(
    ':scope > :not(ul), :scope > ul > li, :scope > .window__body > :not(ul), :scope > .window__body > ul > li')]);
  let tops: number[] = [];
  let rest = 0; // px of a section's rest part: the same for all, even the longer journeys
  let keep: number | null = null; // progress to restore while ScrollTrigger re-measures the layout

  history.scrollRestoration = 'manual';
  root.classList.add('is-staged');

  const lenis = new Lenis({ autoRaf: false, anchors: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  const measure = () => {
    tops = sections.map((s) => s.getBoundingClientRect().top + scrollY);
    rest = REST_END * Math.min(...tops.slice(1).map((t, i) => t - tops[i]));
  };
  const jump = (y: number) => lenis.scrollTo(y, { immediate: true, force: true });
  lock = (on) => { if (on) lenis.stop(); else lenis.start(); };

  const render = () => {
    if (keep !== null) return; // layout is being re-measured
    current = progressFromScroll(scrollY, tops, rest);
    texts.forEach((t, i) => {
      const o = textOpacity(i, current);
      const shown = textShown(i, current);
      // The text stays through the journey; its lines come in one by one, and it leaves at once.
      const leaving = current > i ? o : 1;
      t.style.opacity = shown ? String(leaving) : '0';
      t.parentElement?.style.setProperty('--fade', shown ? '1' : '0');
      t.style.pointerEvents = o < 0.5 ? 'none' : '';
      lines[i].forEach((el, k) => {
        const r = itemReveal(i, k, lines[i].length, current);
        el.style.opacity = r < 1 ? String(r) : '';
        el.style.transform = r < 1 ? `translateY(${((1 - r) * 0.75).toFixed(3)}rem)` : '';
      });
    });
    const rounded = current.toFixed(2);
    if (root.dataset.progress !== rounded) root.dataset.progress = rounded;
    listeners.forEach((l) => l(current));
  };

  measure();
  const hashIndex = ids.indexOf(decodeURIComponent(location.hash.slice(1)));
  jump(hashIndex > 0 ? tops[hashIndex] : 0);
  render();

  ScrollTrigger.create({ trigger: doc.querySelector('main')!, start: 'top top', end: 'bottom bottom', onUpdate: render });
  // Keep the same place in the journey when the layout changes (resize, rotation).
  ScrollTrigger.addEventListener('refreshInit', () => { keep ??= current; });
  // The browser clamps scrollY to the old page height as soon as the window resizes, before
  // ScrollTrigger's debounced refresh: freeze the progress right away, and make sure a refresh follows.
  let settle = 0;
  addEventListener('resize', () => {
    keep ??= current;
    clearTimeout(settle);
    settle = window.setTimeout(() => { if (keep !== null) ScrollTrigger.refresh(); }, 600);
  });
  ScrollTrigger.addEventListener('refresh', () => {
    measure();
    lenis.resize(); // Lenis re-measures lazily; without this the jump is clamped to the old page height
    jump(scrollYForProgress(keep ?? current, tops, rest));
    keep = null;
    render();
  });

  // Menu and in-page links: jump straight to a section's rest point.
  doc.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    const i = ids.indexOf(a.getAttribute('href')!.slice(1));
    if (i < 0) return;
    e.preventDefault();
    const far = Math.abs(i - current) > 2;
    lenis.scrollTo(tops[i], far ? { immediate: true, force: true } : { duration: 1.4, force: true });
    history.replaceState(null, '', `#${ids[i]}`);
  });

  // Back/forward buttons or a hash typed in the address bar.
  addEventListener('hashchange', () => {
    const i = ids.indexOf(decodeURIComponent(location.hash.slice(1)));
    if (i >= 0) { jump(tops[i]); render(); }
  });

  // Keyboard focus landing in a faded section brings that section to rest.
  doc.addEventListener('focusin', (e) => {
    const s = (e.target as HTMLElement).closest<HTMLElement>('main > .section');
    if (!s) return;
    const i = sections.indexOf(s);
    if (textOpacity(i, current) < 1) { jump(tops[i]); render(); }
  });
}
