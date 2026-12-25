// The table of "Cooking for Engineers": the items are rows, and each step covers the rows that it uses. The program finds the order of the rows and the shortest time.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { exact, show, sum } from './chart.ts';
import { block, centred, isFocal, items, longest, middle, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const G = 3;
export function recipe(m: Model, style: Style): Drawing {
  const list = items(m, 'item'), steps = items(m, 'step'), by = new Map([...list, ...steps].map(x => [x.id!, x])), parts = (s: Item) => (s.args[1] as string[]).map(id => by.get(id)!), user = new Map<Item, Item>(); for (const s of steps) for (const p of parts(s)) user.set(p, s);
  const end = steps.find(s => !user.has(s))!, col = new Map<Item, number>(), rows = new Map<Item, [number, number]>(), ready = new Map<Item, number>(), timed = 'minutes' in end.props; let n = 0;
  const go = (x: Item): void => { const from = n, p = x.kind === 'item' ? [] : parts(x); if (x.kind === 'item') n++; p.forEach(go); col.set(x, x.kind === 'item' ? 0 : Math.max(...p.map(q => col.get(q)!)) + 1); ready.set(x, x.kind === 'item' ? 0 : exact(Math.max(...p.map(q => ready.get(q)!)) + (x.props.minutes ?? 0))); rows.set(x, [from, n]); }; go(end);
  const last = col.get(end)!, CW = snap(Math.max(last > 8 ? 88 : 100, longest(style, 'category', steps.map(s => s.args[0])) + 18)), ch = lineHeight(style, 'category'), sh = lineHeight(style, 'sub'), rh = lineHeight(style, 'row'), time = (v: number) => word(style, '{number} min', show(v));
  const names = list.map(x => wrap(style, 'row', x.args[0], 200)), amount = list.map(x => x.args[1] ? wrap(style, 'sub', x.args[1], 130) : []), C0 = snap(Math.max(...names.map(t => widest(style, 'row', t))) + Math.max(...amount.map(t => widest(style, 'sub', t))) + 48), X = (c: number) => c ? C0 + (c - 1) * CW : 0;
  // A step needs space for its text, so its rows become higher if they are too low.
  const h = Array<number>(n).fill(0); list.forEach((x, i) => { h[rows.get(x)![0]] = Math.max(36, snap(Math.max(names[i].length * rh, amount[i].length * sh) + 16)); });
  const wide = (s: Item) => X(user.has(s) ? col.get(user.get(s)!)! : last + 1) - X(col.get(s)!) - G, text = new Map(steps.map(s => [s, wrap(style, 'category', s.args[0], wide(s) - 16)]));
  for (const s of [...steps].sort((a, b) => rows.get(a)![1] - rows.get(a)![0] - rows.get(b)![1] + rows.get(b)![0])) { const [a, b] = rows.get(s)!, need = text.get(s)!.length * ch + (timed ? sh + 4 : 0) + 14 + G, got = h.slice(a, b).reduce((p, q) => p + q, 0); if (got < need) for (let i = a; i < b; i++) h[i] = snap(h[i] + (need - got) / (b - a)); }
  const marks: Mark[] = [], notes: Drawing['notes'] = [], W = X(last + 1) - G, first = items(m, 'before'); let y = 0;
  for (const b of first) { const t = wrap(style, 'body', b.args[0], W - 28), bh = snap(t.length * lineHeight(style, 'body') + 16); marks.push({ t: 'box', role: 'header', box: { x: 0, y, w: W, h: bh } }, ...centred(style, 'body', t, 14, y + bh / 2)); y += bh + G; } if (first.length) y += 5;
  const top = h.map((_, i) => y + h.slice(0, i).reduce((a, v) => a + v, 0)), box = (x: Item) => { const [a, b] = rows.get(x)!, x0 = X(col.get(x)!), x1 = X(user.has(x) ? col.get(user.get(x)!)! : last + 1) - G; return { x: x0, y: top[a], w: x1 - x0, h: top[b - 1] + h[b - 1] - top[a] - G }; };
  list.forEach((x, i) => { const b = box(x); marks.push({ t: 'box', role: 'tag', box: b }, ...centred(style, 'row', names[i], 14, b.y + b.h / 2), ...centred(style, 'sub', amount[i], C0 - G - 14, b.y + b.h / 2, { anchor: 'end' })); });
  for (const s of steps) { const b = box(s), focal = isFocal(s), on = { anchor: 'middle' as const, in: { role: 'cell' as const, focal } }, t = text.get(s)!, cx = b.x + b.w / 2, ty = b.y + (b.h - t.length * ch - (timed ? sh + 4 : 0)) / 2; if (focal) notes.push({ line: s.line, at: b, side: 'under' }); marks.push({ t: 'box', role: 'cell', box: b, focal }, ...block(style, 'category', t, cx, ty, on)); if (timed) marks.push(...block(style, 'sub', [time(s.props.minutes)], cx, ty + t.length * ch + 4, on)); }
  y = top[n - 1] + h[n - 1] - G; let right = W, down = y;
  const clock = (v: number) => v < 60 ? time(v) : v % 60 ? word(style, '{hours} h {number} min', Math.floor(v / 60), show(exact(v % 60))) : word(style, '{hours} h', v / 60), say: [string, string][] = items(m, 'serves').map(x => [word(style, 'Serves'), show(x.args[0])]);
  if (timed) say.push([word(style, 'Shortest time'), clock(ready.get(end)!)], [word(style, 'One step at a time'), clock(sum(steps.map(s => s.props.minutes)))]);
  if (say.length) { y += 24; const zh = lineHeight(style, 'zone'), cw = Math.max(W / 3, ...say.map(([a, b]) => Math.max(textWidth(style, 'zone', a), textWidth(style, 'heading', b)) + 24)); marks.push(path('rule', [[0, y], [W, y]])); say.forEach(([a, b], i) => marks.push(textMark('zone', a, i * cw, Math.round(y + 12 + zh * 0.8)), textMark('heading', b, i * cw, middle(style, 'heading', y + 14 + zh, lineHeight(style, 'heading'))))); right = Math.max(W, (say.length - 1) * cw + textWidth(style, 'heading', say.at(-1)![1])); down = y + 18 + zh + lineHeight(style, 'heading'); }
  const legend: LegendEntry[] = [{ box: 'tag', text: word(style, 'What you need') }, { box: 'cell', text: word(style, 'Step: do this with all that is on its left') }]; if (steps.some(isFocal)) legend.push({ box: 'cell', focal: true, text: word(style, 'Most important step') });
  return { marks, area: { x: 0, y: 0, w: right, h: down }, legend, notes };
}
