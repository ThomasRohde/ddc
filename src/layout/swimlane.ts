import type { Model } from '../language/check.ts';
import type { LineRole, Mark } from '../scene.ts';
import { snap } from '../scene.ts';
import { lineHeight, nodeSize, wrap, type Style } from '../style.ts';
import { isFocal, items, labelMark, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { diamond, points } from './flowchart.ts';
import { layoutPage, type Graph, type Placed } from './graph.ts';
import { word } from '../words.ts';

/** The lines and the names of the lanes. */
export function laneMarks(style: Style, p: Placed & { down?: boolean }, names: string[]): Mark[] {
  const marks: Mark[] = [], first = p.lanes[0], last = p.lanes.at(-1)!, line = (role: LineRole, x1: number, y1: number, x2: number, y2: number): Mark => ({ t: 'line', role, points: [{ x: x1, y: y1 }, { x: x2, y: y2 }] });
  if (p.down) { const right = last.x + last.w, end = first.y + first.h, lh = lineHeight(style, 'lane') * 1.2;
    p.lanes.forEach((b, i) => { const text = wrap(style, 'lane', names[i], b.w - 24); marks.push(line(i ? 'rule' : 'axis', b.x, b.y, b.x, end), ...text.map((t, k) => textMark('lane', t, b.x + b.w / 2, middle(style, 'lane', b.y + (p.laneTitle - text.length * lh) / 2 + k * lh, lh), { anchor: 'middle' }))); });
    return [...marks, line('axis', right, first.y, right, end), line('axis', first.x, first.y + p.laneTitle, right, first.y + p.laneTitle)]; }
  p.lanes.forEach((b, i) => { marks.push(line(i ? 'rule' : 'axis', b.x, b.y, b.x + b.w, b.y)); const text = wrap(style, 'lane', names[i], p.laneTitle - 24), lh = lineHeight(style, 'lane') * 1.2;
    text.forEach((t, k) => marks.push(textMark('lane', t, b.x + 12, middle(style, 'lane', b.y + b.h / 2 - text.length * lh / 2 + k * lh, lh)))); });
  return [...marks, line('axis', last.x, last.y + last.h, last.x + last.w, last.y + last.h), line('axis', first.x + p.laneTitle, first.y, first.x + p.laneTitle, last.y + last.h)];
}

export function swimlane(m: Model, style: Style): Drawing {
  const lanes = items(m, 'lane'), steps = items(m, 'step', 'decision'), choice = (x: { kind: string }) => x.kind === 'decision', some = steps.some(choice), index = new Map(steps.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!);
  // Diamonds keep their own size. Then all steps have the same size, so that the rows stay calm.
  const own = steps.map(x => choice(x) ? diamond(style, x.args[0]) : nodeSize(style, x.args[0], x.args[1])), big = (k: 'w' | 'h') => snap(Math.max(0, ...own.filter((_, i) => !choice(steps[i])).map(q => q[k])), 8), sizes = own.map((q, i) => some && !choice(steps[i]) ? { ...q, w: big('w'), h: big('h') } : q), port = (k: string) => choice(steps[index.get(k)!]) ? points : undefined, main = m.hints.find(h => h.kind === 'main')?.ids ?? [];
  const g: Graph = {
    nodes: steps.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: -1, lane: lanes.indexOf(x.parent!), fit: some ? 'middle' as const : undefined })), groups: [], peerings: [],
    edges: m.links.map(l => { const i = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: l.flags.has('return') ? 'back' as const : 'forward' as const, label: l.args[0] ?? null, weight: i >= 0 && main[i + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: l.flags.has('return') || l.flags.has('async'), answer: steps[index.get(l.from)!].kind === 'decision', out: port(l.from), in: port(l.to) }; }),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)), lanes: lanes.map(l => l.args[0]),
  };
  const p = layoutPage(g, style), marks: Mark[] = [];
  marks.push(...laneMarks(style, p, lanes.map(l => l.args[0])));
  const role = (f: Set<string>): LineRole => f.has('return') ? 'return' : f.has('async') ? 'async' : 'flow';
  m.links.forEach((l, i) => marks.push({ t: 'line', role: role(l.flags), points: p.paths[i], hops: p.hops[i], arrow: true, focal: isFocal(l) }));
  m.links.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l))); });
  steps.forEach((x, i) => marks.push({ t: 'box', role: choice(x) ? 'decision' : 'step', box: p.nodes[i], name: sizes[i].name, sub: sizes[i].sub, focal: isFocal(x) }));
  const legend: LegendEntry[] = [], used = (k: string) => m.links.some(l => !isFocal(l) && role(l.flags) === k);
  if (steps.some(isFocal)) legend.push({ box: steps.filter(isFocal).every(choice) ? 'decision' : 'step', focal: true, text: word(style, 'Most important step') });
  if (m.links.some(isFocal)) legend.push({ line: 'flow', focal: true, text: word(style, 'Most important handoff') });
  if (used('return')) legend.push({ line: 'return', text: word(style, 'Return') });
  if (used('async')) legend.push({ line: 'async', text: word(style, 'Event') });
  return { marks, area: p.area, legend, crowded: p.crowded, framed: true };
}
