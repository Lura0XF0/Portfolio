// Génère public/og.png (1200×630), l'image de partage : l'accueil du site tel qu'il s'affiche, sans le menu.
// Prérequis : npm run build. Usage : node scripts/make-og.mjs
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const server = spawn(process.execPath, ['scripts/serve-dist.mjs', '--port', '4331'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const local = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH ?? (existsSync(local) ? local : undefined),
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto('http://localhost:4331/');
  await page.waitForFunction(() => document.documentElement.dataset.stage === 'ready', null, { timeout: 30000 });
  await page.evaluate(() => { for (const el of document.querySelectorAll('.site-nav, .scroll-hint, .stage-loader')) el.style.visibility = 'hidden'; });
  await page.waitForTimeout(8000);
  await page.screenshot({ path: 'public/og.png' });
  console.log('public/og.png écrit');
} finally {
  await browser.close();
  server.kill();
}
