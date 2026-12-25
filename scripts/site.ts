// Makes site-dist: the landing page, with the program in it, and the gallery. The first drawings are in the HTML, so the page also works before the script loads.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { draw } from '../site/draw.ts';
import { FIRST_EXAMPLE, FIRST_STYLE, LOOKS, looksCss, TILES } from '../site/looks.ts';
import { examplesOf } from '../src/help.ts';
import { DRAWN } from '../src/index.ts';
import { TYPES } from '../src/language/grammar.ts';
import { EXAMPLES } from '../src/package.ts';
import { examples } from './drawable.ts';

const root = path.join(import.meta.dirname, '..'), from = (f: string) => path.join(root, 'site', f), to = (f: string) => path.join(root, 'site-dist', f);
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const svg = (name: string, slug: string) => { const r = draw(EXAMPLES[name], FIRST_STYLE, slug); if (r.error) throw new Error(`${name}:${r.error.line}: ${r.error.msg}`); return r.svg; };

const questions: Record<string, string> = { 'Boxes and arrows': 'How it connects', 'Time and order': 'What happens when', 'Blocks and boards': 'Who does what', 'Hierarchy and sets': 'What is part of what', Charts: 'How much', 'Positions and shapes': 'Where it is' };
const groups = [...new Set(Object.values(TYPES).map(t => t.family))].map(name => ({ name, question: questions[name], items: Object.keys(TYPES).filter(t => TYPES[t].family === name).flatMap(t => examplesOf(t)).map(n => examples.find(e => e.name === n)!) }));
for (const g of groups) if (!g.question) throw new Error(`scripts/site.ts: write a question for "${g.name}"`);

fs.rmSync(to(''), { recursive: true, force: true }); fs.mkdirSync(to('gallery'), { recursive: true });
const common: Record<string, string> = {
  address: 'https://thomasrohde.github.io/ddc/', firstStyle: FIRST_STYLE, typeCount: String(DRAWN.length), footer: fs.readFileSync(from('footer.html'), 'utf8').trim(),
  // Selects the style before the page shows.
  early: `<script>{const s=new URLSearchParams(location.search).get('style');if(${JSON.stringify(LOOKS.map(l => l.name))}.includes(s))document.documentElement.dataset.style=s}</script>`,
  fonts: `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&amp;family=Geist+Mono:wght@400;500;600;700&amp;family=Inter:wght@400;500;600;700&amp;family=Instrument+Serif&amp;display=swap">`,
  styles: LOOKS.map(l => `<button type="button" data-pick="${l.name}" aria-pressed="${l.name === FIRST_STYLE}"><span class="dot" style="background:${l.style.palette.accent};border-color:${l.style.palette.paper}"></span>${l.label}</button>`).join(''),
};
const page = (file: string, out: string, parts: Record<string, string>) => {
  const all = { ...common, ...parts };
  fs.writeFileSync(to(out), fs.readFileSync(from(file), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, name: string) => { if (!Object.hasOwn(all, name)) throw new Error(`site/${file}: "${name}" is not known`); return all[name]; }));
};
page('index.html', 'index.html', {
  options: groups.map(g => `<optgroup label="${g.name}">${g.items.map(e => `<option${e.name === FIRST_EXAMPLE ? ' selected' : ''}>${e.name}</option>`).join('')}</optgroup>`).join(''),
  source: escape(EXAMPLES[FIRST_EXAMPLE]), drawing: svg(FIRST_EXAMPLE, 'live'),
  tiles: TILES.map(n => `<button type="button" data-open="${n}"><span class="drawing" aria-hidden="true">${svg(n, `tile-${n}`)}</span>${n}</button>`).join('\n'),
});
// The drawings of the gallery are the files of docs/gallery. A test compares them with the program.
page('gallery.html', 'gallery/index.html', {
  filters: [{ name: '', question: 'All', items: examples }, ...groups].map(g => `<button type="button" data-group="${g.name}" aria-pressed="${!g.name}">${g.question} <span>${g.items.length}</span></button>`).join(''),
  cards: groups.flatMap(g => g.items.map(e => `<a href="../?example=${e.name}#bench" data-keep-style data-example="${e.name}" data-in="${g.name}"><span class="drawing" aria-hidden="true"><noscript><img src="${FIRST_STYLE}/${e.name}.svg" alt="" loading="lazy"></noscript></span><span class="about"><strong>${e.name}</strong>${escape(TYPES[e.type].use)}</span></a>`)).join('\n'),
});
for (const l of LOOKS) fs.cpSync(path.join(root, 'docs/gallery', l.name), to(`gallery/${l.name}`), { recursive: true });
fs.writeFileSync(to('style.css'), `${looksCss()}\n${fs.readFileSync(from('style.css'), 'utf8')}`);
for (const f of ['icon.svg', 'preview.png']) fs.copyFileSync(from(f), to(f));
await build({
  entryPoints: [from('main.ts'), from('worker.ts'), from('gallery.ts')], outdir: to(''), bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning',
  define: { SITE_EXAMPLES: JSON.stringify(EXAMPLES) },
});
