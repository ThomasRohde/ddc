import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, tagSize, textWidth, type Style } from '../style.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { acyclic, arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';

const EDGE = 10, GAP = 6;
export function deployment(m: Model, style: Style): Drawing {
  const zones = items(m, 'zone'), hosts = items(m, 'host'), index = new Map(hosts.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!), main = m.hints.find(h => h.kind === 'main')?.ids ?? [], ROW = snap(lineHeight(style, 'category') + 10);
  const parts = (x: Item) => x.children.filter(c => c.kind === 'artifact'), extra = hosts.map(x => ({ tag: x.args[1]?.toUpperCase() as string | undefined, badge: x.props.copies ? `x${x.props.copies}` : undefined, icon: x.props.icon as string | undefined, foot: parts(x).length ? parts(x).length * (ROW + GAP) - GAP + EDGE : 0 }));
  const sizes = hosts.map((x, i) => { const s = nodeSize(style, x.args[0], null, extra[i]); return { ...s, w: snap(Math.max(144, s.w, ...parts(x).map(a => textWidth(style, 'category', a.args[0]) + (a.args[1] ? textWidth(style, 'sub', a.args[1]) + 16 : 0) + 2 * EDGE + 20)), 8), h: extra[i].foot ? snap(12 + (extra[i].tag || extra[i].badge ? tagSize(style, 'X').h + 4 : 0) + s.name.length * lineHeight(style, 'name') + 8 + extra[i].foot, 8) : s.h }; });
  // A host with one neighbour can be directly above or below it.
  const alone = (h: string) => m.links.filter(l => l.from === h || l.to === h).length === 1 && !main.includes(h);
  const order = acyclic(m.links.filter(l => !l.flags.has('return')).map(l => ({ from: index.get(l.from)!, to: index.get(l.to)! }))), w = Math.max(...sizes.map(s => s.w)); let next = 0;
  const g: Graph = { nodes: hosts.map((x, i) => ({ id: x.id!, w: Math.max(sizes[i].w, w), h: sizes[i].h, group: zones.indexOf(x.parent!), fit: 'middle' })), groups: zones.map(z => ({ parent: z.parent ? zones.indexOf(z.parent) : -1, kind: 'zone', title: z.args[0] })), main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)), peerings: [],
    edges: m.links.map(l => { const k = main.indexOf(l.from), back = l.flags.has('return'); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: back ? 'back' : order[next++].kind, label: l.args[0] ?? null, side: alone(l.from) || alone(l.to), weight: k >= 0 && main[k + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: back || l.flags.has('async') }; }) };
  // A long chain is too wide. Then each zone is a column.
  const depth = hosts.map(() => 0); for (const _ of hosts) for (const e of order) if (e.kind === 'forward') depth[e.to] = Math.max(depth[e.to], depth[e.from] + 1);
  if (Math.max(...depth) > 3 && zones.length > 1 && zones.every(z => !z.parent) && !main.length && !g.ranks.length) { g.cols = g.nodes.map(q => q.group); g.even = true; for (const e of g.edges) if (e.kind !== 'back') e.kind = g.cols[e.to] > g.cols[e.from] ? 'forward' : 'free'; }
  const p = layoutGraph(g, style), marks: Mark[] = zones.flatMap((z, i): Mark[] => [{ t: 'box', role: 'zone', box: p.groups[i] }, textMark('zone', z.args[0], p.groups[i].x + 12, p.groups[i].y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))]);
  marks.push(...arrowMarks(style, m.links, p));
  hosts.forEach((x, i) => { const b = p.nodes[i], focal = isFocal(x), list = parts(x); marks.push({ t: 'box', role: 'service', box: b, name: sizes[i].name, sub: [], focal, ...extra[i], foot: extra[i].foot || undefined });
    list.forEach((a, k) => { const box = { x: b.x + EDGE, y: b.y + b.h - extra[i].foot + k * (ROW + GAP), w: b.w - 2 * EDGE, h: ROW }; marks.push({ t: 'box', role: 'artifact', box }, textMark('category', a.args[0], box.x + 10, middle(style, 'category', box.y, ROW), { in: { role: 'artifact' } })); if (a.args[1]) marks.push(textMark('sub', a.args[1], box.x + box.w - 10, middle(style, 'sub', box.y, ROW), { anchor: 'end', in: { role: 'artifact' } })); }); });
  const focal = hosts.some(isFocal), legend: LegendEntry[] = focal ? [{ box: 'service', focal: true, text: 'Most important' }] : [];
  return { marks, area: p.area, legend: [...legend, ...arrowLegend(m.links, focal, { async: 'Asynchronous' })], crowded: p.crowded };
}
