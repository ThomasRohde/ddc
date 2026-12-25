// The program calculates each parent from its parts, now and before.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { exact, show } from './chart.ts';
import { block, isFocal, items, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

/** The value of a driver. A percentage in a product counts as a part of 1, and a result in % is a percentage again. */
export function driverValue(x: Item, k: 'now' | 'before'): number {
  if (!x.children.length) return x.props[k]; const part = (c: Item) => driverValue(c, k), percent = (c: Item) => c.args[1] === '%';
  if (x.flags.has('sum')) return exact(x.children.reduce((a, c) => a + (c.flags.has('minus') ? -1 : 1) * part(c), 0));
  return x.children.reduce((a, c) => a * part(c) / (percent(c) ? 100 : 1), percent(x) ? 100 : 1);
}
/** A calculated number has only the digits that a reader needs. */
const short = (v: number) => { const a = Math.abs(v), d = a >= 100 || !a ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : Math.min(6, 2 - Math.floor(Math.log10(a))); return show(Math.round(v * 10 ** d) / 10 ** d); };

const PAD = 12, GY = 16;
export function driverTree(m: Model, style: Style): Drawing {
  const all = items(m, 'driver'), root = all.find(x => !x.parent)!, ends = all.filter(x => !x.children.length), now = ends[0].props.now !== undefined, before = ends[0].props.before !== undefined, deep = Math.max(...all.map(x => x.depth)), GX = deep > 3 ? 48 : 64;
  const text = (x: Item, k: 'now' | 'before') => x.children.length ? short(driverValue(x, k)) : show(x.props[k]);
  const change = (x: Item) => { const a = driverValue(x, 'now'), b = driverValue(x, 'before'), d = a - b, points = x.args[1] === '%', v = points || b <= 0 ? d : d / b * 100, t = show(Math.round(Math.abs(v) * (Math.abs(v) < 100 ? 10 : 1)) / (Math.abs(v) < 100 ? 10 : 1)); return Math.abs(v) < 0.05 ? word(style, 'no change') : `${v > 0 ? '\u25b2' : '\u25bc'} ${points ? word(style, '{number} points', t) : b <= 0 ? t : `${t}%`}`; };
  const foot = (x: Item) => [change(x), word(style, 'was {number}', text(x, 'before') + (x.args[1] === '%' ? '%' : ''))], unit = (x: Item) => x.args[1] as string | null;
  const inside = Math.max(136, ...all.map(x => Math.max(...x.args[0].split(/\s+/).map((t: string) => textWidth(style, 'category', t)), now && unit(x) ? textWidth(style, 'value', text(x, 'now')) + 7 + textWidth(style, 'sub', unit(x)!) : 0, before ? foot(x).reduce((a, t) => a + textWidth(style, 'legend', t), 16) : 0))), W = snap(Math.min(inside, 232) + 2 * PAD, 8);
  const lh = (r: 'category' | 'value' | 'sub' | 'legend') => lineHeight(style, r), body = all.map(x => { const v = now ? text(x, 'now') : '', beside = !!unit(x) && now && textWidth(style, 'value', v) + 7 + textWidth(style, 'sub', unit(x)!) <= W - 2 * PAD; return { name: wrap(style, 'category', x.args[0], W - 2 * PAD), v, beside, below: unit(x) && !beside ? wrap(style, 'sub', unit(x)!, W - 2 * PAD) : [] }; });
  const H = snap(Math.max(...body.map(b => b.name.length * lh('category') + (now ? lh('value') + 5 : 0) + b.below.length * lh('sub') + (before ? lh('legend') + 5 : 0))) + 20);

  const y = new Map<Item, number>(); let next = 0;
  const put = (x: Item): number => { let v: number; if (!x.children.length) { v = next; next += H + GY; } else { const k = x.children.map(put); v = (k[0] + k.at(-1)!) / 2; next += x.parent && x === x.parent.children.at(-1) ? 0 : 8; } y.set(x, v); return v; }; put(root);
  const marks: Mark[] = [], under: Mark[] = [], X = (x: Item) => x.depth * (W + GX);
  all.forEach((x, i) => {
    const px = X(x), py = y.get(x)!, focal = isFocal(x), role = x.parent ? 'tag' as const : 'step' as const, on = { in: { role, focal } }, b = body[i]; let ty = now ? py + 10 : py + (H - b.name.length * lh('category')) / 2;
    marks.push({ t: 'box', role, focal, box: { x: px, y: py, w: W, h: H }, ...(x === root || focal ? { data: { driver: x.args[0] } } : {}) }, ...block(style, 'category', b.name, px + PAD, ty, on)); ty += b.name.length * lh('category');
    if (now) { ty += 5; const base = Math.round(ty + lh('value') * 0.8); marks.push(textMark('value', b.v, px + PAD, base, on)); if (b.beside) marks.push(textMark('sub', unit(x)!, px + PAD + textWidth(style, 'value', b.v) + 7, base, on)); ty += lh('value'); }
    marks.push(...block(style, 'sub', b.below, px + PAD, ty, on)); if (before) { const [a, c] = foot(x), base = py + H - 11; marks.push(textMark('legend', a, px + PAD, base, on), textMark('legend', c, px + W - PAD, base, { anchor: 'end', ...on })); }
    if (!x.children.length) return;
    const mx = px + W + GX / 2, cy = Math.round(py + H / 2);
    for (const c of x.children) { const q = Math.round(y.get(c)! + H / 2), end = X(c); under.push(path('branch', Math.abs(q - cy) < 1 ? [[px + W, cy], [end, cy]] : [[px + W, cy], [mx, cy], [mx, q], [end, q]])); if (c.flags.has('minus')) marks.push({ t: 'circle', role: 'ring', at: { x: end - 8, y: q }, r: 7 }, textMark('value', '\u2212', end - 8, q + 4, { anchor: 'middle' })); }
    marks.push({ t: 'circle', role: 'ring', at: { x: mx, y: cy }, r: 10 }, textMark('value', x.flags.has('sum') ? '+' : '\u00d7', mx, cy + 4, { anchor: 'middle' }));
  });
  const has = (k: string) => all.some(x => x.flags.has(k)), sign = (t: string) => (x: number, y: number): Mark[] => [{ t: 'circle', role: 'ring', at: { x, y }, r: 8 }, textMark('value', t, x, y + 4, { anchor: 'middle' })], legend: LegendEntry[] = []; if (has('product')) legend.push({ draw: sign('\u00d7'), text: word(style, 'Multiply the parts') }); if (has('sum')) legend.push({ draw: sign('+'), text: word(style, 'Add the parts') }); if (has('minus')) legend.push({ draw: sign('\u2212'), text: word(style, 'Subtract this part') });
  if (all.some(isFocal)) legend.push({ box: 'tag', focal: true, text: word(style, 'Most important driver') });
  return { marks: [...under, ...marks], area: { x: 0, y: 0, w: X(all.reduce((a, b) => b.depth > a.depth ? b : a)) + W, h: Math.max(...y.values()) + H }, legend };
}
