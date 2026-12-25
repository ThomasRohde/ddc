// Makes site-dist: the landing page, with the program in it. The first drawings are in the HTML, so the page also works before the script loads.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { draw } from '../site/draw.ts';
import { FIRST_EXAMPLE, FIRST_STYLE, LOOKS, looksCss, SHOWN, TILES } from '../site/looks.ts';
import { DRAWN } from '../src/index.ts';
import { EXAMPLES } from '../src/package.ts';

const root = path.join(import.meta.dirname, '..'), from = (f: string) => path.join(root, 'site', f), to = (f: string) => path.join(root, 'site-dist', f);
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const svg = (name: string, slug: string) => { const r = draw(EXAMPLES[name], FIRST_STYLE, slug); if (r.error) throw new Error(`${name}:${r.error.line}: ${r.error.msg}`); return r.svg; };

fs.rmSync(to(''), { recursive: true, force: true }); fs.mkdirSync(to(''));
const parts: Record<string, string> = {
  address: 'https://thomasrohde.github.io/ddc/', firstStyle: FIRST_STYLE, typeCount: String(DRAWN.length),
  options: SHOWN.map(n => `<option${n === FIRST_EXAMPLE ? ' selected' : ''}>${n}</option>`).join(''),
  styles: LOOKS.map(l => `<button type="button" data-pick="${l.name}" aria-pressed="${l.name === FIRST_STYLE}"><span class="dot" style="background:${l.style.palette.accent};border-color:${l.style.palette.paper}"></span>${l.label}</button>`).join(''),
  source: escape(EXAMPLES[FIRST_EXAMPLE]), drawing: svg(FIRST_EXAMPLE, 'live'),
  tiles: TILES.map(n => `<button type="button" data-open="${n}"><span class="drawing" aria-hidden="true">${svg(n, `tile-${n}`)}</span>${n}</button>`).join('\n'),
};
fs.writeFileSync(to('index.html'), fs.readFileSync(from('index.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, name: string) => { if (!Object.hasOwn(parts, name)) throw new Error(`site/index.html: "${name}" is not known`); return parts[name]; }));
fs.writeFileSync(to('style.css'), `${looksCss()}\n${fs.readFileSync(from('style.css'), 'utf8')}`);
for (const f of ['icon.svg', 'preview.png']) fs.copyFileSync(from(f), to(f));
await build({
  entryPoints: [from('main.ts')], outfile: to('main.js'), bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning',
  define: { SITE_EXAMPLES: JSON.stringify(Object.fromEntries(SHOWN.map(n => [n, EXAMPLES[n]]))) },
});
