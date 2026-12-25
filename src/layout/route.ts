// Draws the arrows between boxes that have a position. All lines are horizontal or vertical. Each arrow
// takes the cheapest path in a grid of tracks: it goes around the boxes, and stays away from the others.
import { overlaps, type Box, type Pt } from '../scene.ts';

export type REdge = { from: Box; to: Box; back: boolean; weight: number; dashed: boolean; /** Groups that this arrow does not belong to. It goes around them if possible. */ avoid: Box[]; /** The places where the arrow can start and end, if they are not the usual ones. */ out?: Port[]; in?: Port[] };
export type RInput = {
  boxes: Box[]; edges: REdge[];
  /** Areas that no line can go through, such as the name of a group. */ walls: Box[];
  /** Borders of groups and lanes. A line can cross them, but it cannot run along them. */ frames: Box[];
  xs: number[]; ys: number[];
  /** Middle of each corridor. A bend looks best there. */ mids: { x: number[]; y: number[] };
  stub: number;
  /** How bad it is to go through a group in `avoid`. */ avoidCost?: number;
};
export type Routed = { paths: Pt[][]; cost: number };

const GAP = 12, CLEAR = 9;
type Seg = { h: boolean; c: number; a: number; b: number; edge: number };       // c: the fixed coordinate; a..b: the other one
const segs = (p: Pt[], edge: number): Seg[] => p.slice(1).map((q, i) => { const o = p[i], h = o.y === q.y; return { h, c: h ? o.y : o.x, a: h ? Math.min(o.x, q.x) : Math.min(o.y, q.y), b: h ? Math.max(o.x, q.x) : Math.max(o.y, q.y), edge }; });

export type Port = { p: Pt; dir: number; off: number };                                // dir: 0 right, 1 down, 2 left, 3 up
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
export function ports(b: Box): Port[] {
  const out: Port[] = [], cy = b.y + b.h / 2, cx = b.x + b.w / 2;
  if (b.h < 48) { const wide = b.w >= 72 ? 3 : 1; for (const d of [0, -8, 8]) if (b.h / 2 - Math.abs(d) >= 4) out.push({ p: { x: b.x + b.w, y: cy + d }, dir: 0, off: Math.abs(d) * 3 }, { p: { x: b.x, y: cy + d }, dir: 2, off: Math.abs(d) * 3 }, { p: { x: cx + d * wide, y: b.y + b.h }, dir: 1, off: Math.abs(d) * 3 }, { p: { x: cx + d * wide, y: b.y }, dir: 3, off: Math.abs(d) * 3 }); return out; }
  const v = Math.min(24, b.h / 2 - 12);                                        // far from the middle, so that a label fits between two lines
  for (const d of [0, -v, v]) if (v >= 12 || !d) out.push({ p: { x: b.x + b.w, y: cy + d }, dir: 0, off: Math.abs(d) }, { p: { x: b.x, y: cy + d }, dir: 2, off: Math.abs(d) });
  for (const d of [0, -24, 24]) if (b.w / 2 - Math.abs(d) >= 12) out.push({ p: { x: cx + d, y: b.y + b.h }, dir: 1, off: Math.abs(d) }, { p: { x: cx + d, y: b.y }, dir: 3, off: Math.abs(d) });
  return out;
}

