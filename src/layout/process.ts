import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';
import { laneMarks } from './swimlane.ts';

/** Lanes are rows and stages are columns. The author gives the cell of each task. This is also the layout of `data-flow`. */
export function process(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), lanes = items(m, 'lane'), tasks = items(m, 'task'), index = new Map(tasks.map((x, i) => [x.id!, i])), cols = tasks.map(x => stages.findIndex(s => s.id === x.props.at));
  const ROW = snap(lineHeight(style, 'sub') + 10), data = tasks.some(x => x.props.in || x.props.out), extra = tasks.map(x => ({ tag: x.parent!.props.code as string, badge: x.props.tool as string | undefined, foot: data ? ROW : undefined }));
  const pair = (x: typeof tasks[0]) => [x.props.in, x.props.out].reduce((s, t) => s + (t ? textWidth(style, 'sub', t) : 0), 0) + 64, sizes = tasks.map((x, i) => { const s = nodeSize(style, x.args[0], x.args[1], extra[i]); return { ...s, w: snap(Math.max(s.w, data ? pair(x) : 0), 8) }; });
  const g: Graph = { nodes: tasks.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: -1, lane: lanes.indexOf(x.parent!) })), groups: [], peerings: [], lanes: lanes.map(l => l.args[0]), cols, widths: stages.map(s => textWidth(style, 'zone', s.args[0]) + 16), main: [], ranks: [],
    edges: m.links.map(l => { const from = index.get(l.from)!, to = index.get(l.to)!; return { from, to, kind: l.flags.has('return') ? 'back' : cols[to] > cols[from] ? 'forward' : 'free', label: l.args[0] ?? null, weight: isFocal(l) ? 2 : 1, dashed: l.flags.has('return') || l.flags.has('async') }; }) };
  const p = layoutGraph(g, style), marks: Mark[] = [], first = p.lanes[0], H = 48, top = first.y - H;
  // The middle of each stage. A stage without a task takes the place after the one before it.
  const mid: number[] = []; stages.forEach((_, c) => { const i = cols.indexOf(c); mid.push(i >= 0 ? p.nodes[i].x + p.nodes[i].w / 2 : NaN); });
  mid.forEach((v, c) => { if (!Number.isNaN(v)) return; let a = c - 1, b = c + 1; while (b < mid.length && Number.isNaN(mid[b])) b++; const lo = a >= 0 ? mid[a] : first.x + p.laneTitle, hi = b < mid.length ? mid[b] : first.x + first.w; mid[c] = Math.round(lo + (hi - lo) / (b - a)); });
  stages.forEach((s, c) => { const x = mid[c], focal = isFocal(s), n = String(c + 1).padStart(2, '0'), h = snap(style.text.chip.size + 8);
    marks.push({ t: 'box', role: 'tag', box: { x: x - 14, y: top + 2, w: 28, h }, focal }, textMark('chip', n, x, middle(style, 'chip', top + 2, h), { anchor: 'middle', in: { role: 'tag', focal } }), textMark('zone', s.args[0], x, top + h + 6 + Math.round(style.text.zone.size), { anchor: 'middle', focal })); });
  marks.push(...laneMarks(style, p, lanes.map(l => l.args[0])), ...arrowMarks(style, m.links, p));
  tasks.forEach((x, i) => { const b = p.nodes[i], focal = isFocal(x), y = b.y + b.h - ROW, at = middle(style, 'sub', y, ROW), into = { role: 'step' as const, focal };
    marks.push({ t: 'box', role: 'step', box: b, name: sizes[i].name, sub: sizes[i].sub, focal, ...extra[i] }); if (!x.props.in && !x.props.out) return;
    // What the task receives is on the left, and what it makes is on the right.
    marks.push({ t: 'line', role: 'rule', points: [{ x: b.x + 1, y }, { x: b.x + b.w - 1, y }] });
    if (x.props.in) marks.push(textMark('sub', x.props.in, b.x + 12, at, { in: into })); if (x.props.out) marks.push(textMark('sub', x.props.out, b.x + b.w - 12, at, { anchor: 'end', in: into }));
    const left = b.x + 12 + (x.props.in ? textWidth(style, 'sub', x.props.in) + 8 : 0), right = b.x + b.w - 12 - (x.props.out ? textWidth(style, 'sub', x.props.out) + 8 : 0), len = Math.min(28, right - left), from = Math.round(x.props.in && x.props.out ? (left + right - len) / 2 : x.props.in ? left : right - len);
    marks.push({ t: 'line', role: 'flow', points: [{ x: from, y: y + ROW / 2 }, { x: from + Math.round(len), y: y + ROW / 2 }], arrow: true }); });
  const focal = tasks.some(isFocal), legend: LegendEntry[] = focal ? [{ box: 'step', focal: true, text: 'Most important' }] : [];
  return { marks, area: { x: p.area.x, y: top, w: p.area.w, h: p.area.y + p.area.h - top }, legend: [...legend, ...arrowLegend(m.links, focal)], crowded: p.crowded };
}
