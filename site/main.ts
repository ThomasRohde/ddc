import { start } from './ask.ts';
import { FIRST_EXAMPLE, TILES } from './looks.ts';
import { onStyle, styleNow } from './pick.ts';
import { broken, SUBJECTS } from './subjects.ts';

declare const SITE_EXAMPLES: Record<string, string>;

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const source = get<HTMLTextAreaElement>('source'), example = get<HTMLSelectElement>('example'), stage = get('stage'), status = get('status'), breaker = get<HTMLButtonElement>('break'), convert = get<HTMLButtonElement>('convert');
let written = ''; // the Saydraw text of a diagram in a different language, such as Mermaid
const savers = [...document.querySelectorAll<HTMLButtonElement>('[data-save]')];
let before: string | undefined; // the correct text, while the text has the error of the button
let turn = 0;

let latest = 0; const ask = start(1, () => { status.classList.add('error'); status.textContent = 'The program did not load. Load the page again.'; });

const FAULT = 'The program has a fault. It is not an error in your text. Try a different order of the lines.';
async function show() {
  const mine = ++latest; breaker.textContent = before === undefined ? 'Make an error' : 'Correct it';
  const slow = setTimeout(() => { if (mine === latest) status.textContent = 'Drawing...'; }, 400);
  const { drawing: r, fault } = await ask({ kind: 'draw', text: source.value, style: styleNow(), slug: 'live' }); clearTimeout(slow);
  if (mine !== latest) return; // the text has changed again
  const bad = !r || !!r.error;
  if (r?.svg !== undefined) stage.innerHTML = r.svg; // after an error, the last correct drawing stays
  if (fault) console.error(fault);
  stage.classList.toggle('old', bad);
  status.classList.toggle('error', bad);
  status.textContent = !r ? FAULT : r.error ? `Line ${r.error.line}: ${r.error.msg}` : r.warning ? `Warning, line ${r.warning.line}: ${r.warning.msg}` : 'The text is correct.';
  written = r?.svg !== undefined && r.text || ''; convert.hidden = !written; breaker.hidden = !!written; if (written) status.textContent = `This is ${r?.svg !== undefined && r.from}, and Saydraw can draw it.`;
  for (const b of savers) b.disabled = bad;
}

/** Draws the small drawings one by one, so that a change of the text does not wait for all of them. */
async function showTiles() {
  const mine = ++turn, style = styleNow();
  for (const name of [...SUBJECTS.map(s => s.example), ...TILES]) {
    const { drawing: r } = await ask({ kind: 'draw', text: SITE_EXAMPLES[name], style, slug: `tile-${name}` }); if (mine !== turn) return;
    if (r?.svg) document.querySelector(`[data-open="${name}"] .drawing`)!.innerHTML = r.svg;
  }
}

function open(name: string) {
  example.value = name; source.value = SITE_EXAMPLES[name]; source.scrollTop = 0; before = undefined; show();
}

function goToBench() {
  get('bench').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  example.focus({ preventScroll: true });
}

let wait: ReturnType<typeof setTimeout> | undefined;
source.addEventListener('input', () => { before = undefined; clearTimeout(wait); wait = setTimeout(show, 120); });
example.addEventListener('change', () => open(example.value));

onStyle(label => { get('style-name').textContent = label === 'your own' ? 'in your own style' : `in the ${label} style`; show(); showTiles(); });

for (const b of savers) b.addEventListener('click', async () => {
  const { file: f } = await ask({ kind: b.dataset.save as 'svg' | 'pptx', text: source.value, style: styleNow() }); if (!f) return show();
  const a = document.createElement('a'); a.href = URL.createObjectURL(f.data); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
});

breaker.addEventListener('click', () => {
  if (before !== undefined) { source.value = before; before = undefined; return show(); }
  // Change the places of the first two letters of a word, as a person does by accident.
  const lines = source.value.split('\n'), at = lines.findIndex((l, i) => i > 1 && /^\s*[a-z]{3}/.test(l));
  if (at < 0) return;
  before = source.value; lines[at] = lines[at].replace(/^(\s*)(.)(.)/, '$1$3$2'); source.value = lines.join('\n');
  show();
});

convert.addEventListener('click', () => { source.value = written; source.scrollTop = 0; show(); });

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-open]')) b.addEventListener('click', () => {
  open(b.dataset.open!); goToBench();
});
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-mistake]')) b.addEventListener('click', async () => {
  // The correct drawing comes first, so that it stays behind the error.
  const s = SUBJECTS.find(x => x.example === b.dataset.mistake)!, text = SITE_EXAMPLES[s.example]; open(s.example); goToBench(); await show();
  if (source.value !== text) return;
  before = text; source.value = broken(text, s); show();
});

get('copy').addEventListener('click', async e => {
  const b = e.currentTarget as HTMLButtonElement;
  try { await navigator.clipboard.writeText(get('command').textContent!); b.textContent = 'Copied'; } catch { getSelection()?.selectAllChildren(get('command')); }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
});

// The gallery opens the page with the name of an example. A browser can also keep the text of an earlier visit.
const asked = new URLSearchParams(location.search), wanted = asked.get('example') ?? '', number = asked.get('real'), first = Object.hasOwn(SITE_EXAMPLES, wanted) ? wanted : FIRST_EXAMPLE;
if (number) fetch('real/real.json').then(r => r.json()).then((list: { source: string }[]) => { source.value = list[Number(number)]?.source ?? SITE_EXAMPLES[first]; show(); }).catch(() => open(first));
else if (source.value !== SITE_EXAMPLES[first] || example.value !== first) open(first);
for (const el of document.querySelectorAll<HTMLElement>('[data-needs-script]')) el.hidden = false;
