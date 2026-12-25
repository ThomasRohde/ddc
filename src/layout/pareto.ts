// Causes from the largest to the smallest one, and the sum of them. The few causes that make most of the total are dark.
import type { Item, Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, items, longest, narrow, path, textMark, type Drawing } from './common.ts';
import { exact, leftAxis, percent, place, r2, scale, show, sum, through, valueMark } from './chart.ts';
import { word } from '../words.ts';

const H = 300, MOST = 0.8, DARK = 1, LIGHT = 0.15;
/** The causes in their order, and how many of them are necessary for 80% of the total. */
export function largest(m: Model): { bars: Item[]; few: number; part: number; total: number } {
  const bars = [...items(m, 'cause').sort((a, b) => b.args[1] - a.args[1] || a.line - b.line), ...items(m, 'other')], total = sum(bars.map(b => b.args[1])); let few = 0, part = 0;
  for (const b of bars) { if (b.kind === 'other' || part >= exact(total * MOST)) break; few++; part = sum([part, b.args[1]]); } return { bars, few, part, total };
}
export function pareto(m: Model, style: Style): Drawing {
  const { bars, few, part, total } = largest(m), n = bars.length, pitch = Math.max(narrow(style, bars, 96), Math.ceil(longest(style, 'category', bars.map(b => b.args[0]))) + 12, Math.min(120, Math.round(800 / n / 8) * 8)), w = Math.round(pitch * 0.72 / 4) * 4, W = pitch * n + 8, s = { ...scale([0, total]), hi: total }, ticks = s.ticks.filter(t => t < total * 0.97), at = place(s, H), Y = (v: number) => r2(H - at(v)), axis = leftAxis(style, { ...s, ticks }, W, H, items(m, 'unit')[0].args[0]), x = (i: number) => 4 + pitch * i + (pitch - w) / 2;
  const marks: Mark[] = [...axis.marks], level = (i: number) => i < few ? DARK : LIGHT; let run = 0, lines = 1; const top: [number, number][] = [];
  bars.forEach((b, i) => { const v: number = b.args[1], y = Y(v); run = sum([run, v]); if (v) marks.push({ t: 'box', role: 'cell', level: level(i), box: { x: x(i), y, w, h: Math.max(1, r2(H - y)) }, data: { cause: b.args[0], value: String(v) } }); top.push([x(i) + w, Y(run)]);
    const name = wrap(style, 'category', b.args[0], pitch - 8); lines = Math.max(lines, name.length); marks.push(...block(style, 'category', name, x(i) + w / 2, H + 10, { anchor: 'middle' })); });
  // The line starts at the corner of the first bar and goes up by the height of each bar.
  marks.push(path('marker', [[0, Y(total * MOST)], [W, Y(total * MOST)]]), textMark('tick', '80%', W + 6, Math.round(Y(total * MOST) + style.text.tick.size * 0.35)), { t: 'area', role: 'ranks', path: through(top) }); run = 0;
  bars.forEach((b, i) => { const v: number = b.args[1]; run = sum([run, v]); const [px, py] = top[i], own = Math.round(Y(v)) - 7; if (v || i) { marks.push({ t: 'circle', role: 'ring', at: { x: px, y: py }, r: 3.5 }); if (run < total || i === n - 1) { const near = Math.abs(Math.round(py) - 9 - style.text.tick.size / 2 - Y(total * MOST)) < style.text.tick.size; if (near && i < n - 1) marks.push(textMark('tick', percent(run, total), px + 7, Math.round(py) + style.text.tick.size + 4)); else marks.push(textMark('tick', percent(run, total), px, Math.round(py) - 9, { anchor: 'middle', mask: { x: px - textWidth(style, 'tick', '100%') / 2 - 2, y: Math.round(py) - 9 - style.text.tick.size, w: textWidth(style, 'tick', '100%') + 4, h: style.text.tick.size + 3 } })); } }
    marks.push(valueMark(style, show(v), x(i) + w / 2, own, { anchor: 'middle' })); });
  const foot = H + 10 + Math.ceil(lines * lineHeight(style, 'category')), say = word(style, '{number} of {whole} causes make {percent} of the total', few, items(m, 'cause').length, percent(part, total)), y = foot + 14 + style.text.heading.size, sw = textWidth(style, 'heading', say), right = W + 10 + textWidth(style, 'tick', '80%'), wide = Math.max(right + axis.left, sw);
  marks.push(textMark('heading', say, -axis.left, y)); return { marks, area: { x: -axis.left, y: -axis.head, w: wide, h: axis.head + y + 8 }, legend: [{ box: 'cell', level: DARK, text: word(style, 'The few largest causes') }, { line: 'trend', bare: true, text: word(style, 'Sum of the causes, from the left') }, { plain: true, text: word(style, 'Total: {amount}', show(total)) }] };
}
