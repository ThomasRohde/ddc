// The page with the real diagrams. The reader's browser draws each one when it comes near the window, so the page shows what the program does now.
import { start } from './ask.ts';
import { onStyle, styleNow } from './pick.ts';

type Entry = { source: string; text?: string };
const cards = [...document.querySelectorAll<HTMLElement>('[data-real]')], filters = [...document.querySelectorAll<HTMLButtonElement>('[data-group]')];
const list: Promise<Entry[]> = fetch('real.json').then(r => r.json()), ask = start(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)));

const near = new Set<HTMLElement>(), busy = new Set<HTMLElement>();
async function fill(card: HTMLElement) {
  const style = styleNow(), box = card.querySelector<HTMLElement>('.drawing')!; if (card.dataset.shown === style || busy.has(card)) return; busy.add(card); box.classList.add('old');
  const text = (await list)[Number(card.dataset.real)]?.source; const { drawing: r } = text ? await ask({ kind: 'draw', text, style, slug: `real-${card.dataset.real}` }) : {}; busy.delete(card);
  if (r?.svg) box.innerHTML = r.svg; else if (r?.error) box.textContent = r.error.msg; box.classList.remove('old'); card.dataset.shown = style;
  if (style !== styleNow() && near.has(card)) void fill(card);
}
const eye = new IntersectionObserver(seen => { for (const e of seen) { const card = e.target as HTMLElement; if (e.isIntersecting) { near.add(card); void fill(card); } else near.delete(card); } }, { rootMargin: '200px' });
for (const c of cards) eye.observe(c);
onStyle(() => { for (const c of near) void fill(c); });

for (const f of filters) f.addEventListener('click', () => {
  for (const other of filters) other.setAttribute('aria-pressed', String(other === f));
  for (const c of cards) c.hidden = !!f.dataset.group && !c.dataset.in!.split('|').includes(f.dataset.group);
});

// One diagram in a large window, with its text.
const dialog = document.querySelector<HTMLDialogElement>('dialog')!, part = <T extends HTMLElement>(name: string) => dialog.querySelector<T>(`[data-part="${name}"]`)!;
for (const c of cards) c.querySelector('button')?.addEventListener('click', async () => {
  const at = Number(c.dataset.real), one = (await list)[at]; part('title').textContent = c.querySelector('strong')!.textContent; part('source').textContent = one.source; part('text').textContent = one.text ?? '';
  part('drawing').textContent = 'Drawing...'; part<HTMLAnchorElement>('open').href = `../?style=${encodeURIComponent(styleNow())}&real=${at}#bench`; const other = part('other'); other.hidden = !c.dataset.mermaid; if (c.dataset.mermaid) other.querySelector('img')!.src = `mermaid/${c.dataset.mermaid}`; dialog.showModal(); dialog.scrollTop = 0;
  const { drawing: r } = await ask({ kind: 'draw', text: one.source, style: styleNow(), slug: 'real-open' }); if (r?.svg) part('drawing').innerHTML = r.svg; else part('drawing').textContent = r?.error?.msg ?? '';
});
part('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
for (const el of document.querySelectorAll<HTMLElement>('[data-needs-script]')) el.hidden = false;
