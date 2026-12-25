import type { Item, Model } from '../language/check.ts';
import { overlaps, type Box, type Data, type Mark, type Path, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, textMark, widest, type Drawing } from './common.ts';
import { alike, growthText, leftAxis, names, place, r2, scale, show, spread, textLines } from './chart.ts';
import { word } from '../words.ts';

const through = (p: Pt[]): Path => p.map((q, i) => [i ? 'L' : 'M', q.x, q.y]);
const nums = (s: Item) => s.args[1] as number[];
/** The focal series is last, so it is in front of the others. */
const inFront = (list: Item[]) => list.map((s, i) => ({ s, i })).sort((a, b) => +isFocal(a.s) - +isFocal(b.s));
/** Names of columns, in two rows if they do not fit in one. */
export function columnNames(style: Style, list: string[], x: (i: number) => number, y: number, data?: (i: number) => Data): { marks: Mark[]; rows: number; half: number } {
  const wide = Math.max(...list.map(c => textWidth(style, 'tick', c))) + 10, rows = Math.min(3, Math.ceil(wide / Math.abs(x(1) - x(0)))), th = lineHeight(style, 'tick') + 2;
  return { rows, half: wide / 2, marks: list.map((c, i) => textMark('tick', c, x(i), Math.round(y + (i % rows) * th), { anchor: 'middle', data: data?.(i) })) };
}

