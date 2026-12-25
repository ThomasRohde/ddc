import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, centred, isFocal, items, longest, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { show, sum } from './chart.ts';
import { ball } from './symbol.ts';
import { word } from '../words.ts';

/** One decimal, also if it is 0. */
const decimal = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
export function comparison(m: Model, style: Style): Drawing {
  const weights = items(m, 'criterion').map(r => r.props.weight as number | undefined), weighted = weights[0] !== undefined, all = sum(weights.map(w => w ?? 0));
  const options = items(m, 'option'), rows = items(m, 'criterion'), nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), rh = lineHeight(style, 'row'), R = 10, PAD = 12;
  const W = snap(Math.max(112, longest(style, 'name', options.map(o => o.args[0])) + 28, longest(style, 'sub', options.map(o => o.args[1])) + 28), 8), right = options.length * W;
  const names = rows.map(r => ({ name: wrap(style, 'row', r.args[0], 240), sub: r.args[1] ? wrap(style, 'sub', r.args[1], 240) : [] })), left = -snap(Math.max(...names.flatMap(n => [...n.name.map(t => textWidth(style, 'row', t)), ...n.sub.map(t => textWidth(style, 'sub', t))])) + 24), WW = weighted ? snap(Math.max(textWidth(style, 'zone', word(style, 'Weight')), ...weights.map(w => textWidth(style, 'value', show(w!)))) + 16) : 0, edge = left - WW;
  const titles = options.map(o => ({ name: wrap(style, 'name', o.args[0], W - 24), sub: o.args[1] ? wrap(style, 'sub', o.args[1], W - 24) : [] })), tall = (t: typeof titles[0]) => t.name.length * nh + t.sub.length * sh, head = Math.max(...titles.map(tall)), top = snap(PAD + head + 12);
  const total = weighted ? wrap(style, 'row', word(style, 'Average with the weights, from 0 to 4'), Math.max(120, (W / 2 - 24 - edge) * 0.85)) : [], last = Math.max(44, snap(total.length * rh + 16));
  const heights = names.map(n => Math.max(48, snap(n.name.length * rh + n.sub.length * sh + 16))), bottom = top + heights.reduce((a, h) => a + h, 0) + (weighted ? last : 0);
  const marks: Mark[] = [], notes: Drawing['notes'] = [];
  options.forEach((o, i) => { if (!isFocal(o)) return; const box = { x: i * W + 6, y: 0, w: W - 12, h: bottom + 8 }; marks.push({ t: 'box', role: 'focus', box }); notes.push({ line: o.line, at: { ...box, y: box.h, h: 0 } }); });
  titles.forEach((t, i) => { const x = i * W + W / 2, y = PAD + head - tall(t), focal = isFocal(options[i]); marks.push(...block(style, 'name', t.name, x, y, { anchor: 'middle', focal }), ...block(style, 'sub', t.sub, x, y + t.name.length * nh, { anchor: 'middle' })); });
  let y = top; const line = (role: 'grid' | 'axis') => marks.push({ t: 'line', role, points: [{ x: edge, y }, { x: right, y }] });
  rows.forEach((r, k) => {
    const h = heights[k], n = names[k], from = y + (h - n.name.length * rh - n.sub.length * sh) / 2; line(k ? 'grid' : 'axis');
    marks.push(...block(style, 'row', n.name, edge, from), ...block(style, 'sub', n.sub, edge, from + n.name.length * rh));
    r.args[2].forEach((v: number, i: number) => marks.push(...ball({ x: i * W + W / 2, y: y + h / 2 }, R, v, isFocal(options[i])))); if (weighted) marks.push(textMark('value', show(weights[k]!), -16, middle(style, 'value', y, h), { anchor: 'end' })); y += h;
  });
  line('axis');
  // The total has the weight of each criterion in it, so it is on the same scale as the circles.
  if (weighted) { const h = last; marks.push(textMark('zone', word(style, 'Weight'), -16, top - 10, { anchor: 'end' }), ...centred(style, 'row', total, edge, y + h / 2), ...options.map((o, i) => textMark('heading', decimal(sum(rows.map((r, k) => r.args[2][i] * weights[k]!)) / all), i * W + W / 2, middle(style, 'heading', y, h), { anchor: 'middle', focal: isFocal(o) }))); y += h; line('axis'); }
  const legend: LegendEntry[] = [{ balls: R, low: word(style, 'Does not meet the need'), text: word(style, 'Meets the need') }]; if (options.some(isFocal)) legend.push({ box: 'focus', focal: true, text: word(style, 'Our choice') });
  return { marks, area: { x: edge, y: 0, w: right - edge, h: bottom + 8 }, legend, notes };
}
