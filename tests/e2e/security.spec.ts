import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { watchPage } from './helpers';

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? htmlFiles(p) : p.endsWith('.html') ? [p] : [];
  });
}

test('built HTML has no inline script, style element or style attribute', () => {
  const files = htmlFiles('dist');
  expect(files.length).toBeGreaterThan(0);
  for (const f of files) {
    const html = readFileSync(f, 'utf8');
    expect(html, f).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/i);
    expect(html, f).not.toMatch(/<style[\s>]/i);
    expect(html, f).not.toMatch(/\sstyle=/i);
  }
});

test('served page sends the security headers', async ({ request }) => {
  const res = await request.get('/');
  expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
});

test('page loads with no CSP violation, error or foreign request', async ({ page }) => {
  const problems = watchPage(page);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(problems).toEqual([]);
});
