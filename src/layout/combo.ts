// Columns, and a line above them with its own unit. Each has its own space, so no reader compares the two scales.
import type { Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, items, path, textMark, widest, type Drawing } from './common.ts';
import { alike, growthArrow, growthText, place, r2, scale, through, valueMark } from './chart.ts';
import { columnNames } from './line.ts';

const TOP = 96, H = 220;
export function combo(m: Model, style: Style): Drawing {
  const columns: string[] = items(m, 'columns')[0].args[0], bars = items(m, 'bars')[0], line = items(m, 'line')[0], b: number[] = bars.args[2], l: number[] = line.args[2], g = items(m, 'growth')[0], n = columns.length, tb = alike(b), tl = alike(l);
  const pitch = Math.ceil(Math.max(56, Math.min(96, 960 / n), ...b.map(v => textWidth(style, 'value', tb(v)) + 10), ...l.map(v => textWidth(style, 'value', tl(v)) + 10)) / 4) * 4, W = pitch * n, w = Math.round(pitch * 0.62 / 2) * 2, x = (i: number) => (i + 0.5) * pitch, size = style.text.value.size;
  const lo = Math.min(...l), hi = Math.max(...l), y1 = (v: number) => hi === lo ? TOP / 2 + 10 : r2(size + 18 + (hi - v) / (hi - lo) * (TOP - size - 26)), gap = g ? 64 : 36, y0 = TOP + gap, s = scale(b), at = place(s, H), y2 = (v: number) => r2(y0 + H - at(v)), base = y2(0);
  const marks: Mark[] = [], under: Mark[] = [path('rule', [[-16, TOP + 10], [W, TOP + 10]]), { t: 'area', role: 'curve', path: through(l.map((v, i) => [x(i), y1(v)])), data: { series: line.args[0] } }, path('axis', [[0, base], [W, base]])];
  l.forEach((v, i) => marks.push({ t: 'circle', role: 'dot', at: { x: x(i), y: y1(v) }, r: 4 }, valueMark(style, tl(v), x(i), Math.round(y1(v)) - 10, { anchor: 'middle' })));
  b.forEach((v, i) => { const y = Math.min(y2(v), base), h = Math.abs(y2(v) - base); if (h) marks.push({ t: 'box', role: 'column', level: 0.6, box: { x: x(i) - w / 2, y, w, h: Math.max(1, h) }, data: { value: String(v), name: columns[i] } }); marks.push(valueMark(style, tb(v), x(i), Math.round(v < 0 ? y + h + size + 5 : y - 8), { anchor: 'middle' })); });
  if (g) { const [i, j] = [g.args[0], g.props.to].map(t => columns.indexOf(t)), text = growthText(style, b[i], b[j], columns[i], columns[j]), top = (k: number) => Math.min(y2(b[k]), base) - size - 14; under.push(...growthArrow(style, text, x(i), top(i), x(j), top(j), TOP + 32)); }
  // The two names are at the left side, each one beside its own part.
  const side = [line, bars].map(q => ({ name: wrap(style, 'row', q.args[0], 150), sub: wrap(style, 'sub', q.args[1], 150) })), left = Math.max(...side.flatMap(q => [widest(style, 'row', q.name), widest(style, 'sub', q.sub)])) + 28, rh = lineHeight(style, 'row'), sh = lineHeight(style, 'sub');
  side.forEach((q, k) => { const y = (k ? y0 + H / 2 : TOP / 2 + 8) - (q.name.length * rh + q.sub.length * sh) / 2; marks.push(...block(style, 'row', q.name, -left, y), ...block(style, 'sub', q.sub, -left, y + q.name.length * rh + 2)); });
  const foot = y0 + H + (s.lo < 0 ? 8 : 0) + 10 + style.text.tick.size, c = columnNames(style, columns, x, foot); marks.push(...c.marks);
  return { marks: [...under, ...marks], area: { x: -left, y: 0, w: left + W, h: foot + (c.rows - 1) * (lineHeight(style, 'tick') + 2) + 6 }, legend: [] };
}
