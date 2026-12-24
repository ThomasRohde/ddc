// Boxes and arrows: places the nodes, draws the arrows, puts the labels, and keeps the best result.
import { near, snap, type Box, type Pt } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { labelSize } from './common.ts';
import { placeLabels } from './labels.ts';
import { place, type Cells, type Problem } from './place.ts';
import { crossings, route } from './route.ts';

export type GraphNode = { id: string; w: number; h: number; group: number; lane?: number };
export type GraphGroup = { parent: number; kind: string; title: string };
export type GraphEdge = { from: number; to: number; kind: 'forward' | 'back' | 'free'; label: string | null; weight: number; dashed: boolean };
export type Graph = { nodes: GraphNode[]; groups: GraphGroup[]; edges: GraphEdge[]; main: number[]; ranks: number[][]; lanes?: string[]; peerings: { a: number; b: number; label: string | null }[] };
export type Placed = { nodes: Box[]; groups: Box[]; lanes: Box[]; laneTitle: number; paths: Pt[][]; hops: Pt[][]; labels: (Box | null)[]; peerings: { line: [Pt, Pt]; label: Box | null }[]; area: Box; /** Labels that touch a different thing. */ crowded: number };

type Frame = { nodes: Box[]; groups: Box[]; lanes: Box[]; laneTitle: number; xs: number[]; ys: number[]; mids: { x: number[]; y: number[] }; walls: Box[] };
const PAD = 16;

