import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { alike, exact, names, textLines, valueMark } from './chart.ts';
import { niceStep } from './waterfall.ts';
import { isFocal, items, middle, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

export function tornado(m: Model, style: Style): Drawing {
  const base: number = items(m, 'base')[0].args[0], unit = items(m, 'unit')[0].args[0] as string, wide = (f: { props: Record<string, any> }) => exact(f.props.high - f.props.low), factors = [...items(m, 'factor')].sort((a, b) => wide(b) - wide(a) || a.line - b.line);
  const all = factors.flatMap(f => [f.props.low, f.props.high] as number[]), text = alike([...all, base]), step = niceStep(Math.max(...all) - Math.min(...all)), lo = exact(Math.floor(Math.min(...all) / step + 1e-9) * step), hi = exact(Math.ceil(Math.max(...all) / step - 1e-9) * step), W = 600, X = (v: number) => Math.round((v - lo) / (hi - lo) * W);
  const name = names(style, factors.map(f => f.args[0]), 200), BAR = 24, ROW = Math.max(44, snap(name.height + 16)), H = factors.length * ROW, marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = []; let from = 0, to = W;
  for (let k = 0; lo + k * step <= hi + step / 2; k++) { const v = exact(lo + k * step); under.push(path('grid', [[X(v), 0], [X(v), H]]), textMark('tick', text(v), X(v), H + 8 + Math.round(style.text.tick.size), { anchor: 'middle' })); }
  factors.forEach((f, i) => {
    const y = i * ROW + (ROW - BAR) / 2, focal = isFocal(f), ends = [['low', 'from', 'decrease'], ['high', 'to', 'increase']] as const;
    for (const [k, cause, role] of ends) { const v: number = f.props[k], left = k === 'low', a = Math.min(X(v), X(base)), b = Math.max(X(v), X(base)), t = f.props[cause] as string | undefined, tw = t ? textWidth(style, 'sub', t) : 0, fits = b - a >= tw + 16, value = text(v), vw = textWidth(style, 'value', value); if (b > a) marks.push({ t: 'box', role, focal, box: { x: a, y, w: b - a, h: BAR } });
      const edge = left ? a - 8 : b + 8, base2 = middle(style, 'value', y, BAR); marks.push(valueMark(style, value, edge, base2, { anchor: left ? 'end' : 'start', focal })); let reach = vw;
      if (t && fits) marks.push(textMark('sub', t, left ? a + 8 : b - 8, middle(style, 'sub', y, BAR), { anchor: left ? 'start' : 'end', in: { role, focal } })); else if (t) { marks.push(textMark('sub', t, left ? edge - vw - 8 : edge + vw + 8, middle(style, 'sub', y, BAR), { anchor: left ? 'end' : 'start' })); reach += 8 + tw; }
      if (left) from = Math.min(from, edge - reach); else to = Math.max(to, edge + reach); }
    if (focal) notes.push({ line: f.line, at: { x: X(f.props.low), y, w: X(f.props.high) - X(f.props.low), h: BAR }, side: 'under' });
  });
  const left = from - 24 - name.width; factors.forEach((f, i) => marks.push(...textLines(style, name.lines[i], left, i * ROW + ROW / 2, { focal: isFocal(f) })));
  const bh = lineHeight(style, 'value'), head = bh + 12, say = `${word(style, 'Base')} ${text(base)}`, below = Math.round(H + 8 + style.text.tick.size + lineHeight(style, 'zone') + 8); marks.push(path('axis', [[0, H], [W, H]]), path('limit', [[X(base), -4], [X(base), H]]), textMark('value', say, X(base), -10, { anchor: 'middle' }), textMark('zone', unit, W, below, { anchor: 'end' }));
  const legend: LegendEntry[] = [{ box: 'decrease', text: word(style, 'Lowest result') }, { box: 'increase', text: word(style, 'Highest result') }]; if (factors.some(isFocal)) legend.push({ draw: (x, y) => (['decrease', 'increase'] as const).map((role, i): Mark => ({ t: 'box', role, focal: true, box: { x: x - 12 + 12 * i, y: y - 6, w: 12, h: 12 } })), focal: true, text: word(style, 'Most important factor') });
  if (factors.some(f => f.props.from ?? f.props.to)) legend.push({ plain: true, text: word(style, 'In the bars: the change of the factor') });
  return { marks: [...under, ...marks], area: { x: left, y: -head, w: to - left, h: below + 4 + head }, legend, notes };
}
