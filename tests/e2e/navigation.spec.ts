import { expect, test, type Page } from '@playwright/test';
import { SECTION_IDS, TOC } from '../../src/content/site';

const opacity = (page: Page, id: string) =>
  page.locator(`#${id} .section__text`).evaluate((el) => Number(getComputedStyle(el).opacity));
const progress = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.progress ?? 'NaN'));

async function openMenu(page: Page, isMobile: boolean) {
  if (isMobile) await page.locator('header button[aria-controls]').click();
}


/** Software WebGL (the test browser) holds the main thread while the decor boots: act once it is up. */
async function stageBooted(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.stage), { timeout: 30000 }).not.toBe('loading');
}

test('le site passe en mode décor quand le mouvement est permis', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/is-staged/);
});

for (const { id } of TOC) {
  test(`le menu mène à ${id}, texte net`, async ({ page, isMobile }) => {
    await page.goto('/');
    // Software WebGL compiles the shaders on the main thread for seconds; the menu during loading
    // is covered by stage.spec.ts (slow models). Here we check where the menu lands.
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.stage), { timeout: 30000 }).not.toBe('loading');
    await openMenu(page, isMobile);
    await page.locator(`header nav a[href="#${id}"]`).click();
    await expect.poll(() => opacity(page, id), { timeout: 12000 }).toBe(1);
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
  // Generous waits: software WebGL can hold the main thread while the decor boots.
  await expect.poll(() => opacity(page, 'formation'), { timeout: 15000 }).toBe(1);
  await expect.poll(() => progress(page), { timeout: 15000 }).toBeGreaterThan(1.95);
  expect(await progress(page)).toBeLessThan(2.05);
  expect(await page.evaluate(() => (window as unknown as { maxP: number }).maxP)).toBeLessThan(2.05);
});

test('tabuler vers les coordonnées ramène la page sur l’écran du poste', async ({ page, isMobile }) => {
  test.skip(isMobile, 'clavier : ordinateur');
  await page.goto('/');
  await stageBooted(page);
  expect(await opacity(page, 'coordonnees')).toBe(0);
  await page.locator('#coordonnees .actions a').first().focus();
  await expect.poll(() => opacity(page, 'coordonnees'), { timeout: 8000 }).toBe(1);
  await expect(page.locator('#coordonnees .actions a').first()).toBeInViewport();
});

