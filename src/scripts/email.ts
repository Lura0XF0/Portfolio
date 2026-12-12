/** The address is never written in the HTML: it is rebuilt here from two halves. */
export function assembleEmail(user: string, reversedDomain: string): string {
  return `${user}@${[...reversedDomain].reverse().join('')}`;
}

/** Turns every `a[data-email]` (with `data-u` and `data-d`) into a working mailto link. */
export function hydrateEmailLinks(root: ParentNode): void {
  root.querySelectorAll<HTMLAnchorElement>('a[data-email]').forEach((a) => {
    const address = assembleEmail(a.dataset.u ?? '', a.dataset.d ?? '');
    a.href = `mailto:${address}`;
    if (!('keepText' in a.dataset)) a.textContent = address;
  });
}
