// Draws the arrows between boxes that have a position. All lines are horizontal or vertical. Each arrow
// takes the cheapest path in a grid of tracks: it goes around the boxes, and stays away from the others.
import { overlaps, type Box, type Pt } from '../scene.ts';

export type REdge = { /** Arrows with the same number can share a line. */ bundle?: number; from: Box; to: Box; back: boolean; weight: number; dashed: boolean; /** Groups that this arrow does not belong to. It goes around them if possible. */ avoid: Box[]; /** The places where the arrow can start and end, if they are not the usual ones. */ out?: Port[]; in?: Port[] };
export type RInput = {
  boxes: Box[]; edges: REdge[];
  /** Areas that no line can go through, such as the name of a group. */ walls: Box[];
  /** Borders of groups and lanes. A line can cross them, but it cannot run along them. */ frames: Box[];
  xs: number[]; ys: number[];
  /** Middle of each corridor. A bend looks best there. */ mids: { x: number[]; y: number[] };
  stub: number;
  /** For a very large drawing: a faster search, which gives a good way but not always the best one. */ quick?: boolean;
  /** How bad it is to go through a group in `avoid`. */ avoidCost?: number;
};
export type Routed = { paths: Pt[][]; cost: number };

const GAP = 12, CLEAR = 9;
type Seg = { h: boolean; c: number; a: number; b: number; edge: number };       // c: the fixed coordinate; a..b: the other one
const segs = (p: Pt[], edge: number): Seg[] => p.slice(1).map((q, i) => { const o = p[i], h = o.y === q.y; return { h, c: h ? o.y : o.x, a: h ? Math.min(o.x, q.x) : Math.min(o.y, q.y), b: h ? Math.max(o.x, q.x) : Math.max(o.y, q.y), edge }; });

export type Port = { p: Pt; dir: number; off: number };                                // dir: 0 right, 1 down, 2 left, 3 up
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], TURN = 46;
export function ports(b: Box): Port[] {
  const out: Port[] = [], cy = b.y + b.h / 2, cx = b.x + b.w / 2;
  if (b.h < 48) { const wide = b.w >= 72 ? 3 : 1; for (const d of [0, -8, 8]) if (b.h / 2 - Math.abs(d) >= 4) out.push({ p: { x: b.x + b.w, y: cy + d }, dir: 0, off: Math.abs(d) * 3 }, { p: { x: b.x, y: cy + d }, dir: 2, off: Math.abs(d) * 3 }, { p: { x: cx + d * wide, y: b.y + b.h }, dir: 1, off: Math.abs(d) * 3 }, { p: { x: cx + d * wide, y: b.y }, dir: 3, off: Math.abs(d) * 3 }); return out; }
  const v = Math.min(24, b.h / 2 - 12);                                        // far from the middle, so that a label fits between two lines
  for (const d of [0, -v, v]) if (v >= 12 || !d) out.push({ p: { x: b.x + b.w, y: cy + d }, dir: 0, off: Math.abs(d) }, { p: { x: b.x, y: cy + d }, dir: 2, off: Math.abs(d) });
  for (const d of [0, -24, 24]) if (b.w / 2 - Math.abs(d) >= 12) out.push({ p: { x: cx + d, y: b.y + b.h }, dir: 1, off: Math.abs(d) }, { p: { x: cx + d, y: b.y }, dir: 3, off: Math.abs(d) });
  return out;
}

