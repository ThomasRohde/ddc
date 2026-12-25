import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { items, middle, textMark, type Drawing } from './common.ts';
import { layoutGraph, type Graph } from './graph.ts';
import { word } from '../words.ts';

const PART = 1e6;                                                             // whole numbers have no rounding errors
export type Times = { start: number; end: number; lateStart: number; lateEnd: number; free: number };
/** The critical path method: the earliest and the latest time of each task. All values are from the start of the project. */
export function times(tasks: { id: string; days: number }[], links: { from: string; to: string }[]): Times[] {
  const index = new Map(tasks.map((t, i) => [t.id, i])), days = tasks.map(t => Math.round(t.days * PART)), pairs = links.map(l => [index.get(l.from)!, index.get(l.to)!]), start = tasks.map(() => 0);
  for (const _ of tasks) for (const [a, b] of pairs) start[b] = Math.max(start[b], start[a] + days[a]);
  const finish = Math.max(...start.map((s, i) => s + days[i])), late = tasks.map(() => finish);
  for (const _ of tasks) for (const [a, b] of pairs) late[a] = Math.min(late[a], late[b] - days[b]);
  return tasks.map((_, i) => ({ start: start[i] / PART, end: (start[i] + days[i]) / PART, lateStart: (late[i] - days[i]) / PART, lateEnd: late[i] / PART, free: (late[i] - days[i] - start[i]) / PART }));
}

export function scheduleNetwork(m: Model, style: Style): Drawing {
  const tasks = items(m, 'task'), unit = items(m, 'unit')[0].args[0] as string, index = new Map(tasks.map((x, i) => [x.id!, i])), t = times(tasks.map(x => ({ id: x.id!, days: x.args[1] })), m.links), finish = Math.max(...t.map(x => x.end));
  const critical = (l: { from: string; to: string }) => { const a = t[index.get(l.from)!], b = t[index.get(l.to)!]; return a.free === 0 && b.free === 0 && a.end === b.start; };
  // The longest chain of critical tasks is a straight line.
  const chain = (i: number): number[] => [i, ...m.links.filter(l => index.get(l.from) === i && critical(l)).map(l => chain(index.get(l.to)!)).reduce((a, b) => b.length > a.length ? b : a, [] as number[])], main = tasks.map((_, i) => t[i].free === 0 && t[i].start === 0 ? chain(i) : []).reduce((a, b) => b.length > a.length ? b : a, []);
  const count = (n: number) => `${n} ${n === 1 && /[^s]s$/.test(unit) ? unit.slice(0, -1) : unit}`;
  const rows = t.map(x => [[word(style, 'Early'), `${x.start} \u2192 ${x.end}`], [word(style, 'Late'), `${x.lateStart} \u2192 ${x.lateEnd}`], [word(style, 'Free time'), x.free ? count(x.free) : '0']]), ROW = snap(lineHeight(style, 'sub') + 6), foot = 3 * ROW + 10, extra = tasks.map((x, i) => ({ tag: t[i].free ? undefined : word(style, 'CRITICAL'), badge: count(x.args[1]), foot }));
  const narrow = { ...style, node: { ...style.node, maxText: Math.min(style.node.maxText, 128) } }, sizes = tasks.map((x, i) => nodeSize(narrow, x.args[0], null, extra[i])), w = snap(Math.max(...sizes.map(s => s.w), ...rows.flat().map(([a, b]) => textWidth(style, 'sub', a) + textWidth(style, 'sub', b) + 40)), 8);
  const g: Graph = { nodes: tasks.map((x, i) => ({ id: x.id!, w, h: Math.max(...sizes.map(s => s.h)), group: -1 })), groups: [], peerings: [], main, ranks: [], edges: m.links.map(l => ({ from: index.get(l.from)!, to: index.get(l.to)!, kind: 'forward', label: null, weight: critical(l) ? 3 : 1, dashed: false })) };
  const p = layoutGraph(g, style, true, 1240), a = p.area, top = snap(lineHeight(style, 'heading') + 16), marks: Mark[] = [textMark('heading', word(style, 'The project takes {time}', count(finish)), a.x, a.y - top + Math.round(lineHeight(style, 'heading') * 0.8))];
  m.links.forEach((l, i) => marks.push({ t: 'line', role: 'flow', points: p.paths[i], hops: p.hops[i], arrow: true, focal: critical(l) }));
  tasks.forEach((_, i) => { const b = p.nodes[i], role = t[i].free ? 'external' as const : 'service' as const, y = b.y + b.h - foot; marks.push({ t: 'box', role, box: b, name: sizes[i].name, sub: [], ...extra[i] }, { t: 'line', role: 'rule', points: [{ x: b.x + 1, y }, { x: b.x + b.w - 1, y }] });
    rows[i].forEach(([name, value], k) => { const at = middle(style, 'sub', y + 5 + k * ROW, ROW); marks.push(textMark('sub', name, b.x + 12, at, { in: { role } }), textMark('sub', value, b.x + b.w - 12, at, { anchor: 'end', in: { role } })); }); });
  return { marks, area: { ...a, y: a.y - top, h: a.h + top, w: Math.max(a.w, textWidth(style, 'heading', word(style, 'The project takes {time}', count(finish)))) }, legend: [{ line: 'flow', focal: true, text: word(style, 'Critical path: a delay here moves the finish') }, ...(t.some(x => x.free) ? [{ box: 'external' as const, text: word(style, 'Has free time') }] : []), { plain: true, text: word(style, 'Early and late: start \u2192 finish') }], crowded: p.crowded };
}
