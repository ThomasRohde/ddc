// Boxes and arrows: places the nodes, draws the arrows, puts the labels, and keeps the best result.
import { near, overlaps, snap, type Box, type LineRole, type Mark, type Pt } from '../scene.ts';
import type { Model } from '../language/check.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, labelBox, labelMark, labelSize, textMark, type LegendEntry } from './common.ts';
import { placeLabels } from './labels.ts';
import { place, type Cells, type Problem } from './place.ts';
import { crossings, ports, route, type Port } from './route.ts';
import { word } from '../words.ts';

export type GraphNode = { id: string; w: number; h: number; group: number; lane?: number; /** Keep the own size of the node, in the middle or at the top of its cell. */ fit?: 'middle' | 'top'; /** The least size of its cell from left to right, for the title of its group. */ room?: number; /** The node becomes as high as the rows of its neighbours, so that the arrows are straight. */ tall?: boolean; /** The last column of a wide node, and if it is above all the others. */ to?: number; top?: boolean };
export type GraphGroup = { parent: number; kind: string; title: string; /** The lines of a title that is wider than the group. */ lines?: string[]; /** All nodes are in this group, and an arrow cannot leave it. */ closed?: boolean };
export type GraphEdge = { from: number; to: number; kind: 'forward' | 'back' | 'free'; label: string | null; weight: number; dashed: boolean; next?: boolean; /** The end is in the next column, in the same row, if there is space. */ after?: boolean; /** Two nodes that send each other an arrow can be above each other. */ detour?: boolean; /** One node has no other neighbour, so it can be above or below the other node. */ side?: boolean; /** The end can be in any direction from the start. */ loose?: boolean; /** The label is the answer to a question at the start. */ answer?: boolean; /** Places where the arrow can start and end. */ out?: (b: Box, other: Box) => Port[]; in?: (b: Box, other: Box) => Port[]; /** The texts at the start and at the end, such as a quantity. */ ends?: [string | null, string | null]; /** Space for the symbols at the start and at the end. */ heads?: [number, number]; /** The arrow starts or ends at the border of this group, and not at the node. The node is only for the position. */ rim?: [number | undefined, number | undefined] };
export type Graph = { nodes: GraphNode[]; groups: GraphGroup[]; edges: GraphEdge[]; main: number[]; ranks: number[][]; lanes?: string[]; /** The end of an arrow is on the left, for example a table that others refer to. */ reversed?: boolean; /** The arrows go down, not to the right. */ down?: boolean; /** The column of each node, if the type gives it, and the smallest width of each column. */ cols?: number[]; widths?: number[]; /** All groups are as high as the drawing. */ even?: boolean; peerings: { a: number; b: number; label: string | null }[] };
export type Placed = { nodes: Box[]; groups: Box[]; lanes: Box[]; laneTitle: number; paths: Pt[][]; hops: Pt[][]; labels: (Box | null)[]; ends: [Box | null, Box | null][]; peerings: { line: [Pt, Pt]; label: Box | null }[]; area: Box; /** Labels that touch a different thing. */ crowded: number; /** The number of places where two arrows cross. */ crossed: number };

type Frame = { nodes: Box[]; groups: Box[]; lanes: Box[]; laneTitle: number; xs: number[]; ys: number[]; mids: { x: number[]; y: number[] }; walls: Box[] };
const PAD = 16, PAGE = 1040;

const turn = (b: Box): Box => ({ x: b.y, y: b.x, w: b.h, h: b.w }), turnPt = (p: Pt): Pt => ({ x: p.y, y: p.x }), turnPort = (q: Port): Port => ({ ...q, p: turnPt(q.p), dir: q.dir ^ 1 });

