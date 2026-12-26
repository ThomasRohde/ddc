// The buttons that select a style, and the controls that make one from a taste. All pages of the site use them.
import { makeStyle } from '../src/taste.ts';
import { fieldOf, varsOf } from './looks.ts';

const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-pick]')], root = document.documentElement, panel = document.querySelector<HTMLElement>('[data-taste]');
const own = document.querySelector<HTMLButtonElement>('[data-own]'), colour = panel?.querySelector<HTMLInputElement>('input[type=color]'), words = [...panel?.querySelectorAll<HTMLSelectElement>('select') ?? []], command = panel?.querySelector<HTMLElement>('code'), note = panel?.querySelector<HTMLElement>('output');

/** The name of a style, or the words of a taste. The program understands both. */
export const styleNow = () => root.dataset.style === 'taste' ? root.dataset.taste! : root.dataset.style!;

const tasteOf = () => [colour!.value, ...words.map(w => w.value).filter(Boolean)].join(' ');
/** Gives the page the colours, the corners and the fonts of the taste. */
function dress(taste: string) {
  const made = makeStyle(taste); root.dataset.style = 'taste'; root.dataset.taste = taste;
  for (const [k, v] of Object.entries(varsOf(made.style, fieldOf(made.style)))) root.style.setProperty(k, v);
  if (command) command.textContent = `saydraw diagram.dd --style "${taste}"`; if (note) note.textContent = made.notes.join(' ');
}
/** Puts the words of a taste in the controls. */
function fill(taste: string) {
  if (!panel) return; const parts = taste.split(/\s+/), hex = parts.find(p => /^#[0-9a-f]{6}$/i.test(p)); if (hex) colour!.value = hex;
  for (const w of words) w.value = [...w.options].find(o => o.value && parts.includes(o.value))?.value ?? '';
}

/** Calls `change` with the name to show, for each new style. Calls it at once if the address of the page already selected a style. */
export function onStyle(change: (label: string) => void) {
  const mark = () => {
    const mine = root.dataset.style === 'taste'; for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.pick === styleNow()));
    own?.setAttribute('aria-pressed', String(mine)); if (panel) panel.hidden = !mine;
    // The other page opens in the same style.
    for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-keep-style]')) { const to = new URL(a.href); to.searchParams.set('style', styleNow()); a.href = to.href; }
  };
  const label = () => root.dataset.style === 'taste' ? 'your own' : buttons.find(b => b.dataset.pick === styleNow())!.textContent!;
  const show = () => { const here = new URL(location.href); here.searchParams.set('style', styleNow()); history.replaceState(null, '', here); mark(); change(label()); };
  for (const b of buttons) b.addEventListener('click', () => { if (b.dataset.pick === styleNow()) return; root.dataset.style = b.dataset.pick!; root.removeAttribute('style'); show(); });
  const mine = () => { dress(tasteOf()); show(); };
  own?.addEventListener('click', mine); for (const b of document.querySelectorAll<HTMLButtonElement>('[data-wear]')) b.addEventListener('click', () => { fill(b.dataset.wear!); dress(b.dataset.wear!); show(); document.getElementById('bench')?.scrollIntoView({ block: 'start' }); }); let wait: ReturnType<typeof setTimeout> | undefined;
  // A person moves the pointer over many colours. The page follows, and the drawings come after that.
  colour?.addEventListener('input', () => { dress(tasteOf()); clearTimeout(wait); wait = setTimeout(show, 180); }); for (const w of words) w.addEventListener('change', mine);
  panel?.querySelector('[data-random]')?.addEventListener('click', () => {
    const below = (n: number) => Math.floor(Math.random() * n); colour!.value = '#' + [0, 0, 0].map(() => below(256).toString(16).padStart(2, '0')).join('');
    for (const w of words) w.selectedIndex = below(w.options.length); mine();
  });
  const asked = new URLSearchParams(location.search).get('style') ?? '';
  if (root.dataset.style !== root.dataset.first) { mark(); change(label()); } else if (/[#\s]/.test(asked)) try { fill(asked); dress(asked); mark(); change(label()); } catch { /* the address has a taste that is not correct */ }
}
