// Parts that the charts use: the scale of a value axis, and its lines and numbers.
import type { LineRole, Mark, Path } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { textMark } from './common.ts';
import { niceStep, number } from './waterfall.ts';
import { word } from '../words.ts';

const E = 1e6;
export const exact = (v: number) => Math.round(v * E) / E, r2 = (v: number) => Math.round(v * 100) / 100;
export const show = (v: number) => (v < 0 ? '\u2212' : '') + number(exact(v));
export const sum = (list: number[]) => Math.round(list.reduce((a, v) => a + Math.round(v * E), 0)) / E;
/** The share of a total, as a percentage. A part that is not zero never shows as 0%. */
export const percent = (part: number, total: number) => { const p = part / total * 100; return p > 0 && p < 1 ? '<1%' : p < 100 && p > 99 ? '>99%' : `${Math.round(p)}%`; };

export type Scale = { lo: number; hi: number; ticks: number[] };
/** Round numbers around the values. The scale starts at zero, unless `far` is permitted and all values are far from zero: the smallest one is more than `near` times the largest one. */
export function scale(values: number[], far = false, near = 0.6): Scale {
  let min = Math.min(...values), max = Math.max(...values); const apart = far && (min > 0 && min > max * near || max < 0 && max < min * near);
  if (!apart) { min = Math.min(0, min); max = Math.max(0, max); } if (min === max) { if (min) min -= Math.abs(min) / 2; max += Math.abs(max) / 2 || 1; }
  // A count has no half: if all values are whole numbers, the steps are too.
  let step = niceStep(max - min); if (step % 1 && values.every(Number.isInteger)) step = step < 1 ? 1 : 5;
  // If the axis does not start at zero, the smallest value is not on the axis itself.
  const lo = Math.floor(min / step + 1e-9) - (apart && near < 0.6 && min > 0 && min % step < step * 1e-9 ? 1 : 0), hi = Math.ceil(max / step - 1e-9);
  return { lo: exact(lo * step), hi: exact(hi * step), ticks: Array.from({ length: hi - lo + 1 }, (_, i) => exact((lo + i) * step)) };
}
export const place = (s: Scale, length: number) => (v: number) => (v - s.lo) / (s.hi - s.lo) * length;

/** Numbers with the same number of decimals: 4.0 beside 4.1. */
export const alike = (list: number[]): ((v: number) => string) => { const d = Math.min(3, Math.max(0, ...list.map(v => (String(exact(v)).split('.')[1] ?? '').length))); return v => { const t = show(v), own = (t.split('.')[1] ?? '').length; return own >= d ? t : `${t}${own ? '' : '.'}${'0'.repeat(d - own)}`; }; };

