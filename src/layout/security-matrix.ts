import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, column, fit, isFocal, items, longest, middle, tallest, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const LEVELS = { full: { role: 'full', text: 'Full' }, rw: { role: 'write', text: 'Read, write' }, read: { role: 'read', text: 'Read' }, none: { role: 'none', text: 'None' } } as const, GAP = 6;
type Level = keyof typeof LEVELS;
export function securityMatrix(m: Model, style: Style): Drawing {
  const roles = items(m, 'role'), parts = items(m, 'component'), cells = items(m, 'access'), said = (c: typeof cells[0]): string => c.args[2] ?? level(c);
  const level = (c: typeof cells[0]) => word(style, LEVELS[c.args[1] as Level].text), texts = cells.map(c => ({ args: [said(c), isFocal(c) && c.args[2] ? level(c) : null] })), W = Math.max(column(style, texts, Math.max(112, Math.min(152, Math.floor(760 / roles.length / 8) * 8))), snap(longest(style, 'name', roles.map(r => r.args[0])) + 8, 8), snap(longest(style, 'sub', roles.map(r => r.args[1])) + 8, 8)), x = (i: number) => i * (W + GAP), right = x(roles.length) - GAP;
  const hint = Math.max(0, ...parts.map(p => p.args[1] ? textWidth(style, 'sub', p.args[1]) + 24 : 0)), names = parts.map(p => wrap(style, 'name', p.args[0], 200)), left = -snap(Math.max(120, Math.max(...names.flat().map(t => textWidth(style, 'name', t))) + hint) + 20);
  const nh = lineHeight(style, 'name'), marks: Mark[] = [];
  const titles = roles.map(r => ({ name: wrap(style, 'name', r.args[0], W), sub: r.args[1] ? wrap(style, 'sub', r.args[1], W) : [] })), tall = (t: typeof titles[0]) => t.name.length * nh + (t.sub.length ? 2 + t.sub.length * lineHeight(style, 'sub') : 0), head = Math.max(...titles.map(tall)), top = snap(head + 14);
  titles.forEach((t, i) => { const y = head - tall(t); marks.push(...block(style, 'name', t.name, x(i) + W / 2, y, { anchor: 'middle' }), ...block(style, 'sub', t.sub, x(i) + W / 2, y + t.name.length * nh + 2, { anchor: 'middle' })); });
  let next = top;
  parts.forEach((p, k) => {
    const y = next, H = Math.max(tallest(style, W, 40, p.children.map(c => texts[cells.indexOf(c)])), snap(names[k].length * nh + 12)); next = y + H + GAP; marks.push(...block(style, 'name', names[k], left, y + (H - names[k].length * nh) / 2)); if (p.args[1]) marks.push(textMark('sub', p.args[1], -16, middle(style, 'sub', y, H), { anchor: 'end' }));
    if (k) marks.push({ t: 'line', role: 'rule', points: [{ x: left, y: y - GAP / 2 }, { x: -12, y: y - GAP / 2 }] });
    // The colour of the important cell does not show its level, so the level is below its own word.
    for (const c of p.children) marks.push({ t: 'box', role: LEVELS[c.args[1] as Level].role, focal: isFocal(c), box: { x: x(roles.findIndex(r => r.id === c.args[0])), y, w: W, h: H }, name: fit(style, said(c), null, W).name, sub: isFocal(c) && c.args[2] ? [level(c)] : [] });
  });
  // A cell with its own word does not name its level, so the legend does.
  const legend: LegendEntry[] = cells.some(c => c.args[2]) ? (Object.keys(LEVELS) as Level[]).filter(l => cells.some(c => c.args[1] === l)).map(l => ({ box: LEVELS[l].role, text: word(style, LEVELS[l].text) })) : [];
  return { marks, area: { x: left, y: 0, w: right - left, h: next - GAP }, legend };
}
