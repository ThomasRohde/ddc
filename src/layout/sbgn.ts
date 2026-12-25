import type { Item, Link, Model } from '../language/check.ts';
import { near, snap, type Box, type BoxRole, type Data, type Mark, type Pt } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, lineEnd, textMark, type Drawing } from './common.ts';
import { layoutGraph, type Graph, type Placed } from './graph.ts';
import { clear, placed } from './note.ts';
import { word } from '../words.ts';

/** One process: what it uses is on the left, what it makes is on the right, and what controls it is above or below. */
function single(g: Graph, sizes: { w: number; h: number }[], kinds: string[], s: Style, text: number): Placed | null {
  const at = kinds.indexOf('process'), of = (f: (e: Graph['edges'][0]) => boolean) => g.edges.filter(f), uses = of(e => e.to === at && e.kind === 'forward').map(e => e.from), makes = of(e => e.from === at && e.kind === 'forward').map(e => e.to), rules = of(e => e.kind === 'free').map(e => e.from);
  const all = [...uses, ...makes, ...rules]; if (kinds.filter(k => k === 'process').length !== 1 || !uses.length || !makes.length || uses.length > 3 || makes.length > 3 || rules.length > 2 || new Set(all).size !== all.length || all.length !== kinds.length - 1 || new Set(g.nodes.filter((_, i) => i !== at).map(n => n.group)).size !== 1 || g.nodes[at].group !== g.nodes[all[0]].group) return null;
  // The main path is the first line on each side.
  for (const l of [uses, makes]) l.sort((a, b) => +g.main.includes(b) - +g.main.includes(a));
  const h = snap(Math.max(...all.map(i => sizes[i].h)), 8), P = PROCESS, step = h + 40, wide = (l: number[]) => snap(Math.max(...l.map(i => sizes[i].w)), 8), rows = Math.max(uses.length, makes.length), W1 = wide(uses), W2 = wide(makes), gap = Math.max(76, Math.min(152, near(text + 32 - P)), rules.length ? near(wide(rules) / 2 - P / 2 + (rows > 2 ? 44 : 32)) : 0), cx = W1 + gap + P / 2, side = P / 2 + (rows > 2 || rows * step - 40 > 2 * P ? 8 : 0);
  const nodes: Box[] = kinds.map(() => ({ x: 0, y: 0, w: 0, h: 0 })), box = (i: number, x: number, y: number, w: number) => { nodes[i] = kinds[i] === 'sink' ? { x: x + (w - SINK) / 2, y: y - SINK / 2, w: SINK, h: SINK } : { x, y: y - h / 2, w, h }; };
  uses.forEach((i, k) => box(i, 0, (k - (uses.length - 1) / 2) * step, W1)); makes.forEach((i, k) => box(i, cx + P / 2 + gap, (k - (makes.length - 1) / 2) * step, W2)); nodes[at] = { x: cx - P / 2, y: -P / 2, w: P, h: P };
  const far = side + 56 + h / 2; rules.forEach((i, k) => box(i, cx - wide(rules) / 2, k ? far : -far, wide(rules)));
  const paths = g.edges.map((e): Pt[] => { if (e.kind === 'free') { const b = nodes[e.from], up = b.y < 0; return [{ x: cx, y: up ? b.y + b.h : b.y }, { x: cx, y: up ? -P / 2 : P / 2 }]; }
    const left = e.to === at, list = left ? uses : makes, i = left ? e.from : e.to, k = list.indexOf(i) - (list.length - 1) / 2, b = nodes[i], y = k * (list.length === 2 ? 16 : 10), x1 = left ? b.x + b.w : b.x, x2 = left ? cx - P / 2 : cx + P / 2, mid = rows > 2 && rules.length ? x1 + (left ? 20 : -20) : near((x1 + x2) / 2), path = k ? [{ x: x1, y: b.y + b.h / 2 }, { x: mid, y: b.y + b.h / 2 }, { x: mid, y }, { x: x2, y }] : [{ x: x1, y }, { x: x2, y }]; return left ? path : path.reverse(); });
  const used = nodes.filter(b => b.w), x = 0, y = Math.min(...used.map(b => b.y)), right = Math.max(...used.map(b => b.x + b.w)), bottom = Math.max(...used.map(b => b.y + b.h), P / 2 + 24), top = y - snap(lineHeight(s, 'zone') + 18), group = { x: x - 16, y: top, w: right - x + 32, h: bottom + 16 - top };
  return { nodes, groups: g.groups.map(() => group), lanes: [], laneTitle: 0, paths, hops: paths.map(() => []), labels: paths.map(() => null), ends: paths.map(() => [null, null]), peerings: [], area: g.groups.length ? group : { x, y, w: right - x, h: bottom - y }, crowded: 0, crossed: 0 };
}

