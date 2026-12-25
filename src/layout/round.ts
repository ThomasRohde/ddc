import type { Item, Model } from '../language/check.ts';
import type { Data, Mark, Path, Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, textMark, type Drawing } from './common.ts';
import { names, r2, show, textLines } from './chart.ts';

const RINGS = 5;
const closed = (p: Pt[]): Path => [...p.map((q, i): Path[number] => [i ? 'L' : 'M', q.x, q.y]), ['Z']];
/** A point on axis `i` of `n`. The first axis goes up, and the others follow clockwise. */
const at = (i: number, n: number, r: number): Pt => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; return { x: r2(Math.cos(a) * r), y: r2(Math.sin(a) * r) }; };
/** The numbers of the rings, next to the first axis. */
const ringNumbers = (style: Style, max: number, R: number): Mark[] => Array.from({ length: RINGS }, (_, k) => textMark('tick', show(max * (k + 1) / RINGS), -7, Math.round(-R * (k + 1) / RINGS + style.text.tick.size + 2), { anchor: 'end' }));
/** A name outside the last ring, and a number below it. */
function around(style: Style, R: number, i: number, n: number, name: string, value?: { text: string; data?: Data; focal?: boolean }) {
  const p = at(i, n, R + 16), side = Math.abs(p.x) < 20 ? 0 : Math.sign(p.x), lines = wrap(style, 'category', name, 130), lh = lineHeight(style, 'category'), vh = value ? lineHeight(style, 'value') : 0, h = lines.length * lh + vh, top = side ? Math.min(Math.max(p.y - h / 2 + Math.sign(Math.round(p.y)) * h * 0.25, p.y - h), p.y) : p.y < 0 ? p.y - h + 6 : p.y, anchor = side ? side > 0 ? 'start' : 'end' : 'middle', focal = value?.focal;
  const marks = lines.map((t, j) => textMark('category', t, p.x, r2(top + (j + 0.78) * lh), { anchor, focal })); if (value) marks.push(textMark('value', value.text, p.x, r2(top + lines.length * lh + vh * 0.8), { anchor, focal, data: value.data }));
  const w = Math.max(...lines.map(t => textWidth(style, 'category', t)), value ? textWidth(style, 'value', value.text) : 0); return { marks, x1: p.x - (side ? side > 0 ? 0 : w : w / 2), x2: p.x + (side ? side > 0 ? w : 0 : w / 2), y1: top, y2: top + h };
}
type Around = ReturnType<typeof around>;
const bounds = (list: Around[], R: number) => { const x = Math.floor(Math.min(-R, ...list.map(t => t.x1))), y = Math.floor(Math.min(-R, ...list.map(t => t.y1))); return { x, y, w: Math.ceil(Math.max(R, ...list.map(t => t.x2))) - x, h: Math.ceil(Math.max(R, ...list.map(t => t.y2))) - y }; };