export function route(inp: RInput): Routed {
  const px = new Set(inp.xs), py = new Set(inp.ys);
  for (const q of [...inp.boxes.flatMap(ports), ...inp.edges.flatMap(e => [...e.out ?? [], ...e.in ?? []])]) q.dir % 2 ? px.add(q.p.x) : py.add(q.p.y);
  const xs = [...px].sort((a, b) => a - b), ys = [...py].sort((a, b) => a - b), X = xs.length, Y = ys.length;
  const xi = new Map(xs.map((v, i) => [v, i])), yi = new Map(ys.map((v, i) => [v, i]));
  const blockedH = new Uint8Array(X * Y), blockedV = new Uint8Array(X * Y);      // the piece from (i, j) to the next one
  const solid = [...inp.boxes.map(b => ({ x: b.x - CLEAR, y: b.y - CLEAR, w: b.w + 2 * CLEAR, h: b.h + 2 * CLEAR })), ...inp.walls.map(b => ({ x: b.x - 3, y: b.y - 3, w: b.w + 6, h: b.h + 6 }))];
  const hitH = (y: number, a: number, b: number) => solid.some(s => y > s.y && y < s.y + s.h && a < s.x + s.w && b > s.x) || inp.frames.some(f => (Math.abs(y - f.y) < 6 || Math.abs(y - f.y - f.h) < 6) && a < f.x + f.w && b > f.x);
  const hitV = (x: number, a: number, b: number) => solid.some(s => x > s.x && x < s.x + s.w && a < s.y + s.h && b > s.y) || inp.frames.some(f => (Math.abs(x - f.x) < 6 || Math.abs(x - f.x - f.w) < 6) && a < f.y + f.h && b > f.y);
  for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { if (i + 1 < X && hitH(ys[j], xs[i], xs[i + 1])) blockedH[j * X + i] = 1; if (j + 1 < Y && hitV(xs[i], ys[j], ys[j + 1])) blockedV[j * X + i] = 1; }
  const offX = xs.map(x => Math.min(12, ...inp.mids.x.map(m => Math.abs(m - x) / 6))), offY = ys.map(y => Math.min(12, ...inp.mids.y.map(m => Math.abs(m - y) / 6)));

  const paths: Pt[][] = inp.edges.map(() => []), costs = inp.edges.map(() => 0);
  const N = X * Y * 4, dist = new Float64Array(N), prev = new Int32Array(N);

  // The place where a port meets the grid, at a distance that has room for the arrowhead.
  const meet = (q: Port): number => {
    if (q.dir % 2 === 0) { const j = yi.get(q.p.y)!; let i = -1; if (q.dir === 0) i = xs.findIndex(x => x >= q.p.x + inp.stub); else for (let k = X - 1; k >= 0; k--) if (xs[k] <= q.p.x - inp.stub) { i = k; break; } return i < 0 ? -1 : j * X + i; }
    const i = xi.get(q.p.x)!; let j = -1; if (q.dir === 1) j = ys.findIndex(y => y >= q.p.y + inp.stub); else for (let k = Y - 1; k >= 0; k--) if (ys[k] <= q.p.y - inp.stub) { j = k; break; } return j < 0 ? -1 : j * X + i;
  };
  const clearStub = (q: Port, v: number, own: Box) => { const s: Box = q.dir % 2 === 0 ? { x: Math.min(q.p.x, xs[v % X]), y: q.p.y, w: Math.abs(q.p.x - xs[v % X]), h: 0 } : { x: q.p.x, y: Math.min(q.p.y, ys[(v / X) | 0]), w: 0, h: Math.abs(q.p.y - ys[(v / X) | 0]) };
    return !inp.boxes.some(b => b !== own && overlaps(s, b, CLEAR)) && !inp.walls.some(b => overlaps(s, b, 2)); };

  const one = (e: number): void => {
    const E = inp.edges[e], others: Seg[] = paths.flatMap((p, i) => i === e ? [] : segs(p, i)), H = others.filter(s => s.h), V = others.filter(s => !s.h);
    // The extra cost of one piece of line, because of the arrows that are there now.
    const extra = (h: boolean, c: number, a: number, b: number) => { let k = 0;
      for (const s of h ? H : V) { const d = Math.abs(s.c - c); if (d < GAP && s.a < b + 8 && s.b > a - 8) k += (d < 2 ? 900 : 260); }
      for (const s of h ? V : H) if (s.c > a && s.c <= b && s.a < c && s.b > c) k += 70;
      for (const g of E.avoid) if (h ? c > g.y && c < g.y + g.h && a < g.x + g.w && b > g.x : c > g.x && c < g.x + g.w && a < g.y + g.h && b > g.y) k += (20 + (b - a) * 2) * (inp.avoidCost ?? 1); return k; };
    const memo = new Map<number, number>(), piece = (h: boolean, i: number, j: number) => { const k = (j * X + i) * 2 + (h ? 1 : 0); let v = memo.get(k); if (v === undefined) memo.set(k, v = h ? extra(true, ys[j], xs[i], xs[i + 1]) : extra(false, xs[i], ys[j], ys[j + 1])); return v; };
    dist.fill(Infinity); prev.fill(-1);
    const heap: [number, number][] = [], push = (d: number, s: number) => { let i = heap.length; heap.push([d, s]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] < d || heap[p][0] === d && heap[p][1] <= s) break; heap[i] = heap[p]; i = p; } heap[i] = [d, s]; };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && (heap[c + 1][0] < heap[c][0] || heap[c + 1][0] === heap[c][0] && heap[c + 1][1] < heap[c][1])) c++; if (heap[c][0] > last[0] || heap[c][0] === last[0] && heap[c][1] >= last[1]) break; heap[i] = heap[c]; i = c; } heap[i] = last; } return top; };
    // Two arrows from one column to the same box go to the same side of it. The same is true for two arrows that leave a box.
    const pair = (a: 'from' | 'to', b: 'from' | 'to') => !E.back && E.from.y !== E.to.y && E.to.x > E.from.x + E.from.w && inp.edges.filter(o => o.from === E[a] || o.to === E[a]).length < 5 && inp.edges.filter(o => o[a] === E[a]).length === 2 && !inp.edges.some(o => o[b] === E[a] && inp.edges.some(q => q[a] === E[a] && q[b] === o[a])) && inp.edges.some(o => o !== E && !o.back && !o.dashed && o[a] === E[a] && Math.abs(o[b].x + o[b].w / 2 - E[b].x - E[b].w / 2) < 8), joins = pair('to', 'from'), splits = pair('from', 'to');
    const portCost = (q: Port, start: boolean) => { let k = q.off * 1.2; if (E.back && q.dir % 2 === 0 && E.from.y === E.to.y) k += 30; const right = E.to.x > E.from.x + E.from.w, left = E.to.x + E.to.w < E.from.x;
      if (!start && q.dir % 2 === 1 && joins) k += 70; if (start && q.dir % 2 === 1 && splits) k += 70;
      if (!E.back) { if (start && q.dir === 2 && !left) k += 60; if (!start && q.dir === 0 && !left) k += 60; } if (!E.back && q.dir % 2 === 1 && (right || left) && E.from.y === E.to.y) k += 20; return k; };
    const from = new Map<number, Port>(), goal = new Map<number, [Port, number]>();
    for (const q of E.out ?? ports(E.from)) { const v = meet(q); if (v < 0 || !clearStub(q, v, E.from)) continue; const x = xs[v % X], y = ys[(v / X) | 0], h = q.dir % 2 === 0;
      const d = portCost(q, true) + Math.abs(x - q.p.x) + Math.abs(y - q.p.y) + (h ? extra(true, y, Math.min(x, q.p.x), Math.max(x, q.p.x)) : extra(false, x, Math.min(y, q.p.y), Math.max(y, q.p.y))), s = v * 4 + q.dir; if (d < dist[s]) { dist[s] = d; from.set(s, q); push(d, s); } }
    for (const q of E.in ?? ports(E.to)) { const v = meet(q); if (v < 0 || !clearStub(q, v, E.to)) continue; const x = xs[v % X], y = ys[(v / X) | 0], h = q.dir % 2 === 0;
      const d = portCost(q, false) + Math.abs(x - q.p.x) + Math.abs(y - q.p.y) + (h ? extra(true, y, Math.min(x, q.p.x), Math.max(x, q.p.x)) : extra(false, x, Math.min(y, q.p.y), Math.max(y, q.p.y))), s = v * 4 + (q.dir + 2) % 4; if (!goal.has(s) || goal.get(s)![1] > d) goal.set(s, [q, d]); }
    let best = Infinity, end = -1;
    while (heap.length) { const [d, s] = pop(); if (d > dist[s]) continue; if (d >= best) break;
      const g = goal.get(s); if (g && d + g[1] < best) { best = d + g[1]; end = s; }
      const v = s >> 2, dir = s & 3, i = v % X, j = (v / X) | 0;
      const go = (nd: number, ns: number) => { if (nd < dist[ns]) { dist[ns] = nd; prev[ns] = s; push(nd, ns); } };
      for (const t of [1, 3]) { const nd = (dir + t) % 4; go(d + 46 + (nd % 2 ? offX[i] : offY[j]), v * 4 + nd); }
      const a = i + DX[dir], b = j + DY[dir]; if (a < 0 || b < 0 || a >= X || b >= Y) continue;
      if (dir % 2 === 0) { const k = Math.min(i, a); if (!blockedH[j * X + k]) go(d + xs[k + 1] - xs[k] + piece(true, k, j), (b * X + a) * 4 + dir); }
      else { const k = Math.min(j, b); if (!blockedV[k * X + i]) go(d + ys[k + 1] - ys[k] + piece(false, i, k), (b * X + a) * 4 + dir); } }
    if (end < 0) { paths[e] = []; costs[e] = 5000; return; }
    const pts: Pt[] = [goal.get(end)![0].p]; let s = end; for (;;) { const v = s >> 2; pts.push({ x: xs[v % X], y: ys[(v / X) | 0] }); if (prev[s] < 0) break; s = prev[s]; }
    pts.push(from.get(s)!.p); paths[e] = simple(pts.reverse()); costs[e] = best;
  };

  const len = (e: REdge) => Math.abs(e.from.x + e.from.w / 2 - e.to.x - e.to.w / 2) + Math.abs(e.from.y - e.to.y);
  const order = inp.edges.map((_, i) => i).sort((a, b) => inp.edges[b].weight - inp.edges[a].weight || len(inp.edges[a]) - len(inp.edges[b]) || a - b);
  const attempt = (list: number[]) => { paths.fill([]); costs.fill(0); for (const e of list) one(e);
    let total = costs.reduce((a, b) => a + b, 0), kept = [...paths], each = [...costs];
    for (let round = 0; round < 3; round++) { for (const e of list) one(e); const now = costs.reduce((a, b) => a + b, 0); if (now >= total - 0.01) break; total = now; kept = [...paths]; each = [...costs]; }
    return { paths: kept, cost: total, each }; };
  const first = attempt(order);
  // An arrow can take the place that a different one needs more. So the arrow with the longest way round is the first one in a second attempt.
  const round = first.each.map((c, e) => c - len(inp.edges[e])), worst = order.reduce((a, e) => round[e] > round[a] ? e : a, order[0]); if (worst === undefined || worst === order[0] || round[worst] < 120) return first;
  const second = attempt([worst, ...order.filter(e => e !== worst)]); return second.cost < first.cost - 0.01 ? second : first;
}