/** `g` always goes to the right here. If the drawing goes down, x and y change places after the arrows have their paths. */
function geometry(g: Graph, cells: Cells, style: Style, extra: number): Frame {
  const { col, row } = cells, n = g.nodes.length, last = col.map((c, i) => Math.max(c, g.nodes[i].to ?? 0)), C = Math.max(g.widths?.length ?? 0, ...last.map(c => c + 1)), grid = g.nodes.some(x => x.fit === 'middle') ? 8 : 4, h = snap(Math.max(...g.nodes.map(x => Math.max(x.h, g.down ? x.room ?? 0 : 0))), grid), loops = g.edges.some(isLoop), header = snap(lineHeight(style, 'zone') + 18);
  // Rows. With lanes, each lane has one row or more.
  const laneOf = (r: number) => g.lanes ? Math.floor(r / 3) : 0;
  const rows = [...new Set(g.lanes ? [...row, ...g.lanes.map((_, l) => l * 3)].filter(r => row.includes(r) || !row.some(q => laneOf(q) === laneOf(r))) : row)].sort((a, b) => a - b), R = rows.length, ri = row.map(r => rows.indexOf(r));
  const colW = Array.from({ length: C }, (_, c) => snap(Math.max(g.widths?.[c] ?? 0, ...g.nodes.filter((x, i) => col[i] === c && x.to === undefined).map(x => Math.max(x.w, g.down ? 0 : x.room ?? 0))), grid)), size = (text: string) => labelBox(style, text)[g.down ? 'h' : 'w'];

  // Tables in one row move down a little, so that the arrow between two neighbours is straight.
  const down = g.nodes.map(() => 0), tops = g.nodes.some(x => x.fit === 'top');
  if (tops) { const seen = new Set<number>(), own = (i: number): Box => ({ x: 0, y: 0, w: g.nodes[i].w, h: g.nodes[i].h }), end = (e: GraphEdge, out: boolean) => (out ? e.out : e.in)!(own(out ? e.from : e.to), own(out ? e.to : e.from)).reduce((a, b) => b.off < a.off ? b : a).p.y;
    const visit = (i: number) => { seen.add(i); for (const e of g.edges) for (const [a, b, d] of [[e.from, e.to, 1], [e.to, e.from, -1]]) if (a === i && !seen.has(b) && ri[a] === ri[b] && Math.abs(col[a] - col[b]) === 1 && e.out && e.in) { const move = down[a] + d * (end(e, true) - end(e, false)); down[b] = Math.abs(move) <= 140 ? move : 0; visit(b); } };
    const links = g.nodes.map((_, i) => g.edges.filter(e => e.from === i || e.to === i).length), order = g.nodes.map((_, i) => i).sort((a, b) => links[b] - links[a] || a - b);
    for (const i of order) if (!seen.has(i)) visit(i);
    rows.forEach((_, r) => { const mine = order.filter(i => ri[i] === r), least = Math.min(...mine.map(i => down[i])); for (const i of mine) down[i] -= least; }); }
  const rowH = rows.map((_, r) => tops ? Math.max(...g.nodes.map((x, i) => ri[i] === r ? down[i] + x.h : 0)) : h);

  // How much space the borders of the groups need on each side.
  const G = g.groups.length, box = Array.from({ length: G }, () => ({ c0: 99, c1: -1, r0: 99, r1: -1 }));
  for (let i = 0; i < n; i++) for (let k = g.nodes[i].group; k >= 0; k = g.groups[k].parent) { const b = box[k]; b.c0 = Math.min(b.c0, col[i]); b.c1 = Math.max(b.c1, last[i]); b.r0 = Math.min(b.r0, ri[i]); b.r1 = Math.max(b.r1, ri[i]); }
  if (g.even) for (const b of box) { b.r0 = 0; b.r1 = R - 1; }
  const more = (k: number) => snap(((g.groups[k].lines?.length ?? 1) - 1) * lineHeight(style, 'zone'));
  const top = g.down ? 'c0' : 'r0', inset = (k: number, key: 'c0' | 'c1' | 'r0' | 'r1'): number => (key === top && g.groups[k].title ? header + more(k) : PAD) + (g.groups[k].closed ? 36 : 0) + Math.max(0, ...g.groups.map((x, j) => x.parent === k && box[j][key] === box[k][key] ? inset(j, key) : 0));
  const need = (key: 'c0' | 'c1' | 'r0' | 'r1', at: number) => Math.max(0, ...box.map((b, k) => g.groups[k].parent < 0 || box[g.groups[k].parent][key] !== b[key] ? (b[key] === at ? inset(k, key) : 0) : 0));

  // Corridors between columns. A label on an arrow to the next column must fit there.
  const gapX = Array.from({ length: C - 1 }, (_, c) => { let w = 44;
    const pads = need('c1', c) + need('c0', c + 1);           // if there are borders of groups, the label must fit between them
    for (const e of g.edges) { const a = Math.min(col[e.from], col[e.to]), b = Math.max(col[e.from], col[e.to]); if (!e.label && !e.ends || a > c || b <= c) continue; const own = (e.heads ?? [0, 0]).reduce((s, v) => s + v, 0) + (e.ends ?? []).reduce((s, t) => s + (t ? size(t) + 4 : 0), 0), size0 = (e.label ? size(e.label) : 0) + own + style.shape.head + 16; if (b === a + 1 || c === a && ri[e.from] !== ri[e.to]) w = Math.max(w, pads ? size0 - 8 : size0); }
    for (const p of g.peerings) if (Math.max(box[p.a].c1, box[p.b].c1) > c && Math.min(box[p.a].c1, box[p.b].c1) === c) w = Math.max(w, p.label ? labelBox(style, p.label).w + 16 : 40);
    const own = g.edges.filter(e => e.out && (e.from === e.to ? col[e.from] === c || col[e.from] === c + 1 : Math.min(col[e.from], col[e.to]) <= c && Math.max(col[e.from], col[e.to]) > c)).length;       // arrows between rows of tables
    const bends = g.edges.filter(e => !e.out && ri[e.from] !== ri[e.to] && Math.min(col[e.from], col[e.to]) === c && Math.max(col[e.from], col[e.to]) > c).length;
    return snap(Math.max(w, 24 + bends * 12, own ? 36 + own * 12 : 0) + extra); });
  // Equal distances between the columns look calm, if the drawing does not become much wider.
  if (!g.down && !g.lanes && !g.cols && !g.groups.length && gapX.length > 1) { const most = snap(Math.max(...gapX), grid), all = colW.reduce((a, w) => a + w, 0), now = all + gapX.reduce((a, w) => a + w, 0), limit = Math.min(now * 1.25, PAGE), fill = (v: number) => gapX.map(w => Math.max(w, v)), sum = (list: number[]) => list.reduce((a, w) => a + w, all); let v = most; while (v > 0 && sum(fill(v)) > limit) v -= grid; gapX.splice(0, gapX.length, ...fill(v)); }
  const x0: number[] = []; let x = need('c0', 0); for (let c = 0; c < C; c++) { x0.push(x); x += colW[c] + (c < C - 1 ? need('c1', c) + gapX[c] + need('c0', c + 1) : 0); }
  const right = x0[C - 1] + colW[C - 1] + need('c1', C - 1);

  // Two nodes above each other need space for the label of their arrow.
  const pairs = rows.map((_, r) => g.edges.some(e => e.label && col[e.from] === col[e.to] && Math.min(ri[e.from], ri[e.to]) === r && Math.max(ri[e.from], ri[e.to]) === r + 1));
  const y0: number[] = [], lanes: Box[] = []; let y = 0;
  const laneTitle = !g.lanes ? 0 : g.down ? snap(Math.max(...g.lanes.map(t => wrap(style, 'lane', t, h + 32).length)) * lineHeight(style, 'lane') * 1.2 + 20) : snap(Math.max(...g.lanes.map(t => Math.min(160, textWidth(style, 'lane', t)))) + 32), left = g.lanes ? -28 - extra - laneTitle : 0;
  if (g.lanes) { const pad = 28 + near(extra / 2); let r = 0;
    g.lanes.forEach((_, l) => { const top = y; y += pad; while (r < R && laneOf(rows[r]) === l) { y0.push(y); y += h; r++; if (r < R && laneOf(rows[r]) === l) y += 32; } y += pad; lanes.push({ x: left, y: top, w: right + 28 + extra - left, h: y - top }); }); }
  else { y = need('r0', 0); for (let r = 0; r < R; r++) { y0.push(y); y += rowH[r] + (r < R - 1 ? need('r1', r) + (loops ? 64 : pairs[r] ? 56 : 40) + near(extra / 2) + need('r0', r + 1) : 0); } }
  const bottom = g.lanes ? y : y0[R - 1] + rowH[R - 1] + need('r1', R - 1);

  const nodes = g.nodes.map((q, i): Box => { const x = x0[col[i]], y = y0[ri[i]], w = colW[col[i]]; return q.to !== undefined ? { x, y: y + (h - q.h) / 2, w: x0[last[i]] + colW[last[i]] - x, h: q.h } : q.fit === 'middle' ? { x: x + (w - q.w) / 2, y: y + (h - q.h) / 2, w: q.w, h: q.h } : { x, y: y + down[i], w, h: q.fit ? q.h : h }; });
  g.nodes.forEach((q, i) => { if (!q.tall || g.lanes) return; const c = col[i];
    const empty = (x: number, r: number) => !g.nodes.some((_, j) => j !== i && col[j] <= x && last[j] >= x && ri[j] === r), mine = (k: number) => { for (let j = q.group; j >= 0; j = g.groups[j].parent) if (j === k) return true; return false; };
    const open = (r: number) => r >= 0 && r < R && empty(c, r) && box.every((b, k) => mine(k) ? r >= b.r0 && r <= b.r1 : c < b.c0 || c > b.c1 || r < b.r0 || r > b.r1);
    const wanted = (r: number) => g.edges.some(e => { const o = e.from === i ? e.to : e.to === i ? e.from : -1; if (o < 0 || o === i || ri[o] !== r || col[o] === c) return false; for (let x = Math.min(c, col[o]) + 1; x < Math.max(c, col[o]); x++) if (!empty(x, r)) return false; return true; });
    let a = ri[i], b = ri[i]; for (let r = a - 1; open(r); r--) if (wanted(r)) a = r; for (let r = b + 1; open(r); r++) if (wanted(r)) b = r;
    nodes[i] = { ...nodes[i], y: y0[a], h: y0[b] + rowH[b] - y0[a] }; });
  const groups = box.map((b, k): Box => { const x = x0[b.c0] - inset(k, 'c0'), y = y0[b.r0] - inset(k, 'r0'); return { x, y, w: x0[b.c1] + colW[b.c1] + inset(k, 'c1') - x, h: y0[b.r1] + rowH[b.r1] + inset(k, 'r1') - y }; });
  // Groups that start or end in the same row get the same top or bottom.
  for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) if (a !== b && g.groups[a].parent === g.groups[b].parent) { const A = groups[a], B = groups[b];
    if (box[a].r0 === box[b].r0 && B.y < A.y) { A.h += A.y - B.y; A.y = B.y; } if (box[a].r1 === box[b].r1 && B.y + B.h > A.y + A.h) A.h = B.y + B.h - A.y; }

  // An administrative area is a wide band. Make it wider if there is nothing on its right side.
  g.groups.forEach((q, k) => { const b = groups[k], add = snap(b.h + 16 - b.w); if (q.kind !== 'admin' || add <= 0 || g.down) return; const above = (j: number) => { for (let i = k; i >= 0; i = g.groups[i].parent) if (i === j) return true; return false; };
    if (nodes.some(o => o.x >= b.x + b.w) || groups.some((o, j) => !above(j) && o.x >= b.x + b.w)) return; groups.forEach((o, j) => { if (above(j)) o.w += add; }); });

  // Tracks: the lines that an arrow can use.
  const spread = (a: number, b: number) => { const m = near((a + b) / 2), out: number[] = []; for (let d = 0; m + d <= b - 14; d += 12) out.push(m + d, m - d); return [...new Set(out)]; };
  const xs: number[] = [], ys: number[] = [], mids = { x: [] as number[], y: [] as number[] };
  for (let c = 0; c + 1 < C; c++) { const a = x0[c] + colW[c], b = x0[c + 1]; xs.push(...spread(a, b)); mids.x.push(near((a + need('c1', c) + b - need('c0', c + 1)) / 2)); }
  for (let r = 0; r + 1 < R; r++) { const a = y0[r] + rowH[r], b = y0[r + 1]; ys.push(...spread(a, b)); mids.y.push(near((a + need('r1', r) + b - need('r0', r + 1)) / 2)); }
  if (g.lanes) { xs.push(-20, right + 20); ys.push(12, bottom - 12); mids.x.push(-20, right + 20); mids.y.push(12, bottom - 12); }
  else if (g.groups.some(q => q.closed)) { const l = x0[0], r = right - need('c1', C - 1), t = y0[0], b = bottom - need('r1', R - 1); for (const k of [20, 32]) { xs.push(l - k, r + k); ys.push(t - k, b + k); } mids.x.push(l - 20, r + 20); mids.y.push(t - 20, b + 20); }
  else for (const k of [0, 1, 2]) { xs.push(-20 - 12 * k, right + 20 + 12 * k); ys.push(-20 - 12 * k, bottom + 20 + 12 * k); if (!k) { mids.x.push(-20, right + 20); mids.y.push(-20, bottom + 20); } }
  const walls = g.groups.map((q, k): Box => { const w = q.title ? Math.max(...(q.lines ?? [q.title]).map(t => textWidth(style, 'zone', t))) + 8 : 0, h = q.title ? header + more(k) - 10 : 0; return g.down ? { x: groups[k].x + 4, y: groups[k].y + 8, w: h, h: w } : { x: groups[k].x + 8, y: groups[k].y + 4, w, h }; });
  return { nodes, groups, lanes, laneTitle, xs, ys, mids, walls };
}

