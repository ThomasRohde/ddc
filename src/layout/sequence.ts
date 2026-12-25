import type { Item, Link, Model } from '../language/check.ts';
import { snap, near, type Box, type BoxRole, type LineRole, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, KINDS, kindTag, labelBox, labelMark, labelSize, middle, textMark, within, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const BLOCKS = ['alt', 'else', 'opt', 'loop', 'par', 'and'];
const ACTORS = ['input', 'service', 'store', 'external', 'security'] as const;
type Bar = { who: number; y1: number; y2: number; shift: number };

export function sequence(m: Model, style: Style): Drawing {
  const who = items(m, ...ACTORS), at = new Map(who.map((x, i) => [x.id!, i]));
  // Many participants stand nearer to each other, so the drawing stays on a page.
  const many = who.length > 5, ROOM = many ? 24 : 40, sizes = who.map(x => nodeSize(many ? { ...style, node: { ...style.node, width: 96, pad: Math.min(style.node.pad, 14) } } : style, x.args[0], x.args[1], { tag: kindTag(style, x.kind), icon: x.props.icon }));
  const w = Math.max(...sizes.map(s => s.w)), h = Math.max(...sizes.map(s => s.h)), size = (l: Link) => !l.args[0] ? { w: 0, h: 0 } : l.args[0].length > 28 ? labelBox(style, l.args[0]) : labelSize(style, 'label', l.args[0]);

  // Space between the lifelines: each label must fit between the two ends of its arrow.
  const gap = Array<number>(who.length).fill(w + ROOM), LOOP = 28;
  for (const l of [...m.links].sort((a, b) => Math.abs(at.get(a.from)! - at.get(a.to)!) - Math.abs(at.get(b.from)! - at.get(b.to)!))) {
    const a = Math.min(at.get(l.from)!, at.get(l.to)!), b = Math.max(at.get(l.from)!, at.get(l.to)!);
    if (a === b) { if (a < who.length - 1) gap[a] = Math.max(gap[a], LOOP + size(l).w + ROOM); continue; }
    const have = gap.slice(a, b).reduce((s, v) => s + v, 0), need = size(l).w + style.shape.head + ROOM; if (need > have) for (let i = a; i < b; i++) gap[i] += (need - have) / (b - a);
  }
  const x: number[] = [w / 2]; for (let i = 1; i < who.length; i++) x.push(x[i - 1] + snap(gap[i - 1], 8));

  // Time goes down. The lines and the blocks are used in the order of the file.
  const events = [...m.links.map(l => ({ line: l.line, link: l })), ...items(m, ...BLOCKS).map(b => ({ line: b.line, block: b })), ...items(m, 'note').map(b => ({ line: b.line, note: b }))].sort((a, b) => a.line - b.line) as { line: number; link?: Link; block?: Item; note?: Item }[];
  const lab = labelSize(style, 'label', 'X').h, STEP = snap(lab + 28), tab = labelSize(style, 'guard', 'X').h + 4, ys = new Map<Link, number>();
  /** `parts` are the cases of a block, with the first one at the top. `inner`: the number of blocks in it, one in the other. */
  type Frame = { block: Item; box: Box; parts: { y: number; block: Item }[]; inner: number }; const frames: Frame[] = [], open: Frame[] = []; let y = h + 4;
  const close = () => { const f = open.pop()!; y += 20; f.box.h = y - f.box.y; y += 4; const up = open.at(-1); if (up) up.inner = Math.max(up.inner, f.inner + 1); }, upTo = (p: Item | null) => { while (open.length && !open.at(-1)!.parts.some(q => q.block === p)) close(); };
  const noted: { box: Box; lines: string[]; item: Item }[] = [];
  for (const e of events) {
    if (e.block && ['else', 'and'].includes(e.block.kind)) { while (open.length && open.at(-1)!.block.parent !== e.block.parent) close(); y += 24; open.at(-1)!.parts.push({ y, block: e.block }); y += tab + 4; continue; }
    if (e.block) { upTo(e.block.parent); y += 24; const f: Frame = { block: e.block, box: { x: 0, y, w: 0, h: 0 }, parts: [{ y, block: e.block }], inner: 0 }; open.push(f); frames.push(f); y += tab + 4; continue; }
    if (e.note) { upTo(e.note.parent); const idx = (e.note.args[0] as string[]).map(id => at.get(id)!), a = Math.min(...idx), b = Math.max(...idx), least = a === b ? Math.min(w, 200) : x[b] - x[a] + 48, max = Math.max(least, a === b ? 184 : 200), lines = wrap(style, 'sub', e.note.args[1], max - 20), wide = snap(Math.max(a === b ? 0 : least, ...lines.map(t => textWidth(style, 'sub', t) + 20)), 8), high = snap(lines.length * lineHeight(style, 'sub') + 12);
      y += 16; noted.push({ box: { x: (x[a] + x[b]) / 2 - wide / 2, y, w: wide, h: high }, lines, item: e.note }); y += high; continue; }
    const l = e.link!; upTo(l.parent);
    y += l.args[0] ? STEP + size(l).h - lab : 28; ys.set(l, y); if (l.from === l.to) y += 24;
  }
  while (open.length) close(); const end = y + 28;

  // A lifeline is active from a call until its last return.
  const bars: Bar[] = [], links = m.links;
  links.forEach((l, i) => { if (l.flags.has('return') || l.flags.has('async') || l.from === l.to || who[at.get(l.to)!].kind === 'input') return; let last: Link | undefined;
    for (const q of links.slice(i + 1)) { if (q.from === l.from && q.to === l.to && !q.flags.has('return')) break; if (q.flags.has('return') && q.from === l.to && q.to === l.from) last = q; }
    const y1 = ys.get(l)!, y2 = last ? ys.get(last)! : y1 + 20, b = at.get(l.to)!; const inside = bars.filter(q => q.who === b && q.y1 < y1 && q.y2 > y1).length; bars.push({ who: b, y1: y1 - 4, y2: y2 + 4, shift: inside * 4 }); });
  // A step that a participant does alone, directly after its bar, is part of the same work.
  links.forEach((l, i) => { if (l.from !== l.to) return; const y = ys.get(l)!, b = bars.filter(q => q.who === at.get(l.from) && q.y2 < y).sort((p, q) => q.y2 - p.y2)[0], other = links.slice(0, i).some(q => b && ys.get(q)! > b.y2 && (q.from === l.from || q.to === l.from) && q.from !== q.to); if (b && !other) b.y2 = y + 28; });
  // An item that sends something is still active after the last call that it received.
  links.forEach(l => { const y = ys.get(l)!, b = bars.filter(q => q.who === at.get(l.from) && q.y1 < y).sort((p, q) => q.y2 - p.y2)[0]; if (l.from !== l.to && b && b.y2 < y) b.y2 = y + 4; });
  // Bars that touch become one bar.
  for (let i = 0; i < bars.length; i++) for (let j = bars.length - 1; j > i; j--) if (bars[i].who === bars[j].who && bars[i].shift === bars[j].shift && bars[j].y1 <= bars[i].y2 + 4 && bars[i].y1 <= bars[j].y2 + 4) { bars[i].y1 = Math.min(bars[i].y1, bars[j].y1); bars[i].y2 = Math.max(bars[i].y2, bars[j].y2); bars.splice(j, 1); }
  // In an `alt`, an item that has answered in the first case is not active until the second case starts.
  for (const f of frames) for (const d of f.parts.slice(1, 2)) { const inside = (b: Item, who: number) => links.filter(l => l.parent === b && [l.from, l.to].some(x => at.get(x) === who));
    for (const b of [...bars]) { const last = b.y1 < d.y && b.y2 > d.y ? inside(f.block, b.who).at(-1) : undefined; if (last?.flags.has('return') && at.get(last.from) === b.who) { bars.push({ ...b, y1: d.y + tab }); b.y2 = ys.get(last)! + 4; } }
    // If it has answered in both cases, it is also not active between the block and its next message.
    const end = f.box.y + f.box.h, answer = (q: Item, who: number) => { const l = inside(q, who).at(-1); return l?.flags.has('return') && at.get(l.from) === who ? l : undefined; };
    for (const b of [...bars]) { const l = b.y1 < end && b.y2 > end && answer(f.block, b.who) ? answer(d.block, b.who) : undefined; if (!l) continue; const next = links.find(q => ys.get(q)! > end && [q.from, q.to].some(x => at.get(x) === b.who)); if (next && ys.get(next)! <= b.y2) bars.push({ ...b, y1: ys.get(next)! - 4 }); b.y2 = ys.get(l)! + 4; } }
  const edge = (i: number, y: number, side: number) => { const b = bars.filter(b => b.who === i && b.y1 <= y && b.y2 >= y); return x[i] + side * 4 * (b.length ? 1 : 0) + (b.length ? Math.max(...b.map(q => side > 0 ? q.shift : 0)) : 0); };

  const marks: Mark[] = [], labels: Mark[] = []; let right = x.at(-1)! + w / 2, left = 0;
  const under = (p: Item | null, f: Frame): boolean => !!p && (f.parts.some(q => q.block === p) || under(p.parent, f));
  for (const f of frames) { const mine = links.filter(l => under(l.parent, f)), own = noted.filter(q => under(q.item.parent, f)), idx = [...mine.flatMap(l => [at.get(l.from)!, at.get(l.to)!]), ...own.flatMap(q => (q.item.args[0] as string[]).map(id => at.get(id)!))], lo = Math.min(...idx), hi = Math.max(...idx), room = f.inner * 12;
    const op = labelSize(style, 'guard', f.block.kind.toUpperCase()).w + 8, guards = f.parts.map(q => textWidth(style, 'guard', `[${q.block.args[0]}]`));
    // The text of a case is beside the word of the block, to the left of the first lifeline. The block becomes a little wider for it.
    const x1 = near(Math.min(x[lo] - Math.max(w / 2 + 12, op + Math.max(...guards) + 24 <= w / 2 + 160 ? op + Math.max(...guards) + 24 : 0), ...own.map(q => q.box.x - 12)) - room), selfs = [...mine.filter(l => l.from === l.to).map(l => x[at.get(l.from)!] + LOOP + size(l).w + 24), ...own.map(q => q.box.x + q.box.w + 12)];
    f.box.x = x1; f.box.w = snap(Math.max(x[hi] + w / 2 + 12, x[lo] + Math.max(...guards) + 24, ...selfs) + room - x1); left = Math.min(left, x1); right = Math.max(right, x1 + f.box.w); }
  // A block is wider than the blocks in it.
  for (const f of [...frames].reverse()) for (const q of frames) if (q !== f && under(q.block.parent, f)) { const x1 = Math.min(f.box.x, q.box.x - 12), x2 = Math.max(f.box.x + f.box.w, q.box.x + q.box.w + 12); f.box.x = x1; f.box.w = x2 - x1; left = Math.min(left, x1); right = Math.max(right, x2); }
  for (const f of frames) {
    marks.push({ t: 'box', role: 'fragment', box: f.box }); }
  who.forEach((_, i) => marks.push({ t: 'line', role: 'lifeline', points: [{ x: x[i], y: h }, { x: x[i], y: end }] }));
  // A note is on top of the line of an item, so the bar there has two parts.
  for (const b of bars) { const at = x[b.who] - 4 + b.shift; let parts = [[b.y1, b.y2]]; for (const { box: n } of noted) if (n.x < at + 8 && n.x + n.w > at) parts = parts.flatMap(([a, z]) => n.y >= z || n.y + n.h <= a ? [[a, z]] : [[a, n.y], [n.y + n.h, z]].filter(([p, q]) => q - p > 2));
    for (const [a, z] of parts) marks.push({ t: 'box', role: 'activation', box: { x: at, y: a, w: 8, h: z - a } }); }
  for (const f of frames) { const word = f.block.kind.toUpperCase(), op = labelSize(style, 'guard', word).w + 8, top = f.box.y, guard = (b: Item, y: number, gx: number) => { const t = `[${b.args[0]}]`, tw = textWidth(style, 'guard', t); labels.push(textMark('guard', t, gx, middle(style, 'guard', y, tab), { mask: { x: gx - 4, y: y + 2, w: Math.ceil(tw) + 16, h: tab - 4 }, on: ['fragment'] })); };
    marks.push({ t: 'box', role: 'tab', box: { x: f.box.x, y: top, w: op, h: tab } }, textMark('guard', word, f.box.x + op / 2, middle(style, 'guard', top, tab), { anchor: 'middle' })); const first = x.find(v => v > f.box.x)!, beside = first - f.box.x - op >= Math.max(...f.parts.map(q => textWidth(style, 'guard', `[${q.block.args[0]}]`))) + 20, gx = beside ? f.box.x + op + 8 : Math.max(f.box.x + op + 8, first + 10); guard(f.block, top, gx);
    for (const q of f.parts.slice(1)) { marks.push({ t: 'line', role: 'divider', points: [{ x: f.box.x, y: q.y }, { x: f.box.x + f.box.w, y: q.y }] }); guard(q.block, q.y + 2, gx); } }
  for (const q of noted) { marks.push({ t: 'box', role: 'note', box: q.box, name: [], sub: q.lines }); left = Math.min(left, q.box.x); right = Math.max(right, q.box.x + q.box.w); }

  const on = (b: Box): BoxRole[] => frames.some(f => within(b, f.box)) ? ['fragment'] : [];
  const role = (l: Link): LineRole => l.flags.has('return') ? 'return' : l.flags.has('async') ? 'async' : 'flow';
  for (const l of links) { const a = at.get(l.from)!, b = at.get(l.to)!, y = ys.get(l)!, s = size(l);
    if (a === b) { const x1 = edge(a, y, 1), x2 = edge(a, y + 24, 1), xr = Math.max(x1, x2) + LOOP - 4; marks.push({ t: 'line', role: role(l), arrow: true, focal: isFocal(l), points: [{ x: x1, y }, { x: xr, y }, { x: xr, y: y + 24 }, { x: x2, y: y + 24 }] });
      const box = { x: xr + 8, y: y + 12 - s.h / 2, ...s }; if (l.args[0]) labels.push(labelMark(style, 'label', l.args[0], box, isFocal(l), on(box))); right = Math.max(right, box.x + box.w); continue; }
    const d = Math.sign(b - a), x1 = edge(a, y, d), x2 = edge(b, y, -d); marks.push({ t: 'line', role: role(l), arrow: true, focal: isFocal(l), points: [{ x: x1, y }, { x: x2, y }] });
    // If the middle is on a different lifeline, the mask hides a part of that lifeline only.
    // The label goes between two lifelines, so that no lifeline is behind it. A call and its answer use the same space.
    const middles = Array.from({ length: Math.abs(b - a) }, (_, i) => Math.min(a, b) + i).filter(i => x[i + 1] - x[i] >= s.w + 24).map(i => (x[i] + x[i + 1]) / 2), mid = (x1 + x2 - d * 4) / 2, cx = middles.length > 1 ? middles.reduce((p, q) => Math.abs(q - mid) < Math.abs(p - mid) - 12 ? q : p) : mid;
    const box = { x: Math.round(cx - s.w / 2), y: y - 7 - s.h, ...s }; if (l.args[0]) labels.push(labelMark(style, 'label', l.args[0], box, isFocal(l), on(box))); }
  marks.push(...labels);
  who.forEach((q, i) => marks.push({ t: 'box', role: q.kind as BoxRole, box: { x: x[i] - w / 2, y: 0, w, h }, name: sizes[i].name, sub: sizes[i].sub, tag: kindTag(style, q.kind), icon: q.props.icon, focal: isFocal(q) }));

  const legend: LegendEntry[] = [], used = (k: string) => links.some(l => !isFocal(l) && role(l) === k), kinds = ACTORS.filter(k => who.some(q => q.kind === k && !isFocal(q)));
  if (who.some(isFocal)) legend.push({ box: 'service', focal: true, text: word(style, 'Most important') });
  if (!style.node.tags) for (const k of ['store', 'security', 'external'] as const) if (kinds.includes(k)) legend.push({ box: k, text: word(style, KINDS[k][1]) });
  if (used('flow')) legend.push({ line: 'flow', text: word(style, 'Request') }); if (used('return')) legend.push({ line: 'return', text: word(style, 'Reply') }); if (used('async')) legend.push({ line: 'async', text: word(style, 'Event') });
  const top = links.find(isFocal); if (top) legend.push({ line: role(top), focal: true, text: word(style, 'Most important message') });
  for (const k of ['alt', 'opt', 'loop', 'par'] as const) if (frames.some(f => f.block.kind === k)) legend.push({ chip: k.toUpperCase(), text: { alt: word(style, 'Only one case happens'), opt: word(style, 'Happens only in this case'), loop: word(style, 'Happens again and again'), par: word(style, 'Happens at the same time') }[k] });
  return { marks, area: { x: left, y: 0, w: right - left, h: end }, legend };
}
