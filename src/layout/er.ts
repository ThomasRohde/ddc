import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { chip, chipWidth, isFocal, items, labelMark, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { acyclic, layoutGraph, type Graph } from './graph.ts';
import { word } from '../words.ts';

const PAD = 12, CODES = { PK: 'Primary key', FK: 'Refers to an entity' } as const;
type Code = keyof typeof CODES;
export function er(m: Model, style: Style): Drawing {
  const list = items(m, 'entity'), index = new Map(list.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!), main = m.hints.find(h => h.kind === 'main')?.ids ?? [];
  const HEAD = snap(lineHeight(style, 'name') + 14), ROW = Math.max(24, snap(lineHeight(style, 'category') + 8)), codes = (f: Item): Code[] => [...(f.flags.has('key') ? ['PK' as const] : []), ...(f.flags.has('ref') ? ['FK' as const] : [])];
  const sizes = list.map(e => ({ w: snap(Math.max(144, textWidth(style, 'name', e.args[0]) + 2 * PAD, ...e.children.map(f => textWidth(style, 'category', f.args[0]) + codes(f).reduce((s, c) => s + chipWidth(style, c) + 4, 0) + 2 * PAD + 12)), 8), h: HEAD + e.children.length * ROW + (e.children.length ? 8 : 0) }));
  // The lines have no direction. If an entity has many neighbours, it goes in the middle of them.
  const hub = list.some(x => new Set(m.links.flatMap(l => l.from === x.id ? [l.to] : l.to === x.id ? [l.from] : [])).size > 2);
  const g: Graph = {
    groups: [], peerings: [], nodes: list.map((x, i) => ({ id: x.id!, ...sizes[i], group: -1, fit: 'middle' })),
    edges: acyclic(m.links.map(l => { const i = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, label: l.args[0] ?? null, weight: i >= 0 && main[i + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: false, loose: hub && !main.length, ends: [l.props.from, l.props.to] as [string, string] }; })),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  const p = layoutGraph(g, style), marks: Mark[] = [];
  m.links.forEach((l, i) => marks.push({ t: 'line', role: 'flow', points: p.paths[i], hops: p.hops[i], focal: isFocal(l) }));
  m.links.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l))); p.ends[i].forEach((e, k) => { if (e) marks.push(labelMark(style, 'label', k ? l.props.to : l.props.from, e, isFocal(l))); }); });
  list.forEach((e, i) => { const b = p.nodes[i], focal = isFocal(e);
    marks.push({ t: 'box', role: 'table', box: b }, { t: 'box', role: 'header', box: { x: b.x + 1, y: b.y + 1, w: b.w - 2, h: HEAD - 1 }, focal, upper: true }, { t: 'line', role: 'rule', points: [{ x: b.x, y: b.y + HEAD }, { x: b.x + b.w, y: b.y + HEAD }] }, textMark('name', e.args[0], b.x + PAD, middle(style, 'name', b.y, HEAD), { in: { role: 'header', focal } }));
    e.children.forEach((f, k) => { const y = b.y + HEAD + 4 + k * ROW; marks.push(textMark('category', f.args[0], b.x + PAD, middle(style, 'category', y, ROW))); let x = b.x + b.w - PAD; for (const c of codes(f).reverse()) { marks.push(...chip(style, c, x, y + ROW / 2)); x -= chipWidth(style, c) + 4; } }); });
  const used = new Set(list.flatMap(e => e.children.flatMap(codes))), legend: LegendEntry[] = (Object.keys(CODES) as Code[]).filter(c => used.has(c)).map(c => ({ chip: c, text: word(style, CODES[c]) }));
  if (list.some(isFocal)) legend.unshift({ box: 'header', focal: true, text: word(style, 'Most important') }); else if (m.links.some(isFocal)) legend.unshift({ line: 'flow', focal: true, bare: true, text: word(style, 'Most important') });
  return { marks, area: p.area, legend, crowded: p.crowded, notes: list.map((e, i) => ({ line: e.line, at: p.nodes[i] })) };
}
