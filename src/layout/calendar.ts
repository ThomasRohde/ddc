import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { show, sum } from './chart.ts';
import { DATES, block, dayMonth, items, middle, month, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const, STEPS = 5, { day, of } = DATES;
export function calendar(m: Model, style: Style): Drawing {
  const weeks = items(m, 'week'), unit = items(m, 'unit')[0].args[0] as string, first = day(weeks[0].args[0]), n = (day(weeks.at(-1)!.args[0]) - first) / 7 + 1, all = weeks.flatMap(w => w.args[1] as number[]), max = Math.max(...all), C = Math.max(20, Math.min(32, Math.floor(1040 / n))), Q = C - 3;
  const names = DAYS.map(d => word(style, d)), left = snap(Math.max(...names.map(t => textWidth(style, 'tick', t))) + 12), marks: Mark[] = [], warnings: string[] = [], mh = lineHeight(style, 'month'), top = snap(mh + 8), W = n * C - (C - Q), bare = all.some(v => textLength(style, 'tick', show(v)) > Q - 1); let right = W, turns = false;
  names.forEach((t, i) => marks.push(textMark('tick', t, -10, middle(style, 'tick', top + i * C, Q), { anchor: 'end' })));
  // The strongest colour is for the highest number, and an empty box is for zero.
  const step = (v: number) => v > 0 ? Math.max(1, Math.ceil(v / max * STEPS - 1e-9)) : 0, level = (q: number) => q / STEPS, place = (d: number) => ({ x: Math.floor((d - first) / 7) * C, y: top + (d - first) % 7 * C });
  // A line shows where each month starts. The name of a month is above the first week that starts in it. A short first month gives its place to the next one.
  for (let d = first + 1; d < first + 7 * n; d++) if (of(d).getUTCDate() === 1) { const { x, y } = place(d), r = (d - first) % 7, e = (C - Q) / 2; marks.push(path('whisker', r ? [[x + C - e, top - e], [x + C - e, y - e], [x - e, y - e], [x - e, top + 7 * C - e]] : [[x - e, top - e], [x - e, top + 7 * C - e]])); turns = true; }
  const heads = weeks.flatMap((w, i) => { const at = (q: number) => of(day(weeks[q].args[0])).getUTCMonth(); return i && at(i) === at(i - 1) ? [] : [{ x: place(day(w.args[0])).x, date: of(day(w.args[0])) }]; }), title = (h: typeof heads[0], full: boolean) => `${month(style, h.date.getUTCMonth())}${full || !h.date.getUTCMonth() ? ` ${h.date.getUTCFullYear()}` : ''}`;
  if (heads.length > 1 && heads[1].x < textWidth(style, 'month', title(heads[0], true)) + 6) heads.shift(); let free = -Infinity;
  heads.forEach((h, i) => { const t = title(h, !i), w = textWidth(style, 'month', t); if (h.x < free) return; marks.push(textMark('month', t, h.x, Math.round(mh * 0.8))); free = h.x + w + 6; right = Math.max(right, h.x + w); });
  for (const w of weeks) { const d = day(w.args[0]);
    (w.args[1] as number[]).forEach((v, i) => { const b = { ...place(d + i), w: Q, h: Q }, q = step(v); marks.push(q ? { t: 'box', role: 'cell', level: level(q), box: b } : { t: 'box', role: 'blank', box: b }); if (q && !bare) marks.push(textMark('tick', show(v), b.x + Q / 2, middle(style, 'tick', b.y, Q), { anchor: 'middle', in: { role: 'cell', level: level(q) } })); }); }
  if (bare) warnings.push('The numbers are too long for the days, so the drawing shows only the colours. Use a larger unit, such as thousands, or fewer weeks.');
  // The dates and names of the markers are below their weeks. From the right to the left, so that no line goes through a name.
  const bottom = top + 7 * C, ends: number[] = []; let foot = bottom; const lh = lineHeight(style, 'note');
  items(m, 'marker').map(k => ({ k, ...place(day(k.args[1])) })).sort((a, b) => b.x - a.x || b.y - a.y).forEach(({ k, x, y }) => {
    const lines = wrap(style, 'note', `${dayMonth(style, of(day(k.args[1])))}: ${k.args[0]}`, 200), tw = Math.max(...lines.map(t => textWidth(style, 'note', t))), cx = x + Q / 2, r0 = ends.findIndex(e => cx + 6 + tw + 14 <= e), r = r0 < 0 ? ends.length : r0; ends[r] = cx;
    const ty = bottom + 12 + r * (2 * lh + 4); marks.push({ t: 'box', role: 'outline', box: { x: x - 1.5, y: y - 1.5, w: Q + 3, h: Q + 3 } }); marks.push({ t: 'line', role: 'carry', focal: true, points: [{ x: cx, y: bottom + 2 }, { x: cx, y: ty + lh - 1 }] });
    marks.push(...block(style, 'note', lines, cx + 6, ty, { focal: true })); foot = Math.max(foot, ty + lines.length * lh + 4); right = Math.max(right, cx + 6 + tw); });
  const legend: LegendEntry[] = []; if (all.includes(0)) legend.push({ box: 'blank', square: true, text: word(style, 'No {unit}', unit) }); if (max > 0) legend.push({ steps: Array.from({ length: STEPS }, (_, i) => level(i + 1)), low: word(style, 'Few'), text: `${show(max)} ${unit}` });
  if (turns) legend.push({ mark: 'whisker', text: word(style, 'A new month starts') }); legend.push({ plain: true, text: word(style, 'Total: {amount}', `${show(sum(all))} ${unit}`) });
  return { marks, area: { x: -left, y: 0, w: left + right, h: foot }, legend, warnings };
}
