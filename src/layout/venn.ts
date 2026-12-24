import type { Model } from '../language/check.ts';
import { type Mark, type Path, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, type Drawing } from './common.ts';
import { number } from './waterfall.ts';

type Circle = Pt & { r: number };
const far = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** The outline of the area that is in all the circles of `want` and in no other circle. */
function outline(c: Circle[], want: number[]): Path {
  type Arc = { i: number; from: Pt; to: Pt; large: boolean; sweep: boolean }; const arcs: Arc[] = [];
  c.forEach((o, i) => {
    const angles = c.flatMap((p, j) => { const d = far(o, p); if (i === j || d >= o.r + p.r || d <= Math.abs(o.r - p.r)) return []; const a = Math.acos((o.r * o.r + d * d - p.r * p.r) / (2 * o.r * d)), t = Math.atan2(p.y - o.y, p.x - o.x); return [t - a, t + a]; }).map(a => (a + 4 * Math.PI) % (2 * Math.PI)).sort((a, b) => a - b);
    const at = (a: number): Pt => ({ x: o.x + o.r * Math.cos(a), y: o.y + o.r * Math.sin(a) }), cuts = angles.length ? angles : [0, Math.PI];
    cuts.forEach((a, k) => { const z = k + 1 < cuts.length ? cuts[k + 1] : cuts[0] + 2 * Math.PI, m = at((a + z) / 2); if (z - a < 1e-6 || !c.every((p, j) => j === i || (far(m, p) < p.r) === want.includes(j))) return;
      arcs.push(want.includes(i) ? { i, from: at(a), to: at(z), large: z - a > Math.PI, sweep: true } : { i, from: at(z), to: at(a), large: z - a > Math.PI, sweep: false }); });
  });
  const path: Path = [];
  while (arcs.length) { let arc: Arc | undefined = arcs.shift()!; path.push(['M', arc.from.x, arc.from.y]); while (arc) { path.push(['A', c[arc.i].r, c[arc.i].r, 0, arc.large ? 1 : 0, arc.sweep ? 1 : 0, arc.to.x, arc.to.y]); const end: Pt = arc.to, k: number = arcs.findIndex(b => far(b.from, end) < 0.01); arc = k < 0 ? undefined : arcs.splice(k, 1)[0]; } path.push(['Z']); }
  return path;
}

