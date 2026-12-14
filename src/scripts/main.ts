import { detectCapabilities } from './capabilities';
import { hydrateEmailLinks } from './email';
import { initMenu } from './menu';

const root = document.documentElement;
root.dataset.js = 'on';
hydrateEmailLinks(document);
initMenu(document);

const canvas = document.querySelector<HTMLCanvasElement>('canvas.stage');
if (canvas) void boot(canvas);

async function boot(canvas: HTMLCanvasElement) {
  const caps = detectCapabilities();
  const fallback = () => { root.dataset.stage = 'fallback'; };
  if (!caps.webgl) { fallback(); return; }
  root.dataset.stage = 'loading';

  // The scroll engine starts at once; the 3D waits for an idle moment so the text paints first.
  const scroll = caps.reducedMotion ? null : await import('./scroll/controller');
  scroll?.initScroll();
  if (scroll) {
    const [{ initToc }, { initDetails }] = await Promise.all([import('./toc'), import('./detail')]);
    initToc(document, scroll.onProgress);
    initDetails(document, scroll.setScrollLock);
  }

  await new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 1000 });
    else setTimeout(resolve, 300);
  });

  try {
    const { createStage } = await import('../three/Stage');
    const stage = await createStage(canvas, { tier: caps.tier, reducedMotion: caps.reducedMotion, onLost: fallback });
    scroll?.onProgress((p) => stage.setProgress(p));
    if (root.dataset.stage === 'loading') root.dataset.stage = 'ready';
  } catch (err) {
    console.warn('Décor 3D indisponible, fond de repli affiché.', err);
    fallback();
  }
}