function simple(p: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const q of p) { const a = out.at(-1), b = out.at(-2); if (a && a.x === q.x && a.y === q.y) continue; if (a && b && (a.x === b.x && a.x === q.x || a.y === b.y && a.y === q.y)) out[out.length - 1] = q; else out.push(q); }
  return out;
}

/** The points where two arrows cross. The less important arrow gets the small arc. */
export function crossings(paths: Pt[][], edges: { weight: number; dashed: boolean }[]): Pt[][] {
  const hops: Pt[][] = paths.map(() => []), all = paths.flatMap((p, i) => segs(p, i));
  for (const h of all) if (h.h) for (const v of all) if (!v.h && v.edge !== h.edge && v.c > h.a && v.c < h.b && h.c > v.a && h.c < v.b) {
    const rank = (i: number) => (edges[i].dashed ? 0 : 1) + edges[i].weight, room = (s: Seg, c: number) => c - s.a >= 14 && s.b - c >= 14;
    const first = rank(h.edge) <= rank(v.edge) ? h : v, second = first === h ? v : h, other = (s: Seg) => s === h ? v.c : h.c;
    const pick = room(first, other(first)) ? first : room(second, other(second)) ? second : null; if (pick) hops[pick.edge].push({ x: v.c, y: h.c }); }
  return hops;
}