test('changer la taille de l’écran garde Projets lisible', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile');
  await page.goto('/#projets');
  await stageBooted(page);
  await expect.poll(() => opacity(page, 'projets')).toBe(1);
  for (const size of [{ width: 360, height: 640 }, { width: 800, height: 360 }, { width: 360, height: 800 }]) {
    await page.setViewportSize(size);
    await expect.poll(() => opacity(page, 'projets'), { timeout: 8000 }).toBe(1);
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

test('le texte est au milieu, titré par la section, sans fenêtre (Contact : une page de navigateur)', async ({ page }) => {
  for (const id of SECTION_IDS) {
    await page.goto(`/#${id}`);
    await expect.poll(() => opacity(page, id), { timeout: 15000 }).toBe(1);
    const box = (await page.locator(`#${id} .section__text`).boundingBox())!;
    const vw = page.viewportSize()!.width;
    expect(Math.abs(box.x + box.width / 2 - vw / 2) / vw, id).toBeLessThan(0.05);
    if (id === 'accueil') continue;
    if (id !== 'coordonnees') {
      // The sections are text on the decor, headed by their title; no window.
      await expect(page.locator(`#${id} .section__head h2`), id).toHaveCount(1);
      await expect(page.locator(`#${id} .window`), id).toHaveCount(0);
      continue;
    }
    // Contact is the site's page open in a browser: the bar carries its address, the page its heading.
    await expect(page.locator('#coordonnees .home__contact h2'), id).toHaveCount(1);
    await expect(page.locator('#coordonnees .window__controls'), id).toHaveAttribute('aria-hidden', 'true');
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

test('pendant un trajet, le texte de la section reste affiché, avec un seul dégradé de lecture', async ({ page }) => {
  await page.goto('/');
  await stageBooted(page);
  await page.evaluate(() => {
    const tops = [...document.querySelectorAll<HTMLElement>('main > .section')].map((s) => s.getBoundingClientRect().top + scrollY);
    window.scrollTo(0, tops[2] + 0.7 * (tops[3] - tops[2]));
  });
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.progress)), { timeout: 10000 }).toBeGreaterThan(2.65);
  await expect.poll(() => opacity(page, 'formation')).toBe(1);
  const scrims = await page.locator('.section__sticky').evaluateAll((els) =>
    els.map((el) => Number(getComputedStyle(el, '::before').opacity)));
  expect(scrims.filter((o) => o > 0.05)).toHaveLength(1);
});

test('« Voir le détail » ouvre les infos complètes, Échap les referme', async ({ page }) => {
  await page.goto('/#competences');
  await stageBooted(page);
  await expect.poll(() => opacity(page, 'competences')).toBe(1);
  const open = page.locator('#competences button.detail-open');
  await expect(page.locator('#competences .detail')).toBeHidden();
  await open.click();
  await expect(open).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-detail', 'competences');
  await expect(page.locator('#competences .detail')).toBeVisible();
  await expect(page.locator('#competences .detail')).toContainText('Wazuh');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-detail');
  await expect(page.locator('#competences .detail')).toBeHidden();
});

test('le sommaire suit le défilement', async ({ page, isMobile }) => {
  test.skip(isMobile, 'sommaire : grand écran');
  await page.goto('/#projets');
  await stageBooted(page);
  await expect(page.locator('header nav a[href="#projets"]')).toHaveAttribute('aria-current', 'location');
  const fill = await page.locator('#site-nav').evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--toc-fill')));
  expect(fill).toBeCloseTo(0.75, 1);
});

test('un lien du sommaire referme le détail ouvert', async ({ page, isMobile }) => {
  test.skip(isMobile, 'sommaire : grand écran');
  await page.goto('/#formation');
  await stageBooted(page);
  await expect.poll(() => opacity(page, 'formation')).toBe(1);
  await page.locator('#formation button.detail-open').click();
  await expect(page.locator('html')).toHaveAttribute('data-detail', 'formation');
  await page.locator('header nav a[href="#projets"]').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-detail');
  await expect.poll(() => opacity(page, 'projets'), { timeout: 12000 }).toBe(1);
});

test('Expérience : une entreprise s’ouvre sur tout ce qui y a été fait, puis retour à la liste', async ({ page }) => {
  await page.goto('/#experience');
  await stageBooted(page);
  await expect.poll(() => opacity(page, 'experience')).toBe(1);
  await page.locator('#experience button.detail-open').click();
  await expect(page.locator('#experience button.company')).toHaveCount(2);
  await page.locator('#experience button.company', { hasText: 'Kapix' }).click();
  await expect(page.locator('#company-kapix')).toBeVisible();
  await expect(page.locator('#company-kapix')).toContainText('Pgpool-II');
  await expect(page.locator('#company-akelion')).toBeHidden();
  await page.locator('#company-kapix .company-back').click();
  await expect(page.locator('#experience button.company').first()).toBeVisible();
  await expect(page.locator('#company-kapix')).toBeHidden();
});

test('Expérience : la molette fait défiler le détail sous le titre, qui reste en place', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.goto('/#experience');
  await stageBooted(page);
  await expect.poll(() => opacity(page, 'experience')).toBe(1);
  await page.locator('#experience button.detail-open').click();
  await page.locator('#experience button.company', { hasText: 'Akelion' }).click();
  await expect(page.locator('#experience .summary')).toBeHidden();
  const title = page.locator('#experience h2');
  const before = (await title.boundingBox())!.y;
  const box = (await page.locator('#company-akelion').boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.wheel(0, 400);
  await expect.poll(() => page.locator('#experience-detail').evaluate((e) => e.scrollTop)).toBeGreaterThan(50);
  expect((await title.boundingBox())!.y).toBeCloseTo(before, 0);
  await expect(page.locator('#experience')).toHaveClass(/is-detail/);
});