function geometry(g: Graph, cells: Cells, style: Style, extra: number): Frame {
  const { col, row } = cells, n = g.nodes.length, C = Math.max(...col) + 1, h = Math.max(...g.nodes.map(x => x.h)), header = snap(lineHeight(style, 'zone') + 18);
  // Rows. With lanes, each lane has one row or more.
  const laneOf = (r: number) => g.lanes ? Math.floor(r / 3) : 0;
  const rows = [...new Set(g.lanes ? [...row, ...g.lanes.map((_, l) => l * 3)].filter(r => row.includes(r) || !row.some(q => laneOf(q) === laneOf(r))) : row)].sort((a, b) => a - b), R = rows.length, ri = row.map(r => rows.indexOf(r));
  const colW = Array.from({ length: C }, (_, c) => Math.max(...g.nodes.filter((_, i) => col[i] === c).map(x => x.w)));

  // How much space the borders of the groups need on each side.
  const G = g.groups.length, box = Array.from({ length: G }, () => ({ c0: 99, c1: -1, r0: 99, r1: -1 }));
  for (let i = 0; i < n; i++) for (let k = g.nodes[i].group; k >= 0; k = g.groups[k].parent) { const b = box[k]; b.c0 = Math.min(b.c0, col[i]); b.c1 = Math.max(b.c1, col[i]); b.r0 = Math.min(b.r0, ri[i]); b.r1 = Math.max(b.r1, ri[i]); }
  const inset = (k: number, key: 'c0' | 'c1' | 'r0' | 'r1'): number => (key === 'r0' ? header : PAD) + Math.max(0, ...g.groups.map((x, j) => x.parent === k && box[j][key] === box[k][key] ? inset(j, key) : 0));
  const need = (key: 'c0' | 'c1' | 'r0' | 'r1', at: number) => Math.max(0, ...box.map((b, k) => g.groups[k].parent < 0 || box[g.groups[k].parent][key] !== b[key] ? (b[key] === at ? inset(k, key) : 0) : 0));

  // Corridors between columns. A label on an arrow to the next column must fit there.
  const gapX = Array.from({ length: C - 1 }, (_, c) => { let w = 44;
    const pads = need('c1', c) + need('c0', c + 1);
    for (const e of g.edges) { const a = Math.min(col[e.from], col[e.to]), b = Math.max(col[e.from], col[e.to]); if (!e.label || a > c || b <= c) continue; const size = labelSize(style, 'label', e.label).w + style.shape.head + 16; if (b === a + 1 || c === a && ri[e.from] !== ri[e.to]) w = Math.max(w, size - pads); }
    for (const p of g.peerings) if (Math.max(box[p.a].c1, box[p.b].c1) > c && Math.min(box[p.a].c1, box[p.b].c1) === c) w = Math.max(w, p.label ? labelSize(style, 'label', p.label).w + 16 : 40);
    const bends = g.edges.filter(e => ri[e.from] !== ri[e.to] && Math.min(col[e.from], col[e.to]) === c && Math.max(col[e.from], col[e.to]) > c).length;
    return snap(Math.max(w, 24 + bends * 12) + extra); });
  const x0: number[] = []; let x = need('c0', 0); for (let c = 0; c < C; c++) { x0.push(x); x += colW[c] + (c < C - 1 ? need('c1', c) + gapX[c] + need('c0', c + 1) : 0); }
  const right = x0[C - 1] + colW[C - 1] + need('c1', C - 1);

  const y0: number[] = [], lanes: Box[] = []; let y = 0;
  const laneTitle = g.lanes ? snap(Math.max(...g.lanes.map(t => Math.min(160, textWidth(style, 'lane', t)))) + 32) : 0, left = g.lanes ? -28 - extra - laneTitle : 0;
  if (g.lanes) { const pad = 28 + near(extra / 2); let r = 0;
    g.lanes.forEach((_, l) => { const top = y; y += pad; while (r < R && laneOf(rows[r]) === l) { y0.push(y); y += h; r++; if (r < R && laneOf(rows[r]) === l) y += 32; } y += pad; lanes.push({ x: left, y: top, w: right + 28 + extra - left, h: y - top }); }); }
  else { y = need('r0', 0); for (let r = 0; r < R; r++) { y0.push(y); y += h + (r < R - 1 ? need('r1', r) + 40 + near(extra / 2) + need('r0', r + 1) : 0); } }
  const bottom = g.lanes ? y : y0[R - 1] + h + need('r1', R - 1);

  const nodes = g.nodes.map((_, i): Box => ({ x: x0[col[i]], y: y0[ri[i]], w: colW[col[i]], h }));
  const groups = box.map((b, k): Box => { const x = x0[b.c0] - inset(k, 'c0'), y = y0[b.r0] - inset(k, 'r0'); return { x, y, w: x0[b.c1] + colW[b.c1] + inset(k, 'c1') - x, h: y0[b.r1] + h + inset(k, 'r1') - y }; });
  // Groups that start or end in the same row get the same top or bottom.
  for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) if (a !== b && g.groups[a].parent === g.groups[b].parent) { const A = groups[a], B = groups[b];
    if (box[a].r0 === box[b].r0 && B.y < A.y) { A.h += A.y - B.y; A.y = B.y; } if (box[a].r1 === box[b].r1 && B.y + B.h > A.y + A.h) A.h = B.y + B.h - A.y; }

  // An administrative area is a wide band. Make it wider if there is nothing on its right side.
  g.groups.forEach((q, k) => { const b = groups[k], add = snap(b.h + 16 - b.w); if (q.kind !== 'admin' || add <= 0) return; const above = (j: number) => { for (let i = k; i >= 0; i = g.groups[i].parent) if (i === j) return true; return false; };
    if (nodes.some(o => o.x >= b.x + b.w) || groups.some((o, j) => !above(j) && o.x >= b.x + b.w)) return; groups.forEach((o, j) => { if (above(j)) o.w += add; }); });

  // Tracks: the lines that an arrow can use.
  const spread = (a: number, b: number) => { const m = near((a + b) / 2), out: number[] = []; for (let d = 0; m + d <= b - 14; d += 12) out.push(m + d, m - d); return [...new Set(out)]; };
  const xs: number[] = [], ys: number[] = [], mids = { x: [] as number[], y: [] as number[] };
  for (let c = 0; c + 1 < C; c++) { const a = x0[c] + colW[c], b = x0[c + 1]; xs.push(...spread(a, b)); mids.x.push(near((a + need('c1', c) + b - need('c0', c + 1)) / 2)); }
  for (let r = 0; r + 1 < R; r++) { const a = y0[r] + h, b = y0[r + 1]; ys.push(...spread(a, b)); mids.y.push(near((a + need('r1', r) + b - need('r0', r + 1)) / 2)); }
  if (g.lanes) { xs.push(-20, right + 20); ys.push(12, bottom - 12); mids.x.push(-20, right + 20); mids.y.push(12, bottom - 12); }
  else for (const k of [0, 1, 2]) { xs.push(-20 - 12 * k, right + 20 + 12 * k); ys.push(-20 - 12 * k, bottom + 20 + 12 * k); if (!k) { mids.x.push(-20, right + 20); mids.y.push(-20, bottom + 20); } }
  const walls = g.groups.map((q, k): Box => ({ x: groups[k].x + 8, y: groups[k].y + 4, w: textWidth(style, 'zone', q.title) + 8, h: header - 10 }));
  return { nodes, groups, lanes, laneTitle, xs, ys, mids, walls };
}

