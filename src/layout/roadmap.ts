// Work in streams, on columns of time. Two items of a stream that are at the same time are in two rows.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { centred, isFocal, items, longest, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { through } from './chart.ts';
import { word } from '../words.ts';

const times = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));
const PAD = 10, LEFT = 26, RIGHT = 8, GAP = 10;
/** The part of a way that is not on another way from the same start. */
function apart(other: Pt[], way: Pt[]): Pt[] {
  let k = 1; while (k < way.length && k < other.length && way[k].x === other[k].x && way[k].y === other[k].y) k++; if (k >= way.length || k >= other.length) return way;
  const s = way[k - 1], a = other[k], b = way[k], far = Math.abs(a.x - s.x) + Math.abs(a.y - s.y) < Math.abs(b.x - s.x) + Math.abs(b.y - s.y), same = Math.sign(a.x - s.x) === Math.sign(b.x - s.x) && Math.sign(a.y - s.y) === Math.sign(b.y - s.y);
  // A corner is round, so the new line starts a little before it.
  const before = (q: Pt, from: Pt): Pt => ({ x: q.x - Math.sign(q.x - from.x) * 7, y: q.y - Math.sign(q.y - from.y) * 7 });
  if (same) return far ? [before(a, s), ...way.slice(k)] : [before(b, s), ...way.slice(k)];
  const last = way[k - 2]; return !last ? way : (last.x === s.x) === (s.x === b.x) ? [before(s, last), ...way.slice(k)] : [before(s, last), ...way.slice(k - 1)];
}
export function roadmap(m: Model, style: Style): Drawing {
  const columns: string[] = items(m, 'columns')[0].args[0], streams = items(m, 'stream'), all = items(m, 'item'), goals = items(m, 'goal'), n = columns.length;
  const a = (i: Item) => columns.indexOf(i.props.from), b = (i: Item) => columns.indexOf(i.props.to ?? i.props.from), span = (i: Item) => b(i) - a(i) + 1;
  // A column is as wide as its name and as the longest word of each item in it need.
  const need = Math.max(...all.map(i => (longest(style, 'category', [i.args[0]]) + 2 * PAD + LEFT + RIGHT) / span(i)), ...columns.map(c => textWidth(style, 'month', c) + 16)), CW = snap(Math.max(need, Math.min(152, 912 / n)), 4);
  const names = streams.map(s => wrap(style, 'row', s.args[0], 132)), LW = snap(Math.max(...names.flat().map(t => textWidth(style, 'row', t))) + 16), W = LW + n * CW, X = (i: number) => LW + i * CW, width = (i: Item) => span(i) * CW - LEFT - RIGHT;
  const text = new Map(all.map(i => [i, wrap(style, 'category', i.args[0], width(i) - 2 * PAD)])), BH = snap(Math.max(36, Math.max(...[...text.values()].map(t => t.length)) * lineHeight(style, 'category') + 14)), head = Math.ceil(lineHeight(style, 'month')) + 14;
  const marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], pos = new Map<Item, { x: number; y: number; w: number }>(), lines: { y: number; items: Item[] }[] = []; let y = head;
  columns.forEach((c, i) => { marks.push(textMark('month', c, X(i) + CW / 2, head - 10, { anchor: 'middle' })); });
  streams.forEach((s, k) => {
    const rows: Item[][] = []; for (const i of s.children) { let r = 0; while (rows[r]?.some(o => a(o) <= b(i) && a(i) <= b(o))) r++; (rows[r] ??= []).push(i); pos.set(i, { x: X(a(i)) + LEFT, y: y + 12 + r * (BH + GAP), w: width(i) }); }
    lines.push(...rows.map((items, r) => ({ y: y + 12 + r * (BH + GAP), items })));
    const h = Math.max(rows.length * (BH + GAP) - GAP + 24, names[k].length * lineHeight(style, 'row') + 16); if (k) under.push(path('rule', [[0, y], [W, y]])); marks.push(...centred(style, 'row', names[k], 0, y + h / 2)); y += h;
  });
  const bottom = y; for (let i = 0; i <= n; i++) under.push(path('grid', [[X(i), head], [X(i), bottom]])); under.push(path('axis', [[0, head], [W, head]]));
  // The goals are below the streams, each one at the end of its column. Two names that touch are in two rows.
  const ends: number[][] = [], th = Math.ceil(lineHeight(style, 'category')) + 6;
  for (const g of [...goals].sort((p, q) => columns.indexOf(p.props.in) - columns.indexOf(q.props.in))) { const x = X(columns.indexOf(g.props.in) + 1), w = textWidth(style, 'category', g.args[0]), left = x - 14 - w >= 0, from = left ? x - 14 - w : x + 14, to = left ? x + 10 : x + 14 + w; let r = 0; while (ends[r]?.some((e, i) => i % 2 === 0 && e < to + 12 && from < ends[r][i + 1] + 12)) r++; (ends[r] ??= []).push(from, to);
    const cy = bottom + 18 + r * th; under.push(path('limit', [[x, head - 4], [x, cy - 8]])); marks.push({ t: 'area', role: 'dot', path: through([[x, cy - 8], [x + 8, cy], [x, cy + 8], [x - 8, cy]], true) }, textMark('category', g.args[0], left ? x - 14 : x + 14, Math.round(cy + style.text.category.size * 0.35), { anchor: left ? 'end' : 'start', mask: { x: left ? from - 3 : x + 11, y: cy - th / 2 + 2, w: w + 6, h: th - 4 } })); }
  // An arrow goes up or down at the start of a column, and to the right in a row or between two rows. It uses the way with the fewest items on it, then the shortest one.
  const by = new Map(all.map(i => [i.id!, i])), used = new Map<string, Item[]>(), drawn = new Map<Item, Pt[][]>(), away = (p: Pt[]) => p.slice(1).reduce((sum, q, k) => sum + Math.abs(q.x - p[k].x) + Math.abs(q.y - p[k].y), 0), K = 2 * lines.length + 1, level = (k: number) => k % 2 ? lines[(k - 1) / 2].y + BH / 2 : k < K - 1 ? lines[k / 2].y - (k && lines[k / 2].y - lines[k / 2 - 1].y <= BH + GAP ? GAP / 2 : 6) : lines.at(-1)!.y + BH + 6;
  const shift = (key: string, from: Item) => { const t = used.get(key) ?? []; if (!t.includes(from)) used.set(key, [...t, from]); return Math.min(used.get(key)!.indexOf(from), 2); };
  for (const i of all) { const from = i.props.after && by.get(i.props.after); if (!from) continue; const row = (x: Item) => 2 * lines.findIndex(r => r.items.includes(x)) + 1, first = b(from) + 1, last = a(i), start = row(from), end = row(i);
    // A way behind an item costs more than all other things. `go` and `turn` have the costs of one step.
    const behind = (k: number, l: number, r: number) => k % 2 && lines[(k - 1) / 2].items.some(o => a(o) <= r && b(o) >= l) ? 9000 : 0, turn = (c: number, k: number, to: number) => { if (k === to) return 0; let cost = Math.abs(level(k) - level(to)) + 30; for (let q = Math.min(k, to); q <= Math.max(k, to); q++) cost += q % 2 && lines[(q - 1) / 2].items.some(o => a(o) < c && b(o) >= c) ? 9000 : 0; return cost; };
    let cost = times(K, k => k === start ? 0 : Infinity); const back: number[][] = [];
    for (let c = first; c <= last; c++) { const best = times(K, to => { let k = to; for (let q = 0; q < K; q++) if (cost[q] + turn(c, q, to) < cost[k] + turn(c, k, to)) k = q; return k; }); back.push(best); cost = best.map((k, to) => cost[k] + turn(c, k, to) + (c < last ? behind(to, c, c) : 0)); }
    const ks = [end]; for (let c = last; c >= first; c--) ks.unshift(back[c - first][ks[0]]);
    const q = pos.get(from)!, points: Pt[] = [{ x: q.x + q.w, y: level(start) }], at = (k: number) => k % 2 ? level(k) : level(k) + [0, 3, -3][shift(`row ${k}`, from)];
    for (let c = first; c <= last; c++) { const k = ks[c - first], to = ks[c - first + 1]; if (k !== to) { const x = X(c) + 8 + shift(`column ${c}`, from) * 4; points.push({ x, y: points.at(-1)!.y }, { x, y: at(to) }); } }
    // Two arrows from one item share their first part, and it has only one line.
    points.push({ x: pos.get(i)!.x, y: level(end) }); const old = drawn.get(from) ?? []; drawn.set(from, [...old, points]);
    under.push({ t: 'line', role: 'flow', arrow: true, points: old.map(o => apart(o, points)).reduce((s, p) => away(p) < away(s) ? p : s, points) }); }
  for (const i of all) { const p = pos.get(i)!, focal = isFocal(i), box = { ...p, h: BH }; marks.push({ t: 'box', role: 'cell', level: 0.3, focal, box, data: { item: i.args[0] } }, ...centred(style, 'category', text.get(i)!, p.x + PAD, p.y + BH / 2, { in: { role: 'cell', focal, level: 0.3 } })); 
    // A reason beside the item would be after the line of a goal at the same date, so it would look like a later time.
    if (focal) notes.push({ line: i.line, at: box, side: goals.some(g => columns.indexOf(g.props.in) === b(i)) ? 'start' : undefined }); }
  const legend: LegendEntry[] = []; if (all.some(i => i.props.after)) legend.push({ line: 'flow', text: word(style, 'Must be complete first') }); if (goals.length) legend.push({ symbol: 'diamond', text: word(style, 'Goal') }); if (all.some(isFocal)) legend.push({ box: 'cell', focal: true, text: word(style, 'Most important') });
  return { marks: [...under, ...marks], area: { x: 0, y: 0, w: W + 10, h: goals.length ? bottom + 28 + (ends.length - 1) * th : bottom }, legend, notes };
}
