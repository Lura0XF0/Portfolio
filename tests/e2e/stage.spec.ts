import { expect, test, type Page } from '@playwright/test';
import { watchPage } from './helpers';

const stage = (page: Page) => page.evaluate(() => document.documentElement.dataset.stage ?? '');

/** Counts screenshot pixels clearly brighter than the background, with the HTML text hidden. */
async function litPixels(page: Page): Promise<number> {
  await page.evaluate(() => { for (const el of document.querySelectorAll<HTMLElement>('main, header, footer')) el.style.visibility = 'hidden'; });
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' })); // blob: is allowed by the CSP
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++;
    return n;
  }, png);
}

test('la scène se charge sans erreur et dessine quelque chose', async ({ page }) => {
  const problems = watchPage(page);
  await page.goto('/');
  await expect.poll(() => stage(page), { timeout: 15000 }).toBe('ready');
  await page.waitForTimeout(500);
  expect(problems).toEqual([]);
  expect(await litPixels(page)).toBeGreaterThan(300);
});

test('sans WebGL : fond de repli, texte lisible, défilement normal', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error test override
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return orig.call(this, type, ...rest);
    };
  });
  const problems = watchPage(page);
  await page.goto('/');
  await expect.poll(() => stage(page)).toBe('fallback');
  await expect(page.locator('html')).not.toHaveClass(/is-staged/);
  await expect(page.locator('#experience .section__text')).toBeVisible();
  expect(problems).toEqual([]);
});

test('perte du contexte WebGL : bascule propre vers le repli', async ({ page }) => {
  const problems = watchPage(page);
  await page.goto('/');
  await expect.poll(() => stage(page), { timeout: 15000 }).toBe('ready');
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('canvas.stage')!.getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect.poll(() => stage(page), { timeout: 1000 }).toBe('fallback');
  expect(problems.filter((p) => !p.includes('CONTEXT_LOST'))).toEqual([]);
});

test('modèles lents : le texte n’attend rien, aucune erreur', async ({ page, isMobile }) => {
  await page.route('**/*.glb', async (route) => { await new Promise((r) => setTimeout(r, 5000)); await route.continue(); });
  const problems = watchPage(page);
  await page.goto('/');
  if (isMobile) await page.locator('header button[aria-controls]').click();
  await page.locator('header nav a[href="#experience"]').click();
  await expect.poll(() => page.locator('#experience .section__text').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  expect(problems).toEqual([]);
});

test.describe('animations réduites', () => {
  test.use({ reducedMotion: 'reduce' });
  test('fond fixe : rien ne bouge au défilement', async ({ page }) => {
    await page.goto('/');
    await expect.poll(() => stage(page), { timeout: 15000 }).toBe('ready');
    const before = await page.evaluate(() => document.documentElement.dataset.progress ?? 'none');
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.dataset.progress ?? 'none')).toBe(before);
    await expect(page.locator('#formation .section__text')).toBeVisible();
  });
});

test('Contact : la fenêtre HTML est posée sur l’écran 3D, cliquable, et plus aucune fenêtre 3D ouverte', async ({ page, isMobile }) => {
  test.skip(isMobile, 'sur mobile, la fenêtre Contact reste en bas de l’écran');
  await page.goto('/');
  await expect.poll(() => stage(page), { timeout: 15000 }).toBe('ready');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.screen ?? ''), { timeout: 8000 }).toBe('on');
  await page.waitForTimeout(800);
  const { box, screen, vw, vh, tab } = await page.evaluate(() => {
    const r = document.querySelector('#coordonnees .section__text')!.getBoundingClientRect();
    const css = getComputedStyle(document.documentElement);
    const v = (n: string) => parseFloat(css.getPropertyValue(n));
    return {
      box: [r.left, r.top, r.width, r.height],
      screen: [v('--screen-l'), v('--screen-t'), v('--screen-w'), v('--screen-h')],
      vw: innerWidth, vh: innerHeight, tab: document.documentElement.dataset.deskTab,
    };
  });
  const scale = [vw, vh, vw, vh];
  box.forEach((x, i) => expect(Math.abs(x - screen[i]) / scale[i], `côté ${i}`).toBeLessThan(0.02));
  expect(tab).toBe('site');
  const linkedin = page.locator('#coordonnees a', { hasText: 'LinkedIn' });
  await expect(linkedin).toBeVisible();
  const hit = await linkedin.evaluate((a) => {
    const r = a.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('a') === a;
  });
  expect(hit).toBe(true);
});

test('Contact : la page sur l’écran garde sa mise en page quand la souris bouge, et ne couvre jamais le texte Contact', async ({ page, isMobile }) => {
  test.skip(isMobile, 'sur mobile, la fenêtre Contact reste en bas de l’écran');
  await page.goto('/#contact');
  await expect.poll(() => stage(page), { timeout: 15000 }).toBe('ready');
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => document.documentElement.dataset.screen ?? '')).toBe('');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.screen ?? ''), { timeout: 8000 }).toBe('on');
  const card = () => page.evaluate(() => {
    const c = document.querySelector<HTMLElement>('#coordonnees .home__contact')!;
    return [c.offsetWidth, c.offsetHeight];
  });
  const sizes = [];
  for (const [x, y] of [[100, 100], [1200, 700], [640, 400]]) {
    await page.mouse.move(x, y, { steps: 4 }); await page.waitForTimeout(500);
    sizes.push(await card());
  }
  for (const s of sizes) expect(s).toEqual(sizes[0]);
});
