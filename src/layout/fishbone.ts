import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, type Drawing } from './common.ts';

const SLOPE = 1 / Math.sqrt(3), TICK = 18, FIRST = 30;                                   // a bone has an angle of 60 degrees to the spine
export function fishbone(m: Model, style: Style): Drawing {
  const categories = items(m, 'category'), pairs = Math.ceil(categories.length / 2), lh = lineHeight(style, 'body'), causes = categories.map(c => c.children.map(k => wrap(style, 'body', k.args[0], 152)));
  const step = Math.max(34, snap(Math.max(...causes.flat().map(l => l.length)) * lh + 10)), most = Math.max(...causes.map(c => c.length)), L = snap(FIRST + most * step + 6), wide = Math.max(...causes.flat(2).map(t => textWidth(style, 'body', t)));
  const tag = nodeSize(style, 'x').h > 64 ? 40 : 36, tagW = snap(Math.max(112, ...categories.map(c => textWidth(style, 'name', c.args[0]) + 2 * style.node.pad)), 8), PITCH = snap(Math.max(wide + TICK + 28, tagW + 20)), foot = (i: number) => (Math.floor(i / 2) - pairs + 1) * PITCH - 36;
  const marks: Mark[] = [], boxes: Mark[] = [], notes: Drawing['notes'] = []; let left = 0;
  categories.forEach((c, i) => {
    // The first category is at the top left. Its cause that is the nearest to the name is the first one.
    const up = i % 2 ? 1 : -1, x = foot(i), at = (d: number) => x - d * SLOPE, focal = isFocal(c), end = at(L);
    marks.push({ t: 'line', role: 'branch', focal, points: [{ x: end, y: up * L }, { x, y: 0 }] });
    causes[i].forEach((lines, j) => { const d = L - 6 - (j + 0.5) * step - (most - causes[i].length) * step / 2, y = up * d, tx = at(d); const hot = isFocal(c.children[j]), w = Math.max(...lines.map(t => textWidth(style, 'body', t)));
      marks.push({ t: 'line', role: hot ? 'branch' : 'axis', focal: hot, points: [{ x: tx - TICK, y }, { x: tx, y }] }, ...block(style, 'body', lines, tx - TICK - 6, y - lines.length * lh / 2, { anchor: 'end', focal: hot })); left = Math.min(left, tx - TICK - 6 - w);
      notes.push({ line: c.children[j].line, at: { x: tx - TICK - 6 - w, y: y - lines.length * lh / 2, w, h: lines.length * lh } }); });
    const b = { x: Math.round(end - tagW / 2), y: up < 0 ? -L - tag : L, w: tagW, h: tag }; left = Math.min(left, b.x); boxes.push({ t: 'box', role: 'step', focal, box: b, name: [c.args[0]] });
  });
  const effect = nodeSize(style, items(m, 'effect')[0].args[0]), ew = Math.max(effect.w, 144), eh = Math.max(effect.h, 72), start = foot(0) - 48; left = Math.min(left, start);
  marks.unshift({ t: 'line', role: 'limit', arrow: true, points: [{ x: start, y: 0 }, { x: 12, y: 0 }] }); boxes.push({ t: 'box', role: 'heading', box: { x: 12, y: -eh / 2, w: ew, h: eh }, name: effect.name });
  const top = -L - tag, bottom = categories.length > 1 ? L + tag : eh / 2;
  return { marks: [...marks, ...boxes], area: { x: left, y: top, w: 12 + ew - left, h: bottom - top }, legend: [], notes };
}