/** Arrows of a type that permits loops. An arrow that closes a loop does not control the position of its nodes. */
export function acyclic<T extends { from: number; to: number }>(list: T[]): (T & { kind: 'forward' | 'free' })[] {
  const out: (T & { kind: 'forward' | 'free' })[] = [], reaches = (a: number, b: number, seen = new Set<number>()): boolean => a === b || !seen.has(a) && (seen.add(a), out.some(e => e.kind === 'forward' && e.from === a && reaches(e.to, b, seen)));
  for (const e of list) out.push({ ...e, kind: reaches(e.to, e.from) ? 'free' : 'forward' });
  return out;
}

/** Moves two opposite arrows so that the middle of the smaller node is between them. */
function center(edges: GraphEdge[], paths: Pt[][], nodes: Box[]): void {
  edges.forEach((e, i) => { const j = edges.findIndex((q, k) => k > i && q.from === e.to && q.to === e.from), p = paths[i], q = paths[j]; if (j < 0 || e.from === e.to || p.length !== 2 || q.length !== 2) return;
    const flat = p[0].y === p[1].y, at = (o: Pt) => flat ? o.y : o.x; if (flat !== (q[0].y === q[1].y)) return;
    const a = nodes[e.from], b = nodes[e.to], lo = Math.max(flat ? a.y : a.x, flat ? b.y : b.x), hi = Math.min(flat ? a.y + a.h : a.x + a.w, flat ? b.y + b.h : b.x + b.w), move = Math.round((lo + hi - at(p[0]) - at(q[0])) / 2); if (!move || Math.abs(move) > 24) return;
    const next = [p, q].map(l => l.map(o => flat ? { x: o.x, y: o.y + move } : { x: o.x + move, y: o.y })), box = (l: Pt[], k: number): Box => ({ x: Math.min(l[k].x, l[k + 1].x), y: Math.min(l[k].y, l[k + 1].y), w: Math.abs(l[k].x - l[k + 1].x), h: Math.abs(l[k].y - l[k + 1].y) });
    if (next.some(l => at(l[0]) < lo + 8 || at(l[0]) > hi - 8 || nodes.some(o => o !== a && o !== b && overlaps(box(l, 0), o, 9)) || paths.some((o, k) => k !== i && k !== j && o.slice(1).some((_, m) => overlaps(box(l, 0), box(o, m), 14))))) return;
    paths[i] = next[0]; paths[j] = next[1]; });
}

