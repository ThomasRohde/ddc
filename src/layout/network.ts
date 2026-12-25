// Networks are wide bars. A host with two networks is between them, and its line goes to each one, with the address beside it.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { iconRoom, lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, longest, middle, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const GAP = 28;
export function network(m: Model, style: Style): Drawing {
  const nets = items(m, 'net'), hosts = items(m, 'host'), wires = hosts.map(h => h.children.map(c => ({ net: nets.findIndex(n => n.id === c.args[0]), address: c.args[1] as string | null })).sort((a, b) => a.net - b.net));
  const pad = 2 * Math.min(style.node.pad, 12), room = (h: Item) => iconRoom(style, { icon: h.props.icon }), sub = Math.max(0, ...wires.flat().map(w => w.address ? textWidth(style, 'sub', w.address) : 0));
  const W = snap(Math.max(hosts.length > 10 ? 124 : 144, sub + 28, ...hosts.map(h => Math.max(longest(style, 'name', [h.args[0]]), longest(style, 'sub', [h.args[1]])) + pad + room(h) + 6)), 8);
  const text = hosts.map(h => ({ name: wrap(style, 'name', h.args[0], W - pad - room(h) - 4), sub: h.args[1] ? wrap(style, 'sub', h.args[1], W - pad - room(h) - 4) : [] })), H = snap(Math.max(48, ...text.map(t => t.name.length * lineHeight(style, 'name') + (t.sub.length ? 5 + t.sub.length * lineHeight(style, 'sub') : 0) + 20)));
  const barText = nets.map(n => wrap(style, 'name', n.args[0], 420)), BAR = Math.max(...nets.map((n, i) => Math.max(36, snap(barText[i].length * lineHeight(style, 'name') + 16)))), WIRE = snap(lineHeight(style, 'sub') + 22);

  // Row k is above network k, and the last row is below the last network. A host that has only one network can be above or below it.
  const row: number[] = [], size = (r: number) => row.filter(v => v === r).length;
  wires.forEach((w, i) => { if (w.length > 1) row[i] = w[0].net + 1; });
  const single = hosts.map((_, i) => i).filter(i => wires[i].length === 1), alone = (k: number) => single.filter(i => wires[i][0].net === k);
  nets.forEach((_, k) => { for (const i of alone(k)) row[i] = k + 1; });
  // The first network has its own hosts above it, if there are hosts below it that connect it to the others.
  if (nets.length > 1 && alone(0).length && wires.some(w => w.length > 1 && w[0].net === 0)) for (const i of alone(0)) row[i] = 0;
  for (let k = 0; k < nets.length; k++) for (const i of [...alone(k)].reverse()) { const to = row[i] === k ? k + 1 : k; if (size(row[i]) > size(to) + 1 && size(row[i]) > 5) row[i] = to; }

  // The slots of a row. A line that goes past a network must not go through a host in a different row.
  const rows = nets.length + 1, most = Math.max(...Array.from({ length: rows }, (_, r) => size(r))), long = wires.some(w => w.length > 1 && w.at(-1)!.net - w[0].net > 1), slots = most + (long ? 1 : 0), step = W + GAP, full = slots * step - GAP + 2 * GAP, x: number[] = [];
  const spread = (r: number, order: number[]) => order.forEach((i, k) => { x[i] = (full - (order.length * step - GAP)) / 2 + k * step; }), line = (i: number) => x[i] + W / 2, order = Array.from({ length: rows }, (_, r) => hosts.map((_, i) => i).filter(i => row[i] === r));
  order.forEach((o, r) => spread(r, o));
  const passes = (i: number, r: number) => wires[i].some(w => w.net >= r && w.net > row[i]) && r > row[i] && r <= wires[i].at(-1)!.net, hits = () => { let n = 0; hosts.forEach((_, i) => { for (let r = 0; r < rows; r++) if (passes(i, r)) for (const j of order[r]) if (line(i) > x[j] - 12 && line(i) < x[j] + W + 12) n++; }); return n; };
  if (long && hits()) { let best = hits(), keep = [...x]; for (let pass = 0; pass < 4 && best; pass++) order.forEach(o => { for (let k = 0; k <= slots - o.length; k++) for (let a = 0; a < o.length; a++) for (let hole = 0; hole <= o.length; hole++) { const list = [...o]; [list[0], list[a]] = [list[a], list[0]]; const old = [...x]; list.forEach((i, q) => { x[i] = GAP + (q + (q >= hole ? k : 0)) * step; }); const n = hits(); if (n < best) { best = n; keep = [...x]; } else old.forEach((v, i) => { x[i] = v; }); } keep.forEach((v, i) => { x[i] = v; }); }); }

  const marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], netY: number[] = [], rowY: number[] = []; let y = 0;
  for (let r = 0; r < rows; r++) { if (order[r].length) { if (r) y += WIRE; rowY[r] = y; y += H; if (r < nets.length && (order[r].some(i => wires[i].some(w => w.net >= r)) || hosts.some((_, i) => passes(i, r)))) y += WIRE; else if (r < nets.length) y += 20; } else if (r && r < nets.length) y += WIRE; if (r < nets.length) { netY[r] = y; y += BAR; } }
  nets.forEach((n, k) => marks.push({ t: 'box', role: 'band', box: { x: 0, y: netY[k], w: full, h: BAR }, name: barText[k], icon: n.props.icon, align: 'start' }, ...(n.args[1] ? [textMark('sub', n.args[1], full - 14, middle(style, 'sub', netY[k], BAR), { anchor: 'end' as const, in: { role: 'band' as const } })] : [])));
  // An address is on the right of its line, or on the left if there is a different line on the right.
  const lines = hosts.flatMap((_, i) => wires[i].map(w => { const up = w.net < row[i], top = rowY[row[i]]; return { i, x: Math.round(line(i)), a: up ? netY[w.net] + BAR : top + H, b: up ? top : netY[w.net] }; }));
  hosts.forEach((h, i) => {
    const focal = isFocal(h), top = rowY[row[i]], box = { x: x[i], y: top, w: W, h: H }, cx = Math.round(line(i)); marks.push({ t: 'box', role: 'service', box, name: text[i].name, sub: text[i].sub, icon: h.props.icon, focal }); if (focal) notes.push({ line: h.line, at: box });
    for (const w of wires[i]) { const up = w.net < row[i], a = up ? netY[w.net] + BAR : top + H, b = up ? top : netY[w.net], near = up ? a : Math.max(a, b - WIRE); under.push(path('flow', [[cx, a], [cx, b]], { focal }));
      marks.push({ t: 'circle', role: 'dot', at: { x: cx, y: up ? a : b }, r: 3.5, focal }); if (w.address) { const wide = textWidth(style, 'sub', w.address) + 14, clear = (from: number, to: number) => from >= 0 && !lines.some(l => l.i !== i && l.x > from && l.x < to && l.a < near + WIRE - 4 && l.b > near + 4), flip = !clear(cx, cx + wide) && clear(cx - wide, cx); marks.push(textMark('sub', w.address, cx + (flip ? -8 : 8), middle(style, 'sub', near, WIRE), { anchor: flip ? 'end' : 'start' })); } } });
  const legend: LegendEntry[] = [{ box: 'band', text: word(style, 'Network') }, { box: 'service', text: word(style, 'Host') }]; if (hosts.some(isFocal)) legend.push({ box: 'service', focal: true, text: word(style, 'Most important host') });
  return { marks: [...under, ...marks], area: { x: 0, y: 0, w: full, h: y }, legend, notes };
}
