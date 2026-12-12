import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const raw = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');

/** Headers of the `/*` block, as name → value. */
function globalHeaders(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  let inGlobal = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { inGlobal = line.trim() === '/*'; continue; }
    if (!inGlobal) continue;
    const i = line.indexOf(':');
    out[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return out;
}

const h = globalHeaders(raw);
const csp = h['content-security-policy'] ?? '';

describe('public/_headers', () => {
  it.each([
    "default-src 'self'", "script-src 'self'", "object-src 'none'",
    "base-uri 'self'", "frame-ancestors 'none'", "form-action 'none'",
  ])('CSP contains %s', (d) => expect(csp).toContain(d));

  it.each(['unsafe-inline', 'unsafe-eval', 'http:', 'https:', '*'])('CSP never allows %s', (bad) => {
    expect(csp).not.toContain(bad);
  });

  it('sets the other security headers', () => {
    expect(h['strict-transport-security']).toBe('max-age=63072000; includeSubDomains');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['cross-origin-opener-policy']).toBe('same-origin');
    for (const f of ['camera', 'microphone', 'geolocation', 'usb', 'payment']) {
      expect(h['permissions-policy']).toContain(`${f}=()`);
    }
  });
});
