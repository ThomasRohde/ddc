import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, type Style } from '../style.ts';
import { block, column, fit, isFocal, items, tallest, type Drawing, type LegendEntry } from './common.ts';

const GAP = 44, TITLES = ['Source', 'Requirement', 'Satisfied by', 'Verified by'];
export function requirementTraceability(m: Model, style: Style): Drawing {
  type Cell = { args: [string, string | null]; item?: Item };
  const rows = items(m, 'requirement').map(r => { const part = (kind: string): Cell | null => { const c = r.children.find(c => c.kind === kind); return c ? { args: [c.args[1], c.args[0]] } : null; };
    return [{ args: [r.props.source, r.props.citation ?? null] }, { args: [r.args[1], r.args[0]], item: r }, part('satisfied'), part('verified')] as (Cell | null)[]; });
  const cells = rows.map(r => r.map((c, i) => c ?? { args: [i === 2 ? 'No design' : 'No test', 'gap'] as [string, string] })), W = TITLES.map((_, i) => column(style, cells.map(r => r[i]), i === 1 ? 232 : 184)), x = (i: number) => W.slice(0, i).reduce((a, w) => a + w + GAP, 0);
  const head = snap(lineHeight(style, 'lane') + 14), marks: Mark[] = TITLES.flatMap((t, i) => block(style, 'lane', [t], x(i), 0)); let y = head;
  marks.push({ t: 'line', role: 'rule', points: [{ x: 0, y: head - 8 }, { x: x(4) - GAP, y: head - 8 }] }); y += 8;
  const boxes: Mark[] = [];
  rows.forEach((r, k) => {
    const h = Math.max(...cells[k].map((c, i) => tallest(style, W[i], 60, [c]))), mid = y + h / 2;
    r.forEach((c, i) => { const t = fit(style, cells[k][i].args[0], cells[k][i].args[1], W[i]);
      boxes.push({ t: 'box', role: !c ? 'security' : i === 0 ? 'leaf' : 'step', focal: !!c?.item && isFocal(c.item), box: { x: x(i), y, w: W[i], h }, name: t.name, sub: t.sub, align: 'start' });
      if (i) marks.push({ t: 'line', role: c && r[i - 1] ? 'flow' : 'divider', arrow: !!(c && r[i - 1]), points: [{ x: x(i) - GAP, y: mid }, { x: x(i), y: mid }] }); });
    y += h + 16;
  });
  const legend: LegendEntry[] = rows.some(r => r.includes(null)) ? [{ box: 'security', text: 'Gap: the link is missing' }] : [];
  return { marks: [...marks, ...boxes], area: { x: 0, y: 0, w: x(4) - GAP, h: y - 16 }, legend };
}
