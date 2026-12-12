/** Mobile menu: collapses the nav behind a button only once this script runs. */
export function initMenu(doc: Document): void {
  const button = doc.querySelector<HTMLButtonElement>('.menu-button');
  const nav = doc.getElementById('site-nav');
  if (!button || !nav) return;
  doc.documentElement.classList.add('menu-ready');
  button.hidden = false;

  const setOpen = (open: boolean) => {
    nav.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false); });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') { setOpen(false); button.focus(); }
  });
}