const isLoop = (e: GraphEdge) => e.from === e.to && !e.out && !e.rim;
/** An arrow from a node to itself: a small loop above or below the node, in a clear place. */
function loop(b: Box, size: { w: number; h: number } | null, paths: Pt[][], walls: Box[]): { path: Pt[]; clear: boolean } {
  const lines = paths.flatMap(p => p.slice(1).map((q, i): Box => ({ x: Math.min(p[i].x, q.x), y: Math.min(p[i].y, q.y), w: Math.abs(p[i].x - q.x), h: Math.abs(p[i].y - q.y) }))), H = 22; let first: Pt[] | null = null;
  for (const x of [b.x + b.w - 32, b.x + 32, b.x + b.w / 2]) for (const up of [true, false]) { const y = up ? b.y : b.y + b.h, end = up ? y - H : y + H, path = [{ x: x - 14, y }, { x: x - 14, y: end }, { x: x + 14, y: end }, { x: x + 14, y }]; first ??= path;
    const w = Math.max(44, (size?.w ?? 0) + 4), h = H + (size ? size.h + 10 : 4), area: Box = { x: x - w / 2, y: up ? y - h : y + 1, w, h: h - 1 };
    if (![...lines, ...walls].some(o => overlaps(area, o, 3))) return { path, clear: true }; }
  return { path: first!, clear: false };
}