/** A list that gives the smallest key first. */
class Heap {
  size = 0; state = 0; private key = new Float64Array(1 << 12); private cost = new Float64Array(1 << 12); private item = new Int32Array(1 << 12);
  least() { return this.key[0]; }
  push(key: number, cost: number, item: number) {
    if (this.size === this.key.length) { const more = <T extends Float64Array | Int32Array>(old: T, next: T) => { next.set(old); return next; }, n = this.size * 2; this.key = more(this.key, new Float64Array(n)); this.cost = more(this.cost, new Float64Array(n)); this.item = more(this.item, new Int32Array(n)); }
    let i = this.size++; while (i) { const p = (i - 1) >> 1; if (this.key[p] <= key) break; this.key[i] = this.key[p]; this.cost[i] = this.cost[p]; this.item[i] = this.item[p]; i = p; }
    this.key[i] = key; this.cost[i] = cost; this.item[i] = item;
  }
  /** Removes the first one. It gives the cost, and puts the item in `state`. */
  pop(): number {
    const { key, cost, item } = this, top = cost[0], n = --this.size, k = key[n], c = cost[n], s = item[n]; this.state = item[0];
    let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && key[q + 1] < key[q]) q++; if (key[q] >= k) break; key[i] = key[q]; cost[i] = cost[q]; item[i] = item[q]; i = q; }
    key[i] = k; cost[i] = c; item[i] = s; return top;
  }
}
/** The memory of the search. A value is correct only if `seen` has the number of the current run, so nothing has to be erased. */
const memory = (n: number) => ({ dist: new Float64Array(n), seen: new Int32Array(n), left: new Float64Array(n), prev: new Int32Array(n), piece: new Float64Array(n), pieceSeen: new Int32Array(n), heap: new Heap(), run: 0 });
let work = memory(1 << 14);

