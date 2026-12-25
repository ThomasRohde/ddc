import type { Model } from '../language/check.ts';
import { snap, type Box, type LineRole, type Mark } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { isFocal, items, labelMark, middle, END_SIZE, lineEnd, textMark, type Drawing, type LegendEntry, type LineEnd } from './common.ts';
import { acyclic, layoutGraph, type Graph, type GraphEdge } from './graph.ts';
import type { Port } from './route.ts';
import { word, type Word } from '../words.ts';

const PAD = 12;
/** The look of each relation: the line, the symbol at its start or its end, and the text in the legend. */
const RELATIONS: Record<string, { line: LineRole; start?: LineEnd; end?: LineEnd; text: Word }> = {
  extends: { line: 'flow', end: 'triangle', text: 'Is a kind of' }, implements: { line: 'return', end: 'triangle', text: 'Implements' }, owns: { line: 'flow', start: 'diamondFull', text: 'Owns' },
  has: { line: 'flow', start: 'diamond', text: 'Has' }, uses: { line: 'async', text: 'Uses' }, knows: { line: 'flow', text: 'Knows' } };

/** A line to a parent goes from the top of the child to the bottom of the parent. */
const along = (dir: 1 | 3) => (b: Box): Port[] => { const out: Port[] = []; for (let d = 0; b.w / 2 - d >= 20; d += 24) for (const s of d ? [d, -d] : [0]) out.push({ p: { x: b.x + b.w / 2 + s, y: dir === 1 ? b.y + b.h : b.y }, dir, off: d / 4 }); return out; };

export function umlClass(m: Model, style: Style): Drawing {
  const list = items(m, 'class', 'abstract', 'interface'), index = new Map(list.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!), main = m.hints.find(h => h.kind === 'main')?.ids ?? [];
  const ROW = snap(lineHeight(style, 'sub') + 6), nh = lineHeight(style, 'name'), th = snap(lineHeight(style, 'chip') + 2), kind = (i: number) => list[i].kind === 'class' ? null : `\u00ab${list[i].kind}\u00bb`;
  const parts = list.map((x, i) => { const groups = ['field', 'method'].map(k => x.children.filter(c => c.kind === k).map(c => c.args[0] as string)).filter(g => g.length), head = snap(nh + 14 + (kind(i) ? th : 0));
    return { groups, head, w: snap(Math.max(144, textWidth(style, 'name', x.args[0]) + 2 * PAD, ...groups.flat().map(t => textWidth(style, 'sub', t) + 2 * PAD)), 8), h: head + groups.reduce((s, g) => s + g.length * ROW + 8, 0) }; });
  // A parent is above its children, and an owner is above its parts.
  const upward = (l: typeof m.links[0]) => l.args[0] === 'extends' || l.args[0] === 'implements';
  const order = acyclic(m.links.map(l => ({ from: index.get(upward(l) ? l.to : l.from)!, to: index.get(upward(l) ? l.from : l.to)! })));
  const g: Graph = {
    down: true, reversed: true, groups: [], peerings: [], nodes: list.map((x, i) => ({ id: x.id!, w: parts[i].w, h: parts[i].h, group: -1, fit: 'middle' })),
    edges: m.links.map((l, i): GraphEdge => { const r = RELATIONS[l.args[0]], k = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: order[i].kind === 'free' || l.args[0] === 'uses' || l.args[0] === 'knows' ? 'free' : upward(l) ? 'back' : 'forward', ...(upward(l) && order[i].kind !== 'free' ? { out: along(3), in: along(1) } : {}), label: l.args[1] ?? null, weight: k >= 0 && main[k + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: r.line !== 'flow', ends: [l.props.from ?? null, l.props.to ?? null], heads: [r.start ? END_SIZE[r.start] : 0, r.end ? END_SIZE[r.end] : style.shape.head] }; }),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  const p = layoutGraph(g, style), marks: Mark[] = [];
  m.links.forEach((l, i) => { const r = RELATIONS[l.args[0]], q = p.paths[i], focal = isFocal(l); marks.push({ t: 'line', role: r.line, points: q, hops: p.hops[i], arrow: !r.start && !r.end, focal }); if (r.start) marks.push(lineEnd(r.start, q[0], q[1], focal)); if (r.end) marks.push(lineEnd(r.end, q.at(-1)!, q.at(-2)!, focal)); });
  m.links.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[1], b, isFocal(l))); p.ends[i].forEach((e, k) => { if (e) marks.push(labelMark(style, 'label', k ? l.props.to : l.props.from, e, isFocal(l))); }); });
  list.forEach((x, i) => { const b = p.nodes[i], q = parts[i], focal = isFocal(x), rule = (y: number): Mark => ({ t: 'line', role: 'rule', points: [{ x: b.x, y }, { x: b.x + b.w, y }] }), k = kind(i), cx = b.x + b.w / 2, into = { role: 'header' as const, focal };
    marks.push({ t: 'box', role: 'table', box: b }, { t: 'box', role: 'header', box: { x: b.x + 1, y: b.y + 1, w: b.w - 2, h: q.head - 1 }, focal, upper: true });
    if (k) marks.push(textMark('chip', k, cx, middle(style, 'chip', b.y + 5, th), { anchor: 'middle', in: into }));
    marks.push(textMark('name', x.args[0], cx, middle(style, 'name', b.y + (k ? th : 0), q.head - (k ? th : 0)), { anchor: 'middle', in: into }));
    let y = b.y + q.head; for (const lines of q.groups) { marks.push(rule(y)); y += 4; for (const t of lines) { marks.push(textMark('sub', t, b.x + PAD, middle(style, 'sub', y, ROW))); y += ROW; } y += 4; } });
  const legend: LegendEntry[] = Object.entries(RELATIONS).filter(([k]) => m.links.some(l => l.args[0] === k)).map(([, r]) => ({ line: r.line, end: r.start ?? r.end, text: word(style, r.text) }));
  if (list.some(isFocal)) legend.unshift({ box: 'header', focal: true, text: word(style, 'Most important') });
  return { marks, area: p.area, legend, crowded: p.crowded, notes: list.map((x, i) => ({ line: x.line, at: p.nodes[i] })) };
}
