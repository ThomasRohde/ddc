import type { Model } from '../language/check.ts';
import { snap, type Mark, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, longest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

/** A Harvey ball: a circle that is filled from 0 to 4 quarters, clockwise from the top. */
export function ball(at: Pt, r: number, quarters: number, focal: boolean): Mark[] {
  const marks: Mark[] = [{ t: 'circle', role: quarters === 4 ? 'dot' : 'ring', at, r, focal, data: { score: String(quarters) } }], a = (quarters - 1) * Math.PI / 2;
  if (quarters % 4) marks.push({ t: 'area', role: 'dot', focal, path: [['M', at.x, at.y], ['L', at.x, at.y - r], ['A', r, r, 0, quarters > 2 ? 1 : 0, 1, at.x + Math.round(r * Math.cos(a)), at.y + Math.round(r * Math.sin(a))], ['Z']] });
  return marks;
}

export function comparison(m: Model, style: Style): Drawing {
  const options = items(m, 'option'), rows = items(m, 'criterion'), nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), rh = lineHeight(style, 'row'), R = 10, PAD = 12;
  const W = snap(Math.max(112, longest(style, 'name', options.map(o => o.args[0])) + 28, longest(style, 'sub', options.map(o => o.args[1])) + 28), 8), right = options.length * W;
  const names = rows.map(r => ({ name: wrap(style, 'row', r.args[0], 240), sub: r.args[1] ? wrap(style, 'sub', r.args[1], 240) : [] })), left = -snap(Math.max(...names.flatMap(n => [...n.name.map(t => textWidth(style, 'row', t)), ...n.sub.map(t => textWidth(style, 'sub', t))])) + 24);
  const titles = options.map(o => ({ name: wrap(style, 'name', o.args[0], W - 24), sub: o.args[1] ? wrap(style, 'sub', o.args[1], W - 24) : [] })), tall = (t: typeof titles[0]) => t.name.length * nh + t.sub.length * sh, head = Math.max(...titles.map(tall)), top = snap(PAD + head + 12);
  const heights = names.map(n => Math.max(48, snap(n.name.length * rh + n.sub.length * sh + 16))), bottom = top + heights.reduce((a, h) => a + h, 0);
  const marks: Mark[] = [], notes: Drawing['notes'] = [];
  options.forEach((o, i) => { if (!isFocal(o)) return; const box = { x: i * W + 6, y: 0, w: W - 12, h: bottom + 8 }; marks.push({ t: 'box', role: 'focus', box }); notes.push({ line: o.line, at: { ...box, y: box.h, h: 0 } }); });
  titles.forEach((t, i) => { const x = i * W + W / 2, y = PAD + head - tall(t), focal = isFocal(options[i]); marks.push(...block(style, 'name', t.name, x, y, { anchor: 'middle', focal }), ...block(style, 'sub', t.sub, x, y + t.name.length * nh, { anchor: 'middle' })); });
  let y = top; const line = (role: 'grid' | 'axis') => marks.push({ t: 'line', role, points: [{ x: left, y }, { x: right, y }] });
  rows.forEach((r, k) => {
    const h = heights[k], n = names[k], from = y + (h - n.name.length * rh - n.sub.length * sh) / 2; line(k ? 'grid' : 'axis');
    marks.push(...block(style, 'row', n.name, left, from), ...block(style, 'sub', n.sub, left, from + n.name.length * rh));
    r.args[2].forEach((v: number, i: number) => marks.push(...ball({ x: i * W + W / 2, y: y + h / 2 }, R, v, isFocal(options[i])))); y += h;
  });
  line('axis');
  const legend: LegendEntry[] = [{ chip: '\u25cf', text: word(style, 'Meets the need') }, { chip: '\u25cb', text: word(style, 'Does not meet the need') }]; if (options.some(isFocal)) legend.push({ box: 'focus', focal: true, text: word(style, 'Our choice') });
  return { marks, area: { x: left, y: 0, w: right - left, h: bottom + 8 }, legend, notes };
}