function peer(a: Box, b: Box, paths: Pt[][], walls: Box[]): [Pt, Pt] {
  const flip = !(a.x + a.w <= b.x || b.x + b.w <= a.x), t = (q: Box): Box => flip ? { x: q.y, y: q.x, w: q.h, h: q.w } : q, [p, q] = [t(a), t(b)].sort((m, n) => m.x - n.x);
  const lo = Math.max(p.y, q.y), hi = Math.min(p.y + p.h, q.y + q.h), x1 = p.x + p.w, x2 = q.x; let y = near((lo + hi) / 2);
  const free = (v: number) => !paths.some(path => path.slice(1).some((e, i) => { const s = path[i], [ax, ay, bx, by] = flip ? [s.y, s.x, e.y, e.x] : [s.x, s.y, e.x, e.y]; return Math.min(ay, by) < v + 24 && Math.max(ay, by) > v - 14 && Math.min(ax, bx) < x2 && Math.max(ax, bx) > x1; }));
  for (let v = near(lo + 28); v < hi - 12; v += 4) if (free(v)) { y = v; break; }
  return flip ? [{ x: y, y: x1 }, { x: y, y: x2 }] : [{ x: x1, y }, { x: x2, y }];
}

/** The place of a text at the end of an arrow: beside the line, near the node. */
function endLabel(at: Pt, next: Pt, size: { w: number; h: number }, room: number, taken: Box[]): Box {
  const dx = Math.sign(next.x - at.x), dy = Math.sign(next.y - at.y), far = room + 5;
  const options: Box[] = dx ? [-size.h - 4, 4].map(y => ({ x: at.x + (dx > 0 ? far : -far - size.w), y: at.y + y, ...size })) : [5, -size.w - 5].map(x => ({ x: at.x + x, y: at.y + (dy > 0 ? far : -far - size.h), ...size }));
  return options.find(b => !taken.some(o => overlaps(b, o, 1))) ?? options[0];
}
const strips = (p: Pt[]): Box[] => p.slice(1).map((q, i) => ({ x: Math.min(p[i].x, q.x), y: Math.min(p[i].y, q.y), w: Math.abs(p[i].x - q.x), h: Math.abs(p[i].y - q.y) }));

/** A high node also has places for arrows beside each neighbour. */
const tallPorts = (q: GraphNode, b: Box, o: Box): Port[] | undefined => !q.tall || b.h <= q.h * 1.6 ? undefined : [...ports(b).map(p => ({ ...p, off: p.off + 20 })), ...[0, Math.min(24, o.h / 2 - 12), -Math.min(24, o.h / 2 - 12)].map(d => ({ y: o.y + o.h / 2 + d, off: Math.abs(d) })).filter(p => p.y >= b.y + 12 && p.y <= b.y + b.h - 12).flatMap(({ y, off }): Port[] => [{ p: { x: b.x + b.w, y }, dir: 0, off }, { p: { x: b.x, y }, dir: 2, off }])];

/** A group has places for arrows on all its sides: in the middle, beside the other end, and between them. */
function rimPorts(b: Box, o: Box): Port[] {
  // An arrow to an item in the group itself starts at the border and goes in.
  const deep = o.x >= b.x && o.y >= b.y && o.x + o.w <= b.x + b.w && o.y + o.h <= b.y + b.h, turned = (q: Port): Port => deep ? { ...q, dir: (q.dir + 2) % 4 } : q;
  const out: Port[] = [], along = (lo: number, len: number, want: number) => { const mid = near(lo + len / 2), at = near(Math.min(lo + len - 16, Math.max(lo + 16, want))), set = new Set([mid, at, near((mid + at) / 2), near(lo + len / 4), near(lo + len * 3 / 4), at - 24, at + 24].filter(v => v >= lo + 12 && v <= lo + len - 12)); return [...set].map(v => ({ v, off: Math.min(30, Math.min(Math.abs(v - mid), Math.abs(v - at)) / 6) })); };
  for (const { v, off } of along(b.y, b.h, o.y + o.h / 2)) out.push({ p: { x: b.x + b.w, y: v }, dir: 0, off }, { p: { x: b.x, y: v }, dir: 2, off });
  for (const { v, off } of along(b.x, b.w, o.x + o.w / 2)) out.push({ p: { x: v, y: b.y + b.h }, dir: 1, off }, { p: { x: v, y: b.y }, dir: 3, off });
  return out.map(turned);
}

