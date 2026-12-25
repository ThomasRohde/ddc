import type { Model } from '../language/check.ts';
import { snap, type Box, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, labelMark, labelSize, lineEnd, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const R = 6;
/** The items are on one line. The height of an arc shows how many places it goes over. */
export function arcDiagram(m: Model, style: Style): Drawing {
  const list = items(m, 'package'), index = new Map(list.map((x, i) => [x.id!, i])), names = list.map(x => wrap(style, 'category', x.args[0], 128)), far = Math.max(...m.links.map(l => Math.abs(index.get(l.from)! - index.get(l.to)!)));
  // If the names do not fit in one row on a page, each second name goes one row lower.
  const PAGE = 960, wide = names.map(n => Math.max(...n.map(t => textWidth(style, 'category', t)))), one = Math.max(snap(Math.max(96, 720 / list.length), 8), snap(Math.max(...wide) + 16, 8)), low = (list.length - 1) * one > PAGE;
  const step = low ? Math.max(Math.floor(PAGE / (list.length - 1) / 4) * 4, snap((Math.max(...wide) + 16) / 2, 4)) : one, drop = (i: number) => low && i % 2 ? lineHeight(style, 'category') * Math.max(...names.map(n => n.length)) + 4 : 0, x = (i: number) => i * step, half = Math.max(...wide) / 2;
  const marks: Mark[] = [{ t: 'line', role: 'axis', points: [{ x: 0, y: 0 }, { x: x(list.length - 1), y: 0 }] }], top = -far * step / 2, lh = lineHeight(style, 'category');
  const arcs = m.links.map(l => { const a = index.get(l.from)!, b = index.get(l.to)!, lo = Math.min(a, b), hi = Math.max(a, b); return { l, lo, hi, span: hi - lo, back: b < a }; }).sort((a, b) => Number(isFocal(a.l)) - Number(isFocal(b.l)) || b.span - a.span);
  for (const { l, lo, hi, span } of arcs) marks.push({ t: 'line', role: l.flags.has('return') ? 'return' : 'flow', points: [{ x: x(lo), y: 0 }, { x: x(hi), y: 0 }], arc: { rx: span * step / 2, ry: span * step / 2 }, focal: isFocal(l), data: { from: list[index.get(l.from)!].args[0], to: list[index.get(l.to)!].args[0], span: String(span) } });
  // Each arc has an arrowhead, above the dot where it ends. If two arcs end there, the arrowhead of the larger one is higher.
  for (const q of arcs) { const { l, lo, hi, back, span } = q, end = (p: typeof q) => p.back ? p.lo : p.hi, at = { x: x(back ? lo : hi), y: -R - 1 - 10 * arcs.filter(p => end(p) === end(q) && p.back === back && p.span < span).length }; marks.push(lineEnd('arrow', at, { x: at.x, y: at.y - 9 }, isFocal(l))); }
  // A label is above or below the top of its arc. Neither place can touch a different arc.
  const hits = (b: Box, own: typeof arcs[0]) => arcs.some(q => { const r = q.span * step / 2, cx = x(q.lo) + r; if (q === own) return false; for (let k = 0; k <= 120; k++) { const a = Math.PI * k / 120, px = cx - Math.cos(a) * r, py = -Math.sin(a) * r; if (px > b.x - 3 && px < b.x + b.w + 3 && py > b.y - 3 && py < b.y + b.h + 3) return true; } return false; });
  const labels = arcs.filter(q => q.l.args[0]).map(q => { const size = labelSize(style, 'label', q.l.args[0]), r = q.span * step / 2, mid = x(q.lo) + r - size.w / 2, options = [0, 12, -12, 24, -24].flatMap(d => { const drop = r - Math.sqrt(r * r - (Math.abs(d) + size.w / 2) ** 2 || 0); return [{ x: mid + d, y: -r - size.h - 4, ...size }, { x: mid + d, y: Math.round(-r + 5 + (drop || 0)), ...size }]; }); return { q, box: options.find(b => !hits(b, q)) ?? options[0] }; });
  for (const { q, box } of labels) marks.push(labelMark(style, 'label', q.l.args[0], box, isFocal(q.l)));
  list.forEach((item, i) => { marks.push({ t: 'circle', role: 'dot', at: { x: x(i), y: 0 }, r: R, data: { name: item.args[0] } }); names[i].forEach((t, k) => marks.push(textMark('category', t, x(i), 26 + drop(i) + k * lh, { anchor: 'middle', data: names[i].length === 1 ? { name: item.args[0] } : {} }))); });
  const y0 = Math.min(top - 4, ...labels.map(l => l.box.y)), legend: LegendEntry[] = [], some = (f: (q: typeof arcs[0]) => boolean) => arcs.some(f);
  const top1 = arcs.find(q => isFocal(q.l)); if (top1) legend.push({ line: top1.back ? 'return' : 'flow', focal: true, text: word(style, 'Most important') });
  if (some(q => !isFocal(q.l) && !q.back)) legend.push({ line: 'flow', text: word(style, 'Uses') });
  if (some(q => !isFocal(q.l) && q.back)) legend.push({ line: 'return', text: word(style, 'Goes back') });
  return { marks, area: { x: -half, y: y0, w: x(list.length - 1) + 2 * half, h: 30 + (Math.max(...names.map(n => n.length)) - 1) * lh + drop(1) - y0 }, legend, notes: arcs.map(q => ({ line: q.l.line, at: { x: x(q.lo) + q.span * step / 2 - 1, y: -q.span * step / 2, w: 2, h: 2 } })) };
}
