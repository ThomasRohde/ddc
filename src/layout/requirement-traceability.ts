import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, type Style } from '../style.ts';
import { block, column, fit, isFocal, items, tallest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const GAP = 44, ALL = ['Source', 'Requirement', 'Satisfied by', 'Verified by'] as const;
export function requirementTraceability(m: Model, style: Style): Drawing {
  // If no requirement has a source, there is no column for it.
  const skip = items(m, 'requirement').some(r => r.props.source) ? 0 : 1, TITLES = ALL.slice(skip).map(t => word(style, t));
  type Cell = { args: [string, string | null]; item?: Item };
  const rows = items(m, 'requirement').map(r => { const part = (kind: string): Cell | null => { const c = r.children.find(c => c.kind === kind); return c ? { args: [c.args[1], c.args[0]] } : null; };
    return [r.props.source ? { args: [r.props.source, r.props.citation ?? null] } : null, { args: [r.args[1], r.args[0]], item: r }, part('satisfied'), part('verified')].slice(skip) as (Cell | null)[]; });
  const cells = rows.map(r => r.map((c, i) => c ?? { args: [[word(style, 'No source'), '', word(style, 'No design'), word(style, 'No test')][i + skip], word(style, 'gap')] as [string, string] })), W = TITLES.map((_, i) => column(style, cells.map(r => r[i]), i + skip === 1 ? 248 : skip ? 224 : 184)), x = (i: number) => W.slice(0, i).reduce((a, w) => a + w + GAP, 0);
  const head = snap(lineHeight(style, 'lane') + 14), marks: Mark[] = TITLES.flatMap((t, i) => block(style, 'lane', [t], x(i), 0)); let y = head;
  marks.push({ t: 'line', role: 'rule', points: [{ x: 0, y: head - 8 }, { x: x(TITLES.length) - GAP, y: head - 8 }] }); y += 8;
  // If a requirement has the focus, the gaps do not have its colour too.
  const boxes: Mark[] = [], gap = items(m, 'requirement').some(isFocal) ? { role: 'leaf' as const, optional: true } : { role: 'problem' as const };
  rows.forEach((r, k) => {
    const h = Math.max(...cells[k].map((c, i) => tallest(style, W[i], 60, [c]))), mid = y + h / 2;
    r.forEach((c, i) => { const t = fit(style, cells[k][i].args[0], cells[k][i].args[1], W[i]);
      boxes.push({ t: 'box', ...(!c ? i + skip ? gap : { role: 'gone' as const } : { role: i + skip === 0 ? 'leaf' as const : 'step' as const }), focal: !!c?.item && isFocal(c.item), box: { x: x(i), y, w: W[i], h }, name: t.name, sub: t.sub, align: 'start' });
      if (i) marks.push({ t: 'line', role: c && r[i - 1] ? 'flow' : 'divider', arrow: !!(c && r[i - 1]), points: [{ x: x(i) - GAP, y: mid }, { x: x(i), y: mid }] }); });
    y += h + 16;
  });
  const legend: LegendEntry[] = rows.some(r => r.slice(1).includes(null)) ? [{ ...('optional' in gap ? { box: gap.role, optional: true } : { box: gap.role }), text: word(style, 'Gap: the link is missing') }] : [];
  return { marks: [...marks, ...boxes], area: { x: 0, y: 0, w: x(TITLES.length) - GAP, h: y - 16 }, legend };
}