/** A node with this number of arrows in one direction gets a line with branches. */
const HUB = 8;

/** Arrangements that the program knows already, because it tries more than one form of the same drawing. */
type Known = Map<string, Cells[]>;
const arrange = (p: Problem, keep: number, known: Known): Cells[] => { const key = `${!!p.both} ${p.turns} ${keep}`; let list = known.get(key); if (!list) known.set(key, list = place(p, keep)); return list; };
const problemOf = (g: Graph): Problem => ({ nodes: g.nodes, groups: g.groups, edges: g.edges.filter(e => e.from !== e.to).map(e => g.reversed && e.kind === 'back' ? { from: e.to, to: e.from, kind: 'forward' as const } : e), main: g.main, ranks: g.ranks, lanes: g.lanes?.length, cols: g.cols, both: g.down && g.main.length > 0 });
const width = (list: Box[]) => Math.max(...list.map(b => b.x + b.w)) - Math.min(...list.map(b => b.x));
/** The width of the boxes in the narrowest arrangement. The drawing is never narrower. */
const smallest = (g: Graph, style: Style, known: Known) => Math.min(...arrange(problemOf(g), 6, known).map(cells => { const f = geometry(g, cells, style, 0); return width([...f.nodes, ...f.groups, ...f.lanes]); }));

