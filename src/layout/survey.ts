// The answers to each question, from the most negative to the most positive one. The middle of the neutral answers is on one line.
import type { Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { centred, isFocal, items, middle, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { exact, show, sign1, sum, tooSmall } from './chart.ts';
import { word } from '../words.ts';

/** How dark each part of a bar is: a darker colour is a more positive answer. A number that is too wide for the first or the last part is outside the bar. */
const LEVEL = [0, 0.22, 0.45, 0.7, 1];
/** The percentages of a question, and the positive answers minus the negative ones. */
export function balance(v: number[]): { p: number[]; net: number } { const t = sum(v), p = v.map(x => x / t * 100); return { p, net: Math.round(p[3] + p[4] - p[0] - p[1]) }; }
export function survey(m: Model, style: Style): Drawing {
  const columns: string[] = items(m, 'columns')[0].args[0], list = items(m, 'question').map(q => ({ q, v: q.args[1] as number[], ...balance(q.args[1]) })).sort((a, b) => b.net - a.net || a.q.line - b.q.line), before = (p: number[]) => p[0] + p[1] + p[2] / 2, L = Math.max(...list.map(q => before(q.p))), R = Math.max(...list.map(q => 100 - before(q.p))), K = Math.min(5, 640 / Math.max(L + R, 1)), left = L * K, right = R * K;
  // If the numbers are not percentages already, the reader needs the number of answers.
  const count = list.some(q => Math.abs(sum(q.v) - 100) > 1), names = list.map(q => wrap(style, 'row', q.q.args[0], 220)), NW = widest(style, 'row', names.flat()), RH = Math.max(44, Math.ceil(Math.max(...names.map(n => n.length)) * lineHeight(style, 'row') + 14)), H = list.length * RH, zone = (t: string) => textWidth(style, 'zone', t), titles = [word(style, 'Balance'), word(style, 'Answers')], c1 = right + 24 + Math.ceil(Math.max(zone(titles[0]), ...list.map(q => textWidth(style, 'heading', sign1(q.net))))), c2 = count ? c1 + 20 + Math.ceil(Math.max(zone(titles[1]), ...list.map(q => textWidth(style, 'value', show(sum(q.v)))))) : c1;
  const marks: Mark[] = [], notes: Drawing['notes'] = [], hidden: string[] = [], nx = -left - 24 - NW, end = { anchor: 'end' as const };
  list.forEach(({ q, v, p, net }, i) => { const y = i * RH, focal = isFocal(q); let x = -before(p) * K; const x0 = x;
    p.forEach((s, j) => { const w = s * K, t = String(Math.round(s)), role = 'cell' as const, level = LEVEL[j]; if (w) marks.push({ t: 'box', role, level, box: { x, y: y + 7, w: Math.max(w - 1, 0.5), h: RH - 14 }, data: { answer: columns[j], value: String(v[j]) } }); if (w > textWidth(style, 'value', t) + 5) marks.push(textMark('value', t, x + (w - 1) / 2, middle(style, 'value', y, RH), { anchor: 'middle', in: { role, level } })); else if (w && (!p.slice(0, j).some(Boolean) || !p.slice(j + 1).some(Boolean))) { const first = !p.slice(0, j).some(Boolean); marks.push(textMark('tick', t, first ? x - 6 : x + w + 5, middle(style, 'tick', y, RH), { anchor: first ? 'end' : 'start' })); } else if (w) hidden.push(`${show(exact(v[j]))} (${q.args[0]}, ${columns[j]})`); x += w; });
    marks.push(...centred(style, 'row', names[i], nx, y + RH / 2, { focal }), textMark('heading', sign1(net), c1, middle(style, 'heading', y, RH), { ...end, focal })); if (count) marks.push(textMark('value', show(sum(v)), c2, middle(style, 'value', y, RH), end)); if (focal) { const box = { x: x0 - 3, y: y + 4, w: 100 * K + 5, h: RH - 8 }; marks.push({ t: 'box', role: 'outline', box }); notes.push({ line: q.line, at: box, side: 'under' }); } });
  // The line is only between the bars, so that it is not in a number.
  for (let i = 0; i <= list.length; i++) marks.unshift(path('axis', [[0, i * RH - 5], [0, i * RH + 5]]));
  marks.push(textMark('zone', titles[0], c1, -12, end)); if (count) marks.push(textMark('zone', titles[1], c2, -12, end));
  const legend: LegendEntry[] = columns.map((text, j) => ({ box: 'cell' as const, level: LEVEL[j], text })); if (list.some(q => isFocal(q.q))) legend.push({ box: 'outline', focal: true, text: word(style, 'Most important') });
  marks.push(textMark('legend', word(style, 'In the bars: percentages. Balance: the two on the right minus the two on the left'), nx, H + 12 + style.text.legend.size));
  return { marks, area: { x: nx, y: -Math.ceil(lineHeight(style, 'zone')) - 12, w: Math.max(c2 - nx, Math.ceil(textWidth(style, 'legend', word(style, 'In the bars: percentages. Balance: the two on the right minus the two on the left')))), h: H + Math.ceil(lineHeight(style, 'zone')) + 20 + Math.ceil(lineHeight(style, 'legend')) }, legend, notes, warnings: tooSmall(hidden) };
}
