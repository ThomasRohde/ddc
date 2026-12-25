// Actors at the sides, and the cases of the system in columns. The program tries changes of the positions, and keeps those that give fewer lines that cross.
import type { Item, Link, Model } from '../language/check.ts';
import { overlaps, snap, type Box, type Mark, type Pt } from '../scene.ts';
import { lineHeight, wrap, type Style } from '../style.ts';
import { block, centred, isFocal, items, labelSize, longest, middle, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const GAP = 24, PAD = 28, REACH = 88, MAN = 46;
type Seat = { x: number; y: number; right: boolean };
type Wire = { link: Link; a: Pt; b: Pt; word?: 'includes' | 'extends'; label?: Box };
type Plan = { cell: Map<string, [col: number, row: number]>; right: Set<string> };

const cross = (p: Pt, q: Pt, r: Pt, s: Pt) => { const side = (a: Pt, b: Pt, c: Pt) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)); return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0; };

export function useCase(m: Model, style: Style): Drawing {
  const cases = items(m, 'case'), actors = items(m, 'actor'), system = items(m, 'system')[0], uses = new Set(actors.map(a => a.id!)), between = m.links.filter(l => !uses.has(l.from));
  const W = snap(Math.max(152, longest(style, 'name', cases.map(c => c.args[0])) * 1.25 + 16), 8), names = new Map(cases.map(c => [c.id!, wrap(style, 'name', c.args[0], W * 0.76)])), H = Math.max(52, snap(Math.max(...[...names.values()].map(t => t.length)) * lineHeight(style, 'name') + 28)), pitch = H + GAP;
  const kinds = { includes: word(style, 'includes'), extends: word(style, 'extends') }, GX = snap(Math.max(...Object.values(kinds).map(t => labelSize(style, 'label', t).w)) + 72), col = W + GX;

  // A case that an actor uses is in the first column. The others are one column after the case that they belong to.
  const level = new Map<string, number>(), direct = new Set(m.links.filter(l => uses.has(l.from)).map(l => l.to)), base = (id: string) => between.flatMap(l => l.flags.has('includes') ? l.to === id ? [l.from] : [] : l.from === id ? [l.to] : []);
  const find = (id: string, seen: string[]): number => { if (direct.has(id) || seen.includes(id)) return 0; const b = base(id); return b.length ? Math.min(2, 1 + Math.min(...b.map(q => find(q, [...seen, id])))) : 0; };
  cases.forEach(c => level.set(c.id!, find(c.id!, [])));
  const cols = Math.max(...level.values()) + 1, count = Array.from({ length: cols }, (_, k) => cases.filter(c => level.get(c.id!) === k).length), rows = Math.max(...count);
  // One free column of half a row is not possible, so a shorter column starts in the middle.
  const start: Plan = { cell: new Map(), right: new Set() }; for (let k = 0; k < cols; k++) cases.filter(c => level.get(c.id!) === k).forEach((c, i) => start.cell.set(c.id!, [k, Math.floor((rows - count[k]) / 2) + i]));

  const title = wrap(style, 'zone', system.args[0], cols * col - GX), top = 20 + title.length * lineHeight(style, 'zone') + 12, sw = 2 * PAD + cols * col - GX, man = actors.map(a => wrap(style, 'category', a.args[0], 104));
  const tall = Math.max(...man.map(t => MAN + 8 + t.length * lineHeight(style, 'category'))), center = (p: Plan, id: string): Pt => { const [c, r] = p.cell.get(id)!; return { x: PAD + c * col + W / 2, y: top + r * pitch + H / 2 }; };
  const seats = (p: Plan) => { const out = new Map<string, Seat>(); for (const right of [false, true]) { const list = actors.filter(a => p.right.has(a.id!) === right).map((a, i) => { const y = m.links.filter(l => l.from === a.id).map(l => center(p, l.to).y); return { a, i, y: y.reduce((s, v) => s + v, 0) / Math.max(1, y.length) }; }).sort((q, r) => q.y - r.y || q.i - r.i);
    // Actors stay apart, and the group stays near the middle of its cases.
    let last = -Infinity; const y = list.map(q => last = Math.max(q.y, last + tall + 12)), shift = list.length ? list.reduce((s, q, i) => s + q.y - y[i], 0) / list.length : 0; list.forEach((q, i) => out.set(q.a.id!, { x: right ? sw + REACH : -REACH, y: Math.round(y[i] + shift), right })); } return out; };
  // A line ends on the side of the ellipse, a little up or down in the direction of its other end, so that two lines do not end in the same point.
  const rim = (o: Pt, q: Pt): Pt => { const dx = q.x - o.x, dy = q.y - o.y; if (Math.abs(dx) < 1) return { x: o.x, y: o.y + Math.sign(dy) * H / 2 }; const t = Math.max(-0.5, Math.min(0.5, dy / Math.abs(dx) * 0.8)); return { x: Math.round((o.x + Math.sign(dx) * Math.sqrt(1 - t * t) * W / 2) * 10) / 10, y: Math.round((o.y + t * H / 2) * 10) / 10 }; };
  const wires = (p: Plan, seat: Map<string, Seat>): Wire[] => m.links.map(link => {
    const to = center(p, link.to), s = seat.get(link.from); if (s) { const a = { x: s.x + (s.right ? -15 : 15), y: s.y - 7 }; return { link, a, b: rim(to, a) }; }
    const from = center(p, link.from), kind = link.flags.has('includes') ? 'includes' as const : 'extends' as const, a = rim(from, to), b = rim(to, from), size = labelSize(style, 'label', kinds[kind]);
    return { link, a, b, word: kind, label: { x: (a.x + b.x) / 2 - size.w / 2, y: (a.y + b.y) / 2 - size.h / 2, ...size } }; });
  const cost = (p: Plan): number => { const seat = seats(p), w = wires(p, seat); let sum = 0;
    w.forEach((q, i) => { sum += Math.hypot(q.a.x - q.b.x, q.a.y - q.b.y) * 0.05 + (q.word && Math.abs(q.a.x - q.b.x) < 1 ? 12 : 0); if (q.word && q.a.x > q.b.x && !q.link.flags.has('extends')) sum += 4;
      for (const c of cases) { if (c.id === q.link.from || c.id === q.link.to) continue; const o = center(p, c.id!); for (let k = 1; k < 24; k++) { const x = q.a.x + (q.b.x - q.a.x) * k / 24, y = q.a.y + (q.b.y - q.a.y) * k / 24; if (((x - o.x) / (W / 2 + 6)) ** 2 + ((y - o.y) / (H / 2 + 6)) ** 2 < 1) { sum += 90; break; } } }
      for (const r of w.slice(0, i)) { if (cross(q.a, q.b, r.a, r.b)) sum += 14; if (q.label && r.label && overlaps(q.label, r.label, 4)) sum += 40; } if (q.label) for (const r of w) if (r !== q && [0.25, 0.5, 0.75].some(t => { const x = r.a.x + (r.b.x - r.a.x) * t, y = r.a.y + (r.b.y - r.a.y) * t; return overlaps(q.label!, { x, y, w: 0, h: 0 }, 3); })) sum += 8; }); return sum; };
  let best = start, low = cost(best);
  for (let turn = 0; turn < 40; turn++) { let next = best, least = low; const tryPlan = (p: Plan) => { const c = cost(p); if (c < least - 1e-6) { least = c; next = p; } };
    for (const a of actors) { const right = new Set(best.right); if (!right.delete(a.id!)) right.add(a.id!); tryPlan({ ...best, right }); }
    for (const c of cases) { const at = best.cell.get(c.id!)!; for (let row = 0; row < rows; row++) for (let k = 0; k < cols; k++) { if (row === at[1] && k === at[0]) continue; const cell = new Map(best.cell), other = cases.find(q => { const o = cell.get(q.id!)!; return o[0] === k && o[1] === row; }); cell.set(c.id!, [k, row]); if (other) cell.set(other.id!, at); tryPlan({ ...best, cell }); } }
    if (next === best) break; best = next; low = least; }

  // A row that is empty after the changes goes away.
  const full = [...new Set([...best.cell.values()].map(c => c[1]))].sort((a, b) => a - b); for (const [id, [c, r]] of best.cell) best.cell.set(id, [c, full.indexOf(r)]); const sh = top + full.length * pitch - GAP + PAD;
  const seat = seats(best), under: Mark[] = [{ t: 'box', role: 'zone', box: { x: 0, y: 0, w: sw, h: sh } }, ...block(style, 'zone', title, PAD - 8, 14)], marks: Mark[] = [];
  for (const q of wires(best, seat)) { under.push({ t: 'line', role: q.word ? 'return' : 'flow', points: [q.a, q.b], arrow: !!q.word, spoke: true }); if (q.label) marks.push(textMark('label', kinds[q.word!], q.label.x + q.label.w / 2, middle(style, 'label', q.label.y, q.label.h), { anchor: 'middle', mask: q.label, on: ['zone'] })); }
  const notes: Drawing['notes'] = [];
  for (const c of cases) { const p = center(best, c.id!), focal = isFocal(c), box = { x: p.x - W / 2, y: p.y - H / 2, w: W, h: H }; if (focal) notes.push({ line: c.line, at: box, side: 'under' });
    marks.push({ t: 'area', role: 'symbol', focal, path: [['M', box.x, p.y], ['A', W / 2, H / 2, 0, 0, 1, box.x + W, p.y], ['A', W / 2, H / 2, 0, 0, 1, box.x, p.y], ['Z']] }, ...centred(style, 'name', names.get(c.id!)!, p.x, p.y, { anchor: 'middle', over: { role: 'symbol', focal } })); }
  let left = 0, right = sw, y0 = 0, y1 = sh;
  actors.forEach((a, i) => { const { x, y } = seat.get(a.id!)!, half = Math.max(16, widest(style, 'category', man[i]) / 2); left = Math.min(left, x - half); right = Math.max(right, x + half); y0 = Math.min(y0, y - 32); y1 = Math.max(y1, y - 32 + tall);
    const limb = (...p: [number, number][]): Mark => ({ t: 'area', role: 'curve', path: p.map(([dx, dy], k) => [k ? 'L' : 'M', x + dx, y + dy]) });
    marks.push({ t: 'circle', role: 'ring', at: { x, y: y - 23 }, r: 8 }, limb([0, -15], [0, 4]), limb([-13, -7], [13, -7]), limb([-11, 17], [0, 4], [11, 17]), ...block(style, 'category', man[i], x, y + 24, { anchor: 'middle' })); });
  const has = (k: string) => between.some(l => l.flags.has(k)), legend: LegendEntry[] = [{ line: 'flow', bare: true, text: word(style, 'Uses') }];
  if (has('includes')) legend.push({ line: 'return', text: word(style, 'includes: always does this too') }); if (has('extends')) legend.push({ line: 'return', text: word(style, 'extends: adds to it in some cases') });
  if (cases.some((c: Item) => isFocal(c))) legend.push({ draw: (x, y) => [{ t: 'area', role: 'symbol', focal: true, path: [['M', x - 13, y], ['A', 13, 7, 0, 0, 1, x + 13, y], ['A', 13, 7, 0, 0, 1, x - 13, y], ['Z']] }], focal: true, text: word(style, 'Most important use') });
  return { marks: [...under, ...marks], area: { x: left, y: y0, w: right - left, h: y1 - y0 }, legend, notes };
}
