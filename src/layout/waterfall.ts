import type { Model } from '../language/check.ts';
import type { BoxRole, Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, narrow, textMark, wordRoom, type Drawing, type LegendEntry } from './common.ts';
import { bracket } from './chart.ts';
import { word } from '../words.ts';

/** 1234567.5 becomes "1,234,567.5". */
export const number = (v: number) => { const [i, f] = String(Math.abs(v)).split('.'); return i.replace(/\B(?=(\d{3})+$)/g, ',') + (f ? '.' + f : ''); };
export const signed = (v: number) => (v < 0 ? '\u2212' : '+') + number(v);
/** A step of 1, 2, 2.5 or 5 (times 10, 100, ...) that gives 4 to 6 parts. */
export function niceStep(range: number): number { let p = 1; while (p * 10 <= range) p *= 10; while (p > range) p /= 10; for (const k of [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5]) if (range / (p * k) <= 6) return p < 1 ? Math.round(p * k * 1e9) / 1e9 : p * k; return p; }

export function waterfall(m: Model, style: Style): Drawing {
  const bars = items(m, 'total', 'subtotal', 'change'), unit: string = items(m, 'unit')[0].args[0], E = 1e6;
  let run = 0; const spans = bars.map(b => { const v = Math.round(b.args[1] * E), from = b.kind === 'change' ? run : 0; run = b.kind === 'change' ? run + v : v; return { from: from / E, to: run / E }; });
  const max = Math.max(0, ...spans.flatMap(s => [s.from, s.to])), min = Math.min(0, ...spans.flatMap(s => [s.from, s.to])), step = niceStep(max - min), top = Math.ceil(max / step - 1e-9) * step, floor = Math.floor(min / step + 1e-9) * step;
  const ticks: number[] = []; for (let v = floor; v <= top + step / 2; v += step) ticks.push(Math.round(v * E) / E);
  const H = 360, k = H / (top - floor), at = (v: number) => Math.round(H - (v - floor) * k), show = (v: number) => (v < 0 ? '\u2212' : '') + number(v);
  const left = Math.ceil(Math.max(...ticks.map(t => textWidth(style, 'tick', show(t)))) / 4) * 4 + 8, pitch = Math.max(narrow(style, bars, 112), wordRoom(style, bars), Math.min(152, Math.round(880 / bars.length / 8) * 8)), w = Math.round(pitch * 0.66 / 8) * 8, W = pitch * bars.length + 24, x = (i: number) => 12 + pitch * i + (pitch - w) / 2;
  const marks: Mark[] = [textMark('category', unit, -left, -28)];
  for (const t of ticks) marks.push({ t: 'line', role: t === 0 ? 'axis' : 'grid', points: [{ x: 0, y: at(t) }, { x: W, y: at(t) }] }, textMark('tick', show(t), -8, at(t) + Math.round(style.text.tick.size * 0.35), { anchor: 'end' }));
  marks.push({ t: 'line', role: 'axis', points: [{ x: 0, y: 0 }, { x: 0, y: H }] });
  spans.slice(0, -1).forEach((s, i) => marks.push({ t: 'line', role: 'carry', points: [{ x: x(i) + w, y: at(s.to) }, { x: x(i + 1), y: at(s.to) }], data: { carry: String(s.to) } }));
  let lines = 1; const notes: Drawing['notes'] = [];
  bars.forEach((b, i) => { const s = spans[i], v: number = b.args[1], y1 = at(Math.max(s.from, s.to)), y2 = at(Math.min(s.from, s.to)), change = b.kind === 'change', role: BoxRole = !change ? 'total' : v > 0 ? 'increase' : 'decrease', focal = isFocal(b), size = style.text.value.size;
    marks.push({ t: 'box', role, focal, box: { x: x(i), y: y1, w, h: Math.max(1, y2 - y1) }, data: { role: change ? 'delta' : b.kind, value: (change && v > 0 ? '+' : '') + v, name: b.args[0] } });
    const label = change ? signed(v) : show(v), y = change && v < 0 ? y2 + Math.max(12, 4 + Math.round(size * 0.73)) : y1 - 8, tw = Math.ceil(textWidth(style, 'value', label)) + 8;
    if (focal) notes.push({ line: b.line, at: { x: x(i), y: Math.min(y1, y - size), w, h: Math.max(y2, y) - Math.min(y1, y - size) } });
    // The area behind the value hides a grid line that is at the same height.
    marks.push(textMark('value', label, x(i) + w / 2, y, { anchor: 'middle', focal, mask: { x: x(i) + (w - tw) / 2, y: Math.round(y - size * 0.8) - 1, w: tw, h: Math.round(size * 0.8) + 4 } }));
    const name = wrap(style, 'category', b.args[0], pitch - 8); lines = Math.max(lines, name.length); name.forEach((t, j) => marks.push(textMark('category', t, x(i) + w / 2, H + 12 + Math.round((j + 0.8) * lineHeight(style, 'category')), { anchor: 'middle', focal }))); });
  const legend: LegendEntry[] = [{ box: 'total', text: word(style, 'Total') }];
  if (bars.some(b => b.kind === 'change' && b.args[1] > 0 && !isFocal(b))) legend.push({ box: 'increase', text: word(style, 'Increase') });
  if (bars.some(b => b.kind === 'change' && b.args[1] < 0 && !isFocal(b))) legend.push({ box: 'decrease', text: word(style, 'Decrease') });
  const f = bars.find(isFocal); if (f) legend.push({ box: 'increase', focal: true, text: word(style, 'Most important') });
  const head = 28 + Math.ceil(style.text.category.size), d = items(m, 'difference')[0]; let right = 0;
  if (d) { const [i, j] = [d.args[0], d.props.to].map(t => bars.findIndex(b => b.kind !== 'change' && b.args[0] === t)), g = bracket(style, bars[i].args[1], bars[j].args[1], x(i) + w, at(spans[i].to), x(j) + w, at(spans[j].to), W + 12, H, [d.args[0], d.props.to], items(m, 'unit')[0].args[0]); marks.unshift(...g.lines); marks.push(...g.marks); right = 12 + g.w; }
  return { marks, area: { x: -left, y: -head, w: left + W + right, h: head + H + 16 + Math.ceil(lines * lineHeight(style, 'category')) }, legend, notes };
}