/** One shape for each series. A table at the right side has all the scores, and it is also the legend. */
export function radar(m: Model, style: Style): Drawing {
  const R = 200, series = items(m, 'series'), columns: string[] = items(m, 'columns')[0].args[0], max: number = items(m, 'scale')[0].args[0], n = columns.length, marks: Mark[] = [], scores = (s: Item) => s.args[1] as number[], plain = series.filter(s => !isFocal(s)), ink = (s: Item) => isFocal(s) ? undefined : plain.indexOf(s);
  for (let k = 1; k <= RINGS; k++) marks.push({ t: 'area', role: 'orbit', path: closed(columns.map((_, i) => at(i, n, R * k / RINGS))) });
  columns.forEach((_, i) => marks.push({ t: 'line', role: 'spoke', points: [{ x: 0, y: 0 }, at(i, n, R)] }));
  // The larger shapes are behind the smaller ones, and the focal one is in front.
  const area = (s: Item) => scores(s).reduce((a, v, i, l) => a + v * l[(i + 1) % n], 0), order = [...series].sort((a, b) => +isFocal(a) - +isFocal(b) || area(b) - area(a) || a.line - b.line), corner = (s: Item) => scores(s).map((v, i) => at(i, n, R * v / max));
  for (const s of order) { const p = corner(s), focal = isFocal(s); marks.push({ t: 'area', role: 'web', focal, series: ink(s), path: closed(p), data: { name: s.args[0] } }); if (focal) for (const c of p) marks.push({ t: 'circle', role: 'dot', focal, at: c, r: 4 }); }
  // A number that would be on the outline of a shape goes to the other side of the line. If that is not clear too, it is not there. The table has all the values.
  const near = (t: { x: number; y: number; w: number }) => series.some(s => { const p = corner(s); return p.some((a, i) => { const b = p[(i + 1) % n]; return Array.from({ length: 41 }, (_, k) => k / 40).some(u => { const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u; return x > t.x - 2 && x < t.x + t.w + 2 && y > t.y - style.text.tick.size && y < t.y + 2; }); }); });
  // All the numbers are beside one line if possible: first the line that goes up, and then the others.
  const labels = columns.map((c, i) => around(style, R, i, n, c)), named = (x: number, y: number, w: number) => labels.some(l => x < l.x2 + 4 && x + w > l.x1 - 4 && y - style.text.tick.size < l.y2 && y > l.y1);
  const beside = columns.flatMap((_, i) => [-1, 1].map(side => ringNumbers(style, max, R).flatMap((q, k): (Mark & { t: 'text' })[] => { if (q.t !== 'text') return []; const p = at(i, n, R * (k + 1) / RINGS), w = textWidth(style, 'tick', q.text), high = i ? style.text.tick.size * 0.35 : q.at.y + R * (k + 1) / RINGS, t = { x: p.x + side * (i ? 9 : 7), y: r2(p.y + high) }; const x = side < 0 ? t.x - w : t.x; return near({ x, y: t.y, w }) || named(x, t.y, w) ? [] : [{ ...q, at: t, anchor: side < 0 ? 'end' : 'start' }]; }))), whole = beside.find(l => l.length === RINGS);
  marks.push(...whole ?? ringNumbers(style, max, R).flatMap((q): Mark[] => { if (q.t !== 'text') return [q]; const w = textWidth(style, 'tick', q.text);
    return !near({ x: q.at.x - w, y: q.at.y, w }) ? [q] : !near({ x: -q.at.x, y: q.at.y, w }) ? [{ ...q, anchor: 'start', at: { ...q.at, x: -q.at.x } }] : []; }));
  for (const l of labels) marks.push(...l.marks); const b = bounds(labels, R);
  const text = names(style, series.map(s => s.args[0]), 170), heads = columns.map(c => wrap(style, 'tick', c, 64)), wide = heads.map((h, i) => Math.ceil(Math.max(...h.map(t => textWidth(style, 'tick', t)), ...series.map(s => textWidth(style, 'value', show(scores(s)[i]))))) + 18), th = lineHeight(style, 'tick'), deep = Math.max(...heads.map(h => h.length)) * th, row = Math.max(38, Math.ceil(text.height + 16));
  const x0 = b.x + b.w + 48, table = 36 + text.width + 8 + wide.reduce((a, w) => a + w, 0), nh = lineHeight(style, 'note'), why = series.map(s => isFocal(s) && s.props.why ? wrap(style, 'note', s.props.why, table - 36) : []), h = deep + 10 + series.length * row + why.flat().length * nh, y0 = Math.round(b.y + b.h / 2 - h / 2 - deep / 4); let x = x0 + 36 + text.width + 8;
  const ends = wide.map(w => x += w); heads.forEach((h, i) => h.forEach((t, j) => marks.push(textMark('tick', t, ends[i], r2(y0 + deep - (h.length - 1 - j) * th - 3), { anchor: 'end' }))));
  let next = y0 + deep + 10;
  series.forEach((s, i) => { const y = next, mid = y + row / 2, focal = isFocal(s); marks.push({ t: 'line', role: 'rule', points: [{ x: x0, y }, { x: x0 + table, y }] }, { t: 'area', role: 'web', focal, series: ink(s), path: closed([{ x: x0, y: mid - 6 }, { x: x0 + 22, y: mid - 6 }, { x: x0 + 22, y: mid + 6 }, { x: x0, y: mid + 6 }]) }, ...textLines(style, text.lines[i], x0 + 36, mid, { focal }));
    scores(s).forEach((v, k) => marks.push(textMark('value', show(v), ends[k], Math.round(mid + style.text.value.size * 0.35), { anchor: 'end', focal })));
    // The reason for the focus is below the scores.
    why[i].forEach((t, j) => marks.push(textMark('note', t, x0 + 36, r2(y + row - 6 + (j + 0.78) * nh), { focal }))); next += row + why[i].length * nh; });
  const top = Math.min(b.y, y0), bottom = Math.max(b.y + b.h, y0 + h); return { marks, area: { x: b.x, y: top, w: x0 + table - b.x, h: bottom - top }, legend: [], notes: series.filter(isFocal).map(s => ({ line: s.line })) };
}