/** Each series has its name and its last value at its right end. */
export function line(m: Model, style: Style): Drawing {
  const series = items(m, 'series'), columns: string[] = items(m, 'columns')[0].args[0], limits = items(m, 'limit'), s = scale([...series.flatMap(nums), ...limits.map(l => l.args[0])], true), n = columns.length, W = Math.max(600, Math.min(760, n * 88)), H = 340, at = place(s, H), x = (i: number) => r2(i * W / (n - 1)), y = (v: number) => r2(H - at(v));
  const text0 = alike(series.flatMap(nums)), axis = leftAxis(style, s, W, H, items(m, 'unit')[0].args[0], alike(s.ticks)), marks: Mark[] = [...axis.marks], order = inFront(series), plain = series.filter(q => !isFocal(q)), points = series.map(q => nums(q).map((v, i) => ({ x: x(i), y: y(v) })));
  const base = y(0);
  for (const { s: q, i } of order) { const p = points[i], focal = isFocal(q);
    // The area is there only if the scale starts at zero. If not, it would show an incorrect proportion.
    if (focal && s.lo <= 0) marks.push({ t: 'area', role: 'wash', focal, path: [...through(p), ['L', p.at(-1)!.x, base], ['L', p[0].x, base], ['Z']] });
    marks.push({ t: 'area', role: 'curve', focal, series: focal ? undefined : plain.indexOf(q), path: through(p) });
    if (focal) for (const c of p) marks.push({ t: 'circle', role: 'dot', focal, at: c, r: 4 }); }
  // Each point has its value above or below it, if the number touches no line and no other number. The last value is at the name. With many values, only the focal series has them: more would hide the lines.
  const taken: Box[] = [], th = style.text.tick.size, dots = points.filter((_, i) => isFocal(series[i])).flat(), steps = points.flatMap(p => p.slice(1).flatMap((b, i) => Array.from({ length: 13 }, (_, k) => ({ x: p[i].x + (b.x - p[i].x) * k / 12, y: p[i].y + (b.y - p[i].y) * k / 12 }))));
  // The name of a limit goes to the first place on its line where no curve is.
  for (const l of limits) { const v = y(l.args[0]), text = `${l.args[1]}: ${text0(l.args[0])}`, w = Math.ceil(textWidth(style, 'value', text)) + 6, h = Math.ceil(lineHeight(style, 'value')); marks.push({ t: 'line', role: 'limit', points: [{ x: 0, y: v }, { x: W, y: v }] });
    const all = Array.from({ length: 25 }, (_, k) => k * (W - w - 8) / 24 + 4).flatMap(x => [v - h - 4, v + 4].map(y => ({ x, y, w, h }))).filter(b => b.y > -8 && b.y + h < H), free = all.find(b => !steps.some(c => c.x > b.x - 4 && c.x < b.x + w + 4 && c.y > b.y - 4 && c.y < b.y + h + 4) && !taken.some(t => overlaps(b, t, 2))) ?? all[0]; taken.push(free, { x: 0, y: v - 1, w: W, h: 2 }); marks.push(textMark('value', text, r2(free.x + 3), Math.round(free.y + h * 0.78), { mask: free })); }
  for (const { s: q, i } of [...order].reverse()) if (isFocal(q) || series.length * n <= 24) points[i].slice(0, -1).forEach((p, k) => { const v = text0(nums(q)[k]), w = Math.ceil(textWidth(style, 'tick', v)) + 4, x0 = Math.max(p.x - w / 2, 3), a = isFocal(q) ? 8 : 5, spot = [0, w / 2 + 2, -w / 2 - 2].flatMap(dx => [p.y - a - th, p.y + a].map(y => ({ x: x0 + dx, y, w, h: th }))).find(b => b.x >= 3 && b.y > -th && b.y + th < H - 3 && !steps.some(c => c.x > b.x - 1 && c.x < b.x + w + 1 && c.y > b.y - 2 && c.y < b.y + th + 2) && !dots.some(c => c !== p && Math.abs(c.x - b.x - w / 2) < w / 2 + 6 && c.y > b.y - 6 && c.y < b.y + th + 6) && !taken.some(t => overlaps(b, t, 2)));
    if (spot) { taken.push(spot); marks.push(textMark('tick', v, r2(spot.x + w / 2), r2(spot.y + th * 0.86), { anchor: 'middle', focal: isFocal(q), mask: isFocal(q) ? undefined : spot })); } });
  const g = items(m, 'growth')[0], hot = series.find(isFocal) ?? series[0], [from, to] = g ? [g.args[0], g.props.to].map(t => columns.indexOf(t)) : [0, 0], grows = g ? wrap(style, 'legend', word(style, '{growth} from {name} to {other}', growthText(style, nums(hot)[from], nums(hot)[to], columns[from], columns[to], items(m, 'unit')[0].args[0]), columns[from], columns[to]), 176) : [], extra = grows.length * lineHeight(style, 'legend');
  const text = names(style, series.map(q => q.args[0]), 160), last = series.map((_, i) => points[i].at(-1)!.y), gap = Math.max(text.height, lineHeight(style, 'value')) + 5 + 2 * extra, ys = spread(last, gap, gap / 2, H - gap / 2), values = series.map(q => text0(nums(q).at(-1)!)), vw = Math.ceil(Math.max(...values.map(v => textWidth(style, 'value', v))));
  const notes: Drawing['notes'] = [];
  series.forEach((q, i) => { const focal = isFocal(q), a = W + 7, b = W + 24, yy = r2(ys[i]), flat = Math.abs(yy - last[i]) < 1, ink = focal ? undefined : plain.indexOf(q);
    // A short line shows which name belongs to which end, if the name is not beside the end.
    if (!flat) marks.push({ t: 'area', role: 'curve', focal, series: ink, path: through([{ x: a, y: last[i] }, { x: b - 5, y: yy }, { x: b, y: yy }]) });
    marks.push(textMark('value', values[i], b + 8 + vw, yy + Math.round(style.text.value.size * 0.35), { anchor: 'end', focal }), ...textLines(style, text.lines[i], b + 18 + vw, yy, { focal })); if (g && q === hot) marks.push(...block(style, 'legend', grows, b + 18 + vw, yy + text.lines[i].length * lineHeight(style, 'row') / 2 + 1)); if (focal) notes.push({ line: q.line, at: { x: b, y: yy - gap / 2, w: 18 + vw + text.width, h: gap } }); });
  if (g) text.width = Math.max(text.width, widest(style, 'legend', grows));
  const c = columnNames(style, columns, x, H + 10 + style.text.tick.size); marks.push(...c.marks);
  const left = Math.max(axis.left, Math.ceil(c.half));
  return { marks, area: { x: -left, y: -axis.head, w: left + W + 42 + vw + text.width, h: axis.head + H + 14 + Math.ceil(c.rows * (lineHeight(style, 'tick') + 2)) }, legend: [], notes };
}

