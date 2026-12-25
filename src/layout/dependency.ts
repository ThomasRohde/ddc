import type { Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { nodeSize, type Style } from '../style.ts';
import { isFocal, items, labelMark, type Drawing, type LegendEntry } from './common.ts';
import { layoutGraph, type Graph } from './graph.ts';
import { word } from '../words.ts';

export function dependency(m: Model, style: Style): Drawing {
  const nodes = items(m, 'package', 'external'), index = new Map(nodes.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!), main = m.hints.find(h => h.kind === 'main')?.ids ?? [];
  // The badge shows how many items use this one.
  const extra = nodes.map(x => { const n = m.links.filter(l => l.to === x.id).length; return { tag: style.node.tags && x.kind === 'external' ? word(style, 'EXTERNAL') : undefined, badge: n ? word(style, '{number} IN', n) : undefined }; });
  const sizes = nodes.map((x, i) => nodeSize(style, x.args[0], x.args[1], extra[i])), w = Math.max(...sizes.map(s => s.w));
  const g: Graph = {
    down: true, groups: [], peerings: [], nodes: nodes.map((x, i) => ({ id: x.id!, w, h: Math.max(...sizes.map(s => s.h)), group: -1 })),
    edges: m.links.map(l => { const i = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: l.flags.has('return') ? 'back' as const : 'forward' as const, label: l.args[0] ?? null, weight: i >= 0 && main[i + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: l.flags.has('return') }; }),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  // The arrows that make the loop, together with the one that closes it.
  const back = m.links.find(l => l.flags.has('return')), fwd = m.links.filter(l => !l.flags.has('return')), after = (from: string, seen = new Set([from])): Set<string> => { for (const l of fwd) if (l.from === from || seen.has(l.from)) if (!seen.has(l.to)) { seen.add(l.to); after(l.to, seen); } return seen; }, down = back ? after(back.to) : new Set<string>(), inLoop = (l: typeof fwd[0]) => !!back && l !== back && down.has(l.from) && after(l.to).has(back.from);
  const p = layoutGraph(g, style), marks: Mark[] = [], legend: LegendEntry[] = [];
  m.links.forEach((l, i) => marks.push({ t: 'line', role: l.flags.has('return') ? 'return' : inLoop(l) ? 'strong' : 'flow', points: p.paths[i], hops: p.hops[i], arrow: true, focal: isFocal(l) }));
  m.links.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l))); });
  nodes.forEach((x, i) => marks.push({ t: 'box', role: x.kind === 'external' ? 'external' : 'service', box: p.nodes[i], name: sizes[i].name, sub: sizes[i].sub, focal: isFocal(x), ...extra[i] }));
  if (nodes.some(isFocal)) legend.push({ box: 'service', focal: true, text: word(style, 'Most important') });
  if (!style.node.tags && nodes.some(x => x.kind === 'external')) legend.push({ box: 'external', text: word(style, 'External') });
  legend.push({ line: 'flow', text: word(style, 'Uses') });
  if (back) legend.push({ line: 'strong', text: word(style, 'Part of the loop') },{ line: 'return', focal: isFocal(back), text: word(style, 'Closes a loop') });
  if (extra.some(e => e.badge)) legend.push({ chip: word(style, '{number} IN', '').trim(), text: word(style, 'Number of items that use it') });
  return { marks, area: p.area, legend, crowded: p.crowded };
}
