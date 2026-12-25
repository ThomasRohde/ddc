// Parts of `timeline` and `route-strip`: a scale that can leave out a part, and texts on poles.
import type { Item } from '../language/check.ts';
import { type Mark, type TextRole } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { longest, textMark } from './common.ts';

/** A scale from `lo` to `hi`. Each break has the same small width, and all other parts are to scale. */
export function scale(lo: number, hi: number, breaks: [number, number][], W: number) {
  const GAP = 32, cut = breaks.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]), k = (W - GAP * cut.length) / Math.max(hi - lo - cut.reduce((s, [a, b]) => s + b - a, 0), 1e-9);
  const X = (v: number) => { let x = (v - lo) * k; for (const [a, b] of cut) if (v > a) x += (Math.min(v, b) - a) * (GAP / (b - a) - k); return Math.round(x); };
  return { X, gaps: cut.map(([a, b]) => ({ from: X(a), to: X(b) })), hidden: (v: number) => cut.some(([a, b]) => v > a && v < b) };
}
/** The parts of `from`..`to` that are not in a break. */
export function pieces(from: number, to: number, gaps: { from: number; to: number }[]): [number, number][] {
  let list: [number, number][] = [[from, to]]; for (const g of gaps) { const a = g.from + 11, b = g.to - 11; list = list.flatMap(([x, z]): [number, number][] => a >= z || b <= x ? [[x, z]] : [[x, a], [b, z]].filter(([p, q]) => q > p) as [number, number][]); }
  return list;
}
/** Two short lines that show a break. */
export const slashes = (gaps: { from: number; to: number }[], y: number, r: number): Mark[] => gaps.flatMap(g => [-5, 5].map((d): Mark => { const x = (g.from + g.to) / 2 + d; return { t: 'line', role: 'limit', points: [{ x: x - 4, y: y + r }, { x: x + 4, y: y - r }] }; }));

export type Flag = { x: number; lines: { role: TextRole; text: string; focal?: boolean }[]; focal?: boolean; /** The start of the pole, if it is not the usual one. */ foot?: number };
/** Texts on poles, such as flags. The text is on the right of its pole. If there is not sufficient space before the next pole, the text goes higher, or below the drawing lower. */
export function flags(s: Style, list: Flag[], foot: number, up: boolean): { marks: Mark[]; h: number; right: number; levels: number } {
  const SIDE = 8, FIRST = 20, order = list.map((_, i) => i).sort((a, b) => list[b].x - list[a].x || b - a);
  // The space of a text is the distance to the next pole. If this is less than `least`, the text goes above the next one and gets more space.
  const next = list.map((f, i) => Math.min(Infinity, ...list.flatMap((g, j) => g.x > f.x || g.x === f.x && j > i ? [g.x - f.x - SIDE - 14] : [])));
  const plan = (least: number) => {
    const text = list.map((f, i) => { const max = next[i] >= least ? Math.min(next[i], 184) : 160; return f.lines.flatMap(l => wrap(s, l.role, l.text, Math.max(max, longest(s, l.role, [l.text]))).map(t => ({ ...l, text: t }))); }), h = text.map(t => t.reduce((a, l) => a + lineHeight(s, l.role) + 1, 0)), w = text.map(t => Math.max(...t.map(l => textWidth(s, l.role, l.text))));
    const level: number[] = []; for (const [k, i] of order.entries()) level[i] = Math.max(-1, ...order.slice(0, k).filter(j => list[j].x < list[i].x + SIDE + w[i] + 12).map(j => level[j])) + 1;
    const high = Array.from({ length: Math.max(0, ...level) + 1 }, (_, n) => Math.max(...h.filter((_, i) => level[i] === n))), at = (n: number) => FIRST + high.slice(0, n).reduce((a, b) => a + b + 14, 0);
    return { text, h, w, level, at, levels: high.length, total: at(high.length - 1) + high.at(-1)!, cost: text.reduce((a, t) => a + Math.max(0, t.length - 4) * 5, 0) };
  };
  const p = [176, 152, 128, 112, 96, 80].map(plan).reduce((a, b) => b.total + b.cost < a.total + a.cost - 4 ? b : a), dir = up ? -1 : 1, marks: Mark[] = [];
  list.forEach((f, i) => { const near0 = foot + dir * p.at(p.level[i]), top = up ? near0 - p.h[i] : near0; let y = top;
    marks.push({ t: 'line', role: 'carry', focal: f.focal, points: [{ x: f.x, y: f.foot ?? foot }, { x: f.x, y: up ? top + 2 : top + p.h[i] - 2 }] });
    for (const l of p.text[i]) { const lh = lineHeight(s, l.role) + 1; marks.push(textMark(l.role, l.text, f.x + SIDE, Math.round(y + lh * 0.8), { focal: l.focal })); y += lh; } });
  return { marks, h: p.total, levels: p.levels, right: Math.max(...list.map((f, i) => f.x + SIDE + p.w[i])) };
}
/** The reason of a focal item, as a line of its text. */
export const why = (x: Item): Flag['lines'] => x.props.why ? [{ role: 'note', text: x.props.why, focal: true }] : [];
