// Génère public/og.png (1200×630), l'image de partage. Usage : node scripts/make-og.mjs
import { chromium } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const font = (p) => pathToFileURL(resolve('node_modules/@fontsource-variable', p)).href;
const html = `<!doctype html><html><head><style>
@font-face{font-family:Sora;src:url(${font('sora/files/sora-latin-wght-normal.woff2')}) format('woff2');font-weight:100 800}
@font-face{font-family:Inter;src:url(${font('inter/files/inter-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
html,body{margin:0;width:1200px;height:630px;background:#061316;color:#DCEFF2;overflow:hidden}
body{display:flex;flex-direction:column;justify-content:flex-end;padding:0 88px 96px;box-sizing:border-box;position:relative}
.dot{position:absolute;right:190px;top:170px;width:18px;height:18px;border-radius:50%;background:#3FE0FF;box-shadow:0 0 40px 12px rgba(63,224,255,.45)}
.ring{position:absolute;right:120px;top:100px;width:158px;height:158px;border-radius:50%;border:1.5px solid rgba(63,224,255,.3)}
h1{font:700 112px/0.92 Sora;letter-spacing:-.045em;margin:0 0 32px}
p{font:400 30px/1.4 Inter;margin:0;max-width:880px}
p+p{color:#8FB3B8;margin-top:6px}
</style></head><body><div class="ring"></div><div class="dot"></div>
<h1>Maxime Lubrano</h1>
<p>Responsable des systèmes et de la sécurité informatique chez Akelion, en alternance.</p>
<p>Mastère Expert Cybersécurité, Ynov Toulouse</p>
</body></html>`;

const local = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe');
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH ?? (existsSync(local) ? local : undefined) });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
await browser.close();
console.log('public/og.png écrit');
