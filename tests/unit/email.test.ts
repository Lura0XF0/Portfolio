// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { assembleEmail, hydrateEmailLinks } from '../../src/scripts/email';

describe('email', () => {
  it('assembles the address from the user and the reversed domain', () => {
    expect(assembleEmail('maxime.lubrano', 'rf.liamtoh')).toBe('maxime.lubrano@hotmail.fr');
  });

  it('turns [data-email] links into mailto links showing the address', () => {
    document.body.innerHTML = '<a data-email data-u="maxime.lubrano" data-d="rf.liamtoh">Écrire</a>';
    hydrateEmailLinks(document);
    const a = document.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('mailto:maxime.lubrano@hotmail.fr');
    expect(a.textContent).toBe('maxime.lubrano@hotmail.fr');
  });

  it('keeps the link text when data-keep-text is set', () => {
    document.body.innerHTML = '<a data-email data-keep-text data-u="a" data-d="moc.b">Me contacter</a>';
    hydrateEmailLinks(document);
    expect(document.querySelector('a')!.textContent).toBe('Me contacter');
    expect(document.querySelector('a')!.getAttribute('href')).toBe('mailto:a@b.com');
  });
});
