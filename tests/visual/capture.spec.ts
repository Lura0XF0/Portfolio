import { expect, test, type Page } from '@playwright/test';
import { SECTION_IDS } from '../../src/content/site';
import { REST_END } from '../../src/scripts/scroll/progress';

const MID = REST_END + (1 - REST_END) / 2;

async function goToProgress(page: Page, p: number) {
  await page.evaluate((target) => {
    const tops = [...document.querySelectorAll<HTMLElement>('main > .section')].map((s) => s.getBoundingClientRect().top + scrollY);
    const i = Math.min(Math.floor(target), tops.length - 2);
    const y = target >= tops.length - 1 ? tops[tops.length - 1] : tops[i] + (target - i) * (tops[i + 1] - tops[i]);
    window.scrollTo(0, y);
  }, p);
  await expect.poll(async () => Math.abs(await page.evaluate(() => Number(document.documentElement.dataset.progress)) - p), { timeout: 15000 })
    .toBeLessThan(0.011);
  await page.waitForTimeout(700); // let the smoothing settle and the bloom stabilise
}

test('captures', async ({ page }, info) => {
  const dir = `captures/${info.project.name}`;
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.stage), { timeout: 30000 }).toBe('ready');
  for (let i = 0; i < SECTION_IDS.length; i++) {
    await goToProgress(page, i);
    await page.screenshot({ path: `${dir}/section-${i}-${SECTION_IDS[i]}.png` });
  }
  for (let i = 0; i < SECTION_IDS.length - 1; i++) {
    await goToProgress(page, i + MID);
    await page.screenshot({ path: `${dir}/transition-${i}-${i + 1}.png` });
  }
});

// The decor alone (text hidden), at the moments worth reviewing.
const DECOR = [0, 0.7, 1, 1.45, 1.52, 1.56, 1.6, 1.75];

test('decor', async ({ page }, info) => {
  const dir = `captures/${info.project.name}/decor`;
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.stage), { timeout: 30000 }).toBe('ready');
  // The CSP blocks injected styles: hide the text through the CSSOM instead.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>('.section__sticky, header, footer, .stage-loader, .stage-flash')) el.style.visibility = 'hidden';
  });
  for (const p of DECOR) {
    await goToProgress(page, p);
    await page.screenshot({ path: `${dir}/p${p.toFixed(2)}.png` });
  }
});