export function venn(m: Model, style: Style): Drawing {
  const sets = items(m, 'set'), sized = sets.every(s => s.props.size > 0), max = sized ? Math.max(...sets.map(s => s.props.size)) : 1, warnings: string[] = [];
  const R = Math.round(168 * Math.max(1, style.text.name.size / 13)), r = sets.map(s => sized ? R * Math.sqrt(s.props.size / max) : R), apart = (i: number, j: number) => Math.max(0.58 * (r[i] + r[j]), Math.abs(r[i] - r[j]) + 0.5 * Math.min(r[i], r[j]));
  // Two sets are side by side. With three sets, the first one is above the other two.
  let c: Circle[];
  if (sets.length === 2) c = [{ x: 0, y: 0, r: r[0] }, { x: apart(0, 1), y: 0, r: r[1] }];
  else { const a = apart(1, 2), b = apart(0, 1), d = apart(0, 2), x = (a * a + b * b - d * d) / (2 * a); c = [{ x, y: -Math.sqrt(Math.max(0, b * b - x * x)), r: r[0] }, { x: 0, y: 0, r: r[1] }, { x: a, y: 0, r: r[2] }]; }
  const box = { x: Math.min(...c.map(o => o.x - o.r)), y: Math.min(...c.map(o => o.y - o.r)), z: Math.max(...c.map(o => o.x + o.r)), b: Math.max(...c.map(o => o.y + o.r)) };

  /** How far a text is from the nearest circle line. It is negative if the text does not fit in the area. */
  const clear = (p: Pt, w: number, h: number, want: number[]) => Math.min(...c.map((o, i) => { const dx = Math.abs(p.x - o.x), dy = Math.abs(p.y - o.y); return want.includes(i) ? o.r - Math.hypot(dx + w / 2, dy + h / 2) : Math.hypot(Math.max(0, dx - w / 2), Math.max(0, dy - h / 2)) - o.r; }));
  const nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub');
  /** The point in an area that is the farthest from all circle lines. A text goes near this point. */
  const pole = (want: number[]) => { let at: Pt | null = null, free = 0; for (let y = Math.ceil(box.y / 4) * 4; y <= box.b; y += 4) for (let x = Math.ceil(box.x / 4) * 4; x <= box.z; x += 4) { const f = clear({ x, y }, 0, 0, want); if (f > free + 1e-6) { free = f; at = { x, y }; } } return at; };
  const place = (name: string, sub: string | null, want: number[]) => {
    const goal = pole(want); if (!goal) return null;
    let best: { p: Pt; free: number; name: string[]; sub: string[]; h: number } | null = null;
    for (const w of [220, 180, 150, 128, 108, 92, 76]) { const t = { name: wrap(style, 'name', name, w), sub: sub ? wrap(style, 'sub', sub, w) : [] }, W = Math.max(...t.name.map(l => textWidth(style, 'name', l)), ...t.sub.map(l => textWidth(style, 'sub', l))), h = t.name.length * nh + (t.sub.length ? 4 + t.sub.length * sh : 0);
      for (let dy = -96; dy <= 96; dy += 8) for (let dx = -96; dx <= 96; dx += 8) { const x = goal.x + dx, y = goal.y + dy, free = Math.min(18, clear({ x, y }, W, h, want)) - t.name.length * 6 - t.sub.length * 2; const middle = far({ x, y }, goal) * 0.1; if (clear({ x, y }, W, h, want) >= 5 && (!best || free - middle > best.free)) best = { p: { x, y }, free: free - middle, ...t, h }; } }
    return best;
  };
  const marks: Mark[] = c.map(o => ({ t: 'circle', role: 'set', at: { x: o.x, y: o.y }, r: o.r })), area = { ...box }, texts: Mark[] = [], outside: { at: Pt; name: string[]; sub: string[]; h: number; focal: boolean }[] = [];
  const label = (name: string, sub: string | null, want: number[], focal: boolean) => {
    const found = place(name, sub, want); if (found) { const y = found.p.y - found.h / 2; texts.push(...block(style, 'name', found.name, found.p.x, y, { anchor: 'middle' }), ...block(style, 'sub', found.sub, found.p.x, y + found.name.length * nh + 4, { anchor: 'middle' })); return; }
    // There is no space in the area, so the text is on the right, with a line to a point in the area.
    const at = pole(want);
    if (!at) { warnings.push(`the area for "${name}" does not exist with these sizes, so it is not shown. Remove the sizes, or remove this overlap.`); return; }
    const lines = { name: wrap(style, 'name', name, 180), sub: sub ? wrap(style, 'sub', sub, 180) : [] }; outside.push({ at, ...lines, h: lines.name.length * nh + (lines.sub.length ? 4 + lines.sub.length * sh : 0), focal });
  };
  const seen = new Set<string>();
  for (const o of items(m, 'overlap')) { const want = [...new Set(o.args[0].map((id: string) => sets.findIndex(s => s.id === id)))].sort() as number[], focal = isFocal(o), path = focal ? outline(c, want) : []; seen.add(want.join()); if (path.length) marks.push({ t: 'area', role: 'overlap', focal, path }); label(o.args[1], null, want, focal); }
  sets.forEach((s, i) => label(s.args[0], [s.args[1], 'size' in s.props ? number(s.props.size) : null].filter(Boolean).join(' \u00b7 ') || null, [i], false));
  // The lines to the texts on the right do not cross: a line that starts lower turns down earlier.
  outside.sort((a, b) => a.at.y - b.at.y).forEach((o, k) => { const before = outside[k - 1]; if (before && o.at.y - before.at.y < 12) o.at = { x: o.at.x, y: before.at.y + 12 }; });
  let next = box.y; outside.forEach(({ at, name, sub, h, focal }, k) => { const x = box.z + 28 + 8 * outside.length, y = Math.max(at.y, next + h / 2), turn = x - 16 - 8 * k; next = y + h / 2 + 16;
    texts.push({ t: 'line', role: 'axis', points: y === at.y ? [at, { x: x - 8, y }] : [at, { x: turn, y: at.y }, { x: turn, y }, { x: x - 8, y }] }, { t: 'circle', role: 'dot', at, r: 3, focal }, ...block(style, 'name', name, x, y - h / 2, { focal }), ...block(style, 'sub', sub, x, y - h / 2 + name.length * nh + 4));
    area.z = Math.max(area.z, x + Math.max(...name.map(l => textWidth(style, 'name', l)), ...sub.map(l => textWidth(style, 'sub', l)))); area.b = Math.max(area.b, y + h / 2);
  });
  marks.push(...texts); if (sets.some(s => 'size' in s.props) && !sized) warnings.push('only some sets have a size, so all circles have the same size. Write a size for each set.');
  return { marks, area: { x: area.x, y: area.y, w: area.z - area.x, h: area.b - area.y }, legend: [], warnings };
}
