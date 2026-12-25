import type { Item, Model } from '../language/check.ts';
import { snap, type BoxMark, type Mark } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { column, fit, items, middle, tallest, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const PAD = 12, GAP = 16;
const STATES = { blocked: { role: 'problem', text: 'Blocked' }, waiting: { role: 'step', optional: true, text: 'Waiting' }, done: { role: 'leaf', text: 'Done' } } as const;

export function kanban(m: Model, style: Style): Drawing {
  const columns = items(m, 'column'), cards = items(m, 'card'), chipW = (t: string) => snap(textWidth(style, 'sub', t) + 12), state = (c: Item) => (Object.keys(STATES) as (keyof typeof STATES)[]).find(k => c.flags.has(k));
  const count = (c: Item): number => c.children.reduce((a, x) => a + (x.kind === 'more' ? x.args[0] : 1), 0), chips = columns.map(c => 'limit' in c.props ? word(style, '{number} / max {limit}', count(c), c.props.limit) : `${count(c)}`);
  const W = Math.max(column(style, cards, Math.min(232, Math.floor((1040 - GAP * (columns.length - 1)) / columns.length / 8) * 8 - 2 * PAD)), ...columns.map((c, i) => snap(textWidth(style, 'name', c.args[0]) + chipW(chips[i]) + 16, 8)));
  const H = tallest(style, W, 56, cards), HEAD = snap(lineHeight(style, 'name') + 28), more = snap(lineHeight(style, 'sub') + 12), size = (c: Item) => c.children.reduce((a, x) => a + (x.kind === 'more' ? more : H) + PAD, 0);
  const high = HEAD + PAD + Math.max(H + PAD, ...columns.map(size)), marks: Mark[] = [];
  columns.forEach((c, i) => {
    const x = i * (W + 2 * PAD + GAP), left = x + PAD, over = 'limit' in c.props && count(c) > c.props.limit, cw = chipW(chips[i]), ch = snap(style.text.sub.size + 7), top = (HEAD - ch) / 2; let y = HEAD + PAD;
    marks.push({ t: 'box', role: 'phase', box: { x, y: 0, w: W + 2 * PAD, h: high } }, textMark('name', c.args[0], left, middle(style, 'name', 0, HEAD)),
      { t: 'box', role: 'chip', focal: over, box: { x: left + W - cw, y: top, w: cw, h: ch } }, textMark('sub', chips[i], left + W - cw / 2, middle(style, 'sub', top, ch), { anchor: 'middle', focal: over, in: over ? { role: 'chip', focal: true } : undefined }), { t: 'line', role: 'rule', points: [{ x, y: HEAD }, { x: x + W + 2 * PAD, y: HEAD }] });
    for (const k of c.children) {
      if (k.kind === 'more') { marks.push(textMark('sub', word(style, '+ {number} more', k.args[0]), left + style.node.pad, middle(style, 'sub', y, more))); y += more + PAD; continue; }
      const s = state(k), look = s ? STATES[s] : { role: 'step' as const }, t = fit(style, k.args[0], k.args[1], W);
      marks.push({ t: 'box', role: look.role, optional: 'optional' in look, box: { x: left, y, w: W, h: H }, name: t.name, sub: t.sub, align: 'start' } satisfies BoxMark); y += H + PAD;
    }
  });
  const legend: LegendEntry[] = (Object.keys(STATES) as (keyof typeof STATES)[]).filter(k => cards.some(c => c.flags.has(k))).map(k => ({ box: STATES[k].role, optional: 'optional' in STATES[k], text: word(style, STATES[k].text) }));
  if (columns.some(c => 'limit' in c.props && count(c) > c.props.limit)) legend.push({ box: 'chip', focal: true, text: word(style, 'More cards than the limit') });
  return { marks, area: { x: 0, y: 0, w: columns.length * (W + 2 * PAD + GAP) - GAP, h: high }, legend };
}
