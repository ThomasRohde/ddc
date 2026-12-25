import type { Item, Model } from '../language/check.ts';
import type { Mark, Path } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { tooSmall } from './chart.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { number } from './waterfall.ts';
import { word } from '../words.ts';

const H = 300;
/** The largest layers are in the middle, and the small ones are at the edges, where the curves are strong. */
function inside(series: Item[]): Item[] {
  const size = (s: Item) => (s.args[1] as number[]).reduce((a, v) => a + Math.round(v * 1e6), 0), out: Item[] = [];
  [...series].sort((a, b) => size(b) - size(a) || a.line - b.line).forEach((s, i) => { if (i % 2) out.push(s); else out.unshift(s); }); return out;
}
export function streamgraph(m: Model, style: Style): Drawing {
  const columns: string[] = items(m, 'columns')[0].args[0], unit: string = items(m, 'unit')[0].args[0], series = inside(items(m, 'series')), n = columns.length;
  const values = series.map(s => s.args[1] as number[]), exact = (list: number[]) => Math.round(list.reduce((a, v) => a + Math.round(v * 1e6), 0)) / 1e6, totals = columns.map((_, i) => exact(values.map(v => v[i]))), sums = values.map(exact);
  const captions = Math.max(...columns.map(c => textWidth(style, 'tick', c))) + 8, W = Math.max(720, Math.min(920, Math.ceil(captions * (n - 1) / 2)));
  const k = H / Math.max(...totals, 1e-9), x = (i: number) => i * W / (n - 1), top = Math.ceil(lineHeight(style, 'zone') + lineHeight(style, 'value') + 20), mid = top + H / 2;
  // The total is the same height above and below the middle.
  const edges: number[][] = [totals.map(t => mid - t * k / 2)]; values.forEach((v, s) => edges.push(v.map((a, i) => edges[s][i] + a * k)));

  // A smooth line through the points: each control point comes from the points on its two sides.
  // The curve of a layer that starts or ends quickly can go below zero between two periods. Then each layer gets flat curves at its highest and lowest points:
  // the thickness of a layer stays between its two values.
  const below = values.some(v => v.slice(1).some((b, i) => { const a = v[i], p = a + (b - (v[i - 1] ?? a)) / 6, q = b - ((v[i + 2] ?? b) - a) / 6; return [0.25, 0.5, 0.75].some(t => ((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * p + 3 * (1 - t) * t * t * q + t ** 3 * b) * k < -1); }));
  const flat = values.map(v => v.map((b, i) => { const l = b - (v[i - 1] ?? b), r = (v[i + 1] ?? b) - b; return l * r > 0 ? 2 * l * r / (l + r) : 0; }));
  const slopes: number[][] = [totals.map((_, i) => -flat.reduce((a, v) => a + v[i], 0) * k / 2)]; flat.forEach((v, s) => slopes.push(v.map((a, i) => slopes[s][i] + a * k)));
  const curve = (e: number, back: boolean): Path => { const y = edges[e], way = back ? -1 : 1;
    if (below) { const at = y.map((_, i) => back ? n - 1 - i : i), third = W / (n - 1) / 3 * way; return at.slice(1).map((q, i) => { const p = at[i]; return ['C', x(p) + third, y[p] + slopes[e][p] / 3 * way, x(q) - third, y[q] - slopes[e][q] / 3 * way, x(q), y[q]]; }); }
    const pts = y.map((v, i) => ({ x: x(i), y: v })); if (back) pts.reverse(); const at = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
    return pts.slice(1).map((q, i) => { const p = pts[i], a = at(i - 1), b = at(i + 2); return ['C', p.x + (q.x - a.x) / 6, p.y + (q.y - a.y) / 6, q.x - (b.x - p.x) / 6, q.y - (b.y - p.y) / 6, q.x, q.y]; }); };
  const marks: Mark[] = [textMark('zone', unit, 0, Math.round(lineHeight(style, 'zone') * 0.8))], size = sums.map((_, i) => i).filter(i => !isFocal(series[i])).sort((a, b) => sums[b] - sums[a] || a - b), tone = (i: number) => isFocal(series[i]) ? undefined : size.indexOf(i);
  // Each period has its name. If there is not enough space, the names use two or three rows.
  const rows = Math.min(3, Math.ceil(captions / (W / (n - 1)))), th = lineHeight(style, 'tick') + 2, foot = top + H + 24
  for (let i = 0; i < n; i++) marks.push({ t: 'line', role: 'grid', points: [{ x: x(i), y: Math.round(edges.at(-1)![i]) + 6 }, { x: x(i), y: top + H + 8 + (i % rows) * th }] });
  series.forEach((s, i) => { const a = edges[i], b = edges[i + 1]; marks.push({ t: 'area', role: 'layer', focal: isFocal(s), tone: tone(i), data: { layer: s.args[0], values: values[i].join(',') }, path: [['M', x(0), a[0]], ...curve(i, false), ['L', x(n - 1), b[n - 1]], ...curve(i + 1, true), ['Z']] }); });
  columns.forEach((c, i) => { marks.push(textMark('tick', c, x(i), Math.round(foot + (i % rows) * th), { anchor: 'middle', data: { period: c, index: String(i) } })); });
  // The total at the first period, at the last one, and at the highest one.
  const high = totals.indexOf(Math.max(...totals)), show = new Set([0, n - 1]); if (high > 1 && high < n - 2) show.add(high);
  for (const i of show) marks.push(textMark('value', word(style, 'Total {number}', number(totals[i])), x(i), Math.round(edges[0][i] - 10), { anchor: 'middle' }));

  // The name of each layer is at its right end. Names that are too near move apart.
  const lh = lineHeight(style, 'row') + 3, names = series.map((s, i) => ({ s, y: (edges[i][n - 1] + edges[i + 1][n - 1]) / 2 })), ys = names.map(q => q.y);
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + lh);
  const over = ys.at(-1)! - (top + H - lh / 2); if (over > 0) { ys[ys.length - 1] -= over; for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - lh); }
  // The values between the two ends are on the layers, if there is space.
  const vh = style.text.value.size, hidden: string[] = []; series.forEach((s, j) => { for (let i = 1; i < n - 1; i++) { const h = edges[j + 1][i] - edges[j][i], t = number(values[j][i]); if (h >= vh + 6 && textWidth(style, 'value', t) + 12 <= W / (n - 1)) marks.push(textMark('value', t, x(i), middle(style, 'value', edges[j][i], h), { anchor: 'middle', over: { role: 'layer', focal: isFocal(s), tone: tone(j) } })); else if (values[j][i]) hidden.push(`${t} (${s.args[0]}, ${columns[i]})`); } });
  // The values at the two ends. The names are at the right end too.
  const wide = Math.max(...series.map(s => textWidth(style, 'row', s.args[0]))) + 10, value = (v: number, x: number, y: number, s: Item, anchor: 'start' | 'end') => marks.push(textMark('value', number(v), x, middle(style, 'value', y - 8, 16), { anchor, focal: isFocal(s) }));
  const starts = series.map((_, i) => (edges[i][0] + edges[i + 1][0]) / 2); for (let i = 1; i < starts.length; i++) starts[i] = Math.max(starts[i], starts[i - 1] + lh);
  series.forEach((s, i) => { value(values[i][0], -10, starts[i], s, 'end'); value(values[i][n - 1], W + 28 + wide, ys[i], s, 'start'); });
  names.forEach((q, i) => { const a = W + 6, b = W + 22; marks.push({ t: 'line', role: 'rule', points: Math.abs(ys[i] - q.y) < 1 ? [{ x: a, y: q.y }, { x: b, y: q.y }] : [{ x: a, y: q.y }, { x: a + 8, y: q.y }, { x: a + 8, y: ys[i] }, { x: b, y: ys[i] }] }, textMark('row', q.s.args[0], b + 6, middle(style, 'row', ys[i] - 8, 16), { focal: isFocal(q.s) })); });
  const right = 28 + Math.ceil(wide + Math.max(...values.map(v => textWidth(style, 'value', number(v[n - 1]))))) + 8, half = Math.ceil(Math.max(captions / 2, textWidth(style, 'value', word(style, 'Total {number}', number(totals[0]))) / 2, ...values.map(v => textWidth(style, 'value', number(v[0])) + 14)));
  const warnings: string[] = tooSmall(hidden); if (captions > rows * W / (n - 1)) warnings.push('The names of the periods are too long, and some are on top of others. Use shorter names.');
  const legend: LegendEntry[] = series.map((s, i) => ({ area: 'layer', focal: isFocal(s), tone: tone(i), text: `${s.args[0]} · ${number(sums[i])}`, data: { layer: s.args[0], total: String(sums[i]) } }));
  return { marks, area: { x: -half, y: 0, w: half + W + right, h: foot + 8 + (rows - 1) * th }, legend, legendTitle: word(style, 'Total of {number} periods', n), warnings, notes: series.flatMap((s, i) => isFocal(s) ? [{ line: s.line, at: { x: W + 28, y: ys[i] - 8, w: right - 28, h: 16 }, side: 'start' }] : []) };
}
