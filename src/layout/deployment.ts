import type { Item, Model } from '../language/check.ts';
import { snap, type Box, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, tagSize, textWidth, type Style } from '../style.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { ports, type Port } from './route.ts';
import { acyclic, arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';

const EDGE = 10, GAP = 6;
export function deployment(m: Model, style: Style): Drawing {
  const zones = items(m, 'zone'), hosts = items(m, 'host'), owner = new Map(items(m, 'artifact').filter(a => a.id).map(a => [a.id!, a])), on = (x: string) => owner.get(x)?.parent!.id ?? x;
  // An arrow of an artifact is an arrow of its host that starts, or ends, at the row of the artifact.
  const links = m.links.map(l => ({ ...l, from: on(l.from), to: on(l.to) })), index = new Map(hosts.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(on(x))!), main = (m.hints.find(h => h.kind === 'main')?.ids ?? []).map(on), ROW = snap(lineHeight(style, 'category') + 10);
  const parts = (x: Item) => x.children.filter(c => c.kind === 'artifact'), extra = hosts.map(x => ({ tag: x.args[1]?.toUpperCase() as string | undefined, badge: x.props.copies ? `x${x.props.copies}` : undefined, icon: x.props.icon as string | undefined, foot: parts(x).length ? parts(x).length * (ROW + GAP) - GAP + EDGE : 0 }));
  const sizes = hosts.map((x, i) => { const s = nodeSize(style, x.args[0], null, extra[i]); return { ...s, w: snap(Math.max(144, s.w, ...parts(x).map(a => textWidth(style, 'category', a.args[0]) + (a.args[1] ? textWidth(style, 'sub', a.args[1]) + 16 : 0) + 2 * EDGE + 20)), 8), h: extra[i].foot ? snap(12 + (extra[i].tag || extra[i].badge ? tagSize(style, 'X').h + 4 : 0) + s.name.length * lineHeight(style, 'name') + 8 + extra[i].foot, 8) : s.h }; });
  const rowY = (a: Item, b: Box) => { const i = index.get(a.parent!.id!)!; return b.y + b.h - extra[i].foot + parts(hosts[i]).indexOf(a) * (ROW + GAP) + ROW / 2; };
  // If the host has only one program, an arrow can also go up or down: it cannot belong to a different program.
  const single = (a: Item) => parts(a.parent!).length === 1;
  const row = (id: string) => { const a = owner.get(id); return a && ((b: Box): Port[] => [...single(a) ? [{ p: { x: b.x + b.w / 2, y: b.y + b.h }, dir: 1, off: 6 }, { p: { x: b.x + b.w / 2, y: b.y }, dir: 3, off: 6 }] : [], ...[0, -6, 6, -12, 12].flatMap(d => { const y = rowY(a, b) + d; return [{ p: { x: b.x + b.w, y }, dir: 0, off: Math.abs(d) }, { p: { x: b.x, y }, dir: 2, off: Math.abs(d) }]; })]); };
  // The other end can be at the same height as that row, so that the arrow is straight.
  const beside = (id: string) => { const a = owner.get(id); return a && ((b: Box, o: Box): Port[] => { const y = rowY(a, o); return [...y >= b.y + 12 && y <= b.y + b.h - 12 ? [{ p: { x: b.x + b.w, y }, dir: 0, off: 0 }, { p: { x: b.x, y }, dir: 2, off: 0 }] : [], ...ports(b).map(q => ({ ...q, off: q.off + 4 }))]; }); };
  // A host with one neighbour can be directly above or below it.
  const alone = (h: string) => links.filter(l => l.from === h || l.to === h).length === 1 && !main.includes(h);
  const order = acyclic(links.filter(l => !l.flags.has('return')).map(l => ({ from: index.get(l.from)!, to: index.get(l.to)! }))), w = Math.max(...sizes.map(s => s.w)); let next = 0;
  const g: Graph = { nodes: hosts.map((x, i) => ({ id: x.id!, w: Math.max(sizes[i].w, w), h: sizes[i].h, group: zones.indexOf(x.parent!), fit: 'middle' })), groups: zones.map(z => ({ parent: z.parent ? zones.indexOf(z.parent) : -1, kind: 'zone', title: z.args[0] })), main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)), peerings: [],
    edges: links.map((l, i) => { const k = main.indexOf(l.from), back = l.flags.has('return'); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: back ? 'back' : order[next++].kind, label: l.args[0] ?? null, out: row(m.links[i].from) ?? beside(m.links[i].to), in: row(m.links[i].to) ?? beside(m.links[i].from), side: [m.links[i].from, m.links[i].to].every(x => !owner.has(x) || single(owner.get(x)!)) && (alone(l.from) || alone(l.to)), weight: k >= 0 && main[k + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: back || l.flags.has('async') }; }) };
  // A long chain is too wide. Then each zone is a column.
  const depth = hosts.map(() => 0); for (const _ of hosts) for (const e of order) if (e.kind === 'forward') depth[e.to] = Math.max(depth[e.to], depth[e.from] + 1);
  if (Math.max(...depth) > 3 && zones.length > 1 && zones.every(z => !z.parent) && !main.length && !g.ranks.length) { g.cols = g.nodes.map(q => q.group); g.even = true; for (const e of g.edges) if (e.kind !== 'back') e.kind = g.cols[e.to] > g.cols[e.from] ? 'forward' : 'free'; }
  const p = layoutGraph(g, style), notes: Drawing['notes'] = [], marks: Mark[] = zones.flatMap((z, i): Mark[] => [{ t: 'box', role: 'zone', box: p.groups[i] }, textMark('zone', z.args[0], p.groups[i].x + 12, p.groups[i].y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))]);
  // The arrow starts at the software, over the border of the host. It ends at the border, because a dark host hides an arrow head.
  m.links.forEach((l, i) => { const [a, b] = p.paths[i]; if (owner.has(l.from) && b && a.y === b.y) p.paths[i][0] = { x: a.x - Math.sign(b.x - a.x) * EDGE, y: a.y }; });
  hosts.forEach((x, i) => { const b = p.nodes[i], focal = isFocal(x), list = parts(x); marks.push({ t: 'box', role: 'service', box: b, name: sizes[i].name, sub: [], focal, ...extra[i], foot: extra[i].foot || undefined });
    list.forEach((a, k) => { const box = { x: b.x + EDGE, y: b.y + b.h - extra[i].foot + k * (ROW + GAP), w: b.w - 2 * EDGE, h: ROW }; const inside = { role: 'artifact', focal: isFocal(a) } as const; if (a.props.why) notes.push({ line: a.line, at: b });
      marks.push({ t: 'box', role: 'artifact', box, focal: isFocal(a) }, textMark('category', a.args[0], box.x + 10, middle(style, 'category', box.y, ROW), { focal: isFocal(a), in: inside })); if (a.args[1]) marks.push(textMark('sub', a.args[1], box.x + box.w - 10, middle(style, 'sub', box.y, ROW), { anchor: 'end', in: inside })); }); });
  marks.push(...arrowMarks(style, m.links, p));
  const soft = items(m, 'artifact').some(isFocal), focal = soft || hosts.some(isFocal), legend: LegendEntry[] = focal ? [{ box: soft ? 'artifact' : 'service', focal: true, text: 'Most important' }] : [];
  return { marks, area: p.area, legend: [...legend, ...arrowLegend(m.links, focal, { async: 'Asynchronous' })], crowded: p.crowded, notes };
}
