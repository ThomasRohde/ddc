import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { detail, isFocal, items, middle, textMark, whyLine, type Drawing, type LegendEntry } from './common.ts';
import { arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';
import { laneMarks } from './swimlane.ts';
import { word } from '../words.ts';

/** Lanes are rows and stages are columns. The author gives the cell of each task. This is also the layout of `data-flow`. */
export function process(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), lanes = items(m, 'lane'), tasks = items(m, 'task'), index = new Map(tasks.map((x, i) => [x.id!, i])), cols = tasks.map(x => stages.findIndex(s => s.id === x.props.at));
  const ROW = snap(lineHeight(style, 'category') + 4), KEYS = [['in', word(style, 'In')], ['tool', word(style, 'Tool')], ['out', word(style, 'Out')]] as const, KEY = snap(Math.max(...KEYS.map(([, t]) => textWidth(style, 'zone', t))) + 14), PAD = style.node.pad;
  // The facts of a task are in rows, each one with its name.
  const facts = tasks.map(x => KEYS.flatMap(([k, t]) => x.props[k] ? [[t, x.props[k] as string]] : [])), most = Math.max(...facts.map(f => f.length)), extra = { foot: most ? most * ROW + 10 : undefined };
  const own = tasks.map((x, i) => { const s = nodeSize(style, x.args[0], isFocal(x) ? detail(x) : x.args[1], extra), text = s.name.length * lineHeight(style, 'name') + (s.sub.length ? 5 + s.sub.length * lineHeight(style, 'sub') : 0); return { ...s, h: extra.foot ? snap(text + 20 + extra.foot) : s.h, w: snap(Math.max(s.w, ...facts[i].map(([, v]) => KEY + textWidth(style, 'category', v) + 2 * PAD)), 8) }; });
  // All tasks have the same width, if the drawing stays on a page.
  const widest = Math.max(...own.map(s => s.w)), sizes = own.map(s => ({ ...s, w: stages.length * (widest + 48) <= 900 ? widest : s.w }));
  const names = lanes.map(l => l.props.code ? `${l.args[0]} (${l.props.code})` : l.args[0] as string);
  const g: Graph = { nodes: tasks.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: -1, lane: lanes.indexOf(x.parent!) })), groups: [], peerings: [], lanes: names, cols, widths: stages.map(s => textWidth(style, 'zone', s.args[0]) + 16), main: [], ranks: [],
    edges: m.links.map(l => { const from = index.get(l.from)!, to = index.get(l.to)!; return { from, to, kind: l.flags.has('return') ? 'back' : cols[to] > cols[from] ? 'forward' : 'free', label: l.args[0] ?? null, weight: isFocal(l) ? 2 : 1, dashed: l.flags.has('return') || l.flags.has('async') }; }) };
  const p = layoutGraph(g, style), marks: Mark[] = [], first = p.lanes[0], H = 48, top = first.y - H;
  // The middle of each stage. A stage without a task takes the place after the one before it.
  const mid: number[] = []; stages.forEach((_, c) => { const i = cols.indexOf(c); mid.push(i >= 0 ? p.nodes[i].x + p.nodes[i].w / 2 : NaN); });
  mid.forEach((v, c) => { if (!Number.isNaN(v)) return; let a = c - 1, b = c + 1; while (b < mid.length && Number.isNaN(mid[b])) b++; const lo = a >= 0 ? mid[a] : first.x + p.laneTitle, hi = b < mid.length ? mid[b] : first.x + first.w; mid[c] = Math.round(lo + (hi - lo) / (b - a)); });
  stages.forEach((s, c) => { const x = mid[c], focal = isFocal(s), n = String(c + 1).padStart(2, '0'), h = snap(style.text.chip.size + 8);
    marks.push({ t: 'box', role: 'tag', box: { x: x - 14, y: top + 2, w: 28, h }, focal }, textMark('chip', n, x, middle(style, 'chip', top + 2, h), { anchor: 'middle', in: { role: 'tag', focal } }), textMark('zone', s.args[0], x, top + h + 6 + Math.round(style.text.zone.size), { anchor: 'middle', focal })); });
  marks.push(...laneMarks(style, p, names), ...arrowMarks(style, m.links, p));
  tasks.forEach((x, i) => { const b = p.nodes[i], focal = isFocal(x), y = b.y + b.h - (extra.foot ?? 0), into = { role: 'step' as const, focal };
    marks.push({ t: 'box', role: 'step', box: b, name: sizes[i].name, sub: sizes[i].sub, parts: sizes[i].parts, why: whyLine(x, sizes[i]), focal, ...extra }); if (!facts[i].length) return;
    marks.push({ t: 'line', role: 'rule', points: [{ x: b.x + 1, y }, { x: b.x + b.w - 1, y }] }, ...facts[i].flatMap(([k, v], j) => [textMark('zone', k, b.x + PAD, middle(style, 'zone', y + 5 + j * ROW, ROW), { in: into }), textMark('category', v, b.x + PAD + KEY, middle(style, 'category', y + 5 + j * ROW, ROW), { in: into })])); });
  const focal = tasks.some(isFocal), legend: LegendEntry[] = tasks.some(x => isFocal(x) && !x.props.why) ? [{ box: 'step', focal: true, text: word(style, 'Most important') }] : [];
  return { marks, area: { x: p.area.x, y: top, w: p.area.w, h: p.area.y + p.area.h - top }, legend: [...legend, ...arrowLegend(style, m.links, focal)], crowded: p.crowded, notes: tasks.filter(isFocal).map(x => ({ line: x.line })) };
}
