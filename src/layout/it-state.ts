import type { Model } from '../language/check.ts';
import type { BoxRole, Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { bands, isFocal, items, KINDS, kindTag, textMark, type Drawing, type LegendEntry } from './common.ts';
import { acyclic, arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';
import { word } from '../words.ts';

const TALL = 4;                                                               // a zone with more items gets two columns or more
export function itState(m: Model, style: Style): Drawing {
  const zones = items(m, 'zone'), nodes = items(m, ...Object.keys(KINDS)), index = new Map(nodes.map((x, i) => [x.id!, i])), zone = nodes.map(x => zones.indexOf(x.parent!));
  const sizes = nodes.map(x => nodeSize(style, x.args[0], x.args[1], { tag: kindTag(style, x.kind), icon: x.props.icon })), cols = nodes.map(() => 0), widths: number[] = [], order = acyclic(m.links.map(l => ({ from: index.get(l.from)!, to: index.get(l.to)! })));
  let first = 0; zones.forEach((z, k) => { const own = nodes.flatMap((_, i) => zone[i] === k ? [i] : []), n = Math.max(1, Math.ceil(own.length / TALL)), rank = new Map(own.map(i => [i, 0]));
    for (let pass = 0; pass < own.length; pass++) for (const e of order) if (e.kind === 'forward' && rank.has(e.from) && rank.has(e.to)) rank.set(e.to, Math.max(rank.get(e.to)!, rank.get(e.from)! + 1));
    [...own].sort((a, b) => rank.get(a)! - rank.get(b)! || a - b).forEach((i, at) => { cols[i] = first + Math.floor(at * n / own.length); });
    for (let c = 0; c < n; c++) widths.push(Math.ceil((textWidth(style, 'zone', z.args[0]) - 8) / n)); first += n; });
  const g: Graph = { nodes: nodes.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: zone[i] })), groups: zones.map(z => ({ parent: -1, kind: 'zone', title: z.args[0] })), cols, widths, even: true, main: [], ranks: [], peerings: [],
    edges: m.links.map(l => { const from = index.get(l.from)!, to = index.get(l.to)!; return { from, to, kind: cols[to] > cols[from] ? 'forward' : 'free', label: l.args[0] ?? null, weight: isFocal(l) ? 2 : 1, dashed: ['async', 'return', 'manual'].some(f => l.flags.has(f)) }; }) };
  const p = layoutGraph(g, style), marks: Mark[] = zones.flatMap((z, i): Mark[] => [{ t: 'box', role: 'zone', box: p.groups[i] }, textMark('zone', z.args[0], p.groups[i].x + 12, p.groups[i].y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))]);
  marks.push(...arrowMarks(style, m.links, p)); nodes.forEach((x, i) => marks.push({ t: 'box', role: x.kind as BoxRole, box: p.nodes[i], name: sizes[i].name, sub: sizes[i].sub, tag: kindTag(style, x.kind), icon: x.props.icon, focal: isFocal(x) }));
  const foot = bands(style, items(m, 'footer'), p.area.x, p.area.y + p.area.h, p.area.w); marks.push(...foot.marks);
  const legend: LegendEntry[] = nodes.some(isFocal) ? [{ box: 'service', focal: true, text: word(style, 'Problem') }] : [];
  if (!style.node.tags) for (const [k, [, text]] of Object.entries(KINDS)) if (nodes.some(x => x.kind === k && !isFocal(x))) legend.push({ box: k as BoxRole, text: word(style, text) });
  return { marks, area: { ...p.area, h: p.area.h + foot.h }, legend: [...legend, ...arrowLegend(style, m.links, nodes.some(isFocal))], crowded: p.crowded };
}
