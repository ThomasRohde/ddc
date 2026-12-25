import type { Item, Model } from '../language/check.ts';
import { overlaps, snap, type Box, type BoxRole, type Mark } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { chip, chipWidth, items, labelMark, middle, textMark, within, type Drawing, type LegendEntry } from './common.ts';
import { layoutGraph, type Graph, type GraphEdge } from './graph.ts';
import type { Port } from './route.ts';
import { word } from '../words.ts';

const PAD = 12, CASCADE = 'ON DELETE CASCADE', CODES = { PK: 'Primary key', FK: 'Foreign key', UQ: 'Unique', NN: 'Not null' } as const;

export function dbSchema(m: Model, style: Style): Drawing {
  const tables = items(m, 'table'), schemas = items(m, 'schema'), index = new Map(tables.map((x, i) => [x.id!, i])), columns = tables.map(t => t.children.filter(c => c.kind === 'column'));
  const HEAD = snap(lineHeight(style, 'name') + 14), ROW = Math.max(24, snap(lineHeight(style, 'category') + 8)), SMALL = snap(lineHeight(style, 'sub') + 6);
  const codes = (c: Item): (keyof typeof CODES)[] => [...(c.flags.has('key') ? ['PK' as const] : []), ...(c.props.references ? ['FK' as const] : []), ...(c.flags.has('unique') ? ['UQ' as const] : []), ...(c.flags.has('required') ? ['NN' as const] : [])];
  const chips = (c: Item) => codes(c).reduce((a, x) => a + chipWidth(style, x) + 4, 0);
  // A foreign key goes from the middle of one row to the middle of a different row.
  const keys = tables.flatMap((_, i) => columns[i].flatMap((c, row) => { const r = c.props.references; if (!r) return []; const to = index.get(r[0])!; return [{ c, from: i, row, to, toRow: columns[to].findIndex(x => x.args[0] === r[1]) }]; }));
  // A row with two or more arrows is higher, so that each arrow has its own place.
  const ends = tables.map((_, i) => columns[i].map((_, r) => keys.filter(k => k.from === i && k.row === r).length + keys.filter(k => k.to === i && k.toRow === r).length));
  const rowH = ends.map(t => t.map(n => ROW + 12 * Math.max(0, n - 1))), rowY = rowH.map(t => t.map((_, r) => HEAD + t.slice(0, r).reduce((a, h) => a + h, 0)));
  const parts = tables.map((t, i) => { const more = t.children.filter(c => c.kind === 'more').reduce((a, c) => a + c.args[0], 0), indexes = t.children.filter(c => c.kind === 'index').map(c => c.args[0] as string);
    const names = Math.max(0, ...columns[i].map(c => textWidth(style, 'category', c.args[0]))), marks = Math.max(0, ...columns[i].map(chips)), types = Math.max(0, ...columns[i].map(c => textWidth(style, 'sub', c.args[1])));
    const w = snap(Math.max(160, names + marks + types + 2 * PAD + 24, textWidth(style, 'name', t.args[0]) + 2 * PAD, ...indexes.map(x => textWidth(style, 'sub', x) + 2 * PAD)), 8);
    return { more, indexes, types, w, h: HEAD + rowH[i].reduce((a, h) => a + h, 0) + (more ? SMALL : 0) + (indexes.length ? SMALL + 4 + indexes.length * SMALL : 0) + 4 }; });

  const ports = (t: number, row: number) => (b: Box): Port[] => Array.from({ length: ends[t][row] }, (_, i, n = ends[t][row]) => (i - (n - 1) / 2) * 12).flatMap(d => { const y = b.y + rowY[t][row] + rowH[t][row] / 2 + d; return [{ p: { x: b.x + b.w, y }, dir: 0, off: Math.abs(d) }, { p: { x: b.x, y }, dir: 2, off: Math.abs(d) }]; });
  // A table that others refer to is on the left. A reference that closes a loop is a "back" arrow for the layout.
  const reaches = (a: number, b: number, list: GraphEdge[], seen = new Set<number>()): boolean => a === b || !seen.has(a) && (seen.add(a), list.some(e => e.kind === 'back' && e.to === a && reaches(e.from, b, list, seen)));
  // A table with only one neighbour can be on the right side too, if the left side already has a table.
  const near = (t: number) => new Set(keys.flatMap(k => k.from === t ? [k.to] : k.to === t ? [k.from] : [])), side = (k: typeof keys[0]) => near(k.to).size === 1 && near(k.from).size === 2 && [...near(k.from)].every(t => keys.some(q => q.from === k.from && q.to === t)) && keys.filter(q => q.from === k.from).at(-1)!.to === k.to;
  const edges: GraphEdge[] = [];
  for (const k of keys) edges.push({ from: k.from, to: k.to, kind: k.from === k.to || side(k) || reaches(k.from, k.to, edges) ? 'free' : 'back', after: side(k), label: k.c.flags.has('cascade') ? CASCADE : null, weight: k.c.flags.has('cascade') ? 2 : 1, dashed: false, out: ports(k.from, k.row), in: ports(k.to, k.toRow) });
  const g: Graph = { nodes: tables.map((t, i) => ({ id: t.id!, w: parts[i].w, h: parts[i].h, group: t.parent ? schemas.indexOf(t.parent) : -1, fit: 'top' })), groups: schemas.map(s => ({ parent: -1, kind: 'zone', title: s.args[0] })), edges, main: [], ranks: [], peerings: [], reversed: true };

  const p = layoutGraph(g, style), marks: Mark[] = [];
  schemas.forEach((s, i) => { const b = p.groups[i]; marks.push({ t: 'box', role: 'admin', box: b }, textMark('zone', s.args[0], b.x + 12, b.y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))); });
  const deletes = (k: typeof keys[0]) => k.c.flags.has('cascade'), on = (b: Box): BoxRole[] => p.groups.some(q => within(b, q)) ? ['admin'] : [];
  keys.forEach((k, i) => marks.push({ t: 'line', role: 'flow', points: p.paths[i], hops: p.hops[i], arrow: true, focal: deletes(k) }));
  // A label without clear space is not drawn. Then the legend explains the colour.
  const clear = (b: Box, i: number) => !p.nodes.some(n => overlaps(b, n)) && !p.labels.some((o, j) => o && j < i && overlaps(b, o)) && !p.paths.some(l => l.slice(1).some((q, j) => overlaps(b, { x: Math.min(q.x, l[j].x), y: Math.min(q.y, l[j].y), w: Math.abs(q.x - l[j].x), h: Math.abs(q.y - l[j].y) })));
  const named = keys.map((_, i) => !!p.labels[i] && clear(p.labels[i]!, i));
  keys.forEach((_, i) => { const b = p.labels[i]; if (b && named[i]) marks.push(labelMark(style, 'label', CASCADE, b, true, on(b))); });
  tables.forEach((t, i) => { const b = p.nodes[i], q = parts[i], focal = keys.some(k => k.from === i && deletes(k)), right = b.x + b.w - PAD, line = (y: number): Mark => ({ t: 'line', role: 'rule', points: [{ x: b.x, y }, { x: b.x + b.w, y }] });
    marks.push({ t: 'box', role: 'table', box: b }, { t: 'box', role: 'header', box: { x: b.x + 1, y: b.y + 1, w: b.w - 2, h: HEAD - 1 }, focal, upper: true }, line(b.y + HEAD), textMark('name', t.args[0], b.x + PAD, middle(style, 'name', b.y, HEAD), { in: { role: 'header', focal } }));
    let y = b.y + HEAD; const at = right - Math.ceil(q.types) - 8;
    for (const [r, c] of columns[i].entries()) { const h = rowH[i][r]; marks.push(textMark('category', c.args[0], b.x + PAD, middle(style, 'category', y, h)), textMark('sub', c.args[1], right, middle(style, 'sub', y, h), { anchor: 'end' })); let x = at; for (const code of [...codes(c)].reverse()) { marks.push(...chip(style, code, x, y + h / 2)); x -= chipWidth(style, code) + 4; } y += h; }
    if (q.more) { marks.push(textMark('sub', q.more === 1 ? word(style, '+ 1 more column') : word(style, '+ {number} more columns', q.more), b.x + PAD, middle(style, 'sub', y, SMALL))); y += SMALL; }
    if (q.indexes.length) { y += 4; marks.push(line(y), textMark('zone', q.indexes.length === 1 ? word(style, 'Index') : word(style, 'Indexes'), b.x + PAD, middle(style, 'zone', y, SMALL))); y += SMALL; for (const x of q.indexes) { marks.push(textMark('sub', x, b.x + PAD, middle(style, 'sub', y, SMALL))); y += SMALL; } } });
  const used = new Set(columns.flat().flatMap(codes)), legend: LegendEntry[] = (Object.keys(CODES) as (keyof typeof CODES)[]).filter(c => used.has(c)).map(c => ({ chip: c, text: word(style, CODES[c]) }));
  if (keys.some((k, i) => deletes(k) && !named[i])) legend.push({ line: 'flow', focal: true, text: word(style, 'Deleted with the row that it refers to') });
  return { marks, area: p.area, legend };
}
