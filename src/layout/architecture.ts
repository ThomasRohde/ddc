import type { Item, Model } from '../language/check.ts';
import type { Box, BoxRole, Data, LineRole, Mark } from '../scene.ts';
import { lineHeight, nodeSize, type Style } from '../style.ts';
import { isFocal, items, KINDS, kindTag, labelMark, textMark, within, type Drawing, type LegendEntry } from './common.ts';
import { layoutPage, type Graph } from './graph.ts';
import { word } from '../words.ts';

const AREAS = ['zone', 'admin', 'network'];

export function architecture(m: Model, style: Style): Drawing {
  const nodes = items(m, ...Object.keys(KINDS)), areas = items(m, ...AREAS), index = new Map(nodes.map((x, i) => [x.id!, i]));
  const sizes = nodes.map(x => nodeSize(style, x.args[0], x.args[1], { tag: kindTag(style, x.kind), icon: x.props.icon })), groupOf = (x: Item) => x.parent ? areas.indexOf(x.parent) : -1;
  // An empty network gets a node that is not drawn, so that it has a size.
  const empty = areas.filter(a => !m.items.some(x => { for (let p = x.parent; p; p = p.parent) if (p === a) return !AREAS.includes(x.kind); return false; }) && !a.children.some(c => AREAS.includes(c.kind)));
  const label = (t: unknown) => typeof t === 'string' ? t : null;
  const arrows = m.links.filter(l => !l.flags.has('peering')), endpoints = nodes.filter(x => x.kind === 'endpoint');
  const weight = (l: { from: string; to: string; flags: Set<string> }) => { const main = m.hints.find(h => h.kind === 'main')?.ids ?? [], i = main.indexOf(l.from); return i >= 0 && main[i + 1] === l.to ? 3 : isFocal(l) ? 2 : 1; };
  // A node with only one neighbour can be directly above or below it. A client stays on the left.
  const main = m.hints.find(h => h.kind === 'main')?.ids ?? [], alone = (x: string) => new Set(arrows.flatMap(q => q.from === x ? [q.to] : q.to === x ? [q.from] : [])).size === 1 && !main.includes(x) && (nodes[index.get(x)!].kind !== 'input' || arrows.some(q => q.to === x));
  const side = (l: { from: string; to: string }) => ![l.from, l.to].some(x => isFocal(nodes[index.get(x)!])) && (alone(l.to) || alone(l.from));
  const id = (list: string[]) => list.map(x => index.get(x)!);
  const g: Graph = {
    nodes: [...nodes.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: groupOf(x), tall: isFocal(x) })), ...empty.map(a => ({ id: '', w: 96, h: 40, group: areas.indexOf(a) }))],
    groups: areas.map(a => ({ parent: groupOf(a), kind: a.kind, title: a.args[0] })),
    edges: [...arrows.map(l => ({ from: index.get(l.from)!, to: index.get(l.to)!, kind: l.flags.has('return') || l.props.pair ? 'back' as const : 'forward' as const, label: label(l.args[0]), weight: weight(l), side: side(l), dashed: l.flags.has('return') || l.flags.has('async') })),
      ...endpoints.map(x => ({ from: index.get(x.id!)!, to: index.get(x.props.for)!, kind: 'free' as const, label: null, weight: 0, dashed: true }))],
    main: id(m.hints.find(h => h.kind === 'main')?.ids ?? []), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
    peerings: m.links.filter(l => l.flags.has('peering')).map(l => ({ a: areas.findIndex(a => a.id === l.from), b: areas.findIndex(a => a.id === l.to), label: label(l.args[0]) })).filter(p => p.a >= 0 && p.b >= 0),
  };
  const p = layoutPage(g, style), marks: Mark[] = [], contained = areas.some(a => a.kind !== 'zone'), scope = (a: Item) => a.id ?? `scope-${areas.indexOf(a) + 1}`;
  const parent = (x: Item): Data => x.parent ? { parent: scope(x.parent) } : {};
  areas.forEach((a, i) => { const data: Data | undefined = a.kind === 'zone' ? undefined : { role: 'bounds', 'scope-id': scope(a), 'scope-kind': a.kind === 'admin' ? 'admin' : 'traffic', ...parent(a) };
    marks.push({ t: 'box', role: a.kind as BoxRole, box: p.groups[i], data }, textMark('zone', a.args[0], p.groups[i].x + 12, p.groups[i].y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))); });
  const role = (l: { flags: Set<string> }): LineRole => l.flags.has('return') ? 'return' : l.flags.has('async') ? 'async' : 'flow';
  m.links.filter(l => l.flags.has('peering')).forEach((l, i) => { const q = p.peerings[i]; if (q) marks.push({ t: 'line', role: 'peering', points: q.line, focal: isFocal(l), data: { peering: `${l.from}-${l.to}`, from: l.from, to: l.to } }); });
  g.edges.forEach((_, i) => { const l = arrows[i]; marks.push({ t: 'line', role: l ? role(l) : 'private', points: p.paths[i], hops: p.hops[i], arrow: true, focal: l && isFocal(l) }); });
  const on = (b: Box) => areas.filter((_, k) => within(b, p.groups[k])).map(a => a.kind as BoxRole);
  arrows.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l), on(b))); });
  m.links.filter(l => l.flags.has('peering')).forEach((l, i) => { const b = p.peerings[i]?.label; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l), on(b))); });
  nodes.forEach((x, i) => { const kind = x.kind === 'managed' || x.kind === 'endpoint' ? x.kind : 'compute';
    marks.push({ t: 'box', role: x.kind as BoxRole, box: p.nodes[i], name: sizes[i].name, sub: sizes[i].sub, tag: kindTag(style, x.kind), icon: x.props.icon, focal: isFocal(x), optional: x.flags.has('optional'),
      ...(contained ? { data: { role: 'bounds' }, group: { 'node-id': x.id!, kind, ...parent(x), ...(x.kind === 'endpoint' ? { target: x.props.for } : {}) } } : {}) }); });

  const legend: LegendEntry[] = [], plain = nodes.filter(x => !isFocal(x) && !x.flags.has('optional')), used = (k: string) => arrows.some(l => !isFocal(l) && role(l) === k);
  if (nodes.some(isFocal)) legend.push({ box: 'service', focal: true, text: word(style, 'Most important') });
  if (!style.node.tags) for (const [k, [, text]] of Object.entries(KINDS)) if (plain.some(x => x.kind === k)) legend.push({ box: k as BoxRole, text: word(style, text) });
  if (nodes.some(x => x.flags.has('optional') && !isFocal(x))) legend.push({ box: 'service', optional: true, text: word(style, 'Optional') });
  if (areas.some(a => a.kind === 'admin')) legend.push({ box: 'admin', text: word(style, 'Administrative area') });
  if (areas.some(a => a.kind === 'network')) legend.push({ box: 'network', text: word(style, 'Network') });
  if (arrows.some(isFocal) && !nodes.some(isFocal)) legend.push({ line: 'flow', focal: true, text: word(style, 'Most important') });
  // A dashed or dotted arrow has a meaning only if the reader knows the solid one.
  if (used('flow') && (used('return') || used('async') || endpoints.length > 0 || g.peerings.length > 0)) legend.push({ line: 'flow', text: word(style, 'Call') });
  if (used('return')) legend.push({ line: 'return', text: word(style, 'Return') });
  if (used('async')) legend.push({ line: 'async', text: word(style, 'Event') });
  if (endpoints.length) legend.push({ line: 'private', text: word(style, 'Private link') });
  if (g.peerings.length) legend.push({ line: 'peering', text: word(style, 'Peering') });
  return { marks, area: p.area, legend, crowded: p.crowded, data: contained ? { grammar: 'architecture-containment' } : undefined };
}
