// A category's details: « Voir le détail » brings the decor into focus, turns the camera to a detail
// of the scene (Stage reads data-detail) and lays the full text on the left. « Fermer », Escape or a
// scroll go back. While they are open the page holds still.
export function initDetails(doc: Document, lock: (on: boolean) => void): void {
  const root = doc.documentElement;
  root.classList.add('has-details');
  let open: { button: HTMLButtonElement; panel: HTMLElement } | null = null;

  const close = (focus = true) => {
    if (!open) return;
    const { button } = open;
    button.setAttribute('aria-expanded', 'false');
    const section = button.closest('main > .section');
    section?.classList.remove('is-detail');
    const box = section?.querySelector<HTMLElement>('.companies');
    if (box) { box.classList.remove('is-company'); box.querySelectorAll('.company-detail').forEach((a) => a.classList.remove('is-open')); }
    delete root.dataset.detail;
    open = null;
    lock(false);
    if (focus) button.focus({ preventScroll: true });
  };
  const showCompany = (button: HTMLButtonElement | null) => {
    const box = (button ?? doc.activeElement)?.closest<HTMLElement>('.companies');
    if (!box) return;
    const id = button?.getAttribute('aria-controls') ?? null;
    box.querySelectorAll<HTMLButtonElement>('button.company').forEach((b) => b.setAttribute('aria-expanded', String(b === button)));
    box.querySelectorAll<HTMLElement>('.company-detail').forEach((a) => a.classList.toggle('is-open', a.id === id));
    box.classList.toggle('is-company', !!id);
    const scroller = box.closest<HTMLElement>('.detail');
    if (scroller) scroller.scrollTop = 0;
    if (id) doc.getElementById(id)?.querySelector<HTMLElement>('.company-back')?.focus({ preventScroll: true });
    else box.querySelector<HTMLElement>('button.company')?.focus({ preventScroll: true });
  };
  const show = (button: HTMLButtonElement) => {
    const panel = doc.getElementById(button.getAttribute('aria-controls')!);
    const section = button.closest<HTMLElement>('main > .section');
    if (!panel || !section) return;
    close(false);
    open = { button, panel };
    button.setAttribute('aria-expanded', 'true');
    root.dataset.detail = section.id;
    section.classList.add('is-detail');
    lock(true);
    panel.querySelector<HTMLElement>('.detail-close')?.focus({ preventScroll: true });
  };

  doc.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const opener = t.closest<HTMLButtonElement>('button.detail-open');
    if (opener) { if (opener.getAttribute('aria-expanded') === 'true') close(); else show(opener); return; }
    if (t.closest('.detail-close')) { close(); return; }
    // Expérience: a company opens (a short fade) to all that was done there; back to the list.
    const company = t.closest<HTMLButtonElement>('button.company');
    if (company) { showCompany(company); return; }
    if (t.closest('.company-back')) showCompany(null);
  });
  // A link elsewhere (the table of contents) leaves the details first: before the page scrolls
  // there (capture phase), since letting the page scroll again resets any scroll under way.
  doc.addEventListener('click', (e) => {
    if (open && (e.target as HTMLElement).closest('a[href^="#"]')) close(false);
  }, { capture: true });
  doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) close(); });
  // A scroll (wheel or swipe) outside the open text goes back to the journey.
  const leave = (e: Event) => { if (open && !(open.panel.closest('.section__text') ?? open.panel).contains(e.target as Node)) close(false); };
  addEventListener('hashchange', () => close(false));
  addEventListener('wheel', leave, { passive: true });
  addEventListener('touchmove', leave, { passive: true });
}
