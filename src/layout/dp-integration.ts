import type { Model } from '../language/check.ts';
import type { Box, Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { bands, isFocal, items, textMark, type Drawing, type LegendEntry } from './common.ts';
import { acyclic, arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';
import type { Port } from './route.ts';
import { word } from '../words.ts';

/** The places where an arrow can touch a wide bar: above or below the other box. Another box has its usual places. */
export const side = (bar: boolean) => !bar ? undefined : (b: Box, o: Box): Port[] => { const cx = o.x + o.w / 2, dir = o.y > b.y ? 1 : 3, y = dir === 1 ? b.y + b.h : b.y, out: Port[] = [];
  if (cx > b.x && cx < b.x + b.w) for (const d of [0, -24, 24, -48, 48]) { const x = cx + d; if (x > b.x + 12 && x < b.x + b.w - 12) out.push({ p: { x, y }, dir, off: Math.abs(d) / 2 }); }
  else for (const d of [0, -12, 12, -24, 24]) if (b.h / 2 - Math.abs(d) >= 12) out.push({ p: { x: cx < b.x ? b.x : b.x + b.w, y: b.y + b.h / 2 + d }, dir: cx < b.x ? 2 : 0, off: Math.abs(d) });
  return out; };

export function dpIntegration(m: Model, style: Style): Drawing {
  const platform = items(m, 'platform')[0], nodes = items(m, 'source', 'bar', 'component', 'consumer'), index = new Map(nodes.map((x, i) => [x.id!, i])), kind = (i: number) => nodes[i].kind, isBar = (i: number) => kind(i) === 'bar';
  // The components are in columns: a component is on the right of the ones that send data to it.
  const rank = nodes.map(() => 0), inner = acyclic(m.links.map(l => ({ from: index.get(l.from)!, to: index.get(l.to)! })).filter(e => kind(e.from) === 'component' && kind(e.to) === 'component'));
  for (const _ of nodes) for (const e of inner) if (e.kind === 'forward') rank[e.to] = Math.max(rank[e.to], rank[e.from] + 1);
  const last = 1 + Math.max(...rank), cols = nodes.map((x, i) => x.kind === 'source' ? 0 : x.kind === 'consumer' ? last + 1 : 1 + rank[i]), sizes = nodes.map(x => nodeSize(style, x.args[0], x.args[1], { icon: x.props.icon }));
  // A bar that only controls the others is at the top.
  const ruler = nodes.findIndex((x, i) => isBar(i) && !m.links.some(l => l.to === x.id));
  const g: Graph = { nodes: nodes.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: ['bar', 'component'].includes(x.kind) ? 0 : -1, tall: x.kind === 'component' && ['from', 'to'].some(k => m.links.filter(l => l[k as 'from'] === x.id).length > 1), ...(isBar(i) ? { to: last, top: i === ruler } : {}) })), groups: [{ parent: -1, kind: 'zone', title: platform.args[0] }], cols, even: true, main: [], ranks: [], peerings: [],
    widths: Array.from({ length: last + 1 }, (_, c) => c ? Math.ceil(Math.max(textWidth(style, 'zone', platform.args[0]), ...sizes.filter((_, i) => isBar(i)).map(s => s.w)) / last) : 0),
    edges: m.links.map(l => { const from = index.get(l.from)!, to = index.get(l.to)!, both = [from, to].some(isBar) && [from, to].every(i => ['bar', 'component'].includes(kind(i))); return { from, to, kind: !both && cols[to] > cols[from] ? 'forward' : 'free', label: l.args[0] ?? null, weight: isFocal(l) ? 2 : 1, dashed: l.flags.has('async') || l.flags.has('return'), out: side(isBar(from)), in: side(isBar(to)) }; }) };
  const p = layoutGraph(g, style), b = p.groups[0], marks: Mark[] = [{ t: 'box', role: 'zone', box: b }, textMark('zone', platform.args[0], b.x + 12, b.y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))];
  marks.push(...arrowMarks(style, m.links, p)); nodes.forEach((x, i) => marks.push({ t: 'box', role: x.kind === 'source' ? 'external' : x.kind === 'consumer' ? 'input' : x.kind === 'bar' ? 'band' : 'service', box: p.nodes[i], name: sizes[i].name, sub: sizes[i].sub, icon: x.props.icon, focal: isFocal(x) }));
  const foot = bands(style, items(m, 'footer'), p.area.x, p.area.y + p.area.h, p.area.w), focal = nodes.some(isFocal); marks.push(...foot.marks);
  const legend: LegendEntry[] = focal ? [{ box: 'service', focal: true, text: word(style, 'Most important') }] : [];
  return { marks, area: { ...p.area, h: p.area.h + foot.h }, legend: [...legend, ...arrowLegend(style, m.links, focal, { async: word(style, 'Starts or controls') })], crowded: p.crowded };
}