/** Two axes with the same scale. The names and the values are at the two ends of each line. */
export function slopegraph(m: Model, style: Style): Drawing {
  const series = items(m, 'series'), [from, to]: string[] = items(m, 'columns')[0].args[0], unit: string = items(m, 'unit')[0].args[0], all = series.flatMap(nums), lo = Math.min(...all), hi = Math.max(...all), W = 380, text = names(style, series.map(s => s.args[0]), 180), gap = Math.max(text.height, lineHeight(style, 'value')) + 4;
  const H = Math.max(340, Math.ceil(gap * series.length + 20)), y = (v: number) => hi === lo ? H / 2 : r2(H - 10 - (v - lo) / (hi - lo) * (H - 20)), marks: Mark[] = [0, W].map(x => ({ t: 'line', role: 'axis', points: [{ x, y: -6 }, { x, y: H + 6 }] }) as Mark);
  const vw = Math.ceil(Math.max(...all.map(v => textWidth(style, 'value', show(v)))));
  for (const { s } of inFront(series)) { const [a, b] = nums(s), focal = isFocal(s), r = focal ? 4 : 3; marks.push({ t: 'line', role: 'trend', focal, points: [{ x: 0, y: y(a) }, { x: W, y: y(b) }], data: { series: s.args[0], from: String(a), to: String(b) } }, { t: 'circle', role: 'dot', focal, at: { x: 0, y: y(a) }, r }, { t: 'circle', role: 'dot', focal, at: { x: W, y: y(b) }, r }); }
  // Names that are near each other move apart, and a thin line goes to the point. The points do not move.
  let least = H; const notes: Drawing['notes'] = [];
  ([0, 1] as const).forEach(k => { const side = k ? 1 : -1, x0 = k * W, want = series.map(s => y(nums(s)[k])), order = series.map((_, i) => i).sort((a, b) => want[a] - want[b] || nums(series[a])[1 - k] < nums(series[b])[1 - k] ? -1 : 1), ys: number[] = []; const at = spread(order.map(i => want[i]), gap, 10, H - 10); order.forEach((i, j) => { ys[i] = at[j]; }); least = Math.min(least, ...at);
    series.forEach((s, i) => { const focal = isFocal(s), anchor = k ? 'start' : 'end', a = want[i], b = r2(ys[i]), data: Data = { series: s.args[0], end: k ? 'to' : 'from' };
      if (Math.abs(a - b) >= 1) marks.push({ t: 'area', role: 'edge', path: through([{ x: x0 + side * 8, y: a }, { x: x0 + side * 20, y: b }]) });
      marks.push(textMark('value', show(nums(s)[k]), x0 + side * 24, b + Math.round(style.text.value.size * 0.35), { anchor, focal, data }));
      const lines = text.lines[i]; marks.push(...textLines(style, lines, x0 + side * (34 + vw), b, { anchor, focal, data: { ...data, role: 'name' } })); if (focal && k) notes.push({ line: s.line, at: { x: x0 + 24, y: b - gap / 2, w: 10 + vw + text.width, h: gap } }); }); });
  const foot = H + 14 + style.text.month.size; marks.push(...[from, to].map((c, k) => textMark('month', c, k * W, foot, { anchor: 'middle', data: { axis: k ? 'to' : 'from', state: c } })));
  const side = Math.max(34 + vw + text.width, Math.ceil(Math.max(textWidth(style, 'month', from), textWidth(style, 'month', to)) / 2)), head = Math.ceil(lineHeight(style, 'zone')) + 18; marks.push(textMark('zone', unit, W / 2, -14, { anchor: 'middle' }));
  return { marks, area: { x: -side, y: -head, w: W + 2 * side, h: head + foot + 6 }, legend: [], notes };
}

/** One vertical line for each period, and one row for each rank. */
export function bump(m: Model, style: Style): Drawing {
  const series = items(m, 'series'), columns: string[] = items(m, 'columns')[0].args[0], text = names(style, series.map(s => s.args[0]), 180), P = Math.max(48, Math.ceil((text.height + 12) / 4) * 4), wide = Math.max(...columns.map(c => textWidth(style, 'month', c))) + 16, step = Math.max(columns.length > 4 ? 112 : 136, Math.ceil(wide / 4) * 4), W = step * (columns.length - 1), H = P * (series.length - 1), y = (r: number) => (r - 1) * P, rw = Math.ceil(textWidth(style, 'value', '#8'));
  const marks: Mark[] = columns.map((_, i) => ({ t: 'line', role: 'axis', points: [{ x: i * step, y: -16 }, { x: i * step, y: H + 16 }] }));
  for (const { s } of inFront(series)) { const p = nums(s).map((r, i) => ({ x: i * step, y: y(r) })), focal = isFocal(s); marks.push({ t: 'area', role: 'ranks', focal, path: through(p), data: { series: s.args[0], ranks: nums(s).join(',') } }, ...p.map((at): Mark => ({ t: 'circle', role: 'dot', focal, at, r: focal ? 4 : 3 }))); }
  for (const s of series) for (const k of [0, 1]) { const r = nums(s).at(k ? -1 : 0)!, side = k ? 1 : -1, x = k * W, focal = isFocal(s), data: Data = { series: s.args[0], end: k ? 'last' : 'first' }, anchor = k ? 'start' : 'end';
    marks.push(textMark('value', `#${r}`, x + side * 16, y(r) + Math.round(style.text.value.size * 0.35), { anchor, focal, data: { ...data, role: 'rank' } }), ...textLines(style, text.lines[series.indexOf(s)], x + side * (28 + rw), y(r), { anchor, focal, data: { ...data, role: 'name' } })); }
  const foot = H + 30 + style.text.month.size; columns.forEach((c, i) => marks.push(textMark('month', c, i * step, foot, { anchor: 'middle', data: { axis: String(i), state: c } })));
  const side = 28 + rw + text.width, notes = series.filter(isFocal).map(s => ({ line: s.line, at: { x: W + 16, y: y(nums(s).at(-1)!) - text.height / 2, w: 12 + rw + text.width, h: text.height } })); return { marks, area: { x: -side, y: -24, w: W + 2 * side, h: 24 + foot + 6 }, legend: [], notes };
}

