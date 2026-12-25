import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, middle, path, textMark, widest, type Drawing } from './common.ts';
import { word } from '../words.ts';

const IN = 24, SIGN = { new: ['+', 'New'], changed: ['~', 'Changed'], removed: ['\u2212', 'Removed'] } as const;
export function fileTree(m: Model, style: Style): Drawing {
  const all = items(m, 'folder', 'file'), nh = lineHeight(style, 'row'), ch = lineHeight(style, 'legend'), X = (x: Item) => x.depth * IN, kind = (x: Item) => (Object.keys(SIGN) as (keyof typeof SIGN)[]).find(k => x.flags.has(k));
  const names = all.map(x => wrap(style, x.kind === 'folder' ? 'row' : 'body', x.args[0] + (x.kind === 'folder' ? '/' : ''), 300)), wide = Math.max(...all.map((x, i) => X(x) + 22 + widest(style, x.kind === 'folder' ? 'row' : 'body', names[i])));
  const signs = all.some(kind), sign = snap(wide + 28), col = signs ? sign + 24 : snap(wide + 36), notes = all.map(x => x.args[1] ? wrap(style, 'legend', x.args[1], 380) : []), W = notes.some(n => n.length) ? col + Math.max(...notes.map(n => widest(style, 'legend', n))) + 12 : signs ? sign + 16 : snap(wide + 12);
  const h = all.map((_, i) => Math.max(26, snap(Math.max(names[i].length * nh, notes[i].length * ch) + 10))), y = h.map((_, i) => h.slice(0, i).reduce((a, v) => a + v, 0)), first = (i: number) => y[i] + (h[i] - Math.max(names[i].length * nh, notes[i].length * ch)) / 2 + nh / 2;
  const marks: Mark[] = [], under: Mark[] = [], why: Drawing['notes'] = [];
  all.forEach((x, i) => {
    const c = Math.round(first(i)), fx = X(x), focal = isFocal(x), k = kind(x), folder = x.kind === 'folder';
    if (focal) { const box = { x: -8, y: y[i] + 1, w: W + 8, h: h[i] - 2 }; under.push({ t: 'box', role: 'focus', box }); why.push({ line: x.line, at: box, side: 'right' }); }
    marks.push(folder ? { t: 'area', role: 'dot', focal, path: [['M', fx, c - 6], ['L', fx + 5, c - 6], ['L', fx + 7, c - 4], ['L', fx + 14, c - 4], ['L', fx + 14, c + 5], ['L', fx, c + 5], ['Z']] } : { t: 'area', role: 'component', focal, path: [['M', fx + 2, c - 7], ['L', fx + 8, c - 7], ['L', fx + 12, c - 3], ['L', fx + 12, c + 6], ['L', fx + 2, c + 6], ['Z']] });
    marks.push(...block(style, folder ? 'row' : 'body', names[i], fx + 22, c - nh / 2, { focal })); if (k) marks.push(textMark('value', SIGN[k][0], sign, middle(style, 'value', c - 8, 16), { anchor: 'middle', focal })); marks.push(...block(style, 'legend', notes[i], col, c - ch / 2));
    if (x.children.length) { const at = (q: Item) => Math.round(first(all.indexOf(q))), v = fx + 7; under.push(path('branch', [[v, c + 8], [v, at(x.children.at(-1)!)]])); for (const q of x.children) under.push(path('branch', [[v, at(q)], [fx + IN - (q.kind === 'folder' ? 3 : 1), at(q)]])); }
  });
  return { marks: [...under, ...marks], area: { x: -8, y: 0, w: W + 8, h: y.at(-1)! + h.at(-1)! }, legend: [...(Object.keys(SIGN) as (keyof typeof SIGN)[]).filter(k => all.some(x => x.flags.has(k))).map(k => ({ chip: SIGN[k][0], text: word(style, SIGN[k][1]) })), ...(all.some(isFocal) ? [{ box: 'focus' as const, focal: true, text: word(style, 'Most important') }] : [])], notes: why };
}
