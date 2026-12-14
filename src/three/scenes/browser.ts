// The picture on the workstation's monitor: a web browser, full screen. First an administration
// portal (devices and their compliance, no brand); while Postes is read, a new tab opens, the site's
// address is typed and the site loads: its home page, with the contact details. On Contact the same
// page is laid over the screen in HTML (Contact.astro, global.css), so the visitor can use it: the
// layout below is the HTML's, in canvas pixels (1024 × 576; the CSS uses 1cqw = 10.24 px).
import { CONTACT, PERSON } from '../../content/site';

export const BROWSER_W = 1024;
export const BROWSER_H = 576;

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ramp = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/** Where the browser is at scroll progress `p`: the new tab (0..1), the address typed, the page loaded. */
export function browserState(p: number) {
  const newTab = smooth(5.07, 5.13, p);
  const typed = ramp(5.14, 5.24, p);
  const loading = ramp(5.25, 5.31, p);
  return { newTab, typed, loading, site: loading >= 1 };
}

export const SITE_ADDRESS = 'maximelubrano.fr';

const C = {
  strip: '#1a1d1c', tab: '#2a2f2d', bar: '#2a2f2d', field: '#171a19', ink: '#e6e8e4', ink2: '#9ca39d',
  faint: 'rgba(230,232,228,0.14)', bg: '#111413', accent: '#9fbba6', onAccent: '#0f1612', card: 'rgba(32,36,34,0.6)',
};

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
}

/** Text cut to fit `max` pixels, with an ellipsis. */
function fit(g: CanvasRenderingContext2D, text: string, max: number): string {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/** Text wrapped to `max` pixels; returns the y after the last line. */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number): number {
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > max && line) { g.fillText(line, x, y); y += lh; line = word; } else line = next;
  }
  if (line) { g.fillText(line, x, y); y += lh; }
  return y;
}

interface Fonts { text: string; display: string }

