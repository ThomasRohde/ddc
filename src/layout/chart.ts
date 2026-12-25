// Parts that the charts use: the scale of a value axis, and its lines and numbers.
import type { Mark } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { textMark } from './common.ts';
import { niceStep, number } from './waterfall.ts';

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
