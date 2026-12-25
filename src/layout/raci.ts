import type { Model } from '../language/check.ts';
import { snap, type BoxRole, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, longest, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word, type Word } from '../words.ts';

const KINDS = { responsible: ['R', 'write', 'Responsible: does the work'], accountable: ['A', 'full', 'Accountable: answers for the result'], consulted: ['C', 'read', 'Consulted: gives advice'], informed: ['I', 'none', 'Informed: is told'] } as const satisfies Record<string, [string, BoxRole, Word]>;
type Kind = keyof typeof KINDS;
export function raci(m: Model, style: Style): Drawing {
  const roles = items(m, 'role'), tasks = items(m, 'task'), nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), rh = lineHeight(style, 'row');
  const W = snap(Math.max(96, longest(style, 'name', roles.map(r => r.args[0])) + 12, longest(style, 'sub', roles.map(r => r.args[1])) + 12), 8), right = roles.length * W;
  const names = tasks.map(t => wrap(style, 'row', t.args[0], 240)), left = -snap(Math.max(...names.flat().map(t => textWidth(style, 'row', t))) + 24);
  const titles = roles.map(r => ({ name: wrap(style, 'name', r.args[0], W - 8), sub: r.args[1] ? wrap(style, 'sub', r.args[1], W - 8) : [] })), tall = (t: typeof titles[0]) => t.name.length * nh + t.sub.length * sh, head = Math.max(...titles.map(tall)), top = snap(head + 12);
  const marks: Mark[] = [], notes: Drawing['notes'] = [], line = (y: number, role: 'grid' | 'axis') => marks.push({ t: 'line', role, points: [{ x: left, y }, { x: right, y }] });
  titles.forEach((t, i) => { const x = i * W + W / 2, y = head - tall(t); marks.push(...block(style, 'name', t.name, x, y, { anchor: 'middle' }), ...block(style, 'sub', t.sub, x, y + t.name.length * nh, { anchor: 'middle' })); });

  let y = top; line(y, 'axis');
  tasks.forEach((t, k) => {
    const focal = isFocal(t), h = Math.max(44, snap(names[k].length * rh + 16)); if (k) line(y, 'grid'); if (focal) notes.push({ line: t.line, at: { x: left, y, w: right - left, h }, side: 'right' });
    marks.push(...block(style, 'row', names[k], left, y + (h - names[k].length * rh) / 2, { focal }));
    roles.forEach((r, i) => {
      // A role can do the work and also answer for it. The other pairs are errors, so the first kind gives the look.
      const kinds = (['accountable', 'responsible', 'consulted', 'informed'] as Kind[]).filter(q => t.children.some(c => c.kind === q && c.args[0].includes(r.id))), x = i * W + W / 2; if (!kinds.length) return;
      const role = KINDS[kinds[0]][1], hot = focal && kinds[0] === 'accountable', text = kinds.map(q => KINDS[q][0]).join(' + '), w = snap(Math.max(40, textWidth(style, 'name', text) + 16));
      marks.push({ t: 'box', role, focal: hot, box: { x: x - w / 2, y: y + h / 2 - 14, w, h: 28 } }, textMark('name', text, x, middle(style, 'name', y + h / 2 - 14, 28), { anchor: 'middle', in: { role, focal: hot }, focal: hot }));
    });
    y += h;
  });
  line(y, 'axis');
  const legend: LegendEntry[] = (Object.keys(KINDS) as Kind[]).filter(k => tasks.some(t => t.children.some(c => c.kind === k))).map(k => ({ chip: KINDS[k][0], as: KINDS[k][1], text: word(style, KINDS[k][2]) }));
  if (tasks.some(isFocal)) legend.push({ box: 'full', focal: true, text: word(style, 'Most important task') });
  return { marks, area: { x: left, y: 0, w: right - left, h: y }, legend, notes };
}
