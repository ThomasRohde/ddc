// Tries saydraw and Mermaid with the same real diagrams, and measures both drawings in the same way in Chromium. It writes test/real/diagrams.json.
//
//   npm install --no-save mermaid@13.0.0 playwright && node scripts/real.mjs
//
// `node scripts/real.mjs new.json` starts from a different list: [{ name, version, license, set, kind, first, src }].
// If a license does not permit a copy, the list has the diagram without its text, and its results stay as they are.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { check, compile, fromMermaid } from '../src/index.ts';
import { embedFonts } from '../src/fonts.ts';
import { DIAGRAMS, MERMAID, MERMAID_TYPES, partsOf, readReal } from './real.ts';

const need = createRequire(path.join(process.env.TOOLS ?? import.meta.dirname, 'x.js')), { chromium } = need('playwright'), root = path.join(path.dirname(need.resolve('mermaid')), '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version; if (version !== MERMAID) throw new Error(`this script needs mermaid@${MERMAID}, and not ${version}.`);
const { default: mermaid } = await import(pathToFileURL(path.join(root, 'dist/index.js')).href);
const missing = mermaid.getRegisteredDiagramsMetadata().map(d => d.id).filter(id => !['error', '---', 'info'].includes(id) && !MERMAID_TYPES.some(t => id.startsWith(t))); if (missing.length) throw new Error(`scripts/real.ts does not have these types of Mermaid: ${missing.join(', ')}`);

const PAGE = 830; // the width of a README on GitHub, in px
const OPEN = /^\(?(MIT|Apache-2\.0|ISC|BSD-[23]-Clause|Unlicense|0BSD|CC0-1\.0)\b/;

// ---------------------------------------------------------------- the measurements
// A drawing is { boxes: [{ name, at }], lines: [{ points, pair }], labels: [{ name, at, line }], texts: [{ name, at, size, box }], w, h, seq }.
const hit = (a, b, g) => a.x < b.x + b.w - g && b.x < a.x + a.w - g && a.y < b.y + b.h - g && b.y < a.y + a.h - g;
const inside = (p, b, g) => p.x > b.x + g && p.x < b.x + b.w - g && p.y > b.y + g && p.y < b.y + b.h - g;
// Arrows that start at the same box, or end at the same box, can share a line: it is one line with branches.
const together = (a, b) => { const [p, q] = [a, b].map(x => String(x).split(/-->|->|>/)); return a === b || p.length > 1 && q.length > 1 && (p[0] === q[0] || p.at(-1) === q.at(-1)); };
function measure({ boxes, lines, labels, texts, w, h, seq }) {
  const out = new Set();
  boxes.forEach((a, i) => { for (const b of boxes.slice(0, i)) if (hit(a.at, b.at, 3)) out.add(`box on box: ${a.name} / ${b.name}`); });
  // In a sequence diagram, a message crosses the lines of other participants. That is correct.
  if (!seq) for (const [i, l] of lines.entries()) {
    const ends = [l.points[0], l.points.at(-1)], through = at => l.points.filter(p => inside(p, at, 4)).length > 2;
    for (const b of boxes) if (!ends.some(p => inside(p, b.at, -14)) && through(b.at)) out.add(`line through a box: ${b.name}`);
    for (const t of labels) if (t.line !== l && through(t.at)) out.add(`line through a label: ${t.name}`);
    for (const o of lines.slice(0, i)) if (!together(o.pair, l.pair) && l.points.filter(p => o.points.some(q => Math.abs(p.x - q.x) < 1.6 && Math.abs(p.y - q.y) < 1.6)).length > 10) out.add('two arrows on one line');
  }
  labels.forEach((a, i) => { for (const b of labels.slice(0, i)) if (hit(a.at, b.at, 3)) out.add(`label on a label: ${a.name} / ${b.name}`); for (const b of boxes) if (hit(a.at, b.at, 3)) out.add(`label on a box: ${a.name} / ${b.name}`); });
  for (const t of texts) {
    if (t.box && !inside({ x: t.at.x, y: t.at.y }, t.box, -3) || t.box && !inside({ x: t.at.x + t.at.w, y: t.at.y + t.at.h }, t.box, -3)) out.add(`text outside its box: ${t.name}`);
    if (t.at.x < -3 || t.at.x + t.at.w > w + 3 || t.at.y < -3 || t.at.y + t.at.h > h + 3) out.add(`text outside the drawing: ${t.name}`);
  }
  return { drawn: true, faults: [...out], size: +(Math.min(...texts.map(t => t.size)) * Math.min(1, PAGE / w)).toFixed(1) };
}

/** Runs in the page. It reads the parts of an SVG of Mermaid. For an SVG of saydraw it reads only the texts. */
function readSvg() {
  const svg = document.querySelector('svg'), view = svg.viewBox.baseVal; svg.style.maxWidth = 'none'; svg.setAttribute('width', view.width); svg.setAttribute('height', view.height);
  const zero = svg.getBoundingClientRect(), at = e => { const b = e.getBoundingClientRect(); return { x: b.x - zero.x, y: b.y - zero.y, w: b.width, h: b.height }; }, name = e => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 50);
  const shape = n => [...n.children].find(c => /^(rect|polygon|circle|ellipse|path)$/.test(c.tagName)) ?? n.querySelector('rect,polygon,circle,ellipse,path') ?? n;
  const lines = [...svg.querySelectorAll('.edgePaths path:not(.marker)')].map(p => {
    const m = p.getScreenCTM(), long = p.getTotalLength(), n = Math.max(2, Math.ceil(long / 3)), g = p.closest('g[data-id]');
    return { id: g?.dataset.id, pair: g?.dataset.ast?.replace(/#\d+$/, ''), points: Array.from({ length: n + 1 }, (_, k) => { const a = p.getPointAtLength(long * k / n); return { x: a.x * m.a + a.y * m.c + m.e - zero.x, y: a.x * m.b + a.y * m.d + m.f - zero.y }; }) };
  });
  return {
    w: view.width, h: view.height, seq: !!svg.querySelector('.messageLine0,.messageLine1'), lines, messages: svg.querySelectorAll('.messageLine0,.messageLine1').length,
    boxes: [...svg.querySelectorAll('g.node')].map(n => ({ name: name(n), at: at(shape(n)) })),
    labels: [...svg.querySelectorAll('g.edgeLabel')].filter(name).map(e => ({ name: name(e), at: at(e.querySelector('rect,text')), id: e.dataset.id })),
    texts: [...svg.querySelectorAll('text')].filter(name).map(t => { const owner = t.closest('g.node') ?? t.closest('g.cluster,g.statediagram-cluster'); return { name: name(t), at: at(t), size: parseFloat(getComputedStyle(t).fontSize), box: owner ? at(shape(owner)) : null }; }),
  };
}
const flat = (marks, dx = 0, dy = 0) => marks.flatMap(m => m.t === 'group' ? flat(m.marks, dx + (m.at?.x ?? 0), dy + (m.at?.y ?? 0)) : [{ ...m, ...(m.box && { box: { ...m.box, x: m.box.x + dx, y: m.box.y + dy } }), ...(m.mask && { mask: { ...m.mask, x: m.mask.x + dx, y: m.mask.y + dy } }), ...(m.points && { points: m.points.map(p => ({ x: p.x + dx, y: p.y + dy })) }) }]);
const steps = line => line.slice(1).flatMap((b, i) => { const a = line[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3)); return Array.from({ length: n }, (_, k) => ({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })); }).concat(line.at(-1));
const gap = (p, b) => Math.max(0, b.x - p.x, p.x - b.x - b.w) + Math.max(0, b.y - p.y, p.y - b.y - b.h);

async function ofMermaid(page, src, id) {
  let svg; try { ({ svg } = await mermaid.render(id, src)); } catch (e) { return { result: { drawn: false, error: String(e.message).split('\n')[0].slice(0, 200) } }; }
  await page.setContent(`<body style="margin:0">${svg}`); const d = await page.evaluate(readSvg); for (const l of d.labels) l.line = d.lines.find(q => q.id === l.id);
  return { result: measure(d), parts: d.boxes.length ? [d.boxes.length, new Set(d.lines.map(l => l.id)).size] : undefined, svg };
}
async function ofSaydraw(page, src) {
  const text = fromMermaid(src); if (!text.ok) return { drawn: false, error: text.errors[0].msg }; const r = compile(text.text, { style: 'editorial' }); if (!r.ok) return { drawn: false, error: r.errors[0].msg };
  await page.setContent(`<body style="margin:0">${embedFonts(r.svg, 'editorial').text}`); await page.evaluate(() => document.fonts.ready); const { texts, w, h } = await page.evaluate(readSvg), marks = flat(r.scene.marks), { links } = check(text.text).model;
  const all = marks.filter(m => m.t === 'box'), boxes = all.filter(m => m.role !== 'zone' && (m.name?.length || m.role === 'note')).map(m => ({ name: (m.name?.length ? m.name : m.sub ?? []).join(' '), at: m.box }));
  const lines = marks.filter(m => m.t === 'line' && m.points.length > 1 && ['flow', 'return', 'async', 'strong', 'weak', 'manual'].includes(m.role)).map((m, i) => ({ points: steps(m.points), pair: `${links[i]?.from}>${links[i]?.to}` }));
  // Two lines of one label are two marks.
  const labels = []; for (const m of marks) if (m.t === 'text' && m.mask) { const last = labels.at(-1)?.at; if (last && last.x === m.mask.x && last.w === m.mask.w && Math.abs(last.y + last.h - m.mask.y) < 4) last.h = m.mask.y + m.mask.h - last.y; else labels.push({ name: m.text, at: { ...m.mask } }); }
  for (const l of labels) { let least = Infinity; for (const q of lines) for (const p of q.points) { const d = gap(p, l.at); if (d < least) { least = d; l.line = q; } } }
  // The box of a text is the smallest one around its middle.
  for (const t of texts) { const mid = { x: t.at.x + t.at.w / 2, y: t.at.y + t.at.h / 2 }; if (!labels.some(l => inside(mid, l.at, -2))) t.box = all.map(m => m.box).filter(b => inside(mid, b, 0)).sort((a, b) => a.w * a.h - b.w * b.h)[0]; }
  return measure({ boxes, lines, labels, texts, w, h, seq: marks.some(m => m.role === 'lifeline') });
}

const started = process.argv[2], list = started ? JSON.parse(fs.readFileSync(started, 'utf8')) : readReal(), pictures = path.join(path.dirname(DIAGRAMS), 'mermaid'), browser = await chromium.launch(), out = [];
fs.rmSync(pictures, { recursive: true, force: true }); fs.mkdirSync(pictures, { recursive: true });
const work = [...list.entries()];
await Promise.all(Array.from({ length: 4 }, async () => { const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  for (let next = work.shift(); next; next = work.shift()) { const [i, x] = next; if (!x.src) { out[i] = x; continue; }
    const m = await ofMermaid(page, x.src, `m${i}`), saydraw = await ofSaydraw(page, x.src), open = OPEN.test(x.license ?? '');
    out[i] = { name: x.name, version: x.version, license: x.license, set: x.set, kind: x.kind, ...(x.first !== undefined && { first: x.first }), ...(m.parts && { parts: m.parts }), mermaid: m.result, saydraw, ...(open && { src: x.src }) };
    if (open && m.result.faults?.length) fs.writeFileSync(path.join(pictures, `${i}.svg`), m.svg); } }));
await browser.close(); fs.writeFileSync(DIAGRAMS, `[\n${out.map(x => JSON.stringify(x)).join(',\n')}\n]\n`);
for (const who of ['saydraw', 'mermaid']) { const drawn = out.filter(x => x[who].drawn), kinds = {}; for (const x of drawn) for (const f of new Set(x[who].faults.map(f => f.split(':')[0]))) kinds[f] = (kinds[f] ?? 0) + 1; console.log(`${who}: ${drawn.length} of ${out.length} drawn, ${drawn.filter(x => !x[who].faults.length).length} with no fault, smallest text ${drawn.map(x => x[who].size).sort((a, b) => a - b)[drawn.length >> 1]} px (median)`, kinds); }
for (const [i, x] of out.entries()) if (x.src && x.saydraw.drawn && x.parts) { const mine = partsOf(check(fromMermaid(x.src).text).model); if (mine.join() !== x.parts.join()) console.log(`${i}: other parts: Mermaid ${x.parts}, saydraw ${mine}`); }