/** The program does not need a result that costs more than `limit`. The result is then `null`, so that it does not lose time. */
export function route(inp: RInput, limit = Infinity): Routed | null {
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

  const paths: Pt[][] = inp.edges.map(() => []), costs = inp.edges.map(() => 0), lines: Seg[][] = inp.edges.map(() => []);       // `lines`: the pieces of each path
  const N = X * Y * 4; if (work.dist.length < N) work = memory(N * 2);
  const { dist, seen, left, prev, piece, pieceSeen, heap } = work;

  // The place where a port meets the grid, at a distance that has room for the arrowhead.
  const meet = (q: Port): number => {
    if (q.dir % 2 === 0) { const j = yi.get(q.p.y)!; let i = -1; if (q.dir === 0) i = xs.findIndex(x => x >= q.p.x + inp.stub); else for (let k = X - 1; k >= 0; k--) if (xs[k] <= q.p.x - inp.stub) { i = k; break; } return i < 0 ? -1 : j * X + i; }
    const i = xi.get(q.p.x)!; let j = -1; if (q.dir === 1) j = ys.findIndex(y => y >= q.p.y + inp.stub); else for (let k = Y - 1; k >= 0; k--) if (ys[k] <= q.p.y - inp.stub) { j = k; break; } return j < 0 ? -1 : j * X + i;
  };
  const clearStub = (q: Port, v: number, own: Box) => { const s: Box = q.dir % 2 === 0 ? { x: Math.min(q.p.x, xs[v % X]), y: q.p.y, w: Math.abs(q.p.x - xs[v % X]), h: 0 } : { x: q.p.x, y: Math.min(q.p.y, ys[(v / X) | 0]), w: 0, h: Math.abs(q.p.y - ys[(v / X) | 0]) };
    return !inp.boxes.some(b => b !== own && overlaps(s, b, CLEAR)) && !inp.walls.some(b => overlaps(s, b, 2)); };

  // The places where each arrow can start and end. They do not depend on the other arrows.
  type End = { q: Port; v: number; cost: number };
  const ends = inp.edges.map(E => {
    // Two arrows from one column to the same box go to the same side of it. The same is true for two arrows that leave a box.
    const pair = (a: 'from' | 'to', b: 'from' | 'to') => !E.back && E.from.y !== E.to.y && E.to.x > E.from.x + E.from.w && inp.edges.filter(o => o.from === E[a] || o.to === E[a]).length < 5 && inp.edges.filter(o => o[a] === E[a]).length === 2 && !inp.edges.some(o => o[b] === E[a] && inp.edges.some(q => q[a] === E[a] && q[b] === o[a])) && inp.edges.some(o => o !== E && !o.back && !o.dashed && o[a] === E[a] && Math.abs(o[b].x + o[b].w / 2 - E[b].x - E[b].w / 2) < 8), joins = pair('to', 'from'), splits = pair('from', 'to');
    const portCost = (q: Port, start: boolean) => { let k = q.off * 1.2; if (E.back && q.dir % 2 === 0 && E.from.y === E.to.y) k += 30; const right = E.to.x > E.from.x + E.from.w, left = E.to.x + E.to.w < E.from.x;
      if (!start && q.dir % 2 === 1 && joins) k += 70; if (start && q.dir % 2 === 1 && splits) k += 70;
      if (!E.back) { if (start && q.dir === 2 && !left) k += 60; if (!start && q.dir === 0 && !left) k += 60; } if (!E.back && q.dir % 2 === 1 && (right || left) && E.from.y === E.to.y) k += 20; return k; };
    const list = (start: boolean, box: Box, given?: Port[]) => (given ?? ports(box)).flatMap((q): End[] => { const v = meet(q); return v < 0 || !clearStub(q, v, box) ? [] : [{ q, v, cost: portCost(q, start) + Math.abs(xs[v % X] - q.p.x) + Math.abs(ys[(v / X) | 0] - q.p.y) }]; });
    return { out: list(true, E.from, E.out), in: list(false, E.to, E.in) };
  });

  const one = (e: number): void => {
    const E = inp.edges[e], H: Seg[] = [], V: Seg[] = []; lines.forEach((l, i) => { if (i !== e && (E.bundle === undefined || inp.edges[i].bundle !== E.bundle)) for (const s of l) (s.h ? H : V).push(s); });
    // The extra cost of one piece of line, because of the arrows that are there now. Each row and each column of the grid has its own short list of arrows.
    type Lane = { near: Seg[]; cross: Seg[]; avoid: Box[] };
    const laneOf = (h: boolean, c: number): Lane => ({ near: (h ? H : V).filter(s => Math.abs(s.c - c) < GAP), cross: (h ? V : H).filter(s => s.a < c && s.b > c), avoid: E.avoid.filter(g => h ? c > g.y && c < g.y + g.h : c > g.x && c < g.x + g.w) });
    const extra = (h: boolean, c: number, a: number, b: number, lane: Lane) => { let k = 0;
      for (const s of lane.near) if (s.a < b + 8 && s.b > a - 8) k += (Math.abs(s.c - c) < 2 ? 900 : 260);
      for (const s of lane.cross) if (s.c > a && s.c <= b) k += 70;
      for (const g of lane.avoid) if (h ? a < g.x + g.w && b > g.x : a < g.y + g.h && b > g.y) k += (20 + (b - a) * 2) * (inp.avoidCost ?? 1); return k; };
    const rows: Lane[] = [], cols: Lane[] = [], run = ++work.run;
    const pieceCost = (h: boolean, i: number, j: number) => { const k = (j * X + i) * 2 + (h ? 1 : 0); if (pieceSeen[k] === run) return piece[k]; pieceSeen[k] = run;
      return piece[k] = h ? extra(true, ys[j], xs[i], xs[i + 1], rows[j] ??= laneOf(true, ys[j])) : extra(false, xs[i], ys[j], ys[j + 1], cols[i] ??= laneOf(false, xs[i])); };
    const stub = ({ q, v, cost }: End) => { const x = xs[v % X], y = ys[(v / X) | 0]; return cost + (q.dir % 2 === 0 ? extra(true, y, Math.min(x, q.p.x), Math.max(x, q.p.x), rows[(v / X) | 0] ??= laneOf(true, y)) : extra(false, x, Math.min(y, q.p.y), Math.max(y, q.p.y), cols[v % X] ??= laneOf(false, x))); };

    const from = new Map<number, [Port, number]>(), goal = new Map<number, [Port, number]>();
    for (const o of ends[e].out) { const d = stub(o), s = o.v * 4 + o.q.dir; if (!from.has(s) || d < from.get(s)![1]) from.set(s, [o.q, d]); }
    for (const o of ends[e].in) { const d = stub(o), s = o.v * 4 + (o.q.dir + 2) % 4; if (!goal.has(s) || goal.get(s)![1] > d) goal.set(s, [o.q, d]); }
    // The search goes first to the places that can be on a short path: `rest` is never more than the real cost from there to the end.
    const G = goal.size, gx = new Float64Array(G), gy = new Float64Array(G), gc = new Float64Array(G), gt = new Int32Array(G); { let k = 0; for (const [s, [, d]] of goal) { gx[k] = xs[(s >> 2) % X]; gy[k] = ys[((s >> 2) / X) | 0]; gt[k] = s & 3; gc[k++] = d; } }
    const rest = (s: number) => { const v = s >> 2, x = xs[v % X], y = ys[(v / X) | 0], dir = s & 3, ox = DX[dir], oy = DY[dir]; let least = Infinity;
      for (let k = 0; k < G; k++) { const dx = gx[k] - x, dy = gy[k] - y, far = (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy) + gc[k]; if (far >= least) continue;
        const t = gt[k], on = dx * ox + dy * oy, turn = (t - dir) & 3, turns = turn === 2 ? 2 : turn ? (on >= 0 && dx * DX[t] + dy * DY[t] >= 0 ? 1 : 3) : on < 0 ? 4 : (ox ? dy : dx) ? 2 : 0;
        const all = far + turns * TURN; if (all < least) least = all; }
      return least; };
    heap.size = 0; const reach = (s: number, d: number, back: number) => { if (seen[s] !== run) { seen[s] = run; left[s] = rest(s) * (inp.quick ? 1.5 : 1); } else if (dist[s] <= d) return; dist[s] = d; prev[s] = back; heap.push(d + left[s], d, s); };
    if (G) for (const [s, [, d]] of from) reach(s, d, -1);
    let best = Infinity, end = -1;
    while (heap.size && heap.least() <= best + 1e-6) { const d = heap.pop(), s = heap.state; if (d > dist[s]) continue; if (inp.quick && end >= 0) break;
      const g = goal.get(s); if (g) { const all = d + g[1]; if (all < best || all === best && (d < dist[end] || d === dist[end] && s < end)) { best = all; end = s; } }
      const v = s >> 2, dir = s & 3, i = v % X, j = (v / X) | 0;
      const turned = d + (TURN + (dir % 2 ? offY[j] : offX[i])); reach(v * 4 + (dir + 1) % 4, turned, s); reach(v * 4 + (dir + 3) % 4, turned, s);
      const a = i + DX[dir], b = j + DY[dir]; if (a < 0 || b < 0 || a >= X || b >= Y) continue;
      if (dir % 2 === 0) { const k = Math.min(i, a); if (!blockedH[j * X + k]) reach((b * X + a) * 4 + dir, d + xs[k + 1] - xs[k] + pieceCost(true, k, j), s); }
      else { const k = Math.min(j, b); if (!blockedV[k * X + i]) reach((b * X + a) * 4 + dir, d + ys[k + 1] - ys[k] + pieceCost(false, i, k), s); } }
    if (end < 0) { paths[e] = []; costs[e] = 5000; return; }
    // Go back from the end. If two ways have the same cost, the one with the smallest number is the best, so the search order has no effect.
    const before = (s: number): number => { if (inp.quick) return prev[s]; const v = s >> 2, dir = s & 3, i = v % X, j = (v / X) | 0, d = dist[s]; if (from.get(s)?.[1] === d) return -1; let found = -1;
      const take = (p: number, step: (d: number) => number) => { if (seen[p] === run && step(dist[p]) === d && (found < 0 || dist[p] < dist[found] || dist[p] === dist[found] && p < found)) found = p; };
      const turned = (q: number) => q + (TURN + (dir % 2 ? offX[i] : offY[j])); take(v * 4 + (dir + 1) % 4, turned); take(v * 4 + (dir + 3) % 4, turned);
      const a = i - DX[dir], b = j - DY[dir]; if (a < 0 || b < 0 || a >= X || b >= Y) return found;
      if (dir % 2 === 0) { const k = Math.min(i, a); if (!blockedH[j * X + k]) take((b * X + a) * 4 + dir, q => q + xs[k + 1] - xs[k] + pieceCost(true, k, j)); }
      else { const k = Math.min(j, b); if (!blockedV[k * X + i]) take((b * X + a) * 4 + dir, q => q + ys[k + 1] - ys[k] + pieceCost(false, i, k)); }
      return found; };
    const pts: Pt[] = [goal.get(end)![0].p]; let s = end; for (;;) { const v = s >> 2; pts.push({ x: xs[v % X], y: ys[(v / X) | 0] }); const p = before(s); if (p < 0) break; s = p; }
    pts.push(from.get(s)![0].p); paths[e] = simple(pts.reverse()); costs[e] = best;
  };

  const len = (e: REdge) => Math.abs(e.from.x + e.from.w / 2 - e.to.x - e.to.w / 2) + Math.abs(e.from.y - e.to.y);
  const order = inp.edges.map((_, i) => i).sort((a, b) => inp.edges[b].weight - inp.edges[a].weight || len(inp.edges[a]) - len(inp.edges[b]) || a - b);
  // If no other arrow has a new path, an arrow keeps its path.
  const moved = paths.map(() => 0), done = paths.map(() => 0); let time = 0;
  const again = (e: number) => { if (done[e] && moved.every((t, i) => i === e || t < done[e])) return; const old = paths[e]; one(e); done[e] = ++time; if (old.length !== paths[e].length || old.some((p, i) => p.x !== paths[e][i].x || p.y !== paths[e][i].y)) { moved[e] = time; lines[e] = segs(paths[e], e); } };
  const attempt = (list: number[]) => { paths.fill([]); lines.fill([]); costs.fill(0); done.fill(0); moved.fill(0); let sum = 0;
    for (const e of list) { again(e); sum += costs[e]; if (sum * 0.9 > limit) return null; }                 // the later rounds almost never make it more than 10% better
    let total = costs.reduce((a, b) => a + b, 0), kept = [...paths], each = [...costs];
    for (let round = 0; round < (inp.quick ? 1 : 3); round++) { for (const e of list) again(e); const now = costs.reduce((a, b) => a + b, 0); if (now >= total - 0.01) break; total = now; kept = [...paths]; each = [...costs]; }
    return { paths: kept, cost: total, each }; };
  const first = attempt(order); if (!first || inp.quick) return first;
  // An arrow can take the place that a different one needs more. So the arrow with the longest way round is the first one in a second attempt.
  const round = first.each.map((c, e) => c - len(inp.edges[e])), worst = order.reduce((a, e) => round[e] > round[a] ? e : a, order[0]); if (worst === undefined || worst === order[0] || round[worst] < 120 || first.cost * 0.95 > limit) return first;
  const second = attempt([worst, ...order.filter(e => e !== worst)]); return second && second.cost < first.cost - 0.01 ? second : first;
}

