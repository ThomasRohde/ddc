import type { Model } from '../language/check.ts';
import { near, snap, type Box, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { bands, detail, isFocal, items, textMark, whyLine, type Drawing } from './common.ts';
import { arrowLegend, arrowMarks, layoutGraph, type Graph } from './graph.ts';
import { side } from './dp-integration.ts';
import { word } from '../words.ts';

/** The phases are arrows at the top, and each one is a column. */
export function highLevel(m: Model, style: Style): Drawing {
  // An arrow back to a store is a usual flow of data, not an answer.
  const links = m.links.map(l => ({ ...l, flags: new Set([...l.flags].filter(f => f !== 'return')) }));
  const phases = items(m, 'phase'), nodes = items(m, 'source', 'component', 'bar', 'consumer'), index = new Map(nodes.map((x, i) => [x.id!, i])), P = phases.length, users = items(m, 'consumer').length > 0, isBar = (i: number) => nodes[i].kind === 'bar';
  const sizes = nodes.map(x => nodeSize(style, x.args[0], isFocal(x) ? detail(x) : x.args[1], { icon: x.props.icon })), cols = nodes.map(x => x.kind === 'source' ? 0 : x.kind === 'bar' ? 1 : x.kind === 'consumer' ? P + 1 : 1 + phases.indexOf(x.parent!)), titles = [word(style, 'Sources'), ...phases.map(x => x.args[0] as string), ...(users ? [word(style, 'Users')] : [])], last = titles.length - 1;
  const title: string = items(m, 'platform')[0]?.args[0] ?? '';
  const g: Graph = { nodes: nodes.map((x, i) => ({ id: x.id!, w: sizes[i].w, h: sizes[i].h, group: x.kind === 'source' || x.kind === 'consumer' ? -1 : 0, tall: x.kind === 'component' && isFocal(x), ...(x.kind === 'bar' ? { to: P, top: true } : {}) })), groups: [{ parent: -1, kind: 'zone', title }], cols, even: true, widths: titles.map(t => textWidth(style, 'zone', t) + 24), main: [], ranks: [], peerings: [],
    edges: links.map(l => { const from = index.get(l.from)!, to = index.get(l.to)!, bar = isBar(from) || isBar(to); return { from, to, kind: !bar && cols[to] > cols[from] ? 'forward' : 'free', label: l.args[0] ?? null, weight: isFocal(l) ? 2 : 1, dashed: l.flags.has('async'), ...(bar ? { out: side(isBar(from)), in: side(isBar(to)) } : {}) }; }) };
  const p = layoutGraph(g, style), marks: Mark[] = [{ t: 'box', role: 'zone', box: p.groups[0] }, ...(title ? [textMark('zone', title, p.groups[0].x + 12, p.groups[0].y + 8 + Math.round(lineHeight(style, 'zone') * 0.8))] : [])], a = p.area, H = 28, zone = p.groups[0];
  marks.push(...arrowMarks(style, links, p)); nodes.forEach((x, i) => marks.push({ t: 'box', role: x.kind === 'source' ? 'external' : x.kind === 'consumer' ? 'input' : x.kind === 'bar' ? 'band' : 'service', box: p.nodes[i], name: sizes[i].name, sub: sizes[i].sub, parts: sizes[i].parts, why: whyLine(x, sizes[i]), icon: x.props.icon, focal: isFocal(x) }));
  // A phase starts in the middle of the space before its column.
  const span = titles.map((_, c) => { const own = p.nodes.filter((_, i) => cols[i] === c && !isBar(i)); return own.length ? [Math.min(...own.map(b => b.x)), Math.max(...own.map(b => b.x + b.w))] : null; }), mids: number[] = [Math.min(a.x, p.nodes.reduce((s, b, i) => cols[i] ? s : Math.min(s, b.x), Infinity))];
  for (let c = 1; c <= last; c++) { const before = span[c - 1] ?? [mids[c - 1], mids[c - 1] + 120], here = span[c] ?? [before[1] + 60, before[1] + 180]; mids.push(c === 1 ? zone.x : c > P ? zone.x + zone.w : near((before[1] + here[0]) / 2)); } mids.push(Math.max(a.x + a.w, zone.x + zone.w));
  const top = a.y - H - 12; titles.forEach((t, c) => { const box: Box = { x: mids[c], y: top, w: mids[c + 1] - mids[c], h: H }; marks.push({ t: 'box', role: 'stage', box }, { t: 'text', role: 'zone', text: t, at: { x: box.x + box.w / 2 + (c ? 5 : 0), y: top + H / 2 + style.text.zone.size * 0.35 }, anchor: 'middle', in: { role: 'stage' } }); });
  const x = Math.min(a.x, mids[0]), w = mids[last + 1] - x, foot = bands(style, items(m, 'crosscut'), zone.x, a.y + a.h, zone.w); marks.push(...foot.marks);        // they are a part of the platform, not of the sources or the users
  const focal = nodes.some(isFocal);
  return { marks, area: { x, y: top, w, h: snap(a.y + a.h + foot.h - top) }, legend: [...(nodes.some(x => isFocal(x) && !x.props.why) ? [{ box: 'service' as const, focal: true, text: word(style, 'Most important') }] : []), ...arrowLegend(style, links, focal, { async: word(style, 'Starts or controls') })], crowded: p.crowded, notes: nodes.filter(isFocal).map(x => ({ line: x.line })) };
}