/** One line from the middle for each category. The length is the value. */
export function polar(m: Model, style: Style): Drawing {
  const R = 170, rays = items(m, 'ray'), max: number = items(m, 'scale')[0].args[0], n = rays.length, marks: Mark[] = [], unit: string = items(m, 'unit')[0].args[0], c = { x: 0, y: 0 };
  for (let k = 1; k <= RINGS; k++) marks.push({ t: 'circle', role: 'orbit', at: c, r: R * k / RINGS, data: { 'polar-ring': 'true' } });
  rays.forEach((_, i) => marks.push({ t: 'line', role: 'spoke', points: [c, at(i, n, R)], data: { 'polar-spoke': 'true', 'polar-index': String(i) } })); marks.push(...ringNumbers(style, max, R));
  const labels = rays.map((r, i) => around(style, R, i, n, r.args[0], { text: show(r.args[1]), focal: isFocal(r), data: { 'polar-value-label': 'true' } }));
  rays.forEach((r, i) => { const v: number = r.args[1], focal = isFocal(r), p = at(i, n, R * v / max);
    marks.push({ t: 'group', data: { 'polar-category': r.args[0], 'polar-index': String(i), 'polar-value': String(v), ...(focal ? { 'polar-focal': 'true' } : {}) }, marks: [...(v ? [{ t: 'line', role: 'ray', focal, points: [c, p], data: { 'polar-ray': 'true' } }, { t: 'circle', role: 'bead', focal, at: p, r: focal ? 5 : 4, data: { 'polar-marker': 'true' } }] as Mark[] : []), ...labels[i].marks] }); });
  const b = bounds(labels, R), head = Math.ceil(lineHeight(style, 'zone')) + 12, left = Math.min(b.x, -Math.ceil(textWidth(style, 'zone', unit) / 2)); marks.push(textMark('zone', unit, 0, b.y - 14, { anchor: 'middle' }));
  return { marks, area: { x: left, y: b.y - head, w: Math.max(b.x + b.w, -left) - left, h: b.h + head }, legend: [], notes: rays.flatMap((r, i) => isFocal(r) ? [{ line: r.line, at: { x: labels[i].x1, y: labels[i].y1, w: labels[i].x2 - labels[i].x1, h: labels[i].y2 - labels[i].y1 } }] : []), background: { 'polar-background': 'true' },
    data: (dx, dy) => ({ 'polar-chart': 'true', 'polar-cx': String(dx), 'polar-cy': String(dy), 'polar-radius': String(R), 'polar-min': '0', 'polar-max': String(max), 'polar-start-angle': '-90', 'polar-clockwise': 'true', 'polar-radius-encoding': 'linear', 'polar-inner-radius': '0' }) };
}
