// Makes site-dist: the landing page, with the program in it, and the gallery. The first drawings are in the HTML, so the page also works before the script loads.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { draw } from '../site/draw.ts';
import { FIRST_EXAMPLE, FIRST_STYLE, LOOKS, looksCss, TASTES, TILES } from '../site/looks.ts';
import { examplesOf, NOTATION, page as helpPage, RULES } from '../src/help.ts';
import { check, DRAWN, fromMermaid, makeStyle, TASTE } from '../src/index.ts';
import { TYPES } from '../src/language/grammar.ts';
import { EXAMPLES as FILES } from '../src/package.ts';
import { examples } from './drawable.ts';
import { MERMAID, MERMAID_TYPES, readReal, type Real } from './real.ts';
import { keyOf, START } from '../site/first.ts';
import { broken, SUBJECTS } from '../site/subjects.ts';

const root = path.join(import.meta.dirname, '..'), from = (f: string) => path.join(root, 'site', f), to = (f: string) => path.join(root, 'site-dist', f);
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const EXAMPLES: Record<string, string> = { start: START, ...FILES };
const svg = (name: string, slug: string, style = FIRST_STYLE) => { const r = draw(EXAMPLES[name], style, slug); if (r.error) throw new Error(`${name}:${r.error.line}: ${r.error.msg}`); return r.svg; };

const questions: Record<string, string> = { 'Boxes and arrows': 'How it connects', 'Time and order': 'What happens when', 'Blocks and boards': 'Who does what', 'Hierarchy and sets': 'What is part of what', Charts: 'How much', 'Positions and shapes': 'Where it is' };
const groups = [...new Set(Object.values(TYPES).map(t => t.family))].map(name => ({ name, question: questions[name], items: Object.keys(TYPES).filter(t => TYPES[t].family === name).flatMap(t => examplesOf(t)).map(n => examples.find(e => e.name === n)!) }));
for (const g of groups) if (!g.question) throw new Error(`scripts/site.ts: write a question for "${g.name}"`);

/** The key below the text, for each type. */
const keys = Object.fromEntries(Object.keys(TYPES).filter(t => DRAWN.includes(t)).map(t => { const key = keyOf(t === 'graph' ? START : EXAMPLES[examplesOf(t)[0]], TYPES[t].family === 'Boxes and arrows' ? 'A box' : undefined); return [t, `${key.length ? `<dl>${key.map(k => `<div><dt>${escape(k.line)}</dt><dd>${escape(k.says)}</dd></div>`).join('')}</dl>` : ''}<a href="https://github.com/ThomasRohde/saydraw/blob/main/docs/REFERENCE.md#${t}">All lines of ${t}</a>`]; }));

/** The help that goes in the request for an AI assistant: the rules, and three types that fit most stories. */
const RULES_FOR_AI = [RULES, NOTATION, 'Use the type `graph`. Use `sequence` only if the order of the messages in time is the subject, and `gantt` only for a plan with dates. The type `graph` does not have `async` and `return`: use `weak` for a dotted arrow, and nothing special for a loop.', ...['graph', 'sequence', 'gantt'].map(t => helpPage(t))].join('\n\n');