export function layoutGraph(real: Graph, style: Style, turning = real.groups.every(q => q.closed), page = PAGE, known: Known = new Map()): Placed {
  // The ports of a drawing that goes down are given for the real box.
  const g: Graph = !real.down ? real : { ...real, nodes: real.nodes.map(q => ({ ...q, w: q.h, h: q.w })), edges: real.edges.map(e => { const port = (f?: (b: Box, o: Box) => Port[]) => f && ((b: Box, o: Box) => f(turn(b), turn(o)).map(turnPort)); return { ...e, out: port(e.out), in: port(e.in) }; }) };
  const problem = problemOf(g);
  const sizes = [...g.edges.map(e => e.label ? labelBox(style, e.label) : null), ...g.peerings.map(p => p.label ? labelBox(style, p.label) : null)];
  const inGroup = (i: number, k: number) => { for (let q = g.nodes[i].group; q >= 0; q = g.groups[q].parent) if (q === k) return true; return false; };
  const arrows = g.edges.filter(e => !isLoop(e)); let best: { score: number; placed: Placed } | null = null;
  // Arrows go to the right. If that is too wide (a little more is permitted with a main path) for a page, the program also tries drawings that turn into a new row.
  const straight = arrange(problem, 6, known), wide = (cells: Cells[]) => { const f = geometry(g, cells[0], style, 0); return Math.max(...f.nodes.map(b => b.x + b.w)) - Math.min(...f.nodes.map(b => b.x)); };
  const span = straight[0].col.reduce((a, c) => Math.max(a, c), 0) + 1, turns = !g.lanes && !g.reversed && !g.down && !g.cols && span > 4 && wide(straight) > (g.main.length ? 1.2 : 1) * page && turning;
  const fits = Math.max(3, Math.min(span - 1, Math.floor(page * span / wide(straight)))), all = turns ? [...straight.slice(0, 2), ...[...new Set([fits, Math.max(3, fits - 1)])].flatMap(k => arrange({ ...problem, turns: k }, 7, known))] : straight;
  const sheet = (w: number, h: number, cells: Cells) => cells.cost + w * 0.2 + Math.max(0, w - page) * 0.6 + (turns ? Math.max(0, w - 1.2 * page) * 8 + (straight.includes(cells) ? 0 : 260) : 0) + h * 0.35;
  // If a node has very many arrows without a label, they leave it (or come to it) as one line with branches. An arrow is in one bundle only, so no line shows an arrow that is not in the text.
  const count = (k: 'from' | 'to', i: number) => g.edges.filter(e => e[k] === i && !e.label && !e.rim).length, bundles = g.edges.map(e => { if (e.label || e.rim || e.dashed || isLoop(e)) return undefined; const out = count('from', e.from), into = count('to', e.to); return Math.max(out, into) < HUB ? undefined : out >= into ? e.from : -1 - e.to; });
  // If no drawing is good with the usual distances, only the best arrangements get a second try with more space. A label between two near arrows is a reason too.
  const big = g.nodes.length > 16 || arrows.length > 24, huge = g.nodes.length > 24 || arrows.length > 40; let tries = big ? all.slice(0, 4) : all; const scores = new Map<Cells, number>();
  for (const extra of huge ? [0, 48] : big ? [0, 24, 72] : [0, 12, 24, 56, 96]) { let useful = false;
    for (const cells of tries) {
      const f = geometry(g, cells, style, extra); let frames = [...f.groups, ...f.lanes, ...(f.lanes.length ? [{ x: f.lanes[0].x, y: 0, w: f.laneTitle, h: f.lanes.at(-1)!.y + f.lanes.at(-1)!.h }] : [])];
      // The drawing is at least as large as its boxes. That gives the largest cost that the arrows can have.
      const sides = [...f.nodes, ...frames], W = Math.max(...sides.map(b => b.x + b.w)) - Math.min(...sides.map(b => b.x)), H = Math.max(...sides.map(b => b.y + b.h)) - Math.min(...sides.map(b => b.y));
      const rim = (e: GraphEdge, k: 0 | 1): Box => { const q = e.rim?.[k]; return q === undefined ? f.nodes[k ? e.to : e.from] : f.groups[q]; };
      const r = route({ boxes: f.nodes, edges: arrows.map(e => ({ bundle: bundles[g.edges.indexOf(e)], out: (e.rim?.[0] !== undefined ? rimPorts(rim(e, 0), rim(e, 1)) : e.out?.(f.nodes[e.from], rim(e, 1))) ?? tallPorts(g.nodes[e.from], f.nodes[e.from], f.nodes[e.to]), in: (e.rim?.[1] !== undefined ? rimPorts(rim(e, 1), rim(e, 0)) : e.in?.(f.nodes[e.to], rim(e, 0))) ?? tallPorts(g.nodes[e.to], f.nodes[e.to], f.nodes[e.from]), from: rim(e, 0), to: rim(e, 1), back: e.kind !== 'forward', weight: e.weight, dashed: e.dashed, avoid: f.groups.filter((_, k) => !inGroup(e.from, k) && !inGroup(e.to, k)) })), walls: f.walls, frames, xs: f.xs, ys: f.ys, mids: f.mids, quick: huge, avoidCost: g.even ? 6 : 1, stub: Math.max(style.shape.head + 6, ...g.edges.map(e => Math.max(...e.heads ?? [0]) + 6)) }, best ? best.score - sheet(g.down ? H : W, g.down ? W : H, cells) : Infinity);
      if (!r) continue; useful = true;
      if (g.down) { for (const k of ['nodes', 'groups', 'lanes', 'walls'] as const) f[k] = f[k].map(turn); r.paths = r.paths.map(p => p.map(turnPt)); frames = frames.map(turn); }
      const paths: Pt[][] = g.edges.map(e => r.paths[arrows.indexOf(e)] ?? []); let tight = 0;
      // If there is no clear way, the arrow goes through the middle of the space. An arrow must not disappear.
      g.edges.forEach((e, i) => { if (paths[i].length || isLoop(e)) return; const a = g.down ? turn(rim(e, 0)) : rim(e, 0), b = g.down ? turn(rim(e, 1)) : rim(e, 1), x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y, my = (y1 + y2) / 2; paths[i] = [{ x: x1, y: y1 }, { x: x1, y: my }, { x: x2, y: my }, { x: x2, y: y2 }]; tight++; });
      g.edges.forEach((e, i) => { if (!isLoop(e)) return; const q = loop(f.nodes[e.from], sizes[i], paths, f.walls); paths[i] = q.path; if (!q.clear) tight++; });
      // Two straight arrows between the same nodes are at equal distances from the middle.
      center(g.edges, paths, f.nodes);
      // A closed group gets the size that its nodes and arrows need.
      g.groups.forEach((q, k) => { if (!q.closed) return; const b = f.groups[k], all = [...f.nodes.flatMap(o => [{ x: o.x, y: o.y }, { x: o.x + o.w, y: o.y + o.h }]), ...paths.flat()], x = Math.min(...all.map(o => o.x)) - PAD, y = Math.min(...all.map(o => o.y)) - snap(lineHeight(style, 'zone') + 18);
        Object.assign(b, { x, y, w: Math.max(...all.map(o => o.x)) + PAD - x, h: Math.max(...all.map(o => o.y)) + PAD - y }); Object.assign(f.walls[k], { x: b.x + 8, y: b.y + 4 }); });
      const peerings = g.peerings.map(p => peer(f.groups[p.a], f.groups[p.b], paths, f.walls));
      const taken = [...f.nodes, ...paths.flatMap(strips)], ends = g.edges.map((e, i): [Box | null, Box | null] => { const p = paths[i]; if (!e.ends || p.length < 2) return [null, null];
        const one = (k: 0 | 1): Box | null => { const t = e.ends![k]; if (!t) return null; const b = endLabel(k ? p.at(-1)! : p[0], k ? p.at(-2)! : p[1], labelSize(style, 'label', t), e.heads?.[k] ?? 0, taken); if (taken.some(o => overlaps(b, o, 1))) tight++; taken.push(b); return b; }; return [one(0), one(1)]; });
      const labels = placeLabels({ paths: [...paths, ...peerings], sizes, boxes: [...f.nodes, ...ends.flat().filter(b => !!b)], walls: f.walls, frames, early: g.edges.map(e => !!e.answer) });
      const points = [...paths.flat(), ...frames.flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }]), ...f.nodes.flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }]), ...labels.at.flatMap(b => b ? [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }] : [])];
      const x = Math.floor(Math.min(...points.map(p => p.x)) / 4) * 4, y = Math.floor(Math.min(...points.map(p => p.y)) / 4) * 4, area = { x, y, w: Math.max(...points.map(p => p.x)) - x, h: Math.max(...points.map(p => p.y)) - y };
      const score = r.cost + labels.cost * 1.5 + (labels.missing + tight) * 1500 + sheet(area.w, area.h, cells);
      if (!extra) scores.set(cells, score);
      if (!best || score < best.score) best = { score, placed: { ...f, paths, hops: crossings(paths, g.edges, bundles), labels: labels.at.slice(0, g.edges.length), ends, peerings: peerings.map((line, i) => ({ line, label: labels.at[g.edges.length + i] })), area, crowded: labels.missing, crossed: 0 } };
      (best as any).ok ||= labels.missing + tight === 0 && r.cost < 5000 + (big ? 300 * arrows.length : 0) && (extra >= 24 || !labels.squeezed);
    }
    if ((best as any).ok || !useful) break;
    if (!extra) { const limit = [...scores.values()].sort((a, b) => a - b)[3] ?? Infinity; tries = all.filter(c => (scores.get(c) ?? Infinity) <= limit); }
  }
  best!.placed.crossed = best!.placed.hops.reduce((s, h) => s + h.length, 0);
  return best!.placed;
}

