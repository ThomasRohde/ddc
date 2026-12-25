// The level of each area now, and the level that it must have. The largest gap in a group is first.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, centred, isFocal, items, longest, middle, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { alike, exact, show } from './chart.ts';
import { symbol } from './symbol.ts';
import { word } from '../words.ts';

export const gap = (x: Item) => exact(x.props.target - x.props.now);
export function maturity(m: Model, style: Style): Drawing {
  const levels: string[] = items(m, 'columns')[0].args[0], areas = items(m, 'area'), CW = snap(Math.max(104, longest(style, 'category', levels) + 12), 8), names = new Map(areas.map(a => [a, wrap(style, 'row', a.args[0], 200)])), NW = Math.max(...[...names.values()].map(n => widest(style, 'row', n))) + 20, RH = Math.max(40, Math.ceil(Math.max(...[...names.values()].map(n => n.length)) * lineHeight(style, 'row') + 12));
  const text = alike(areas.flatMap(a => [a.props.now, a.props.target])), X = (v: number) => NW + (v - 0.5) * CW, titles = [word(style, 'Now'), word(style, 'Target'), word(style, 'Gap')], cw = titles.map((t, i) => Math.ceil(Math.max(textWidth(style, 'zone', t), ...areas.map(a => textWidth(style, i === 2 ? 'heading' : 'value', text(i ? a.props.target : a.props.now)))))), c0 = NW + levels.length * CW + 20 + cw[0], c1 = c0 + 18 + cw[1], c2 = c1 + 18 + cw[2], end = { anchor: 'end' as const };
  const heads = levels.map(l => wrap(style, 'category', l, CW - 8)), lh = lineHeight(style, 'category'), top = Math.ceil(Math.max(...heads.map(h => h.length)) * lh + lineHeight(style, 'tick')) + 14, marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], zh = Math.ceil(lineHeight(style, 'zone')); let y = top;
  heads.forEach((h, i) => marks.push(textMark('tick', String(i + 1), X(i + 1), Math.round(style.text.tick.size), { anchor: 'middle' }), ...block(style, 'category', h, X(i + 1), lineHeight(style, 'tick') + 2, { anchor: 'middle' }))); titles.forEach((t, i) => marks.push(textMark('zone', t, [c0, c1, c2][i], top - 10, end)));
  for (const g of items(m, 'group')) { under.push(path('axis', [[0, y], [c2, y]])); marks.push(...block(style, 'zone', [g.args[0]], 0, y + 10)); y += zh + 16;
    for (const a of [...g.children].sort((p, q) => gap(q) - gap(p) || p.line - q.line)) { const { now, target, peers } = a.props as { now: number; target: number; peers?: number }, cy = y + RH / 2, focal = isFocal(a), d = gap(a), far = X(target) - X(now);
      for (let i = 1; i <= levels.length; i++) under.push({ t: 'box', role: 'cell', level: i <= now ? 0.45 : 0, box: { x: NW + (i - 1) * CW + 1, y: y + 1, w: CW - 2, h: RH - 2 } });
      if (far > 24) marks.push({ t: 'line', role: 'flow', arrow: true, focal, points: [{ x: X(now) + 8, y: cy }, { x: X(target) - 9, y: cy }] });
      marks.push({ t: 'circle', role: 'ring', focal, at: { x: X(target), y: cy }, r: d && far > 16 ? 7 : 10 }, { t: 'circle', role: 'dot', focal, at: { x: X(now), y: cy }, r: 6, data: { area: a.args[0], now: String(now), target: String(target) } }); if (peers !== undefined) marks.push(symbol('down', X(peers), y + 6, 5, { role: 'dot' }));
      marks.push(...centred(style, 'row', names.get(a)!, 0, cy, { focal }), textMark('value', text(now), c0, middle(style, 'value', y, RH), end), textMark('value', text(target), c1, middle(style, 'value', y, RH), end), textMark('heading', d ? show(d) : '\u2013', c2, middle(style, 'heading', y, RH), { ...end, focal })); if (focal) notes.push({ line: a.line, at: { x: X(now) - 6, y: cy - 10, w: far + 16, h: 20 }, side: 'under' }); y += RH + 2; } y += 8; }
  const legend: LegendEntry[] = [{ dot: 'dot', text: word(style, 'Now') }, { dot: 'ring', text: word(style, 'Target') }, { box: 'cell', level: 0.45, text: word(style, 'Level reached') }]; if (areas.some(a => 'peers' in a.props)) legend.push({ symbol: 'down', text: word(style, 'Other organisations') }); if (areas.some(isFocal)) legend.push({ dot: 'dot', focal: true, text: word(style, 'Most important') });
  return { marks: [...under, ...marks], area: { x: 0, y: 0, w: c2, h: y - 8 }, legend, notes };
}
