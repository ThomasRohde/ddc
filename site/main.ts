import { draw } from './draw.ts';
import { FIRST_EXAMPLE, LOOKS, TILES } from './looks.ts';

declare const SITE_EXAMPLES: Record<string, string>;

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const source = get<HTMLTextAreaElement>('source'), example = get<HTMLSelectElement>('example'), stage = get('stage'), status = get('status'), breaker = get<HTMLButtonElement>('break');
const styleButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-pick]')];
let before: string | undefined; // the correct text, while the text has the error of the button
let turn = 0;

const styleNow = () => document.documentElement.dataset.style!;

function show() {
  const r = draw(source.value, styleNow(), 'live');
  if (r.svg !== undefined) stage.innerHTML = r.svg; // after an error, the last correct drawing stays
  stage.classList.toggle('old', !!r.error);
  status.classList.toggle('error', !!r.error);
  status.textContent = r.error ? `Line ${r.error.line}: ${r.error.msg}` : r.warning ? `Warning, line ${r.warning.line}: ${r.warning.msg}` : 'The text is correct.';
  breaker.textContent = before === undefined ? 'Make an error' : 'Correct it';
}

/** Draws the small drawings one by one, so that the page can react between them. */
function showTiles() {
  const mine = ++turn, style = styleNow(), left = [...TILES];
  const next = () => {
    const name = left.shift(); if (!name || mine !== turn) return;
    const r = draw(SITE_EXAMPLES[name], style, `tile-${name}`);
    if (r.svg) document.querySelector(`[data-open="${name}"] .drawing`)!.innerHTML = r.svg;
    setTimeout(next);
  };
  setTimeout(next);
}

function open(name: string) {
  example.value = name; source.value = SITE_EXAMPLES[name]; source.scrollTop = 0; before = undefined; show();
}

let wait: ReturnType<typeof setTimeout> | undefined;
source.addEventListener('input', () => { before = undefined; clearTimeout(wait); wait = setTimeout(show, 120); });
example.addEventListener('change', () => open(example.value));

for (const b of styleButtons) b.addEventListener('click', () => {
  document.documentElement.dataset.style = b.dataset.pick!;
  for (const other of styleButtons) other.setAttribute('aria-pressed', String(other === b));
  get('style-name').textContent = LOOKS.find(l => l.name === b.dataset.pick)!.label;
  show(); showTiles();
});

breaker.addEventListener('click', () => {
  if (before !== undefined) { source.value = before; before = undefined; return show(); }
  // Change the places of the first two letters of a word, as a person does by accident.
  const lines = source.value.split('\n'), at = lines.findIndex((l, i) => i > 1 && /^\s*[a-z]{3}/.test(l));
  if (at < 0) return;
  before = source.value; lines[at] = lines[at].replace(/^(\s*)(.)(.)/, '$1$3$2'); source.value = lines.join('\n');
  show();
});

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-open]')) b.addEventListener('click', () => {
  open(b.dataset.open!);
  get('bench').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  example.focus({ preventScroll: true });
});

get('copy').addEventListener('click', async e => {
  const b = e.currentTarget as HTMLButtonElement;
  try { await navigator.clipboard.writeText(get('command').textContent!); b.textContent = 'Copied'; } catch { getSelection()?.selectAllChildren(get('command')); }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
});

// A browser can keep the text of an earlier visit.
if (source.value !== SITE_EXAMPLES[FIRST_EXAMPLE] || example.value !== FIRST_EXAMPLE) open(FIRST_EXAMPLE);
for (const el of document.querySelectorAll<HTMLElement>('[data-needs-script]')) el.hidden = false;