const tick = (axis: string, v: number, x: number, y: number, anchor: 'end' | 'middle', text = show) => textMark('tick', text(v), x, y, { anchor, data: { tick: axis, value: String(v) } });
/** A value axis on the left side of a plot. The plot goes from 0 0 to `W` `H`. The result has the width of the numbers. */
export function leftAxis(style: Style, s: Scale, W: number, H: number, name: string, text = show): { marks: Mark[]; left: number; head: number } {
  const at = place(s, H), left = Math.ceil(Math.max(...s.ticks.map(t => textWidth(style, 'tick', text(t))))) + 12, head = Math.ceil(lineHeight(style, 'zone')) + 16;
  const marks: Mark[] = [textMark('zone', name, -left, 6 - head + Math.round(style.text.zone.size * 0.5))];
  for (const t of s.ticks) { const y = r2(H - at(t)); marks.push({ t: 'line', role: t === 0 || t === s.lo && s.lo > 0 ? 'axis' : 'grid', points: [{ x: 0, y }, { x: W, y }] }, tick('y', t, -10, y + Math.round(style.text.tick.size * 0.35), 'end', text)); }
  return { marks, left, head };
}
/** A value axis below a plot. The result has the height of the numbers and the name. */
export function bottomAxis(style: Style, s: Scale, W: number, H: number, name: string, rule = true): { marks: Mark[]; foot: number } {
  const at = place(s, W), y = H + 8 + Math.round(style.text.tick.size), below = Math.round(y + lineHeight(style, 'zone') + 8), marks: Mark[] = [];
  for (const t of s.ticks) { const x = r2(at(t)); marks.push({ t: 'line', role: t === 0 || rule && t === s.lo ? 'axis' : 'grid', points: [{ x, y: 0 }, { x, y: H }] }, tick('x', t, x, y, 'middle')); }
  if (rule) marks.push({ t: 'line', role: 'axis', points: [{ x: 0, y: H }, { x: W, y: H }] });
  marks.push(textMark('zone', name, W, below, { anchor: 'end' })); return { marks, foot: below - H + 4 };
}
/** Moves the positions apart until each one has `gap`, and keeps them between `lo` and `hi`. The sequence of the positions stays the same. */
export function spread(at: number[], gap: number, lo: number, hi: number): number[] {
  const order = at.map((_, i) => i).sort((a, b) => at[a] - at[b] || a - b), out = [...at]; let last = lo - gap;
  for (const i of order) last = out[i] = Math.max(at[i], last + gap);
  let next = hi + gap; for (const i of [...order].reverse()) next = out[i] = Math.min(out[i], next - gap);
  return out;
}
/** The names at the side of a chart, in one or more lines that are not wider than `max`. */
export function names(style: Style, list: string[], max: number) {
  const lines = list.map(t => wrap(style, 'row', t, max)), lh = lineHeight(style, 'row'); return { lines, width: Math.ceil(Math.max(...lines.flat().map(l => textWidth(style, 'row', l)))), height: Math.max(...lines.map(l => l.length)) * lh };
}
export const textLines = (style: Style, lines: string[], x: number, y: number, more: Parameters<typeof textMark>[4] = {}): Mark[] => { const lh = lineHeight(style, 'row'); return lines.map((l, j) => textMark('row', l, x, Math.round(y + (j - (lines.length - 1) / 2) * lh + style.text.row.size * 0.35), more)); };
export { textLength };
/** A value above, below or next to a mark. The area behind it hides a grid line at the same height. */
export function valueMark(style: Style, text: string, x: number, y: number, more: { anchor?: 'start' | 'middle' | 'end'; focal?: boolean; data?: Record<string, string> } = {}): Mark {
  const size = style.text.value.size, w = Math.ceil(textWidth(style, 'value', text)) + 6, side = more.anchor ?? 'start', left = side === 'middle' ? x - w / 2 : side === 'end' ? x - w + 3 : x - 3;
  return textMark('value', text, x, y, { ...more, mask: { x: r2(left), y: Math.round(y - size * 0.8) - 1, w, h: Math.round(size * 0.8) + 4 } });
}
/** A warning about values that are in the drawing only as a size. */
export const tooSmall = (list: string[]) => list.length ? [`${list.length === 1 ? 'One part is' : `${list.length} parts are`} too small for a number: ${list.slice(0, 8).join(', ')}${list.length > 8 ? ` and ${list.length - 8} more` : ''}. If the reader needs the numbers, put small parts together.`] : [];
/** A path through points, for a shape or for a line that slopes. */
export const through = (points: [number, number][], close = false): Path => [...points.map(([x, y], i): Path[number] => [i ? 'L' : 'M', r2(x), r2(y)]), ...(close ? [['Z'] as Path[number]] : [])];
/** A line that slopes and has the look of a line role: one mark for each part, because a long line gets round corners. */
export const slope = (role: LineRole, points: [number, number][], focal = false): Mark[] => points.slice(1).map((q, i) => ({ t: 'line', role, focal, spoke: true, points: [points[i], q].map(([x, y]) => ({ x: r2(x), y: r2(y) })) }));
/** A number with its sign, and with one decimal at most. */
export const sign1 = (v: number) => { const r = Math.round(v * 10) / 10; return (r > 0 ? '+' : '') + show(r); };
/** The values are percentages. */
export const isPercent = (unit: string) => /%|\bper ?cent\b|\bprocent\b/i.test(unit);
const YEAR = /^(?:\D*\s)?((?:19|20|21)\d\d)$/;
/** The growth from one value to a different one. It is for each year if the names end in years. Without a value above zero there is no growth. */
export function growthText(style: Style, a: number, b: number, from: string, to: string, unit = ''): string {
  // From 88% to 97% is 9 percentage points. "+10.2%" would be easy to read incorrectly.
  if (isPercent(unit)) return word(style, '{number} percentage points', sign1(exact(b - a)));
  if (!(a > 0 && b > 0)) return '\u2013'; const [p, q] = [from, to].map(t => +(t.match(YEAR)?.[1] ?? 0)), years = p && q > p ? q - p : 0;
  return years > 1 ? word(style, '{percent} a year', `${sign1(((b / a) ** (1 / years) - 1) * 100)}%`) : `${sign1((b / a - 1) * 100)}%`;
}
/** An arrow above a chart, from one column to a different one, with a text on it. The ends start above the values. */
export function growthArrow(style: Style, text: string, x1: number, y1: number, x2: number, y2: number, y: number): Mark[] {
  const w = Math.ceil(textWidth(style, 'value', text)) + 20, h = Math.ceil(lineHeight(style, 'value')) + 8, x = (x1 + x2) / 2;
  return [{ t: 'line', role: 'flow', arrow: true, points: [{ x: x1, y: y1 }, { x: x1, y }, { x: x2, y }, { x: x2, y: y2 }] }, { t: 'box', role: 'tag', box: { x: r2(x - w / 2), y: r2(y - h / 2), w, h } }, textMark('value', text, x, Math.round(y + style.text.value.size * 0.35), { anchor: 'middle', in: { role: 'tag' } })];
}
/** The difference between two bars: a thin line from the top of each one, and an arrow between the lines, with the change beside it, and the two names. */
export function bracket(style: Style, a: number, b: number, x1: number, y1: number, x2: number, y2: number, x: number, H: number, names: [string, string], unit: string): { lines: Mark[]; marks: Mark[]; w: number } {
  const d = exact(b - a), text = [d ? (d > 0 ? '+' : '') + show(d) : '0', ...(isPercent(unit) ? wrap(style, 'tick', word(style, 'percentage points'), 104) : d && a > 0 ? [`${sign1(d / a * 100)}%`] : []), ...wrap(style, 'tick', word(style, '{name} to {other}', ...names), 104)], roles = text.map((_, i) => i ? 'tick' as const : 'value' as const), lh = roles.map(r => lineHeight(style, r)), tall = text.reduce((h, _, i) => h + lh[i], 0), y = Math.min(Math.max((y1 + y2) / 2, tall / 2), H - tall / 2); let at = y - tall / 2;
  return { lines: [[x1, y1], [x2, y2]].map(([p, q]): Mark => ({ t: 'line', role: 'trace', points: [{ x: p, y: q }, { x: x + 6, y: q }] })), marks: [...(Math.abs(y1 - y2) > 14 ? [{ t: 'line', role: 'flow', arrow: true, points: [{ x, y: y1 }, { x, y: y2 }] } as Mark] : []), ...text.map((t, i) => { const m = textMark(roles[i], t, x + 14, Math.round(at + lh[i] * 0.8)); at += lh[i]; return m; })], w: 14 + Math.ceil(Math.max(...text.map((t, i) => textWidth(style, roles[i], t)))) };
}
