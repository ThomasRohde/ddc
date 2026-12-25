import type { Item, Link, Model } from '../language/check.ts';
import { snap, type Box, type BoxRole, type Data, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, KINDS, kindTag, labelMark, textMark, type Drawing, type LegendEntry } from './common.ts';
import { layoutGraph, type Graph } from './graph.ts';
import { word } from '../words.ts';

const GAP = 32, ARROW = ' \u2192 ';
type Side = 'before' | 'after';
type Status = 'added' | 'removed' | 'moved' | 'changed';
/** The same system two times, with the same positions, and a list of the changes between them. */
export function architectureDelta(m: Model, style: Style): Drawing {
  const nodes = items(m, ...Object.keys(KINDS)), index = new Map(nodes.map((x, i) => [x.id!, i])), name = (id: string) => nodes[index.get(id)!].args[0] as string;
  const status = (x: Item | Link) => { const out: Status[] = (['added', 'removed', 'moved'] as const).filter(f => x.flags.has(f)); if (x.props.was !== undefined) out.push('changed'); return out; }, there = (x: Item | Link, side: Side) => !x.flags.has(side === 'before' ? 'added' : 'removed');
  const badge = (list: Status[]) => list.map(s => word(style, s.toUpperCase() as Uppercase<Status>)).join(', ') || undefined;
  const text = (x: Item, side: Side) => side === 'before' && x.props.was !== undefined ? x.props.was as string : x.args[1] as string | undefined, extra = nodes.map(x => ({ tag: kindTag(style, x.kind), icon: x.props.icon as string | undefined, badge: badge(status(x)) }));
  const both = nodes.map((x, i) => (['before', 'after'] as Side[]).map(side => nodeSize(style, x.args[0], text(x, side), extra[i]))), w = Math.max(...both.flat().map(s => s.w)), h = Math.max(...both.flat().map(s => s.h));
  // An item that moves is in the graph two times: at its old place and at its new place.
  const copy = new Map<number, number>(); nodes.forEach((x, i) => { if (x.flags.has('moved')) copy.set(i, nodes.length + copy.size); });
  const main = m.hints.find(q => q.kind === 'main')?.ids ?? [];
  // A new item takes the place of a removed item, if both have an arrow from (or to) the same item.
  const seat = Array.from({ length: nodes.length + copy.size }, (_, i) => i), together = (a: Item, b: Item) => m.hints.some(q => q.ids.includes(a.id!) && q.ids.includes(b.id!)), near = (x: Item, a: 'from' | 'to') => m.links.filter(l => l[a === 'from' ? 'to' : 'from'] === x.id).map(l => l[a]);
  nodes.forEach((x, i) => { if (!x.flags.has('added')) return;
    const j = nodes.findIndex((y, k) => y.flags.has('removed') && !together(x, y) && !seat.some((s, q) => q !== k && s === k) && !m.links.some(l => [l.from, l.to].includes(x.id!) && [l.from, l.to].includes(y.id!)) && (['from', 'to'] as const).some(a => near(x, a).some(v => near(y, a).includes(v))) && !(['from', 'to'] as const).some(a => near(x, a).some(v => near(y, a === 'from' ? 'to' : 'from').includes(v))));
    if (j >= 0) seat[i] = j; });
  const places = seat.filter((s, i) => s === i), at = (i: number, side: Side) => places.indexOf(seat[side === 'after' ? copy.get(i) ?? i : i]), count = places.length, id = (list: string[]) => list.map(x => at(index.get(x)!, 'before'));
  type Way = { link: Link; sides: Side[]; label: string | null }; const label = (l: Link, side: Side) => (side === 'before' && l.props.was !== undefined ? l.props.was : l.args[0]) as string | null ?? null;
  const ways = m.links.flatMap((link): Way[] => { const sides = (['before', 'after'] as Side[]).filter(s => there(link, s)), wide = [...sides].map(s => label(link, s)).sort((a, b) => (b?.length ?? 0) - (a?.length ?? 0))[0]; return sides.length === 2 && [link.from, link.to].some(x => copy.has(index.get(x)!)) ? sides.map(s => ({ link, sides: [s], label: label(link, s) })) : [{ link, sides, label: wide }]; });
  // Two arrows between the same places, one in each version, have the same path.
  const ends = (q: Way) => [at(index.get(q.link.from)!, q.sides[0]), at(index.get(q.link.to)!, q.sides[0])], first = ways.map((q, i) => { const j = ways.findIndex(r => r.sides.length === 1 && q.sides.length === 1 && r.sides[0] !== q.sides[0] && String(ends(r)) === String(ends(q))); return j >= 0 && j < i ? j : i; }), roads = first.filter((v, i) => v === i), road = first.map(v => roads.indexOf(v));
  const g: Graph = { down: true, nodes: Array.from({ length: count }, (_, i) => ({ id: String(i), w, h, group: -1 })), groups: [], peerings: [], main: id(main), ranks: m.hints.filter(q => q.kind === 'rank').map(q => id(q.ids)),
    edges: roads.map(r => ({ ...ways[r], label: ways.filter((_, i) => first[i] === r).map(w => w.label).sort((a, b) => (b?.length ?? 0) - (a?.length ?? 0))[0] })).map(q => { const l = q.link, k = main.indexOf(l.from), back = l.flags.has('return'); return { from: at(index.get(l.from)!, q.sides[0]), to: at(index.get(l.to)!, q.sides[0]), kind: back ? 'back' : 'forward', label: q.label, weight: k >= 0 && main[k + 1] === l.to ? 3 : isFocal(l) ? 2 : 1, dashed: back || l.flags.has('async') }; }) };
  const p = layoutGraph(g, style), a = p.area, W = snap(Math.max(a.w, ...['before', 'after'].map(k => textWidth(style, 'sub', items(m, k)[0].args[0]) + 4))), H = snap(a.h), local = (b: Box): Box => ({ ...b, x: b.x - a.x, y: b.y - a.y }), nh = lineHeight(style, 'heading'), sh = lineHeight(style, 'sub'), HEAD = snap(nh + sh + 24);
  const state = (x: Item | Link): Data => ({ status: status(x).join(' ') || 'unchanged' });

  // The list of the changes is between the two versions.
  const list = [...nodes.map(x => ({ x: x as Item | Link, target: x.id!, kind: word(style, KINDS[x.kind as keyof typeof KINDS][1]), title: x.args[0] as string, old: x.props.was as string | undefined, now: x.args[1] as string | undefined })),
    ...m.links.map((l, i) => ({ x: l as Item | Link, target: `r${i + 1}`, kind: word(style, 'Arrow'), title: `${name(l.from)}${ARROW}${name(l.to)}`, old: l.props.was as string | undefined, now: l.args[0] as string | undefined }))].flatMap(q => status(q.x).map(s => ({ ...q, s: s.toUpperCase() as Uppercase<Status> })));
  const MID = 208, zh = lineHeight(style, 'zone'), ch = lineHeight(style, 'category'), wh = lineHeight(style, 'note'), rows = list.map(q => ({ ...q, lines: wrap(style, 'category', q.title, MID), detail: q.s === 'CHANGED' ? wrap(style, 'sub', `${q.old}${ARROW}${q.now ?? ''}`, MID) : [], why: q.x.props.why ? wrap(style, 'note', q.x.props.why, MID) : [] })), rowH = rows.map(r => Math.ceil(zh + 4 + r.lines.length * ch + r.detail.length * (sh + 2) + 18 + (r.why.length ? r.why.length * wh + 4 : 0))), x1 = W + GAP, x2 = x1 + MID + 2 * GAP - GAP, marks: Mark[] = [], notes: Drawing['notes'] = [];
  const total = Math.max(H, rowH.reduce((s, v) => s + v, 0)), line = (x: number): Mark => ({ t: 'line', role: 'divider', points: [{ x, y: -HEAD }, { x, y: total }] });
  marks.push(line(x1 - GAP / 2), line(x1 + MID + GAP / 2));
  const title = (x: number, big: string, small: string) => marks.push(textMark('heading', big, x, -HEAD + Math.round(nh * 0.8)), textMark('sub', small, x, -HEAD + Math.round(nh + sh)));
  title(0, word(style, 'Before'), items(m, 'before')[0].args[0]); title(x1, word(style, 'Changes'), word(style, '{number} in total', list.length)); title(x2, word(style, 'After'), items(m, 'after')[0].args[0]);
  let y = 0; rows.forEach((r, i) => { const focal = isFocal(r.x); marks.push(textMark('zone', `${word(style, r.s)} ${r.kind}`, x1, Math.round(y + zh), { focal, data: { change: r.s, target: r.target } })); let v = y + zh + 4;
    for (const t of r.lines) { marks.push(textMark('category', t, x1, Math.round(v + ch * 0.8))); v += ch; } for (const t of r.detail) { v += 2; marks.push(textMark('sub', t, x1, Math.round(v + sh * 0.8))); v += sh; }
    // The reason for the focus is below the change.
    if (r.x.props.why && !notes.some(n => n.line === r.x.line)) { notes.push({ line: r.x.line }); marks.push(...r.why.map((t, k) => textMark('note', t, x1, Math.round(v + 4 + (k + 0.8) * wh), { focal: true }))); }
    y += rowH[i]; if (i < rows.length - 1) marks.push({ t: 'line', role: 'rule', points: [{ x: x1, y: Math.round(y - 6) }, { x: x1 + MID, y: Math.round(y - 6) }] }); });

  // A removed arrow has dashes. If there are also returns, it has a different line.
  const gone = m.links.some(l => l.flags.has('return') && !l.flags.has('removed')) ? 'private' as const : 'return' as const;
  const role = (l: Link) => l.flags.has('return') ? 'return' as const : l.flags.has('async') ? 'async' as const : l.flags.has('removed') ? gone : l.flags.has('added') ? 'strong' as const : 'flow' as const;
  for (const side of ['before', 'after'] as Side[]) { const out: Mark[] = [], shift = side === 'before' ? 0 : x2, here = (i: number) => ways[i].sides.includes(side);
    ways.forEach((q, i) => { if (!here(i)) return; const l = q.link; out.push({ t: 'line', role: role(l), points: p.paths[road[i]].map(v => ({ x: v.x - a.x, y: v.y - a.y })), arrow: true, focal: isFocal(l), data: { kind: 'relationship', 'object-id': `r${m.links.indexOf(l) + 1}`, ...state(l), signature: label(l, side) ?? 'arrow', from: l.from, to: l.to } }); });
    ways.forEach((q, i) => { const b = p.labels[road[i]], t = label(q.link, side); if (here(i) && b && t) out.push(labelMark(style, 'label', t, local(b), isFocal(q.link))); });
    nodes.forEach((x, i) => { if (!there(x, side)) return; const box = local(p.nodes[at(i, side)]), s = both[i][side === 'before' ? 0 : 1];
      out.push({ t: 'box', role: x.kind as BoxRole, box, name: s.name, sub: s.sub, ...extra[i], ...(side === 'before' ? { badge: badge(status(x).filter(q => q !== 'changed')) } : {}), focal: isFocal(x), optional: x.flags.has('removed'), data: { role: 'bounds' }, group: { kind: 'component', 'object-id': x.id!, ...state(x), signature: text(x, side) ?? 'component' } }); });
    marks.push({ t: 'group', at: { x: shift, y: 0 }, data: { snapshot: side, grid: `${W} ${H} 4` }, marks: out }); }
  const legend: LegendEntry[] = nodes.some(isFocal) ? [{ box: 'service', focal: true, text: word(style, 'Most important') }] : m.links.some(isFocal) ? [{ line: 'flow', focal: true, text: word(style, 'Most important') }] : [];
  if (m.links.some(l => role(l) === 'strong')) legend.push({ line: 'strong', text: word(style, 'Added arrow') });
  if (m.links.some(l => l.flags.has('removed'))) legend.push({ line: gone, text: word(style, 'Removed arrow') }); if (m.links.some(l => l.flags.has('async'))) legend.push({ line: 'async', text: word(style, 'Event') }); if (m.links.some(l => l.flags.has('return'))) legend.push({ line: 'return', text: word(style, 'Return') });
  return { marks, area: { x: 0, y: -HEAD, w: x2 + W, h: total + HEAD }, legend, notes, crowded: p.crowded, data: { diagram: 'architecture-delta' } };
}
