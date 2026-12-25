import type { Link, Model } from '../language/check.ts';
import { overlaps, type Box, type Mark, type Pt } from '../scene.ts';
import { nodeSize, type Style } from '../style.ts';
import { isFocal, items, labelMark, type Drawing, type LegendEntry } from './common.ts';
import { layoutGraph, type Graph } from './graph.ts';
import { word } from '../words.ts';

const DOT = 12, RING = 16, PAGE = 1060;
/** The end ring of a side state can be on any clear side of it. Then it does not use the place of a different state. */
export function state(m: Model, style: Style): Drawing {
  const main = m.hints.find(h => h.kind === 'main')?.ids ?? [], best = (path: string[]) => draw(m, style, true, path) ?? draw(m, style, false, path)!, usual = best(main), end = main.at(-1);
  // If the drawing is wide, the last end state can also be below its source. A last state that only goes back can be there too, so its arrows are short.
  const count = (d: Drawing) => new Set(d.marks.flatMap(q => q.t === 'box' && q.role === 'step' ? [q.box.y] : [])).size, rows = count(usual);
  const back = m.links.filter(l => l.from === end), final = items(m, 'state').find(x => x.id === end)?.flags.has('final');
  if (main.length < 4 || final && (rows < 2 || usual.area.w < 3 * usual.area.h) || !final && !(back.length && back.every(l => l.flags.has('return') && main.includes(l.to) && l.to !== end)) || m.links.some(l => l.to === end && l.from !== main.at(-2))) return usual;
  const other = best(main.slice(0, -1)); return other.area.w < usual.area.w && count(other) <= Math.max(rows, final ? 0 : 2) ? other : usual;
}

