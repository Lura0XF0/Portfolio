// Génère public/fallback.webp : une image fixe du décor de l'accueil, pour les navigateurs sans WebGL.
// Prérequis : npm run build. Usage : node scripts/make-fallback.mjs
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const server = spawn(process.execPath, ['scripts/serve-dist.mjs', '--port', '4330'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const local = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROMIUM_PATH ?? (existsSync(local) ? local : undefined),
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto('http://localhost:4330/');
  await page.waitForFunction(() => document.documentElement.dataset.stage === 'ready', null, { timeout: 20000 });
  await page.evaluate(() => { for (const el of document.querySelectorAll('main, header, footer, .stage-loader')) el.style.visibility = 'hidden'; });
  await page.waitForTimeout(800);
  const png = (await page.screenshot()).toString('base64');
  const webp = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    c.getContext('2d').drawImage(bmp, 0, 0);
    const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.72 });
    return [...new Uint8Array(await blob.arrayBuffer())];
  }, png);
  writeFileSync('public/fallback.webp', Buffer.from(webp));
  console.log(`public/fallback.webp écrit (${webp.length} octets)`);
} finally {
  await browser.close();
  server.kill();
}
