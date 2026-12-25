// The buttons that select a style. All pages of the site use them.
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-pick]')], root = document.documentElement;

export const styleNow = () => root.dataset.style!;

/** Calls `change` with the name to show, for each new style. Calls it at once if the address of the page already selected a style. */
export function onStyle(change: (label: string) => void) {
  const mark = () => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.pick === styleNow()));
    // The other page opens in the same style.
    for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-keep-style]')) { const to = new URL(a.href); to.searchParams.set('style', styleNow()); a.href = to.href; }
  };
  const label = () => buttons.find(b => b.dataset.pick === styleNow())!.textContent!;
  for (const b of buttons) b.addEventListener('click', () => {
    if (b.dataset.pick === styleNow()) return;
    root.dataset.style = b.dataset.pick!;
    const here = new URL(location.href); here.searchParams.set('style', styleNow()); history.replaceState(null, '', here);
    mark(); change(label());
  });
  if (root.dataset.style !== root.dataset.first) { mark(); change(label()); }
}