function draw(m: Model, style: Style, free: boolean, main: string[]): Drawing | null {
  const states = items(m, 'state'), index = new Map(states.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!), n = states.length;
  const sizes = states.map(x => nodeSize(style, x.args[0], x.args[1])), first = states.findIndex(x => x.flags.has('initial')), ends = states.flatMap((x, i) => x.flags.has('final') ? [i] : []);
  // A state that only goes back to where it came from is a detour. It can be above or below that state.
  const aside = (l: Link) => !l.flags.has('return') && l.from !== l.to && !main.includes(l.to) && m.links.every(q => q === l || (q.from !== l.to && q.to !== l.to) || (q.from === l.to && q.to === l.from && q.flags.has('return'))) && m.links.some(q => q.from === l.to && q.to === l.from) && !states[index.get(l.to)!].flags.has('final');
  // A state that has only one neighbour, and is not on the main path, can also be directly below or above it.
  const side = (l: Link) => !main.includes(l.to) && l.from !== l.to && m.links.every(q => q === l || q.from !== l.to && q.to !== l.to) && m.links.some(q => q !== l && q.from === l.from);
  // The usual path: the main path, or the first arrow of each state. All other arrows can go in any direction, so a side state can be near its source.
  const path = [...main]; if (!path.length && first >= 0) for (let at = states[first].id!; at && !path.includes(at); at = m.links.find(l => l.from === at && l.to !== at && !l.flags.has('return'))?.to ?? '') path.push(at);
  const usual = (l: Link) => path.some((x, i) => x === l.from && path[i + 1] === l.to);
  const late = ends.filter(i => free && m.links.some(l => l.to === states[i].id && side(l))), last = ends.filter(i => !late.includes(i));
  // The start dot and the end rings are small nodes, so the arrows go around them.
  const g: Graph = {
    nodes: [...states.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: -1 })), { id: '', w: DOT, h: DOT, group: -1, fit: 'middle' }, ...last.map(() => ({ id: '', w: RING, h: RING, group: -1, fit: 'middle' as const }))], groups: [], peerings: [],
    edges: [...m.links.map(l => { const i = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: l.flags.has('return') ? 'back' as const : 'forward' as const, detour: aside(l), side: side(l), after: !main.length && path.length > 2 && usual(l), loose: path.length > 2 && !usual(l), label: l.args[0] ?? null, weight: i >= 0 && main[i + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: false }; }),
      { from: n, to: first, kind: 'forward', label: null, weight: 4, dashed: false, next: true }, ...last.map((i, k) => ({ from: i, to: n + 1 + k, kind: 'free' as const, after: true, label: null, weight: 4, dashed: false }))],
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  const p = layoutGraph(g, style), marks: Mark[] = [], centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  // The start dot and the end rings go near their state, because a long line to them has no meaning.
  g.edges.forEach((e, i) => { const k = e.from === n ? n : e.to > n ? e.to : -1, line = p.paths[i]; if (k < 0 || line.length !== 2) return;
    const [end, own] = k === n ? [0, 1] : [1, 0], dx = line[own].x - line[end].x, dy = line[own].y - line[end].y, far = Math.abs(dx) + Math.abs(dy) - 40; if (far <= 0) return;
    const move = { x: Math.sign(dx) * far, y: Math.sign(dy) * far }; line[end] = { x: line[end].x + move.x, y: line[end].y + move.y }; p.nodes[k] = { ...p.nodes[k], x: p.nodes[k].x + move.x, y: p.nodes[k].y + move.y }; });
  g.edges.forEach((e, i) => { const l = m.links[i]; marks.push({ t: 'line', role: 'flow', points: p.paths[i], hops: p.hops[i], arrow: true, focal: l && isFocal(l) }); });
  m.links.forEach((l, i) => { const b = p.labels[i]; if (b) marks.push(labelMark(style, 'label', l.args[0], b, isFocal(l))); });
  states.forEach((x, i) => marks.push({ t: 'box', role: 'step', box: p.nodes[i], name: sizes[i].name, sub: sizes[i].sub, focal: isFocal(x) }));
  marks.push({ t: 'circle', role: 'dot', at: centre(p.nodes[n]), r: DOT / 2 });
  last.forEach((_, k) => { const at = centre(p.nodes[n + 1 + k]); marks.push({ t: 'circle', role: 'ring', at, r: RING / 2 }, { t: 'circle', role: 'dot', at, r: RING / 2 - 3 }); });
  const area = { ...p.area };
  type Spot = { from: Pt; at: Pt; to: Pt; box: Box }; const wide = (q: Box) => Math.max(area.x + area.w, q.x + q.w) - Math.min(area.x, q.x);
  for (const i of late) { const b = p.nodes[i], c = centre(b), far = 28 + RING / 2, full: Box[] = [...p.nodes.filter((_, k) => k !== i), ...p.labels.filter(q => !!q), ...p.paths.flatMap(q => q.slice(1).map((v, k) => ({ x: Math.min(v.x, q[k].x), y: Math.min(v.y, q[k].y), w: Math.abs(v.x - q[k].x), h: Math.abs(v.y - q[k].y) })))];
    const spot = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => { const from = { x: c.x + dx * b.w / 2, y: c.y + dy * b.h / 2 }, at = { x: from.x + dx * far, y: from.y + dy * far }, to = { x: at.x - dx * RING / 2, y: at.y - dy * RING / 2 }, box = { x: Math.min(from.x + dx * 4, at.x + dx * RING / 2) - (dx ? 0 : RING / 2), y: Math.min(from.y + dy * 4, at.y + dy * RING / 2) - (dy ? 0 : RING / 2), w: dx ? far + RING / 2 - 4 : RING, h: dy ? far + RING / 2 - 4 : RING }; return { from, at, to, box }; }).filter(q => !full.some(o => overlaps(q.box, o, 8))).reduce<Spot | null>((a, q) => !a || wide(a.box) > PAGE && wide(q.box) < wide(a.box) ? q : a, null);
    if (!spot) return null;
    marks.push({ t: 'line', role: 'flow', points: [spot.from, spot.to], arrow: true }, { t: 'circle', role: 'ring', at: spot.at, r: RING / 2 }, { t: 'circle', role: 'dot', at: spot.at, r: RING / 2 - 3 });
    const q = spot.box, x2 = Math.max(area.x + area.w, q.x + q.w), y2 = Math.max(area.y + area.h, q.y + q.h); area.x = Math.min(area.x, q.x); area.y = Math.min(area.y, q.y); area.w = x2 - area.x; area.h = y2 - area.y; }
  const legend: LegendEntry[] = [];
  if (states.some(isFocal)) legend.push({ box: 'step', focal: true, text: word(style, 'Most important state') });
  if (m.links.some(isFocal)) legend.push({ line: 'flow', focal: true, text: word(style, 'Most important event') });
  return { marks, area, legend, crowded: p.crowded };
}
