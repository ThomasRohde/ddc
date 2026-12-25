import { start } from './ask.ts';
import { onStyle, styleNow } from './pick.ts';

declare const SITE_EXAMPLES: Record<string, string>;
let ask: ReturnType<typeof start> | undefined; // only for a style that the reader made

const cards = [...document.querySelectorAll<HTMLElement>('[data-example]')], filters = [...document.querySelectorAll<HTMLButtonElement>('[data-group]')];
const files = new Map<string, Promise<string>>();

/** The SVG goes into the page, because an image cannot use the fonts of the page. */
async function fill(card: HTMLElement) {
  const at = `${styleNow()}/${card.dataset.example}.svg`; if (card.dataset.shown === at) return;
  card.dataset.shown = at; const own = styleNow(), name = card.dataset.example!;
  if (document.documentElement.dataset.style === 'taste') { ask ??= start(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1))); const { drawing: r } = await ask({ kind: 'draw', text: SITE_EXAMPLES[name], style: own, slug: `card-${name}` }); if (card.dataset.shown === at && r?.svg) card.querySelector('.drawing')!.innerHTML = r.svg; return; }
  if (!files.has(at)) files.set(at, fetch(at).then(r => { if (!r.ok) throw new Error(at); return r.text(); }));
  try {
    const svg = await files.get(at)!; if (card.dataset.shown !== at) return;
    card.querySelector('.drawing')!.innerHTML = svg.replace(/<style>[^]*?<\/style>/, '').replace(/^(<svg [^>]*?) width="[\d.]+" height="[\d.]+"/, '$1');
  } catch { files.delete(at); delete card.dataset.shown; }
}

const near = new Set<HTMLElement>();
const eye = new IntersectionObserver(list => { for (const e of list) { const card = e.target as HTMLElement; if (e.isIntersecting) { near.add(card); void fill(card); } else near.delete(card); } }, { rootMargin: '600px' });
for (const c of cards) eye.observe(c);

onStyle(() => { for (const c of near) void fill(c); });

for (const f of filters) f.addEventListener('click', () => {
  for (const other of filters) other.setAttribute('aria-pressed', String(other === f));
  for (const c of cards) c.hidden = !!f.dataset.group && c.dataset.in !== f.dataset.group;
});
for (const el of document.querySelectorAll<HTMLElement>('[data-needs-script]')) el.hidden = false;
