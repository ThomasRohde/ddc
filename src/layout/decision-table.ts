import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, wrap, type Style } from '../style.ts';
import { block, centred, isFocal, items, longest, middle, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const NO = 40, PAD = 16, SPLIT = 8;
/** The usual signs for "or more" and "or less". The last number of a range is not in it, and the cell says so. */
const sign = (cell: string, range: boolean) => cell === '-' ? '\u2013' : (range ? cell.replace(' to ', ' to < ') : cell).replace('>=', '\u2265').replace('<=', '\u2264');
export function decisionTable(m: Model, style: Style): Drawing {
  const inputs = items(m, 'input', 'range'), output = items(m, 'output')[0], rules = items(m, 'rule'), other = items(m, 'otherwise')[0], last = inputs.length, max = last > 4 ? 136 : 184;
  const cells = rules.map(r => [...(r.args[0] as string[]).map((t, i) => sign(t, inputs[i].kind === 'range')), r.props.gives as string]), heads = [...inputs, output].map(q => q.args[0] as string), role = (i: number) => i === last ? 'row' as const : 'body' as const;
  const w = heads.map((h, i) => { const all = [...cells.map(c => c[i]), ...(other && i === last ? [other.args[0]] : [])], limit = Math.max(max, longest(style, role(i), all), longest(style, 'category', [h])); return snap(Math.max(112, widest(style, role(i), all.flatMap(t => wrap(style, role(i), t, limit))) + 2 * PAD, widest(style, 'category', wrap(style, 'category', h, limit)) + 2 * PAD)); });
  const x = w.map((_, i) => NO + w.slice(0, i).reduce((a, b) => a + b, 0) + (i === last ? SPLIT : 0)), W = x[last] + w[last], fit = (i: number, t: string) => wrap(style, role(i), t, w[i] - 2 * PAD), bh = lineHeight(style, 'body');
  const names = heads.map((h, i) => wrap(style, 'category', h, w[i] - 2 * PAD)), zh = lineHeight(style, 'zone'), HEAD = snap(20 + zh + 4 + Math.max(...names.map(n => n.length)) * lineHeight(style, 'category'));
  const lines = [...cells.map(c => Math.max(...c.map((t, i) => fit(i, t).length))), ...(other ? [fit(last, other.args[0]).length] : [])], h = lines.map(n => Math.max(36, snap(n * bh + 18))), y = h.map((_, j) => HEAD + h.slice(0, j).reduce((a, b) => a + b, 0)), H = y.at(-1)! + h.at(-1)!;
  const marks: Mark[] = [], under: Mark[] = [{ t: 'box', role: 'header', box: { x: 0, y: 0, w: x[last] - SPLIT, h: HEAD } }, { t: 'box', role: 'heading', box: { x: x[last], y: 0, w: w[last], h: HEAD } }], notes: Drawing['notes'] = [];
  names.forEach((n, i) => { const on = i === last ? { in: { role: 'heading' as const } } : {}; marks.push(textMark('zone', word(style, i === last ? 'Then' : i ? 'And' : 'If'), x[i] + PAD, 10 + Math.round(zh * 0.8), on), ...block(style, 'category', n, x[i] + PAD, 14 + zh, on)); });

  rules.forEach((r, j) => { if (isFocal(r)) { const box = { x: 0, y: y[j] + 2, w: W, h: h[j] - 4 }; under.push({ t: 'box', role: 'focus', box }); notes.push({ line: r.line, at: box, side: 'right' }); } marks.push(textMark('tick', String(j + 1), PAD, middle(style, 'tick', y[j], h[j]))); });
  // Equal cells that are below each other become one cell, if the cells on their left are also equal. The focal rule has a frame, so it keeps its own cells.
  const starts: Set<number>[] = []; for (let i = 0; i < last; i++) starts.push(new Set(rules.flatMap((_, j) => !j || isFocal(rules[j]) || isFocal(rules[j - 1]) || cells[j][i] !== cells[j - 1][i] || i > 0 && starts[i - 1].has(j) || cells[j][i] === '\u2013' ? [j] : [])));
  heads.forEach((_, i) => rules.forEach((r, j) => {
    if (i < last && !starts[i].has(j)) return; let k = 1; if (i < last) while (j + k < rules.length && !starts[i].has(j + k)) k++;
    if (j) under.push(path('grid', [[x[i], y[j]], [x[i] + w[i], y[j]]])); marks.push(...centred(style, role(i), fit(i, cells[j][i]), x[i] + PAD, y[j] + h[j] / 2, { focal: isFocal(r) && k === 1 })); }));
  if (other) { const j = rules.length; under.push(path('axis', [[0, y[j]], [W, y[j]]])); marks.push(textMark('body', word(style, 'All other cases'), x[0] + PAD, middle(style, 'body', y[j], h[j])), ...centred(style, 'row', fit(last, other.args[0]), x[last] + PAD, y[j] + h[j] / 2)); }
  under.push(path('axis', [[0, H], [W, H]]));
  const legend: LegendEntry[] = [], all = rules.flatMap(r => r.args[0] as string[]);
  if (all.includes('-')) legend.push({ chip: '\u2013', text: word(style, 'All values') });
  legend.push({ plain: true, text: word(style, 'Each case has exactly one result') }); if (rules.some(isFocal)) legend.push({ box: 'focus', focal: true, text: word(style, 'Most important rule') });
  return { marks: [...under, ...marks], area: { x: 0, y: 0, w: W, h: H + 4 }, legend, notes };
}