fs.rmSync(to(''), { recursive: true, force: true }); for (const f of ['gallery', 'real']) fs.mkdirSync(to(f), { recursive: true });
const common: Record<string, string> = {
  address: 'https://thomasrohde.github.io/saydraw/', firstStyle: FIRST_STYLE, typeCount: String(DRAWN.length), footer: fs.readFileSync(from('footer.html'), 'utf8').trim(),
  // Selects the style before the page shows.
  early: `<script>{const s=new URLSearchParams(location.search).get('style');if(${JSON.stringify(LOOKS.map(l => l.name))}.includes(s))document.documentElement.dataset.style=s}</script>`,
  fonts: `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&amp;family=Geist+Mono:wght@400;500;600;700&amp;family=Inter:wght@400;500;600;700&amp;family=Instrument+Serif&amp;family=Literata:wght@400;600&amp;family=Nunito:wght@400;600;700&amp;family=Patrick+Hand&amp;display=swap">`,
  styles: LOOKS.map(l => `<button type="button" data-pick="${l.name}" aria-pressed="${l.name === FIRST_STYLE}"><span class="dot" style="background:${l.style.palette.accent};border-color:${l.style.palette.paper}"></span>${l.label}</button>`).join('') + '<button type="button" data-own aria-pressed="false"><span class="dot many"></span>your own</button>',
  taste: `<div class="taste" data-taste hidden role="group" aria-label="Your own style"><div class="choices"><label>colour<input type="color" value="#0a7d5a"></label>${(Object.keys(TASTE) as (keyof typeof TASTE)[]).map(k => `<label>${k === 'light' ? 'light or dark' : k}<select autocomplete="off"><option value="">any</option>${Object.keys(TASTE[k]).map(w => `<option>${w}</option>`).join('')}</select></label>`).join('')}<button type="button" data-random>Surprise me</button></div><p><code></code> <output></output></p></div>`,
};
const page = (file: string, out: string, parts: Record<string, string>) => {
  const all = { ...common, ...parts };
  fs.writeFileSync(to(out), fs.readFileSync(from(file), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, name: string) => { if (!Object.hasOwn(all, name)) throw new Error(`site/${file}: "${name}" is not known`); return all[name]; }));
};
// The real diagrams. A diagram whose license does not permit a copy is only a line in the list.
const real = readReal(), shown = real.flatMap((x, at) => x.src ? [{ ...x, src: x.src, at }] : []), hidden = real.filter(x => !x.src), count = (who: 'saydraw' | 'mermaid', f: (r: Real['saydraw']) => boolean = () => true) => real.filter(x => x[who].drawn && f(x[who])).length;
const clean = (r: Real['saydraw']) => r.drawn && !r.faults.length, fresh = real.filter(x => x.set === 2), middle = (who: 'saydraw' | 'mermaid') => { const s = real.flatMap(x => { const r = x[who]; return r.drawn ? [r.size] : []; }).sort((a, b) => a - b); return s[s.length >> 1]; };
const packages = new Set(real.map(x => x.name)).size, row = (name: string, saydraw: string | number, mermaid: string | number) => `<tr><th scope="row">${name}</th><td>${saydraw}</td><td>${mermaid}</td></tr>`;
const results = `<table class="results"><thead><tr><td></td><th scope="col">Saydraw</th><th scope="col">Mermaid ${MERMAID}</th></tr></thead><tbody>${row('Diagrams drawn', count('saydraw'), count('mermaid'))}${row('Drawings with no measured fault', count('saydraw', clean), count('mermaid', clean))}${row('Smallest text in a README, median', `${middle('saydraw')} px`, `${middle('mermaid')} px`)}</tbody></table>`;
const said = (who: string, r: Real['saydraw']) => !r.drawn ? `${who} does not draw it: ${r.error}` : r.faults.length ? `${who}: ${r.faults[0]}${r.faults.length > 1 ? `, and ${r.faults.length - 1} more` : ''}` : '';
const KIND: Record<string, string> = { flowchart: 'Flowchart', graph: 'Flowchart', sequencediagram: 'Sequence', statediagram: 'State', classdiagram: 'Class', erdiagram: 'Data' }, kindOf = (x: Real) => KIND[x.kind.toLowerCase().replace('-v2', '')] ?? 'Other', bad = (r: Real['saydraw']) => !clean(r);
const realFilters: [string, (x: Real) => boolean][] = [...['Flowchart', 'Sequence', 'State', 'Class', 'Data', 'Other'].map((k): [string, (x: Real) => boolean] => [k, x => kindOf(x) === k]), ['Saydraw has a problem', x => bad(x.saydraw)], ['Mermaid has a problem', x => bad(x.mermaid)]];
const paperOf = (taste: string) => makeStyle(taste).style.palette.paper, npm = (x: Real) => `<a href="https://www.npmjs.com/package/${x.name}/v/${x.version}">${x.name}</a>`;
page('real.html', 'real/index.html', {
  realCount: String(real.length), realPackages: String(packages), results,
  filters: `<button type="button" data-group="" aria-pressed="true">All <span>${shown.length}</span></button>` + realFilters.map(([name, f]) => `<button type="button" data-group="${name}" aria-pressed="false">${name} <span>${shown.filter(f).length}</span></button>`).join(''),
  cards: shown.map((x, i) => { const notes = [said('Saydraw', x.saydraw), said('Mermaid', x.mermaid)].filter(Boolean); return `<article data-real="${i}" data-in="${realFilters.filter(([, f]) => f(x)).map(([n]) => n).join('|')}"${x.mermaid.drawn && x.mermaid.faults.length ? ` data-mermaid="${x.at}.svg"` : ''}><button type="button" aria-label="Open the diagram of ${x.name}"><span class="drawing"></span></button><div class="about"><strong>${npm(x)}</strong>${x.license}${notes.map(n => `<p class="problem">${escape(n)}</p>`).join('')}</div></article>`; }).join('\n'),
  hidden: hidden.map(x => `<li>${npm(x)}, ${kindOf(x).toLowerCase()}: ${escape([said('Saydraw', x.saydraw), said('Mermaid', x.mermaid)].filter(Boolean).join('. ') || 'both programs draw it')}</li>`).join('\n'), hiddenCount: String(hidden.length),
  setCount: String(real.length - fresh.length), freshCount: String(fresh.length), freshFirst: String(fresh.filter(x => x.first).length), mermaid: MERMAID,
});
fs.writeFileSync(to('real/real.json'), JSON.stringify(shown.map(x => { const r = fromMermaid(x.src); return { source: x.src, text: r.ok ? r.text : undefined }; })));
// The folder is there only if Mermaid has a drawing with a fault that we can show.
const faulty = path.join(root, 'test/real/mermaid'); if (fs.existsSync(faulty)) fs.cpSync(faulty, to('real/mermaid'), { recursive: true });

