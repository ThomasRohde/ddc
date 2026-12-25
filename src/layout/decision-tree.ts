// The program calculates the expected value of each option, minus its cost, and marks the best one.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { exact, show, sum } from './chart.ts';
import { block, items, middle, textMark, type Drawing } from './common.ts';
import { word } from '../words.ts';

export const expected = (o: Item) => exact(sum(o.children.map(c => c.props.p * c.props.value)) - (o.props.cost ?? 0));
const R = 13, TURN = 32, PAD = 14;
export function decisionTree(m: Model, style: Style): Drawing {
  const unit = items(m, 'unit')[0].args[0], root = items(m, 'decision')[0], options = root.children, values = options.map(expected), max = Math.max(...values), best = (i: number) => values[i] === max;
  const nh = lineHeight(style, 'row'), sh = lineHeight(style, 'sub'), ph = lineHeight(style, 'pointName'), chance = (p: number) => `${exact(p * 100)}%`;
  const names = options.map(o => wrap(style, 'row', o.args[0], 180)), costs = options.map(o => o.props.cost ? word(style, 'Cost {amount}', show(o.props.cost)) : null), outs = options.map(o => o.children.map(c => wrap(style, 'pointName', c.args[0], 180)));
  const wide = (list: number[]) => snap(Math.max(...list)), X1 = R + TURN + PAD + wide([...names.flat().map(t => textWidth(style, 'row', t)), ...costs.map(t => t ? textWidth(style, 'sub', t) : 0)]) + PAD + R;
  const pills = values.map(v => snap(textWidth(style, 'value', show(v)) + 16)), start = Math.max(R, ...pills.map(w => w / 2)), X2 = X1 + start + TURN + PAD + wide([...outs.flat(2).map(t => textWidth(style, 'pointName', t)), ...options.flatMap(o => o.children.map(c => textWidth(style, 'sub', chance(c.props.p))))]) + PAD;

  const marks: Mark[] = [], late: Mark[] = [], ys: number[][] = []; let y = 0;
  outs.forEach((list, i) => { const rows = list.map(t => Math.max(40, snap(t.length * ph + sh + 12))), need = Math.max(rows.reduce((a, h) => a + h, 0), 2 * Math.max(names[i].length * nh + 10, R + 32)); y += (need - rows.reduce((a, h) => a + h, 0)) / 2; ys.push(rows.map(h => { const c = y + h - sh - 6; y += h; return c; })); y += (need - rows.reduce((a, h) => a + h, 0)) / 2 + 16; });
  const mid = ys.map(l => (l[0] + l.at(-1)!) / 2), c = (mid[0] + mid.at(-1)!) / 2, bottom = y - 16;
  const link = (x1: number, y1: number, x2: number, y2: number, turn: number, focal: boolean): Mark => ({ t: 'line', role: 'flow', focal, points: Math.abs(y1 - y2) < 0.5 ? [{ x: x1, y: y1 }, { x: x2, y: y1 }] : [{ x: x1, y: y1 }, { x: turn, y: y1 }, { x: turn, y: y2 }, { x: x2, y: y2 }] });
  // The line to the best option is on top of the others.
  options.map((_, i) => i).sort((a, b) => +best(a) - +best(b)).forEach(i => marks.push(link(R, c, X1 - R, mid[i], R + TURN / 2, best(i))));
  options.forEach((o, i) => {
    const focal = best(i), x = R + TURN / 2 + PAD, t = show(values[i]);
    late.push(...block(style, 'row', names[i], x, mid[i] - 5 - names[i].length * nh, { focal })); if (costs[i]) late.push(...block(style, 'sub', [costs[i]!], x, mid[i] + 6));
    o.children.forEach((q, j) => { const v = ys[i][j], from = X1 + start + TURN / 2, text = outs[i][j]; marks.push(link(X1 + R, mid[i], X2, v, from, false));
      late.push(...block(style, 'pointName', text, from + PAD, v - 4 - text.length * ph), ...block(style, 'sub', [chance(q.props.p)], from + PAD, v + 4), { t: 'area', role: 'solid', path: [['M', X2, v], ['L', X2 + 15, v - 8], ['L', X2 + 15, v + 8], ['Z']] }, textMark('value', show(q.props.value), X2 + 24, middle(style, 'value', v - 8, 16))); });
    const h = 22, box = { x: X1 - pills[i] / 2, y: mid[i] + R + 5, w: pills[i], h };
    late.push({ t: 'circle', role: 'ring', at: { x: X1, y: mid[i] }, r: R, focal }, { t: 'box', role: 'tag', box, focal }, textMark('value', t, X1, middle(style, 'value', box.y, h), { anchor: 'middle', focal, in: { role: 'tag', focal } }));
  });
  const q = wrap(style, 'name', root.args[0], 140), qh = lineHeight(style, 'name'), left = Math.max(...q.map(t => textWidth(style, 'name', t))) + R + 12;
  late.push({ t: 'box', role: 'service', box: { x: -R, y: c - R, w: 2 * R, h: 2 * R } }, ...block(style, 'name', q, -R - 12, c - q.length * qh / 2, { anchor: 'end' }));
  const top = Math.min(0, mid[0] - 8 - names[0].length * nh, c - q.length * qh / 2), foot = Math.max(bottom, mid.at(-1)! + R + 28), head = top - 8; late.push(textMark('zone', unit, X2 + 24, head));
  const right = X2 + 24 + Math.max(textWidth(style, 'zone', unit), ...options.flatMap(o => o.children.map(c => textWidth(style, 'value', show(c.props.value)))));
  return { marks: [...marks, ...late], area: { x: -left, y: head - 10, w: left + right, h: foot - head + 10 }, legend: [{ box: 'service', text: word(style, 'Decision') }, { dot: 'ring', text: word(style, costs.some(Boolean) ? 'Chance, with the expected value after the cost' : 'Chance, with the expected value') }, { symbol: 'left', open: true, text: word(style, 'Result') }, { box: 'tag', focal: true, text: values.filter(v => v === max).length > 1 ? word(style, 'Best values') : word(style, 'Best value') }] };
}
