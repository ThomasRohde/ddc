import type { Item, Model } from '../language/check.ts';
import { snap, type Box, type BoxRole, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, wrap, type NodeText, type Style } from '../style.ts';
import { isFocal, items, labelMark, type Drawing, type LegendEntry } from './common.ts';
import { layoutGraph, type Graph } from './graph.ts';
import type { Port } from './route.ts';
import { word } from '../words.ts';

const DOT = 10, ROLE: Record<string, BoxRole> = { start: 'terminal', end: 'terminal', step: 'step', decision: 'decision' };
/** The size of a diamond. Each line of the text must be between its sides, so the program tries some line lengths and keeps the smallest diamond. */
export function diamond(style: Style, text: string): NodeText & { w: number; h: number } {
  const lh = lineHeight(style, 'name'), all = [72, 96, 120, 144, 176].map(max => { const name = wrap(style, 'name', text, max), w = Math.max(...name.map(l => textWidth(style, 'name', l))) + 12, h = name.length * lh + 8; return { name, sub: [], w: snap(Math.max(152, w * 1.6), 8), h: snap(Math.max(80, h / (1 - 1 / 1.6)), 8) }; }).filter((q, i) => !i || q.w >= q.h * 1.5);
  return all.reduce((a, b) => a.w < a.h * 1.5 || b.w * b.h < a.w * a.h ? b : a);
}
/** The path that goes straight down if the author does not give a main path: the longest one, and one with something important if possible. */
function longest(m: Model, from: string): string[] {
  const focal = new Set(m.items.filter(isFocal).map(x => x.id)), value = (p: string[]) => p.length + p.reduce((s, x, i) => s + (focal.has(x) || m.links.some(l => isFocal(l) && l.from === x && l.to === p[i + 1]) ? 1.5 : 0), 0), done = new Map<string, string[]>();
  const walk = (x: string): string[] => { let best = done.get(x); if (best) return best; best = [x]; for (const l of m.links) if (l.from === x && !l.flags.has('return')) { const p = [x, ...walk(l.to)]; if (value(p) > value(best)) best = p; } done.set(x, best); return best; };
  return walk(from);
}
/** An arrow touches a diamond at its four points. If these are not sufficient, an arrow can also go to a sloping side. */
export function points(b: Box): Port[] {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, out: Port[] = [];
  for (const d of b.w > 40 ? [0, -24, 24] : [0]) { const y = Math.abs(d) * b.h / b.w, e = d * 2 / 3, x = Math.abs(e) * b.w / b.h, off = Math.abs(d) * 2;
    out.push({ p: { x: b.x + b.w - x, y: cy + e }, dir: 0, off }, { p: { x: cx + d, y: b.y + b.h - y }, dir: 1, off }, { p: { x: b.x + x, y: cy + e }, dir: 2, off }, { p: { x: cx + d, y: b.y + y }, dir: 3, off }); }
  return out;
}

export function flowchart(m: Model, style: Style): Drawing {
  const nodes = items(m, 'start', 'step', 'decision', 'merge', 'end'), index = new Map(nodes.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!), main = m.hints.find(h => h.kind === 'main')?.ids ?? longest(m, nodes.find(x => x.kind === 'start')!.id!);
  const own = nodes.map(x => x.kind === 'merge' ? { w: DOT, h: DOT, name: [], sub: [] } : x.kind === 'decision' ? diamond(style, x.args[0]) : nodeSize(style, x.args[0], x.args[1])), box = (x: Item) => x.kind !== 'merge' && x.kind !== 'decision';
  const w = Math.max(...own.filter((_, i) => box(nodes[i])).map(q => q.w)), sizes = own.map((q, i) => box(nodes[i]) ? { ...q, w: snap(w, 16) } : q), port = (k: string) => { const x = nodes[index.get(k)!]; return x.kind === 'decision' || x.kind === 'merge' ? points : undefined; };
  const g: Graph = {
    down: true, groups: [], peerings: [], nodes: nodes.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: -1, fit: 'middle' })),
    edges: m.links.map(l => { const i = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, side: i >= 0 && !main.includes(l.to) && nodes[index.get(l.from)!].kind === 'decision', kind: l.flags.has('return') ? 'back' as const : 'forward' as const, label: l.args[0] ?? null, weight: i >= 0 && main[i + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: l.flags.has('return'), answer: nodes[index.get(l.from)!].kind === 'decision', out: port(l.from), in: port(l.to) }; }),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  const p = layoutGraph(g, style), marks: Mark[] = [];
  m.links.forEach((l, i) => marks.push({ t: 'line', role: l.flags.has('return') ? 'return' : 'flow', points: p.paths[i], hops: p.hops[i], arrow: nodes[index.get(l.to)!].kind !== 'merge', focal: isFocal(l) }));
  m.links.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l))); });
  nodes.forEach((x, i) => { const b = p.nodes[i]; marks.push(x.kind === 'merge' ? { t: 'circle', role: 'dot', at: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, r: DOT / 2 } : { t: 'box', role: ROLE[x.kind], box: b, name: sizes[i].name, sub: sizes[i].sub, focal: isFocal(x) }); });
  // The form of a node shows its kind, so the legend has only what the form does not show.
  const legend: LegendEntry[] = [];
  if (nodes.some(isFocal)) legend.push({ box: 'step', focal: true, text: word(style, 'Most important') }); else if (m.links.some(isFocal)) legend.push({ line: m.links.filter(isFocal).every(l => l.flags.has('return')) ? 'return' : 'flow', focal: true, text: word(style, 'Most important path') });
  if (m.links.some(l => l.flags.has('return') && !isFocal(l))) legend.push({ line: 'return', text: word(style, 'Back to an earlier step') });
  return { marks, area: p.area, legend, crowded: p.crowded };
}
