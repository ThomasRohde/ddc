import type { Item, Link, Model } from '../language/check.ts';
import { snap, type BoxRole, type Data, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { isFocal, items, textMark, type Drawing, type LegendEntry } from './common.ts';
import { layoutGraph, type Graph } from './graph.ts';

const PROCESS = 32, SINK = 24;
export function sbgn(m: Model, style: Style): Drawing {
  const nodes = items(m, 'molecule', 'process', 'sink'), area = items(m, 'compartment')[0], index = new Map(nodes.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!);
  const size = (x: Item) => x.kind === 'molecule' ? nodeSize(style, x.args[0], x.args[1]) : { w: x.kind === 'process' ? Math.max(PROCESS, snap(textWidth(style, 'chip', x.args[0]) + 12, 8)) : SINK, h: x.kind === 'process' ? PROCESS : SINK, name: [], sub: [] }, sizes = nodes.map(size), main = m.hints.find(h => h.kind === 'main')?.ids ?? [];
  const kind = (l: Link) => l.flags.has('modulates') ? 'modulation' : l.flags.has('reversible') ? 'reversible' : nodes[index.get(l.to)!].kind === 'process' ? 'consumption' : 'production';
  const g: Graph = {
    nodes: nodes.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: x.parent ? 0 : -1, fit: x.kind === 'molecule' ? undefined : 'middle' })), groups: area ? [{ parent: -1, kind: 'zone', title: area.args[0], closed: nodes.every(x => x.parent) }] : [], peerings: [],
    edges: m.links.map(l => { const i = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: l.flags.has('modulates') ? 'free' as const : l.flags.has('return') ? 'back' as const : 'forward' as const, label: null, weight: i >= 0 && main[i + 1] === l.to ? 3 : l.flags.has('modulates') ? 1 : 2, dashed: false }; }),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  const p = layoutGraph(g, style), marks: Mark[] = [];
  if (area) { const b = p.groups[0]; marks.push({ t: 'box', role: 'compartment', box: b, data: { kind: 'compartment', 'compartment-id': 'compartment', role: 'bounds' } }, textMark('zone', area.args[0], b.x + 12, b.y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))); }
  m.links.forEach((l, i) => marks.push({ t: 'line', role: 'flow', points: p.paths[i], hops: p.hops[i], arrow: true, head: l.flags.has('modulates') ? 'circle' : l.flags.has('reversible') ? 'both' : undefined, data: { kind: kind(l), from: l.from, to: l.to } }));
  nodes.forEach((x, i) => { const b = p.nodes[i], role = x.kind as BoxRole, focal = isFocal(x), inside: Data = x.parent ? { compartment: 'compartment' } : {}, data: Data = { role: 'bounds' };
    if (x.kind === 'molecule') marks.push({ t: 'box', role, box: b, name: sizes[i].name, sub: sizes[i].sub, focal, data, group: { kind: 'macromolecule', 'entity-id': x.id!, ...inside } });
    else if (x.kind === 'process') marks.push({ t: 'group', data: { kind: 'process', 'process-id': x.id!, ...inside }, marks: [{ t: 'box', role, box: b, focal, data }, textMark('chip', x.args[0], b.x + b.w / 2, b.y + b.h / 2 + Math.round(style.text.chip.size * 0.35), { anchor: 'middle', focal, in: { role, focal } })] });
    else marks.push({ t: 'group', data: { kind: 'source-sink', 'entity-id': x.id!, ...inside }, marks: [{ t: 'box', role, box: b, data }, { t: 'circle', role: 'ring', at: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, r: SINK / 2 - 1 }, { t: 'line', role: 'flow', points: [{ x: b.x + 2, y: b.y + b.h - 2 }, { x: b.x + b.w - 2, y: b.y + 2 }] }] }); });
  const legend: LegendEntry[] = [], has = (k: string) => m.links.some(l => kind(l) === k);
  if (nodes.some(isFocal)) legend.push({ box: 'molecule', focal: true, text: 'Most important' });
  legend.push({ box: 'molecule', text: 'Molecule' }, { box: 'process', text: 'Process' });
  if (has('consumption') || has('production')) legend.push({ line: 'flow', text: 'Uses or makes' });
  if (has('reversible')) legend.push({ line: 'flow', head: 'both', text: 'Reversible' });
  if (has('modulation')) legend.push({ line: 'flow', head: 'circle', text: 'Changes the speed' });
  if (area) legend.push({ box: 'compartment', text: 'Compartment' });
  return { marks, area: p.area, legend, crowded: p.crowded, data: { diagram: 'sbgn' }, legendGroup: true };
}