// The errors on the page are what the program says about the mistakes.
const subjects = SUBJECTS.map(s => { const text = EXAMPLES[s.example], error = check(broken(text, s)).errors[0]; if (!text.includes(s.from) || !error) throw new Error(`site/subjects.ts: ${s.example} has no mistake`); return { s, error }; });
page('index.html', 'index.html', {
  results, realCount: String(real.length), realPackages: String(packages),
  tastes: TASTES.map(([taste, name], i) => `<button type="button" data-wear="${escape(taste)}" style="background:${paperOf(taste)}"><span class="drawing" aria-hidden="true">${svg(name, `taste-${i}`, taste)}</span><code>${escape(taste)}</code></button>`).join('\n'),
  mermaid: MERMAID, mermaidTypes: MERMAID_TYPES.join(', '), subjects: subjects.map(({ s, error }) => `<article><button type="button" data-open="${s.example}" aria-label="Open ${s.example} in the editor"><span class="drawing">${svg(s.example, `tile-${s.example}`)}</span></button><h3>${escape(s.task)}</h3><p>${escape(s.does)}</p><div class="mistake"><button type="button" data-mistake="${s.example}">${escape(s.mistake)}</button><p><span>Saydraw then says</span><span class="mono">Line ${error.line}: ${escape(error.msg)}</span></p></div></article>`).join('\n'),
  key: keys.graph, options: `<option selected value="start">start here</option>` + groups.map(g => `<optgroup label="${g.name}">${g.items.map(e => `<option>${e.name}</option>`).join('')}</optgroup>`).join(''),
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
  entryPoints: [from('main.ts'), from('worker.ts'), from('gallery.ts'), from('real.ts')], outdir: to(''), bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'warning',
  define: { SITE_EXAMPLES: JSON.stringify(EXAMPLES), SITE_KEYS: JSON.stringify(keys), SITE_RULES: JSON.stringify(RULES_FOR_AI) },
});
