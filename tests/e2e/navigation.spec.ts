import { expect, test, type Page } from '@playwright/test';
import { SECTION_IDS } from '../../src/content/site';

const opacity = (page: Page, id: string) =>
  page.locator(`#${id} .section__text`).evaluate((el) => Number(getComputedStyle(el).opacity));
const progress = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.progress ?? 'NaN'));

async function openMenu(page: Page, isMobile: boolean) {
  if (isMobile) await page.locator('header button[aria-controls]').click();
}

test('le site passe en mode décor quand le mouvement est permis', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/is-staged/);
});

for (const id of SECTION_IDS.slice(1)) {
  test(`le menu mène à ${id}, texte net`, async ({ page, isMobile }) => {
    await page.goto('/');
    await openMenu(page, isMobile);
    await page.locator(`header nav a[href="#${id}"]`).click();
    await expect.poll(() => opacity(page, id), { timeout: 2500 }).toBe(1);
    await expect(page.locator(`#${id} h2`)).toBeInViewport();
  });
}

test('lien direct vers #formation : posé sur Formation sans traverser les suivantes', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { maxP: number }).maxP = 0;
    new MutationObserver(() => {
      const p = Number(document.documentElement.dataset.progress);
      const w = window as unknown as { maxP: number };
      if (p > w.maxP) w.maxP = p;
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-progress'] });
  });
  await page.goto('/#formation');
  await expect.poll(() => opacity(page, 'formation')).toBe(1);
  await expect.poll(() => progress(page)).toBeGreaterThan(1.95);
  expect(await progress(page)).toBeLessThan(2.05);
  expect(await page.evaluate(() => (window as unknown as { maxP: number }).maxP)).toBeLessThan(2.05);
});

test('tabuler vers Contact ramène la page sur Contact', async ({ page, isMobile }) => {
  test.skip(isMobile, 'clavier : ordinateur');
  await page.goto('/');
  expect(await opacity(page, 'contact')).toBe(0);
  await page.locator('#contact a').first().focus();
  await expect.poll(() => opacity(page, 'contact'), { timeout: 2500 }).toBe(1);
  await expect(page.locator('#contact h2')).toBeInViewport();
});

test('changer la taille de l’écran garde Infrastructure lisible', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile');
  await page.goto('/#infra');
  await expect.poll(() => opacity(page, 'infra')).toBe(1);
  for (const size of [{ width: 360, height: 640 }, { width: 800, height: 360 }, { width: 360, height: 800 }]) {
    await page.setViewportSize(size);
    await expect.poll(() => opacity(page, 'infra'), { timeout: 2500 }).toBe(1);
  }
});

test('le texte au repos tient dans l’écran', async ({ page }) => {
  await page.goto('/');
  for (const id of SECTION_IDS) {
    await page.goto(`/#${id}`);
    await expect.poll(() => opacity(page, id)).toBe(1);
    const box = await page.locator(`#${id} .section__text`).boundingBox();
    const vh = page.viewportSize()!.height;
    expect(box!.y, id).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height, id).toBeLessThanOrEqual(vh + 1);
  }
});

test.describe('animations réduites', () => {
  test.use({ reducedMotion: 'reduce' });
  test('défilement normal, tout est visible', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveClass(/is-staged/);
    for (const id of SECTION_IDS) expect(await opacity(page, id), id).toBe(1);
  });
});
