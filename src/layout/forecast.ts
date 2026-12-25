// The past as a full line, and three possible futures.
import type { Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, items, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { alike, leftAxis, place, r2, scale, slope, spread, through, valueMark } from './chart.ts';
import { columnNames } from './line.ts';
import { word } from '../words.ts';

const H = 300;
/** The first forecast column that has the target or passes it, from the last actual value. -1: it does not reach the target. */
export const reaches = (last: number, list: number[], target: number) => last === target ? 0 : list.findIndex(v => last < target ? v >= target : v <= target);
export function forecast(m: Model, style: Style): Drawing {
  const one = (k: string) => items(m, k)[0], columns: string[] = one('columns').args[0], actual: number[] = one('actual').args[0], base: number[] = one('base').args[0], low = one('low'), high = one('high'), target = one('target'), n = columns.length, k = actual.length, all = [...actual, ...base, ...low.args[1], ...high.args[1], ...(target ? [target.args[0]] : [])] as number[];
  const s = scale(all, true), at = place(s, H), W = Math.max(560, Math.min(760, n * 64)), X = (i: number) => r2(i * W / (n - 1)), Y = (v: number) => r2(H - at(v)), text = alike(all), axis = leftAxis(style, s, W, H, one('unit').args[0], alike(s.ticks)), last = actual.at(-1)!, now: [number, number] = [X(k - 1), Y(last)], future = (l: number[]): [number, number][] => [now, ...l.map((v, i): [number, number] => [X(k + i), Y(v)])];
  const up = future(high.args[1]), down = future(low.args[1]), mid = future(base), size = style.text.value.size, marks: Mark[] = [...axis.marks, { t: 'area', role: 'wash', focal: true, path: through([...up, ...[...down].reverse()], true) }, path('marker', [[now[0], 0], [now[0], H]]), ...slope('trace', up), ...slope('trace', down), ...slope('return', mid, true), { t: 'area', role: 'curve', path: through(actual.map((v, i) => [X(i), Y(v)])), data: { series: 'actual' } }];
  if (target) { const y = Y(target.args[0]); marks.push(path('limit', [[0, y], [W, y]]), valueMark(style, `${target.args[1]}: ${text(target.args[0])}`, 6, y < size + 14 ? y + size + 5 : y - 7)); }
  marks.push({ t: 'circle', role: 'dot', at: { x: now[0], y: now[1] }, r: 4 }, valueMark(style, text(last), now[0] - 8, Math.round(now[1]) - 9, { anchor: 'end' }), { t: 'circle', role: 'dot', focal: true, at: { x: W, y: mid.at(-1)![1] }, r: 4 });
  const top = Math.min(-6, Math.round(now[1]) - 12 - Math.ceil(lineHeight(style, 'value')));
  marks.push(textMark('zone', word(style, 'Actual'), now[0] - 8, top, { anchor: 'end' }), textMark('zone', word(style, 'Forecast'), now[0] + 8, top));
  // The unit is above the two words if they touch it.
  const zh = Math.ceil(lineHeight(style, 'zone')), unit = axis.marks[0]; let head = Math.max(axis.head, zh - top); if (unit.t === 'text' && textWidth(style, 'zone', unit.text) - axis.left + 24 > now[0] - 8 - textWidth(style, 'zone', word(style, 'Actual'))) { marks[0] = { ...unit, at: { ...unit.at, y: Math.min(unit.at.y, top - zh - 4) } }; head = Math.max(head, 2 * zh + 4 - top); }
  // The names at the right end: the last value, and when the forecast reaches the target.
  const ends = ([[high.args[0], high.args[1], false], [word(style, 'Base forecast'), base, true], [low.args[0], low.args[1], false]] as [string, number[], boolean][]).map(([name, l, focal]) => { const i = target ? reaches(last, l, target.args[0]) : -1; return { v: l.at(-1)!, focal, name: wrap(style, 'row', name, 150), when: !target ? [] : wrap(style, 'legend', i < 0 ? word(style, 'Target not reached') : word(style, 'Target reached in {name}', last === target.args[0] ? columns[k - 1] : columns[k + i]), 150) }; });
  const rh = lineHeight(style, 'row'), lh = lineHeight(style, 'legend'), vw = Math.ceil(Math.max(...ends.map(e => textWidth(style, 'value', text(e.v))))), tall = (e: typeof ends[0]) => e.name.length * rh + e.when.length * lh, gap = Math.max(...ends.map(tall)) + 8, want = ends.map(e => Y(e.v)), ys = spread(want.map((y, i) => y + i * 0.01), gap, gap / 2 - 10, H - gap / 2 + 20), x0 = W + 26;
  ends.forEach((e, i) => { const y = r2(ys[i]), top = y - rh / 2; marks.push({ t: 'area', role: 'edge', focal: e.focal, path: through([[W + 6, want[i]], [x0 - 10, y], [x0 - 5, y]]) }, textMark('value', text(e.v), x0 + vw, Math.round(y + size * 0.35), { anchor: 'end', focal: e.focal }), ...block(style, 'row', e.name, x0 + vw + 10, top, { focal: e.focal }), ...block(style, 'legend', e.when, x0 + vw + 10, top + e.name.length * rh)); });
  const right = x0 + vw + 10 + Math.max(...ends.flatMap(e => [widest(style, 'row', e.name), widest(style, 'legend', e.when)])), foot = H + 10 + style.text.tick.size, c = columnNames(style, columns, X, foot); marks.push(...c.marks); const left = Math.max(axis.left, Math.ceil(c.half)), bottom = Math.max(foot + (c.rows - 1) * (lineHeight(style, 'tick') + 2) + 6, ...ends.map((e, i) => ys[i] - rh / 2 + tall(e)));
  const legend: LegendEntry[] = [{ line: 'return', focal: true, bare: true, text: word(style, 'Base forecast') }, { area: 'wash', focal: true, text: word(style, 'From the low forecast to the high forecast') }];
  return { marks, area: { x: -left, y: -head, w: left + right, h: head + bottom }, legend };
}