/** The tab strip and the toolbar (address bar). */
function chrome(g: CanvasRenderingContext2D, f: Fonts, newTab: number, address: string, loading: number) {
  const W = BROWSER_W;
  g.fillStyle = C.strip; g.fillRect(0, 0, W, 34);
  const tabs = ['Appareils, conformité', 'Connexion'];
  const title = loading >= 1 ? PERSON.name : 'Nouvel onglet';
  const widths = [200, 200, 200 * newTab];
  const active = newTab > 0.5 ? 2 : 0;
  let x = 8;
  [...tabs, title].forEach((t, i) => {
    const w = widths[i];
    if (w < 4) return;
    if (i === active) { g.fillStyle = C.tab; round(g, x, 6, w, 28, [8, 8, 0, 0]); g.fill(); }
    g.save(); g.beginPath(); g.rect(x, 6, w - 2, 28); g.clip();
    g.fillStyle = i === 2 ? C.accent : 'rgba(159,187,166,0.55)';
    g.beginPath(); g.arc(x + 16, 20, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = i === active ? C.ink : C.ink2; g.font = `500 12px ${f.text}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText(fit(g, t, w - 60), x + 30, 20.5);
    g.strokeStyle = C.ink2; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x + w - 20, 16); g.lineTo(x + w - 12, 24); g.moveTo(x + w - 12, 16); g.lineTo(x + w - 20, 24); g.stroke();
    g.restore();
    if (i < 2 && i + 1 !== active && i !== active) { g.fillStyle = C.faint; g.fillRect(x + w, 12, 1, 16); }
    x += w + 2;
  });
  g.strokeStyle = C.ink2; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(x + 14, 14); g.lineTo(x + 14, 26); g.moveTo(x + 8, 20); g.lineTo(x + 20, 20); g.stroke();
  // Window controls.
  g.beginPath(); g.moveTo(944, 20); g.lineTo(956, 20); g.stroke();
  g.strokeRect(972, 14.5, 11, 11);
  g.beginPath(); g.moveTo(998, 14); g.lineTo(1010, 26); g.moveTo(1010, 14); g.lineTo(998, 26); g.stroke();

  g.fillStyle = C.bar; g.fillRect(0, 34, W, 38);
  // Back, forward, reload.
  g.beginPath(); g.moveTo(22, 47); g.lineTo(16, 53); g.lineTo(22, 59); g.moveTo(16, 53); g.lineTo(28, 53); g.stroke();
  g.globalAlpha = 0.45; g.beginPath(); g.moveTo(48, 47); g.lineTo(54, 53); g.lineTo(48, 59); g.moveTo(42, 53); g.lineTo(54, 53); g.stroke(); g.globalAlpha = 1;
  g.beginPath(); g.arc(74, 53, 6, -0.3, Math.PI * 1.55); g.stroke();
  g.fillStyle = C.field; round(g, 92, 41, W - 92 - 124, 24, 12); g.fill();
  if (address) {
    g.strokeStyle = C.ink2; g.lineWidth = 1.3;
    round(g, 106, 52, 9, 7, 1.5); g.stroke();
    g.beginPath(); g.arc(110.5, 52, 3, Math.PI, 0); g.stroke();
  }
  g.fillStyle = address ? C.ink : C.ink2; g.font = `400 13px ${f.text}`; g.textBaseline = 'middle';
  g.fillText(address || 'Rechercher ou saisir une adresse', address ? 122 : 108, 53.5);
  g.fillStyle = 'rgba(159,187,166,0.7)'; g.beginPath(); g.arc(W - 34, 53, 10, 0, Math.PI * 2); g.fill();
  // The page loading: a thin bar under the toolbar.
  if (loading > 0 && loading < 1) { g.fillStyle = C.accent; g.fillRect(0, 70, W * loading, 2); }
}

/** The administration portal: devices and their compliance (generic, no brand). */
function portal(g: CanvasRenderingContext2D, f: Fonts, time: number) {
  const top = 72;
  g.fillStyle = '#161918'; g.fillRect(0, top, BROWSER_W, BROWSER_H - top);
  g.fillStyle = '#1c201e'; g.fillRect(0, top, 190, BROWSER_H - top);
  g.font = `500 13px ${f.text}`; g.textBaseline = 'middle';
  ['Tableau de bord', 'Appareils', 'Utilisateurs', 'Stratégies', 'Rapports'].forEach((t, i) => {
    if (i === 1) { g.fillStyle = 'rgba(159,187,166,0.14)'; round(g, 10, top + 18 + i * 36, 170, 30, 6); g.fill(); }
    g.fillStyle = i === 1 ? C.ink : C.ink2;
    round(g, 22, top + 27 + i * 36, 12, 12, 3); g.fill();
    g.fillText(t, 44, top + 33.5 + i * 36);
  });
  g.fillStyle = C.ink; g.font = `600 22px ${f.display}`; g.textBaseline = 'alphabetic';
  g.fillText('Appareils', 222, top + 46);
  g.fillStyle = C.ink2; g.font = `400 13px ${f.text}`;
  g.fillText('Conformité des postes de travail', 222, top + 68);
  const cols = [222, 392, 532, 672, 812];
  g.font = `500 12px ${f.text}`;
  ['Appareil', 'Système', 'Conformité', 'Chiffrement', 'Synchronisation'].forEach((t, i) => g.fillText(t, cols[i], top + 108));
  g.fillStyle = C.faint; g.fillRect(222, top + 118, 780, 1);
  // One device checks again now and then, calmly; the others are compliant.
  const checking = Math.floor(time / 6) % 7;
  const done = (time % 6) > 3.2;
  for (let r = 0; r < 7; r++) {
    const y = top + 146 + r * 40;
    g.fillStyle = C.ink; g.font = `400 13px ${f.text}`;
    g.fillText(`PC-${String(101 + r * 7)}`, cols[0], y);
    g.fillStyle = C.ink2; g.fillText('Windows 11', cols[1], y);
    const ok = r !== checking || done;
    g.fillStyle = ok ? C.accent : 'rgba(230,232,228,0.35)';
    g.beginPath(); g.arc(cols[2] + 5, y - 4, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = ok ? C.ink : C.ink2; g.fillText(ok ? 'Conforme' : 'Vérification…', cols[2] + 18, y);
    g.fillStyle = C.ink2; g.fillText('Activé', cols[3], y);
    g.fillText(r === checking ? 'à l’instant' : `il y a ${2 + r * 3} min`, cols[4], y);
    g.fillStyle = C.faint; g.fillRect(222, y + 16, 780, 1);
  }
}

/** A new tab's empty page. */
function blank(g: CanvasRenderingContext2D) {
  g.fillStyle = '#161918'; g.fillRect(0, 72, BROWSER_W, BROWSER_H - 72);
}

/** The site's home page, with the contact details (the same layout as the HTML over the screen). */
function site(g: CanvasRenderingContext2D, f: Fonts, email: string) {
  const top = 72;
  const bg = g.createRadialGradient(780, top + 120, 20, 780, top + 120, 700);
  bg.addColorStop(0, '#18201c'); bg.addColorStop(1, C.bg);
  g.fillStyle = bg; g.fillRect(0, top, BROWSER_W, BROWSER_H - top);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = C.ink; g.font = `600 15px ${f.display}`; g.fillText(PERSON.name, 64, top + 38);
  g.fillStyle = C.ink2; g.font = `500 13px ${f.text}`; g.textAlign = 'right';
  g.fillText('Contact', 960, top + 38); g.fillText('Parcours', 960 - g.measureText('Contact').width - 24, top + 38);
  g.textAlign = 'left';
  // The hero, left.
  const hx = 64; let y = top + 150;
  g.fillStyle = C.ink; g.font = `600 56px ${f.display}`; g.fillText(PERSON.name, hx, y);
  y += 40; g.font = `400 15px ${f.text}`;
  y = wrap(g, PERSON.role, hx, y, 480, 23);
  g.fillStyle = C.ink2; y = wrap(g, PERSON.study, hx, y, 480, 23);
  y += 12; g.font = `500 12px ${f.text}`;
  let cx = hx;
  for (const d of PERSON.domains) {
    const w = g.measureText(d).width + 24;
    if (cx + w > hx + 496) { cx = hx; y += 34; }
    g.strokeStyle = C.faint; g.lineWidth = 1; round(g, cx + 0.5, y + 0.5, w, 26, 13); g.stroke();
    g.fillStyle = C.ink2; g.fillText(d, cx + 12, y + 17);
    cx += w + 8;
  }
  // The contact card, right.
  const kx = 600; const ky = top + 110; const kw = 360; const kh = 270;
  g.fillStyle = C.card; round(g, kx, ky, kw, kh, 14); g.fill();
  g.strokeStyle = C.faint; round(g, kx + 0.5, ky + 0.5, kw - 1, kh - 1, 14); g.stroke();
  let k = ky + 28 + 24;
  g.fillStyle = C.ink; g.font = `600 24px ${f.display}`; g.fillText('Contact', kx + 28, k);
  k += 30; g.font = `400 14px ${f.text}`;
  k = wrap(g, CONTACT.sentence, kx + 28, k, kw - 56, 21);
  k += 10; g.fillStyle = C.accent; g.font = `500 15px ${f.text}`; g.fillText(email, kx + 28, k);
  k += 26;
  let bx = kx + 28;
  g.font = `500 13px ${f.text}`;
  ['LinkedIn', 'GitHub', 'Télécharger mon CV'].forEach((t, i) => {
    const w = g.measureText(t).width + 32;
    if (bx + w > kx + kw - 28) { bx = kx + 28; k += 44; }
    if (i === 0) { g.fillStyle = C.accent; round(g, bx, k, w, 36, 8); g.fill(); }
    else { g.strokeStyle = 'rgba(230,232,228,0.3)'; round(g, bx + 0.5, k + 0.5, w - 1, 35, 8); g.stroke(); }
    g.fillStyle = i === 0 ? C.onAccent : C.ink; g.fillText(t, bx + 16, k + 23);
    bx += w + 8;
  });
}

/** Draws the browser at progress `p` (time: for the portal's calm checks). */
export function drawBrowser(g: CanvasRenderingContext2D, time: number, p: number, fonts: Fonts, email: string) {
  const b = browserState(p);
  g.clearRect(0, 0, BROWSER_W, BROWSER_H);
  g.textAlign = 'left';
  const address = b.newTab < 0.5 ? 'portail.entreprise.local/appareils' : SITE_ADDRESS.slice(0, Math.round(b.typed * SITE_ADDRESS.length));
  if (b.newTab < 0.5) portal(g, fonts, time);
  else if (b.loading < 1) blank(g);
  else site(g, fonts, email);
  chrome(g, fonts, b.newTab, address, b.loading);
}