function simple(p: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const q of p) { const a = out.at(-1), b = out.at(-2); if (a && a.x === q.x && a.y === q.y) continue; if (a && b && (a.x === b.x && a.x === q.x || a.y === b.y && a.y === q.y)) out[out.length - 1] = q; else out.push(q); }
  return out;
}

/** The points where two arrows cross. The less important arrow gets the small arc. */
export function crossings(paths: Pt[][], edges: { weight: number; dashed: boolean }[], bundles: (number | undefined)[] = []): Pt[][] {
  const hops: Pt[][] = paths.map(() => []), all = paths.flatMap((p, i) => segs(p, i));
  for (const h of all) if (h.h) for (const v of all) if (!v.h && v.edge !== h.edge && (bundles[h.edge] === undefined || bundles[h.edge] !== bundles[v.edge]) && v.c > h.a && v.c < h.b && h.c > v.a && h.c < v.b) {
    const rank = (i: number) => (edges[i].dashed ? 0 : 1) + edges[i].weight, room = (s: Seg, c: number) => c - s.a >= 14 && s.b - c >= 14;
    const first = rank(h.edge) <= rank(v.edge) ? h : v, second = first === h ? v : h, other = (s: Seg) => s === h ? v.c : h.c;
    const pick = room(first, other(first)) ? first : room(second, other(second)) ? second : null; if (pick) hops[pick.edge].push({ x: v.c, y: h.c }); }
  return hops;
}
