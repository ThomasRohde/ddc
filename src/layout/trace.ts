// One request as a waterfall of operations. The critical path is the operations, and the time between them, that decide the end.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { bottomAxis, exact, show } from './chart.ts';
import { niceStep } from './waterfall.ts';
import { block, items, middle, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

/** The parts of each span that are on the critical path. */
export function critical(root: Item): Map<Item, [number, number][]> {
  const out = new Map<Item, [number, number][]>();
  // Go back from the end: the child that ends last decides the time, and so does the time of the parent between two children.
  const walk = (x: Item, end: number) => { const own: [number, number][] = []; let t = end; out.set(x, own);
    for (;;) { const c = x.children.filter(c => !c.flags.has('async') && !out.has(c) && c.props.to <= t).sort((a, b) => b.props.to - a.props.to || a.props.from - b.props.from)[0]; if (!c) break; if (t > c.props.to) own.push([c.props.to, t]); walk(c, c.props.to); t = c.props.from; }
    if (t > x.props.from) own.push([x.props.from, t]); };
  walk(root, root.props.to); return out;
}
const W = 640, IN = 16;
export function trace(m: Model, style: Style): Drawing {
  const spans = items(m, 'span'), unit = items(m, 'unit')[0].args[0] as string, root = spans[0], on = critical(root), lo: number = root.props.from, hi = Math.max(...spans.map(x => x.props.to)), X = (v: number) => (v - lo) / (hi - lo) * W, rh = lineHeight(style, 'row'), sh = lineHeight(style, 'sub');
  const text = spans.map(x => { const name = wrap(style, 'row', x.args[0], 240), sub = x.args[1] as string | null, end = textWidth(style, 'row', name.at(-1)!), beside = !!sub && end + 8 + textWidth(style, 'sub', sub) <= 264; return { name, sub, end, beside, below: sub && !beside ? wrap(style, 'sub', sub, 240) : [] }; });
  const left = snap(Math.max(...text.map((t, i) => spans[i].depth * IN + Math.max(widest(style, 'row', t.name), t.beside ? t.end + 8 + textWidth(style, 'sub', t.sub!) : 0, widest(style, 'sub', t.below)))) + 28);
  const h = text.map(t => Math.max(32, snap(t.name.length * rh + t.below.length * sh + 12))), y = h.map((_, i) => h.slice(0, i).reduce((a, v) => a + v, 0)), H = y.at(-1)! + h.at(-1)!, BAR = 18, marks: Mark[] = [], under: Mark[] = [];
  const step = niceStep(hi - lo), ticks: number[] = []; for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + 1e-9; k++) ticks.push(exact(k * step)); const axis = bottomAxis(style, { lo, hi, ticks }, W, H, unit, false); under.push(...axis.marks, path('axis', [[0, H], [W, H]])); let right = W;
  const alone = (x: Item): boolean => x.flags.has('async') || !!x.parent && alone(x.parent);
  spans.forEach((x, i) => {
    const mid = y[i] + h[i] / 2, t = text[i], tx = -left + x.depth * IN, top = mid - (t.name.length * rh + t.below.length * sh) / 2, x1 = X(x.props.from), x2 = X(x.props.to), late = alone(x);
    marks.push(...block(style, 'row', t.name, tx, top)); if (t.beside) marks.push(textMark('sub', t.sub!, tx + t.end + 8, Math.round(top + (t.name.length - 0.2) * rh))); marks.push(...block(style, 'sub', t.below, tx, top + t.name.length * rh));
    if (x.parent) { const p = spans.indexOf(x.parent), px = tx - IN + 5, cy = Math.round(top + rh / 2), from = Math.round(y[p] + h[p] / 2 + (text[p].name.length * rh + text[p].below.length * sh) / 2 + 2); under.push(path('axis', x === x.parent.children.at(-1) ? [[px, from], [px, cy], [tx - 3, cy]] : [[px, cy], [tx - 3, cy]])); }
    const box = { x: x1, y: mid - BAR / 2, w: Math.max(3, x2 - x1), h: BAR }; marks.push({ t: 'box', role: late ? 'decrease' : 'increase', box });
    for (const [a, b] of on.get(x) ?? []) marks.push({ t: 'box', role: 'bar', box: { x: X(a), y: mid + BAR / 2 - 5, w: Math.max(1.5, X(b) - X(a)), h: 5 }, area: { area: 'dot', focal: true } });
    const say = `${show(exact(x.props.to - x.props.from))} ${unit}`, w = textWidth(style, 'tick', say), out = x2 + 8 + w > W + 72 && x1 > w + 12; if (!out) right = Math.max(right, box.x + box.w + 8 + w); marks.push(textMark('tick', say, out ? x1 - 8 : box.x + box.w + 8, middle(style, 'tick', y[i], h[i]), { anchor: out ? 'end' : 'start' }));
  });
  const legend: LegendEntry[] = [{ box: 'increase', text: word(style, 'Time of an operation') }]; if (spans.some(x => x.flags.has('async'))) legend.push({ box: 'decrease', text: word(style, 'Nobody waits for it') }); legend.push({ area: 'dot', focal: true, text: word(style, 'Critical path: a faster operation here makes the request faster') }); if (spans.some(x => x.children.length && on.get(x)?.length)) legend.push({ plain: true, text: word(style, 'Short pieces: the time of the operation itself, between its parts') });
  return { marks: [...under, ...marks], area: { x: -left, y: 0, w: left + right, h: H + axis.foot }, legend };
}