/** One distribution for each row. All rows have the same scale, so their heights can be compared. */
export function ridgeline(m: Model, style: Style): Drawing {
  const series = items(m, 'series'), columns: string[] = items(m, 'columns')[0].args[0], unit: string = items(m, 'unit')[0].args[0], n = columns.length, W = 560, step = W / (n - 1), x = (i: number) => r2(i * step), text = names(style, series.map(s => s.args[0]), 180);
  const max = Math.max(...series.flatMap(nums), 1e-9), P = Math.max(series.length > 7 ? 44 : 60, Math.ceil((text.height + 8) / 4) * 4), A = P * 1.7, base = (i: number) => i * P, marks: Mark[] = [];
  const every = Math.ceil(Math.max(...columns.map(c => textWidth(style, 'tick', c) + 12)) / step), shown = columns.map((_, i) => i).filter(i => i % every === 0), H = base(series.length - 1), top = Math.min(...series.map((s, i) => base(i) - Math.max(...nums(s)) / max * A));
  /** The columns where a series is more than zero. */
  const ranges = series.map(s => { const some = nums(s).flatMap((v, i) => v > 0 ? [columns[i]] : []); return !some.length ? 'none' : some.length === 1 ? some[0] : `${some[0]}\u2013${some.at(-1)}`; });
  const peaks = series.map(s => word(style, 'highest {number}', show(Math.max(...nums(s))))), rangeW = Math.ceil(Math.max(...ranges.map(c => textWidth(style, 'sub', c))));
  for (const i of shown) marks.push({ t: 'line', role: 'grid', points: [{ x: x(i), y: top }, { x: x(i), y: H + 8 }] });
  series.forEach((s, i) => { const focal = isFocal(s), y = base(i), v = nums(s), data: Data = { ridge: s.args[0] }, p = v.map((q, j) => ({ x: x(j), y: r2(y - q / max * A) })), closed = [...v[0] ? [{ x: 0, y }] : [], ...p, ...v.at(-1) ? [{ x: W, y }] : []];
    marks.push({ t: 'line', role: 'axis', points: [{ x: 0, y }, { x: W, y }], data: { ...data, role: 'baseline' } }, { t: 'area', role: 'ridge', focal, path: [...through(closed), ['Z']], base: y, data: { ...data, bins: v.join(',') } });
    marks.push(...textLines(style, text.lines[i], -16, y - 6, { anchor: 'end', focal, data: { ...data, role: 'name' } }));
    // The largest number gives the scale.
    marks.push(textMark('sub', peaks[i], W + 28 + rangeW, y - 6 + Math.round(style.text.sub.size * 0.35), { focal }));
    marks.push(textMark('sub', ranges[i], W + 16, y - 6 + Math.round(style.text.sub.size * 0.35), { data: { ...data, role: 'range' } })); });
  const foot = H + 14 + style.text.tick.size; marks.push(...shown.map(i => textMark('tick', columns[i], x(i), foot, { anchor: 'middle', data: { tick: String(i), bin: columns[i] } })));
  const right = 28 + rangeW + Math.ceil(Math.max(...peaks.map(c => textWidth(style, 'sub', c)))), left = 16 + text.width, head = Math.ceil(lineHeight(style, 'zone')) + 10; marks.push(textMark('zone', unit, 0, top - 10));
  const across = items(m, 'x')[0]?.args[0] as string | undefined, low = across ? Math.round(lineHeight(style, 'zone')) + 8 : 0; if (across) marks.push(textMark('zone', across, W, foot + low, { anchor: 'end' }));
  return { marks, area: { x: -left, y: top - head, w: left + W + right, h: head - top + foot + low + 6 }, legend: [], notes: series.flatMap((s, i) => isFocal(s) ? [{ line: s.line, at: { x: W + 16, y: base(i) - 6 - text.height / 2, w: right - 16, h: text.height } }] : []) };
}