const PROCESS = 32, SHORT = 3, SINK = 24;
export function sbgn(m: Model, style: Style): Drawing {
  const nodes = items(m, 'molecule', 'process', 'sink'), area = items(m, 'compartment')[0], index = new Map(nodes.map((x, i) => [x.id!, i])), id = (l: string[]) => l.map(x => index.get(x)!);
  const size = (x: Item) => x.kind === 'molecule' ? nodeSize(style, x.args[0], x.args[1]) : { w: x.kind === 'process' ? PROCESS : SINK, h: x.kind === 'process' ? PROCESS : SINK, name: [], sub: [] }, sizes = nodes.map(size), main = m.hints.find(h => h.kind === 'main')?.ids ?? [];
  // A molecule that only changes the speed of processes is a protein, such as an enzyme.
  const protein = (x: Item) => x.kind === 'molecule' && (x.flags.has('protein') || m.links.every(l => l.from !== x.id && l.to !== x.id || l.flags.has('modulates')));
  const control = (l: Link) => l.flags.has('modulates') || l.flags.has('inhibits'), kind = (l: Link) => l.flags.has('inhibits') ? 'inhibition' : l.flags.has('modulates') ? 'modulation' : l.flags.has('reversible') ? 'reversible' : nodes[index.get(l.to)!].kind === 'process' ? 'consumption' : 'production';
  const g: Graph = {
    nodes: nodes.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: x.parent ? 0 : -1, fit: x.kind === 'molecule' ? undefined : 'middle' })), groups: area ? [{ parent: -1, kind: 'zone', title: area.args[0], closed: nodes.every(x => x.parent) }] : [], peerings: [],
    edges: m.links.map(l => { const i = main.indexOf(l.from); return { from: index.get(l.from)!, to: index.get(l.to)!, kind: control(l) ? 'free' as const : l.flags.has('return') ? 'back' as const : 'forward' as const, label: null, weight: i >= 0 && main[i + 1] === l.to ? 3 : control(l) ? 1 : 2, dashed: false }; }),
    main: id(main), ranks: m.hints.filter(h => h.kind === 'rank').map(h => id(h.ids)),
  };
  const short = (x: Item) => x.args[0].length <= SHORT;
  // The name of the process and the reason for the focus are between the arrows.
  const text = Math.max(0, ...nodes.filter(x => x.kind === 'process' && !short(x)).flatMap(x => [textWidth(style, 'category', x.args[0]), ...x.props.why ? wrap(style, 'note', x.props.why, textWidth(style, 'note', x.props.why) * 0.62).map(t => textWidth(style, 'note', t)) : []]));
  const p = single(g, sizes, nodes.map(x => x.kind), style, text) ?? layoutGraph(g, style), marks: Mark[] = [];
  if (area) { const b = p.groups[0]; marks.push({ t: 'box', role: 'compartment', box: b, data: { kind: 'compartment', 'compartment-id': 'compartment', role: 'bounds' } }, textMark('zone', area.args[0], b.x + 12, b.y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))); }
  m.links.forEach((l, i) => { const line = p.paths[i], stop = l.flags.has('inhibits'), tip = line.at(-1)!, from = line.at(-2)!, points = stop ? [...line.slice(0, -1), { x: tip.x + 4 * Math.sign(from.x - tip.x), y: tip.y + 4 * Math.sign(from.y - tip.y) }] : line;       // the bar stops before the process
    marks.push({ t: 'line', role: 'flow', points, hops: p.hops[i], arrow: !stop, head: l.flags.has('modulates') ? 'circle' : l.flags.has('reversible') ? 'both' : undefined, data: { kind: stop ? 'modulation' : kind(l), from: l.from, to: l.to } }); if (stop) marks.push(lineEnd('bar', tip, from)); });
  nodes.forEach((x, i) => { const b = p.nodes[i], role = x.kind as BoxRole, focal = isFocal(x), inside: Data = x.parent ? { compartment: 'compartment' } : {}, data: Data = { role: 'bounds' };
    if (x.kind === 'molecule') marks.push({ t: 'box', role: protein(x) ? 'protein' : 'molecule', box: b, name: sizes[i].name, sub: sizes[i].sub, focal, data, group: { kind: 'macromolecule', 'entity-id': x.id!, ...inside } });
    else if (x.kind === 'process') marks.push({ t: 'group', data: { kind: 'process', 'process-id': x.id!, ...inside }, marks: [{ t: 'box', role, box: b, focal, data }, ...short(x) ? [textMark('chip', x.args[0], b.x + b.w / 2, b.y + b.h / 2 + Math.round(style.text.chip.size * 0.35), { anchor: 'middle', focal, in: { role, focal } })] : []] });
    else marks.push({ t: 'group', data: { kind: 'source-sink', 'entity-id': x.id!, ...inside }, marks: [{ t: 'box', role, box: b, data }, { t: 'circle', role: 'ring', at: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, r: SINK / 2 - 1 }, { t: 'line', role: 'flow', points: [{ x: b.x + 2, y: b.y + b.h - 2 }, { x: b.x + b.w - 2, y: b.y + 2 }] }] }); });
  // A long name of a process is beside its square.
  const d: Drawing = { marks, area: p.area, legend: [], crowded: p.crowded, data: { diagram: 'sbgn' }, legendGroup: true, notes: nodes.flatMap((x, i) => x.kind === 'process' ? [{ line: x.line, at: p.nodes[i] }] : []) };
  nodes.forEach((x, i) => { if (x.kind !== 'process' || short(x)) return; const at = p.nodes[i], q = clear(x.args[0], at, d, style, 'category') ?? { lines: [x.args[0]], anchor: 'middle' as const, box: { x: at.x - 40, y: at.y + at.h + 6, w: at.w + 80, h: 16 } };
    marks.push(...placed(q, style, 'category', isFocal(x))); const note = d.notes!.find(o => o.line === x.line)!, y = Math.min(at.y, q.box.y), left = Math.min(at.x, q.box.x); note.at = { x: left, y, w: Math.max(at.x + at.w, q.box.x + q.box.w) - left, h: Math.max(at.y + at.h, q.box.y + q.box.h) - y }; });
  const legend = d.legend, has = (k: string) => m.links.some(l => kind(l) === k), molecules = nodes.filter(x => x.kind === 'molecule');
  if (molecules.some(x => !protein(x))) legend.push({ box: 'molecule', text: word(style, 'Small molecule') });
  if (molecules.some(protein)) legend.push({ box: 'protein', text: word(style, 'Protein') });
  const steps = nodes.filter(x => x.kind === 'process'); legend.push({ box: 'process', square: true, focal: steps.every(isFocal), keep: true, text: word(style, 'Process') });
  if (has('consumption') || has('production')) legend.push({ line: 'flow', text: word(style, 'Uses or makes') });
  if (has('modulation')) legend.push({ line: 'flow', head: 'circle', text: m.links.every(l => !l.flags.has('modulates') || protein(nodes[index.get(l.from)!])) ? word(style, 'Catalysis') : word(style, 'Catalysis or control') });
  if (has('inhibition')) legend.push({ line: 'flow', end: 'bar', text: word(style, 'Inhibition') });
  if (has('reversible')) legend.push({ line: 'flow', head: 'both', text: word(style, 'Reversible') });
  if (nodes.some(x => isFocal(x) && !(x.kind === 'process' && steps.every(isFocal)))) legend.push({ box: nodes.find(isFocal)!.kind as BoxRole, square: nodes.find(isFocal)!.kind === 'process', focal: true, text: word(style, 'Most important') });
  return d;
}
