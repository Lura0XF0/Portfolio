import { expect, test, type Page } from '@playwright/test';
import { SECTION_IDS } from '../../src/content/site';
import { REST_END, scrollYForProgress } from '../../src/scripts/scroll/progress';

const MID = REST_END + (1 - REST_END) / 2;

async function goToProgress(page: Page, p: number) {
  const tops = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main > .section')].map((s) => s.getBoundingClientRect().top + scrollY));
  const rest = REST_END * Math.min(...tops.slice(1).map((t, i) => t - tops[i]));
  await page.evaluate((y) => window.scrollTo(0, y), scrollYForProgress(p, tops, rest));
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
const DECOR = [1.6, 1.63, 1.65, 1.66, 1.67, 1.69];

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
