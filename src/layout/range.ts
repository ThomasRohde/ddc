// One bar for each range of values, on one scale. The program finds the part that all ranges have.
import type { Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { alike, bottomAxis, place, r2, scale, valueMark } from './chart.ts';
import { word } from '../words.ts';

const W = 600, BAR = 24;
export function range(m: Model, style: Style): Drawing {
  const rows = items(m, 'range'), at = items(m, 'at')[0], all = [...rows.flatMap(r => [r.args[2], r.props.to] as number[]), ...(at ? [at.args[0]] : [])], text = alike([...all, ...rows.flatMap(r => 'mid' in r.props ? [r.props.mid] : [])]), s = scale(all, true, 0.4), put = place(s, W), X = (v: number) => r2(put(v)), rh = lineHeight(style, 'row'), sh = lineHeight(style, 'sub');
  const names = rows.map(r => ({ name: wrap(style, 'row', r.args[0], 200), sub: r.args[1] ? wrap(style, 'sub', r.args[1], 200) : [] })), tall = (n: typeof names[0]) => n.name.length * rh + n.sub.length * sh, ROW = Math.max(52, Math.ceil(Math.max(...names.map(tall)) + 16)), H = rows.length * ROW, vw = Math.max(...rows.flatMap(r => [textWidth(style, 'value', text(r.args[2])) - X(r.args[2]), 0])) + 12;
  const NW = Math.max(...names.flatMap(n => [widest(style, 'row', n.name), widest(style, 'sub', n.sub)])), left = Math.ceil(vw + 16 + NW), axis = bottomAxis(style, s, W, H, items(m, 'unit')[0].args[0]), marks: Mark[] = [], notes: Drawing['notes'] = [], lo = Math.max(...rows.map(r => r.args[2])), hi = Math.min(...rows.map(r => r.props.to)), mid = Math.round(style.text.value.size * 0.35); let right = W, foot = axis.foot;
  if (lo < hi) { marks.push({ t: 'box', role: 'region', focal: true, box: { x: X(lo), y: 0, w: r2(X(hi) - X(lo)), h: H }, data: { common: `${lo} ${hi}` } }); }
  marks.push(...axis.marks); if (at) marks.push(path('limit', [[X(at.args[0]), -6], [X(at.args[0]), H]]));
  rows.forEach((r, i) => { const y = i * ROW, cy = y + ROW / 2, a = X(r.args[2]), b = X(r.props.to), focal = isFocal(r), n = names[i], ty = cy - tall(n) / 2, box = { x: a, y: cy - BAR / 2, w: Math.max(1, r2(b - a)), h: BAR }; marks.push(...block(style, 'row', n.name, -left, ty, { focal }), ...block(style, 'sub', n.sub, -left, ty + n.name.length * rh), { t: 'box', role: 'cell', level: 0.7, focal, box, data: { range: r.args[0] } });
    marks.push(valueMark(style, text(r.args[2]), a - 7, cy + mid, { anchor: 'end' }), valueMark(style, text(r.props.to), b + 7, cy + mid)); right = Math.max(right, b + 10 + textWidth(style, 'value', text(r.props.to)));
    if ('mid' in r.props) { const v = X(r.props.mid), t = text(r.props.mid), w = textWidth(style, 'tick', t); marks.push(path('median', [[v, cy - BAR / 2], [v, cy + BAR / 2]])); const base = Math.round(cy + style.text.tick.size * 0.35), on = { in: { role: 'cell' as const, level: 0.7, focal } }; if (b - v > w + 10) marks.push(textMark('tick', t, v + 5, base, on)); else if (v - a > w + 10) marks.push(textMark('tick', t, v - 5, base, { ...on, anchor: 'end' })); else marks.push(textMark('tick', t, v, Math.round(cy - BAR / 2 - 4), { anchor: 'middle' })); }
    if (focal) notes.push({ line: r.line, at: box, side: 'under' }); });
  // The line of the value goes on top of the bars, so that the reader sees which ones have it.
  if (at) { const t = `${at.args[1]}: ${text(at.args[0])}`; marks.push(path('limit', [[X(at.args[0]), 0], [X(at.args[0]), H]]), textMark('value', t, Math.max(X(at.args[0]), textWidth(style, 'value', t) / 2 - left), -13, { anchor: 'middle' })); right = Math.max(right, X(at.args[0]) + textWidth(style, 'value', t) / 2); }
  const say = lo < hi ? word(style, 'In all ranges: {from} to {to}', text(lo), text(hi)) : lo === hi ? word(style, 'In all ranges: {number}', text(lo)) : word(style, 'No value is in all ranges'), half = textWidth(style, 'value', say) / 2, x = lo <= hi ? Math.min(Math.max(X((lo + hi) / 2), half), right - half) : half; foot += Math.ceil(lineHeight(style, 'value')) + 6; marks.push(textMark('value', say, x, H + foot - 6, { anchor: 'middle', focal: lo <= hi && !rows.some(isFocal) }));
  const head = at ? Math.ceil(lineHeight(style, 'value')) + 14 : 8, legend: LegendEntry[] = []; if (rows.some(r => 'mid' in r.props)) legend.push({ mark: 'median', text: word(style, 'Middle value') }); if (lo < hi) legend.push({ box: 'region', focal: true, keep: true, text: word(style, 'The part that all ranges have') }); if (rows.some(isFocal)) legend.push({ box: 'cell', focal: true, text: word(style, 'Most important') });
  return { marks, area: { x: -left, y: -head, w: left + Math.ceil(right), h: head + H + foot }, legend, notes };
}
