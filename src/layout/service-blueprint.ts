import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, column, fit, heads, isFocal, items, middle, tallest, textMark, type Drawing } from './common.ts';
import { word, type Word } from '../words.ts';

const ROWS = [['evidence', 'Evidence'], ['customer', 'Customer'], ['frontstage', 'Front stage'], ['backstage', 'Backstage'], ['support', 'Support']] as const, GAP = 12;
/** The lines between the rows. The line of visibility is the subject of this diagram. */
const LINES: Record<string, { role: string; text: Word }> = { customer: { role: 'interaction', text: 'Line of interaction' }, frontstage: { role: 'visibility', text: 'Line of visibility' }, backstage: { role: 'internal-interaction', text: 'Line of internal interaction' } };

export function serviceBlueprint(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), rows = ROWS.filter(([k]) => items(m, k).length), cells = items(m, ...ROWS.map(r => r[0])), full = (list: Item[]) => list.map(c => ({ args: [c.args[0], c.args[1]] })), nh = lineHeight(style, 'note');
  // The name of a line has two lines of text.
  const divide = (t: Word) => { const parts = word(style, t).split(' '); return parts.length < 2 ? parts : [parts.slice(0, -1).join(' '), parts.at(-1)!]; }, lineAfter = (kind: string) => kind === 'backstage' && rows.at(-1)![0] === 'backstage' ? undefined : LINES[kind];
  const W = column(style, full(cells), Math.min(200, Math.floor(1000 / stages.length / 8) * 8 - GAP)), x = (i: number) => i * (W + GAP), right = x(stages.length) - GAP, left = -snap(Math.max(...[...rows.map(r => word(style, r[1])), ...rows.flatMap(r => { const l = lineAfter(r[0]); return l ? divide(l.text) : []; })].map(t => textWidth(style, 'zone', t))) + 16);
  // The reason for the focus is in its cell, below the other texts.
  const why = (c: Item) => c.props.why ? wrap(style, 'note', c.props.why, W - 2 * style.node.pad) : [];
  const head = heads(style, stages.map(s => s.args[0]), x, W), marks: Mark[] = stages.map((_, i): Mark => ({ t: 'box', role: 'sink', box: { x: x(i), y: 0, w: W, h: head.h }, data: { stage: `s${i + 1}` } })); marks.push(...head.marks);
  let y = snap(head.h + 16), blank = false;
  for (const [kind, title] of rows) {
    const list = items(m, kind), h = snap(Math.max(tallest(style, W, 52, full(list)), ...list.map(c => fit(style, c.args[0], c.args[1], W).h + why(c).length * nh))), empty = (t: string) => /^(not applicable|n\/a|-|\u2014)$/i.test(t), hidden = kind === 'backstage' || kind === 'support';
    const row: Mark[] = [textMark('zone', word(style, title), left, middle(style, 'zone', y, h))];
    stages.forEach((s, i) => { const own = s.children.filter(c => c.kind === kind && !empty(c.args[0]));
      // A cell with nothing in it has a thin border and a dash.
      if (!own.length) { blank = true; row.push({ t: 'box', role: 'gone', box: { x: x(i), y, w: W, h }, name: ['\u2014'], data: { stage: `s${i + 1}`, name: '\u2014' } }); return; }
      own.forEach(c => { const t = fit(style, c.args[0], c.args[1], W), l = why(c), foot = l.length ? l.length * nh + 4 : undefined; row.push({ t: 'box', role: hidden ? 'leaf' : 'step', focal: isFocal(c), box: { x: x(i), y, w: W, h }, name: t.name, sub: t.sub, foot, data: { stage: `s${i + 1}`, name: c.args[0], ...(isFocal(c) ? { focal: 'true' } : {}) } }, ...l.map((q, j) => textMark('note', q, x(i) + W / 2, Math.round(y + h - foot! - 4 + (j + 0.78) * nh), { anchor: 'middle', in: { role: hidden ? 'leaf' : 'step', focal: true } }))); }); });
    marks.push({ t: 'group', data: { layer: kind }, marks: row }); y += h;
    const line = lineAfter(kind); if (line) { const at = y + 14, clear = line.role === 'visibility';
      marks.push({ t: 'line', role: clear ? 'limit' : 'divider', points: [{ x: -4, y: at }, { x: right, y: at }], data: { role: line.role } }); marks.push(...block(style, 'zone', divide(line.text), left, at - lineHeight(style, 'zone'))); y += 28; } else y += 12;
  }
  return { marks, area: { x: left, y: 0, w: right - left, h: y - 12 }, legend: [{ line: 'limit', bare: true, text: word(style, 'Line of visibility') }, ...(rows.some(([k]) => k === 'backstage' || k === 'support') ? [{ box: 'leaf' as const, text: word(style, 'Hidden from the customer') }] : []), ...(blank ? [{ box: 'gone' as const, text: word(style, 'No action in this stage') }] : [])], notes: cells.map(c => ({ line: c.line })) };
}
