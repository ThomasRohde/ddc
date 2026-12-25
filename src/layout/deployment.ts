import type { Item, Model } from '../language/check.ts';
import { snap, type Box, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, tagSize, textWidth, type Style } from '../style.ts';
import { isFocal, items, labelBox, labelLines, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { ports, type Port } from './route.ts';
import { acyclic, arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';
import { word } from '../words.ts';

const EDGE = 10, GAP = 6;
export function deployment(m: Model, style: Style): Drawing {
  const zones = items(m, 'zone'), hosts = items(m, 'host'), owner = new Map(items(m, 'artifact').filter(a => a.id).map(a => [a.id!, a])), on = (x: string) => owner.get(x)?.parent!.id ?? x;
  // An arrow of an artifact is an arrow of its host that starts, or ends, at the row of the artifact.
  const near = m.links.filter(l => on(l.from) === on(l.to)), far = m.links.filter(l => !near.includes(l)), links = far.map(l => ({ ...l, from: on(l.from), to: on(l.to) })), index = new Map(hosts.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(on(x))!), main = (m.hints.find(h => h.kind === 'main')?.ids ?? []).map(on), ROW = snap(lineHeight(style, 'category') + 10);
  const parts = (x: Item) => x.children.filter(c => c.kind === 'artifact');
  // An arrow between two programs of one host needs space between their rows.
  const link = (x: Item, k: number) => { const a = parts(x)[k]?.id, b = parts(x)[k + 1]?.id; return a && b ? near.find(l => l.from === a && l.to === b || l.from === b && l.to === a) : undefined; }, LINK = snap(Math.max(28, ...near.map(l => l.args[0] ? labelBox(style, l.args[0]).h + 12 : 0)));
  /** The top of row `k`, or the end of the last row. */
  const below = (x: Item, k: number) => parts(x).slice(0, k).reduce((y, _, i, all) => y + ROW + (link(x, i) ? LINK : i === parts(x).length - 1 && all.length === parts(x).length ? 0 : GAP), 0);
  const extra = hosts.map(x => ({ tag: x.args[1]?.toUpperCase() as string | undefined, badge: x.props.copies ? `x${x.props.copies}` : undefined, icon: x.props.icon as string | undefined, foot: parts(x).length ? below(x, parts(x).length) + EDGE : 0 }));
  const sizes = hosts.map((x, i) => { const s = nodeSize(style, x.args[0], null, extra[i]); return { ...s, w: snap(Math.max(144, s.w, ...parts(x).map(a => textWidth(style, 'category', a.args[0]) + (a.args[1] ? textWidth(style, 'sub', a.args[1]) + 16 : 0) + 2 * EDGE + 20), ...parts(x).map((_, k) => { const t = link(x, k)?.args[0]; return t ? labelBox(style, t).w + 2 * EDGE + 44 : 0; })), 8), h: extra[i].foot ? snap(12 + (extra[i].tag || extra[i].badge ? tagSize(style, 'X').h + 4 : 0) + s.name.length * lineHeight(style, 'name') + 8 + extra[i].foot, 8) : s.h }; });
  const rowY = (a: Item, b: Box) => { const i = index.get(a.parent!.id!)!; return b.y + b.h - extra[i].foot + below(hosts[i], parts(hosts[i]).indexOf(a)) + ROW / 2; };
  // If the host has only one program, an arrow can also go up or down: it cannot belong to a different program.
  const single = (a: Item) => parts(a.parent!).length === 1;
  const row = (id: string) => { const a = owner.get(id); return a && ((b: Box): Port[] => [...single(a) ? [{ p: { x: b.x + b.w / 2, y: b.y + b.h }, dir: 1, off: 6 }, { p: { x: b.x + b.w / 2, y: b.y }, dir: 3, off: 6 }] : [], ...[0, -6, 6, -12, 12].flatMap(d => { const y = rowY(a, b) + d; return [{ p: { x: b.x + b.w, y }, dir: 0, off: Math.abs(d) }, { p: { x: b.x, y }, dir: 2, off: Math.abs(d) }]; })]); };
  // The other end can be at the same height as that row, so that the arrow is straight.
  const beside = (id: string) => { const a = owner.get(id); return a && ((b: Box, o: Box): Port[] => { const y = rowY(a, o); return [...y >= b.y + 12 && y <= b.y + b.h - 12 ? [{ p: { x: b.x + b.w, y }, dir: 0, off: 0 }, { p: { x: b.x, y }, dir: 2, off: 0 }] : [], ...ports(b).map(q => ({ ...q, off: q.off + 4 }))]; }); };
  // A host with one neighbour can be directly above or below it.
  const alone = (h: string) => links.filter(l => l.from === h || l.to === h).length === 1 && !main.includes(h);
  const order = acyclic(links.filter(l => !l.flags.has('return')).map(l => ({ from: index.get(l.from)!, to: index.get(l.to)! }))), w = Math.max(...sizes.map(s => s.w)); let next = 0;
  // If all arrows are between programs, the hosts move down a little, so that these arrows are straight.
  const rows = far.length > 0 && far.every(l => owner.has(l.from) && owner.has(l.to));
  const g: Graph = { nodes: hosts.map((x, i) => ({ id: x.id!, w: Math.max(sizes[i].w, w), h: sizes[i].h, group: zones.indexOf(x.parent!), fit: rows ? 'top' : 'middle' })), groups: zones.map(z => ({ parent: z.parent ? zones.indexOf(z.parent) : -1, kind: 'zone', title: z.args[0] })), main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)), peerings: [],
    edges: links.map((l, i) => { const k = main.indexOf(l.from), back = l.flags.has('return'); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: back ? 'back' : order[next++].kind, label: l.args[0] ?? null, out: row(far[i].from) ?? beside(far[i].to), in: row(far[i].to) ?? beside(far[i].from), side: [far[i].from, far[i].to].every(x => !owner.has(x) || single(owner.get(x)!)) && (alone(l.from) || alone(l.to)), weight: k >= 0 && main[k + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: back || l.flags.has('async') }; }) };
  // A long chain is too wide. Then each zone is a column.
  const depth = hosts.map(() => 0); for (const _ of hosts) for (const e of order) if (e.kind === 'forward') depth[e.to] = Math.max(depth[e.to], depth[e.from] + 1);
  if (Math.max(...depth) > 3 && zones.length > 1 && zones.every(z => !z.parent) && !main.length && !g.ranks.length) { g.cols = g.nodes.map(q => q.group); g.even = true; for (const e of g.edges) if (e.kind !== 'back') e.kind = g.cols[e.to] > g.cols[e.from] ? 'forward' : 'free'; }
  const p = layoutGraph(g, style), notes: Drawing['notes'] = [], marks: Mark[] = zones.flatMap((z, i): Mark[] => [{ t: 'box', role: 'zone', box: p.groups[i] }, textMark('zone', z.args[0], p.groups[i].x + 12, p.groups[i].y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))]);
  // The arrow starts at the software, over the border of the host. It also ends at the software, but not in a focal host, because a strong colour can hide an arrow head.
  const inside = (id: string) => owner.has(id) && !isFocal(owner.get(id)!.parent!);
  far.forEach((l, i) => { const q = p.paths[i], [a, b] = q, [y, z] = q.slice(-2); if (owner.has(l.from) && b && a.y === b.y) q[0] = { x: a.x - Math.sign(b.x - a.x) * EDGE, y: a.y }; if (inside(l.to) && z && y.y === z.y) q[q.length - 1] = { x: z.x + Math.sign(z.x - y.x) * EDGE, y: z.y }; });
  hosts.forEach((x, i) => { const b = p.nodes[i], focal = isFocal(x), list = parts(x); marks.push({ t: 'box', role: list.length ? 'table' : 'service', box: b, name: sizes[i].name, sub: [], focal, ...extra[i], foot: extra[i].foot || undefined });
    list.forEach((a, k) => { const box = { x: b.x + EDGE, y: b.y + b.h - extra[i].foot + below(x, k), w: b.w - 2 * EDGE, h: ROW }; const inside = { role: 'artifact', focal: isFocal(a) } as const; if (a.props.why) notes.push({ line: a.line, at: b });
      marks.push({ t: 'box', role: 'artifact', box, focal: isFocal(a) }, textMark('category', a.args[0], box.x + 10, middle(style, 'category', box.y, ROW), { focal: isFocal(a), in: inside })); if (a.args[1]) marks.push(textMark('sub', a.args[1], box.x + box.w - 10, middle(style, 'sub', box.y, ROW), { anchor: 'end', in: inside }));
      const l = link(x, k); if (!l) return; const down = l.from === a.id, y1 = box.y + ROW, y2 = y1 + LINK, lx = box.x + 20, text = l.args[0] ? labelLines(style, l.args[0]) : [], lh = style.text.label.size * 1.15;
      marks.push(...arrowMarks(style, [{ ...l, args: [null] }], { ...p, paths: [[{ x: lx, y: down ? y1 : y2 }, { x: lx, y: down ? y2 : y1 }]], hops: [[]], labels: [null] }), ...text.map((t, j) => textMark('label', t, lx + 10, middle(style, 'label', y1 + LINK / 2 + (j - text.length / 2) * lh, lh), { focal: isFocal(l), in: { role: 'table', focal } }))); }); });
  marks.push(...arrowMarks(style, far, p));
  const soft = items(m, 'artifact').some(isFocal), focal = soft || hosts.some(isFocal), legend: LegendEntry[] = focal ? [{ box: soft ? 'artifact' : 'service', focal: true, text: word(style, 'Most important') }] : [];
  return { marks, area: p.area, legend: [...legend, ...arrowLegend(style, m.links, focal, { async: word(style, 'Asynchronous') })], crowded: p.crowded, notes };
}
