// One row for each measure: its trend, its value now, the change and the target.
import type { Item, Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, middle, path, textMark, widest, type Drawing } from './common.ts';
import { alike, exact, through } from './chart.ts';
import { word } from '../words.ts';

const SW = 152, GAP = 28;
export const reached = (x: Item) => { const now = (x.args[2] as number[]).at(-1)!; return x.flags.has('less') ? now <= x.props.target : now >= x.props.target; };
export function scorecard(m: Model, style: Style): Drawing {
  const columns: string[] = items(m, 'columns')[0].args[0], measures = items(m, 'measure'), rh = lineHeight(style, 'row'), sh = lineHeight(style, 'sub'), say = (x: Item) => x.args[1] + (x.flags.has('less') ? `, ${word(style, 'less is better')}` : '');
  const names = new Map(measures.map(x => [x, { name: wrap(style, 'row', x.args[0], 220), sub: wrap(style, 'sub', say(x), 220) }])), NW = Math.max(...[...names.values()].flatMap(n => [widest(style, 'row', n.name), widest(style, 'sub', n.sub)])), RH = Math.max(44, ...[...names.values()].map(n => Math.ceil(n.name.length * rh + n.sub.length * sh + 14)));
  const rows = measures.map(x => { const v: number[] = x.args[2], t = alike([...v, x.props.target]), now = v.at(-1)!, d = exact(now - v.at(-2)!), better = d === 0 ? 0 : d < 0 === x.flags.has('less') ? 1 : -1; return { x, v, t, now, d, move: d ? `${d > 0 ? '\u25b2' : '\u25bc'} ${t(Math.abs(d))}` : '0', word: word(style, better > 0 ? 'better' : better < 0 ? 'worse' : 'no change'), good: reached(x) }; }), of = new Map(rows.map(r => [r.x, r]));
  const titles = [columns.at(-1)!, word(style, 'Change since {name}', columns.at(-2)!), word(style, 'Target')], wide = (i: number, texts: number[]) => Math.ceil(Math.max(textWidth(style, 'zone', titles[i]), ...texts)), SX = NW + GAP, c1 = SX + SW + GAP + wide(0, rows.map(r => textWidth(style, 'heading', r.t(r.now)))), c2 = c1 + GAP + wide(1, rows.flatMap(r => [textWidth(style, 'value', r.move), textWidth(style, 'legend', r.word)])), c3 = c2 + GAP + wide(2, rows.map(r => textWidth(style, 'value', r.t(r.x.props.target)))), cs = c3 + 36, W = cs + 12;
  const marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], zh = lineHeight(style, 'zone'), top = Math.ceil(zh) + 10, end = { anchor: 'end' as const }; let y = top;
  const period = wrap(style, 'zone', `${columns[0]} \u2013 ${columns.at(-1)}`, SW + GAP - 8)[0]; marks.push(textMark('zone', period, SX, Math.round(zh * 0.8)), ...titles.map((t, i) => textMark('zone', t, [c1, c2, c3][i], Math.round(zh * 0.8), end))); under.push(path('axis', [[0, top], [W, top]]));
  for (const g of items(m, 'group')) {
    marks.push(...block(style, 'zone', [g.args[0]], 0, y + 12)); y += Math.ceil(zh) + 16;
    for (const x of g.children) { const r = of.get(x)!, n = names.get(x)!, focal = isFocal(x), cy = y + RH / 2, target = x.props.target, lo = Math.min(...r.v, target), hi = Math.max(...r.v, target), X = (i: number) => SX + i / (r.v.length - 1) * SW, Y = (v: number) => hi === lo ? cy : y + RH - 11 - (v - lo) / (hi - lo) * (RH - 22), ty = cy - (n.name.length * rh + n.sub.length * sh) / 2;
      if (focal) { const box = { x: -10, y: y + 2, w: W + 20, h: RH - 4 }; under.push({ t: 'box', role: 'focus', box }); notes.push({ line: x.line, at: box }); }
      marks.push(...block(style, 'row', n.name, 0, ty, { focal }), ...block(style, 'sub', n.sub, 0, ty + n.name.length * rh), path('trace', [[SX, Y(target)], [SX + SW, Y(target)]]), { t: 'area', role: 'curve', focal, path: through(r.v.map((v, i) => [X(i), Y(v)])), data: { measure: x.args[0], values: r.v.join(',') } }, { t: 'circle', role: 'dot', focal, at: { x: SX + SW, y: Y(r.now) }, r: 3.5 });
      marks.push(textMark('heading', r.t(r.now), c1, middle(style, 'heading', y, RH), { ...end, focal }), textMark('value', r.move, c2, Math.round(cy - 3), end), textMark('legend', r.word, c2, Math.round(cy + style.text.legend.size + 1), end), textMark('value', r.t(target), c3, middle(style, 'value', y, RH), end), { t: 'circle', role: r.good ? 'dot' : 'ring', at: { x: cs, y: cy }, r: 7, data: { target: r.good ? 'reached' : 'missed' } });
      under.push(path('rule', [[0, y + RH], [W, y + RH]])); y += RH; } }
  return { marks: [...under, ...marks], area: { x: -10, y: 0, w: W + 20, h: y + 4 }, notes, legend: [{ dot: 'dot', text: word(style, 'Target reached: {part} of {whole}', rows.filter(r => r.good).length, rows.length) }, { dot: 'ring', text: word(style, 'Target not reached') }, { line: 'trace', bare: true, text: word(style, 'Target') }, ...(measures.some(isFocal) ? [{ box: 'outline' as const, focal: true, text: word(style, 'Most important') }] : [])] };
}