function peer(a: Box, b: Box, paths: Pt[][], walls: Box[]): [Pt, Pt] {
  const flip = !(a.x + a.w <= b.x || b.x + b.w <= a.x), t = (q: Box): Box => flip ? { x: q.y, y: q.x, w: q.h, h: q.w } : q, [p, q] = [t(a), t(b)].sort((m, n) => m.x - n.x);
  const lo = Math.max(p.y, q.y), hi = Math.min(p.y + p.h, q.y + q.h), x1 = p.x + p.w, x2 = q.x; let y = near((lo + hi) / 2);
  const free = (v: number) => !paths.some(path => path.slice(1).some((e, i) => { const s = path[i], [ax, ay, bx, by] = flip ? [s.y, s.x, e.y, e.x] : [s.x, s.y, e.x, e.y]; return Math.min(ay, by) < v + 24 && Math.max(ay, by) > v - 14 && Math.min(ax, bx) < x2 && Math.max(ax, bx) > x1; }));
  for (let v = near(lo + 28); v < hi - 12; v += 4) if (free(v)) { y = v; break; }
  return flip ? [{ x: y, y: x1 }, { x: y, y: x2 }] : [{ x: x1, y }, { x: x2, y }];
}

export function layoutGraph(g: Graph, style: Style): Placed {
  const problem: Problem = { nodes: g.nodes, groups: g.groups, edges: g.edges, main: g.main, ranks: g.ranks, lanes: g.lanes?.length };
  const sizes = [...g.edges.map(e => e.label ? labelSize(style, 'label', e.label) : null), ...g.peerings.map(p => p.label ? labelSize(style, 'label', p.label) : null)];
  const inGroup = (i: number, k: number) => { for (let q = g.nodes[i].group; q >= 0; q = g.groups[q].parent) if (q === k) return true; return false; };
  let best: { score: number; placed: Placed } | null = null;
  const all = place(problem, 6);
  for (const extra of [0, 24, 56, 96]) {
    for (const cells of all) {
      const f = geometry(g, cells, style, extra), frames = [...f.groups, ...f.lanes, ...(f.lanes.length ? [{ x: f.lanes[0].x, y: 0, w: f.laneTitle, h: f.lanes.at(-1)!.y + f.lanes.at(-1)!.h }] : [])];
      const r = route({ boxes: f.nodes, edges: g.edges.map(e => ({ from: f.nodes[e.from], to: f.nodes[e.to], back: e.kind !== 'forward', weight: e.weight, dashed: e.dashed, avoid: f.groups.filter((_, k) => !inGroup(e.from, k) && !inGroup(e.to, k)) })), walls: f.walls, frames, xs: f.xs, ys: f.ys, mids: f.mids, stub: style.shape.head + 6 });
      const peerings = g.peerings.map(p => peer(f.groups[p.a], f.groups[p.b], r.paths, f.walls));
      const labels = placeLabels({ paths: [...r.paths, ...peerings], sizes, boxes: f.nodes, walls: f.walls, frames });
      const points = [...r.paths.flat(), ...frames.flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }]), ...f.nodes.flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }]), ...labels.at.flatMap(b => b ? [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }] : [])];
      const x = Math.floor(Math.min(...points.map(p => p.x)) / 4) * 4, y = Math.floor(Math.min(...points.map(p => p.y)) / 4) * 4, area = { x, y, w: Math.max(...points.map(p => p.x)) - x, h: Math.max(...points.map(p => p.y)) - y };
      const score = r.cost + labels.cost * 1.5 + labels.missing * 600 + cells.cost + area.w * 0.2 + Math.max(0, area.w - 1100) * 0.6 + area.h * 0.35;
      if (!best || score < best.score) best = { score, placed: { ...f, paths: r.paths, hops: crossings(r.paths, g.edges), labels: labels.at.slice(0, g.edges.length), peerings: peerings.map((line, i) => ({ line, label: labels.at[g.edges.length + i] })), area, crowded: labels.missing } };
      (best as any).ok ||= labels.missing === 0 && r.cost < 5000;
    }
    if ((best as any).ok) break;
  }
  return best!.placed;
}
