import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { FACTS, SECTION_IDS, TOC } from '../../src/content/site';

const PHONE = /0\d([ .]?\d{2}){4}/;

test.describe('contenu', () => {
  test('page en français avec un seul h1', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Maxime Lubrano');
  });

  test('les sections existent et le sommaire mène aux cinq catégories', async ({ page }) => {
    await page.goto('/');
    for (const id of SECTION_IDS) await expect(page.locator(`section#${id}`)).toHaveCount(1);
    expect(TOC.map((s) => s.menuLabel)).toEqual(['Expérience', 'Formation', 'Compétences', 'Projets', 'Contact']);
    await expect(page.locator('header nav a')).toHaveCount(5);
    for (const { id } of TOC) {
      await expect(page.locator(`header nav a[href="#${id}"]`)).toHaveCount(1);
    }
  });

  test('tous les faits clés sont dans le texte', async ({ page }) => {
    await page.goto('/');
    // Some are in the categories' details, opened on demand: in the page, not all on screen at once.
    const text = (await page.locator('main').textContent()) ?? '';
    for (const f of FACTS) expect(text, f).toContain(f);
  });

  test('aucun pourcentage, outil offensif, formule commerciale ni fait périmé', async ({ page }) => {
    await page.goto('/');
    const text = await page.locator('body').innerText();
    expect(text).not.toContain('%');
    for (const bad of ['Metasploit', 'Mimikatz', 'BloodHound', 'votre entreprise', 'Étape', 'Licence', '2024']) {
      expect(text, bad).not.toContain(bad);
    }
    expect(text).not.toMatch(PHONE);
  });

  test('ni e-mail ni téléphone en clair dans le HTML produit', () => {
    for (const f of ['dist/index.html', 'dist/mentions-legales.html']) {
      const html = readFileSync(f, 'utf8');
      expect(html).not.toContain('hotmail.fr');
      expect(html).not.toContain('maxime.lubrano@');
      expect(html).not.toMatch(PHONE);
    }
  });

  test("le lien e-mail fonctionne avec JavaScript", async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#coordonnees a[data-email]').first()).toHaveAttribute('href', 'mailto:maxime.lubrano@hotmail.fr');
  });

  test('sans JavaScript, tout le texte est visible', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/');
    for (const id of SECTION_IDS) {
      const opacity = await page.locator(`#${id} .section__text`).evaluate((el) => getComputedStyle(el).opacity);
      expect(opacity, id).toBe('1');
      await expect(page.locator(`#${id} .section__text`)).toBeVisible();
    }
    await ctx.close();
  });

  test('mentions légales liées depuis le pied de page', async ({ page }) => {
    await page.goto('/');
    await page.locator('footer a[href="/mentions-legales"]').click();
    await expect(page.locator('h1')).toHaveText('Mentions légales');
    await expect(page.locator('main')).toContainText('Cloudflare');
  });

  test('balises de référencement et de partage', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Maxime Lubrano/);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://maximelubrano.fr/og.png');
    expect((await page.request.get('/og.png')).status()).toBe(200);
    expect((await page.request.get('/cv.pdf')).status()).toBe(200);
  });
});

test.describe('mobile', () => {
  test.skip(({ isMobile }) => !isMobile, 'mobile seulement');

  test('aucun débordement horizontal à 360 px', async ({ page }) => {
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test('le menu s’ouvre, se ferme à Échap et rend le focus au bouton', async ({ page }) => {
    await page.goto('/');
    const button = page.locator('header button[aria-controls]');
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('header nav a[href="#contact"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
  });
});
