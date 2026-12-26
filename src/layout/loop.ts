import type { Model } from '../language/check.ts';
import { overlaps, snap, type Box, type Mark, type Pt } from '../scene.ts';
import { nodeSize, type Style } from '../style.ts';
import { detail, isFocal, items, labelMark, labelSize, whyLine, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const WIDE = 1.25;                                                            // the ring is wider than it is high, because the boxes are too
const has = (b: Box, p: Pt) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
const round = (p: Pt): Pt => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
const grow = (b: Box, d: number): Box => ({ x: b.x - d, y: b.y - d, w: b.w + 2 * d, h: b.h + 2 * d });
/** The last point on the line from `a` (in the box) to `z` that is in the box. */
function edge(b: Box, a: Pt, z: Pt): Pt { const dx = z.x - a.x, dy = z.y - a.y, t = Math.min(dx ? ((dx > 0 ? b.x + b.w : b.x) - a.x) / dx : Infinity, dy ? ((dy > 0 ? b.y + b.h : b.y) - a.y) / dy : Infinity); return { x: a.x + dx * t, y: a.y + dy * t }; }
/** Moves a point on the side of a box away from the round corners. */
function inside(b: Box, p: Pt): Pt { const level = Math.min(Math.abs(p.y - b.y), Math.abs(p.y - b.y - b.h)) < Math.min(Math.abs(p.x - b.x), Math.abs(p.x - b.x - b.w)), fit = (v: number, lo: number, hi: number) => Math.min(hi - 14, Math.max(lo + 14, v)); return level ? { x: fit(p.x, b.x, b.x + b.w), y: p.y < b.y + b.h / 2 ? b.y : b.y + b.h } : { x: p.x < b.x + b.w / 2 ? b.x : b.x + b.w, y: fit(p.y, b.y, b.y + b.h) }; }

export function loop(m: Model, style: Style): Drawing {
  const hub = items(m, 'hub')[0], list = items(m, 'station'), n = list.length, sizes = list.map(x => nodeSize(style, x.args[0], detail(x))), w = Math.max(...sizes.map(s => s.w)), h = Math.max(...sizes.map(s => s.h));
  const core = nodeSize(style, hub.args[0], hub.args[1]), H: Box = { x: -snap(core.w + 32, 8) / 2, y: -snap(core.h + 24, 8) / 2, w: snap(core.w + 32, 8), h: snap(core.h + 24, 8) }, angle = (k: number) => -Math.PI / 2 + k * 2 * Math.PI / n;
  const at = (a: number, r: number): Pt => ({ x: Math.cos(a) * r * WIDE, y: Math.sin(a) * r }), tags = list.map(x => x.props.writes ? labelSize(style, 'label', x.props.writes) : null);
  /** Only a station with `writes` has a line to the centre. */
  const lines = (b: Box[]) => b.map((q, k): [Pt, Pt] | null => { if (!tags[k]) return null; const c = { x: q.x + q.w / 2, y: q.y + q.h / 2 }, o = { x: 0, y: 0 }, end = inside(H, edge(H, o, c)), far = Math.hypot(c.x - end.x, c.y - end.y); return [round(inside(q, edge(q, c, o))), round({ x: end.x + (c.x - end.x) * 4 / far, y: end.y + (c.y - end.y) * 4 / far })]; });
  const boxes = (r: number) => list.map((_, k): Box => { const c = at(angle(k), r); return { x: Math.round((c.x - w / 2) / 4) * 4, y: Math.round((c.y - h / 2) / 4) * 4, w, h }; });
  // An arrow starts where the ring goes out of a box, and ends where it goes into the next one.
  const arrow = (b: Box[], r: number, k: number): [Pt, Pt] => { const next = b[(k + 1) % n], step = 2 * Math.PI / n / 400; let i = 0, j = 400; while (i < 400 && has(b[k], at(angle(k) + i * step, r))) i++; while (j > 0 && has(grow(next, 1), at(angle(k) + j * step, r))) j--; return [round(inside(b[k], at(angle(k) + i * step, r))), round(inside(grow(next, 1), at(angle(k) + j * step, r)))]; };
  // A label goes beside its line, on the side that has the most space.
  const near = (q: Box, [s, e]: [Pt, Pt]) => { for (let i = 0; i <= 20; i++) if (has(grow(q, 5), { x: s.x + (e.x - s.x) * i / 20, y: s.y + (e.y - s.y) * i / 20 })) return true; return false; };
  const label = (b: Box[], spokes: ([Pt, Pt] | null)[], level: boolean) => { const taken: Box[] = [...b, H], out: (Box | null)[] = []; let clear = true;
    for (const [k, size] of tags.entries()) { if (!size) { out.push(null); continue; } const [s, e] = spokes[k]!, options: Box[] = [];
      for (const t of [0.5, 0.35, 0.65]) for (const far of [8, 16, 28, 44]) for (const side of [1, -1]) { const c = { x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t }; options.push({ x: Math.round(side > 0 ? c.x + far : c.x - far - size.w), y: Math.round(c.y - size.h / 2), ...size }); }
      if (level) for (const t of [0.5, 0.35, 0.65]) for (const far of [6, 12, 20]) for (const side of [-1, 1]) { const c = { x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t }; options.push({ x: Math.round(c.x - size.w / 2), y: Math.round(side < 0 ? c.y - far - size.h : c.y + far), ...size }); }
      const q = options.find(o => !taken.some(z => overlaps(o, z, 4)) && !spokes.some(z => z && near(o, z))); if (!q) clear = false; taken.push(q ?? options[0]); out.push(q ?? options[0]); }
    return { out, clear }; };
  // The smallest ring that has space for the boxes, the arrows and the labels.
  const ring = (level: boolean) => { let r = 120; for (; r < 600; r += 8) { const b = boxes(r); if (b.some(q => overlaps(q, H, 52)) || b.some((q, i) => b.some((o, j) => j < i && overlaps(q, o, 20)))) continue; if (list.every((_, k) => { const [p, q] = arrow(b, r, k); return Math.hypot(q.x - p.x, q.y - p.y) >= 44; }) && label(b, lines(b), level).clear) break; } return r; };
  // There is no space beside a line that is almost level. Then the label goes above or below it, if this makes the ring much smaller.
  const wide = ring(false), low = ring(true), level = wide - low > 48, r = level ? low : wide;
  const b = boxes(r), marks: Mark[] = [], spokes = lines(b);
  list.forEach((_, k) => marks.push({ t: 'line', role: 'flow', points: arrow(b, r, k), arc: { rx: r * WIDE, ry: r }, arrow: true }));
  spokes.forEach(points => { if (points) marks.push({ t: 'line', role: 'return', points, arrow: true, spoke: true }); });
  label(b, spokes, level).out.forEach((q, k) => { if (q) marks.push(labelMark(style, 'label', list[k].props.writes, q)); });
  list.forEach((x, k) => marks.push({ t: 'box', role: 'step', box: b[k], name: sizes[k].name, sub: sizes[k].sub, parts: sizes[k].parts, why: whyLine(x, sizes[k]), focal: isFocal(x) }));
  marks.push({ t: 'box', role: 'hub', box: H, name: core.name, sub: core.sub });
  const legend: LegendEntry[] = [];
  if (list.some(x => isFocal(x) && !x.props.why)) legend.push({ box: 'step', focal: true, text: word(style, 'Most important') });
  legend.push({ line: 'flow', text: word(style, 'Next station') }); if (tags.some(Boolean)) legend.push({ line: 'return', text: word(style, 'Writes to the centre') });
  const x0 = Math.min(-r * WIDE, ...b.map(q => q.x)), y0 = Math.min(-r, ...b.map(q => q.y)), x1 = Math.max(r * WIDE, ...b.map(q => q.x + q.w)), y1 = Math.max(r, ...b.map(q => q.y + q.h));
  return { marks, area: { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0) }, legend, notes: list.map(x => ({ line: x.line })) };
}