/** A drawing with areas or lanes that is wider than a page goes down, not to the right, if that makes it narrower. With a `size` for the page, this is so for each drawing. */
export function layoutPage(g: Graph, style: Style, size?: { w: number; h: number }): Placed & { down: boolean } {
  const { w: PW, h: PH } = size ?? { w: PAGE, h: PAGE * 0.8 }, known: Known = new Map(), draw = (g: Graph, turning?: boolean) => ({ ...layoutGraph(g, style, turning, PW, known), down: !!g.down }), areas = !!size || g.groups.length > 0 || !!g.lanes;
  // The program knows the smallest width before it draws the arrows. If a different form is certainly better, it does not draw this one.
  const least = areas ? smallest(g, style, known) : 0, wide = least > PW * 1.1, right = wide ? null : draw(g); if (right && (right.area.w <= PW * 1.1 || !areas)) return right;
  // It can also turn into a new row, so the areas are beside each other and the nodes in them go down. The best form is near the form of a page.
  const form = (p: Placed) => Math.max(p.area.w / PW, p.area.h / PH) + (p.area.w > PW * 1.1 ? 1 : 0) + p.crossed * 0.1 + p.crowded;
  const others = [draw({ ...g, down: true }), ...(g.lanes ? [] : [draw(g, true)])], all = right ? [right, ...others] : others.some(p => form(p) < least / PW + 1) ? others : [draw(g), ...others];
  return all.reduce((a, b) => form(b) < form(a) ? b : a);
}

/** Draws, and gives more lines to each title that is wider than its group. A group is at least as wide as its widest node, or as the longest word of its title. */
export function fitTitles<T extends Placed>(g: Graph, style: Style, draw: (g: Graph) => T): T {
  const p = draw(g), long = g.groups.map((q, i) => !!q.title && textWidth(style, 'zone', q.title) > p.groups[i].w - 20); if (!long.some(Boolean)) return p;
  const inside = (x: GraphNode, i: number) => { for (let k = x.group; k >= 0; k = g.groups[k].parent) if (k === i) return true; return false; };
  g.groups.forEach((q, i) => { if (!long[i]) return; const mine = g.nodes.filter(x => inside(x, i)); q.lines = wrap(style, 'zone', q.title, Math.max(100, ...mine.map(x => x.w + 8)));
    const most = Math.max(...q.lines.map(t => textWidth(style, 'zone', t))) - 8; if (mine.length && most > Math.max(...mine.map(x => x.w))) mine[0].room = Math.max(mine[0].room ?? 0, snap(most, 8)); });
  return draw(g);
}
/** The title of a group, in the top left corner of its box. */
export const titleMarks = (style: Style, q: GraphGroup, b: Box): Mark[] => (q.lines ?? [q.title]).map((t, k) => textMark('zone', t, b.x + 12, b.y + 8 + Math.round(lineHeight(style, 'zone') * (k + 0.8))));

const role = (f: Set<string>): LineRole => f.has('return') ? 'return' : f.has('async') ? 'async' : f.has('manual') ? 'manual' : 'flow';
/** The arrows of a type with the usual words `async`, `return` and `focal`, and their labels. */
export function arrowMarks(style: Style, links: Model['links'], p: Placed): Mark[] {
  return [...links.map((l, i): Mark => ({ t: 'line', role: role(l.flags), points: p.paths[i], hops: p.hops[i], arrow: true, focal: isFocal(l) })), ...links.flatMap((l, i) => { const b = p.labels[i]; return b ? [labelMark(style, 'label', l.args[0], b, isFocal(l))] : []; })];
}
/** The lines of the legend for these arrows. `box`: a box in the legend explains the focal colour. */
export function arrowLegend(style: Style, links: Model['links'], box: boolean, text: { return?: string; async?: string } = {}): LegendEntry[] {
  const used = (k: string) => links.some(l => !isFocal(l) && role(l.flags) === k), out: LegendEntry[] = [];
  if (!box && links.some(isFocal)) out.push({ line: 'flow', focal: true, text: word(style, 'Most important') });
  if (used('return')) out.push({ line: 'return', text: text.return ?? word(style, 'Return') }); if (used('async')) out.push({ line: 'async', text: text.async ?? word(style, 'Event') }); if (used('manual')) out.push({ line: 'manual', text: word(style, 'By hand') });
  return out;
}
