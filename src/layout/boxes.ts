// The general type `graph`: boxes, arrows and groups of any kind.
import type { Item, Model } from '../language/check.ts';
import type { BoxRole, LineRole, Mark, Pt } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, KINDS, kindTag, labelMark, textMark, type Drawing, type LegendEntry } from './common.ts';
import { acyclic, layoutPage, type Graph } from './graph.ts';
import { diamond, points } from './flowchart.ts';
import { word } from '../words.ts';

/** The width of a README on GitHub without the margins, so that the text there keeps its size. */
const PAGE = { w: 750, h: 1000 };
const NODES = ['box', 'input', 'service', 'store', 'external', 'security', 'decision', 'terminal'], ROLE: Record<string, BoxRole> = { box: 'step' };

export function boxes(m: Model, style: Style): Drawing {
  const nodes = items(m, ...NODES), groups = items(m, 'group'), index = new Map(nodes.map((x, i) => [x.id!, i])), groupOf = (x: Item) => x.parent ? groups.indexOf(x.parent) : -1;
  const plain = (x: Item) => x.kind === 'box' || x.kind === 'terminal' || x.kind === 'decision', tag = (x: Item) => plain(x) ? undefined : kindTag(style, x.kind);
  // A question with details needs too much space in a diamond, so the details go into its text.
  const own = nodes.map(x => x.kind === 'decision' ? diamond(style, [x.args[0], x.args[1]].filter(Boolean).join(' ').replace(/\n/g, ' ')) : nodeSize(style, x.args[0], x.args[1], { tag: tag(x), icon: x.props.icon }));
  const mixed = nodes.some(x => x.kind === 'decision') || Math.max(...own.map(q => q.h)) > 1.6 * Math.min(...own.map(q => q.h));
  // The first item in a group with no arrow from the same group, for an arrow to the group. For an arrow that starts at a group it is the last one.
  const inside = (x: Item, g: Item): boolean => !!x.parent && (x.parent === g || inside(x.parent, g));
  /** The first one is a group, and the second one is in it. */
  const holds = (a: string, b: string) => { const g = groups.find(q => q.id === a), x = m.items.find(q => q.id === b); return !!g && !!x && inside(x, g); };
  const agent = (id: string, start: boolean, other: string): number => { const at = index.get(id); if (at !== undefined) return at; const g = groups.find(q => q.id === id)!; if (holds(id, other)) return index.has(other) ? index.get(other)! : agent(other, !start, ''); const mine = nodes.filter(x => inside(x, g)), ids = new Set(mine.map(x => x.id)), free = mine.filter(x => !m.links.some(l => ids.has(l.from) && ids.has(l.to) && l.from !== l.to && (start ? l.from : l.to) === x.id)), list = free.length ? free : mine; return index.get((start ? list.at(-1)! : list[0]).id!)!; };
  const main = m.hints.find(h => h.kind === 'main')?.ids ?? [], id = (l: string[]) => l.map(x => index.get(x)!), rim = (x: string) => { const g = groups.findIndex(q => q.id === x); return g < 0 ? undefined : g; };
  const role = (l: { flags: Set<string> }): LineRole => l.flags.has('strong') ? 'strong' : l.flags.has('weak') ? 'async' : 'flow', port = (x: string) => nodes[index.get(x)!]?.kind === 'decision' ? points : undefined;
  const g: Graph = {
    nodes: nodes.map((x, i) => ({ id: x.id!, w: own[i].w, h: own[i].h, group: groupOf(x), ...(mixed ? { fit: 'middle' as const } : {}) })),
    groups: groups.map(a => ({ parent: groupOf(a), kind: 'zone', title: a.args[0] })), peerings: [],
    edges: acyclic(m.links.map(l => { const i = main.indexOf(l.from), a = rim(l.from), b = rim(l.to); return { from: agent(l.from, true, l.to), to: agent(l.to, false, l.from), label: l.args[0] || null, weight: i >= 0 && main[i + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: l.flags.has('weak'), answer: nodes[index.get(l.from)!]?.kind === 'decision', ...(l.from === l.to ? {} : { out: port(l.from), in: port(l.to) }), ...(a !== undefined || b !== undefined ? { rim: [a, b] as [number | undefined, number | undefined] } : {}) }; })),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  let p = layoutPage(g, style, PAGE);
  // A title that is wider than its group gets more lines. The group is at least as wide as its widest item.
  const long = groups.map((a, i) => textWidth(style, 'zone', a.args[0]) > p.groups[i].w - 20);
  if (long.some(Boolean)) { g.groups.forEach((q, i) => { if (long[i]) q.lines = wrap(style, 'zone', q.title, Math.max(100, ...nodes.map((x, k) => inside(x, groups[i]) ? own[k].w + 8 : 0))); }); p = layoutPage(g, style, PAGE); }
  // An arrow from a question to itself must touch the diamond, which is lower than its box there.
  m.links.forEach((l, i) => { const at = index.get(l.from); if (l.from !== l.to || at === undefined || nodes[at].kind !== 'decision') return; const b = p.nodes[at], down = (q: Pt): Pt => ({ x: q.x, y: Math.round(b.y + b.h / 2 * Math.abs(q.x - b.x - b.w / 2) / (b.w / 2)) }); p.paths[i] = [down(p.paths[i][0]), ...p.paths[i].slice(1, -1), down(p.paths[i].at(-1)!)]; });
  const marks: Mark[] = [], legend: LegendEntry[] = [];
  // The outer groups are below the inner ones.
  groups.forEach((a, i) => marks.push({ t: 'box', role: 'zone', box: p.groups[i] })); groups.forEach((a, i) => (g.groups[i].lines ?? [a.args[0]]).forEach((t, k) => marks.push(textMark('zone', t, p.groups[i].x + 12, p.groups[i].y + 8 + Math.round(lineHeight(style, 'zone') * (k + 0.8))))));
  m.links.forEach((l, i) => marks.push({ t: 'line', role: role(l), points: p.paths[i], hops: p.hops[i], arrow: !l.flags.has('line'), head: l.flags.has('both') ? 'both' : undefined, focal: isFocal(l) }));
  m.links.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l))); });
  nodes.forEach((x, i) => marks.push({ t: 'box', role: ROLE[x.kind] ?? x.kind as BoxRole, box: p.nodes[i], name: own[i].name, sub: own[i].sub, parts: own[i].parts, tag: tag(x), icon: x.props.icon, focal: isFocal(x) }));
  if (nodes.some(isFocal)) legend.push({ box: 'step', focal: true, text: word(style, 'Most important') }); else if (m.links.some(isFocal)) legend.push({ line: 'flow', focal: true, text: word(style, 'Most important') });
  if (!style.node.tags) for (const [k, [, text]] of Object.entries(KINDS)) if (nodes.some(x => x.kind === k && !isFocal(x))) legend.push({ box: k as BoxRole, text: word(style, text) });
  if (m.links.some(l => role(l) === 'strong')) legend.push({ line: 'strong', text: word(style, 'Strong link') }); if (m.links.some(l => role(l) === 'async' && !isFocal(l))) legend.push({ line: 'async', text: word(style, 'Weak link') });
  return { marks, area: p.area, legend, crowded: p.crowded };
}
