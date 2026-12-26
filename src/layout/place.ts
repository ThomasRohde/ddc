// Gives each node a column and a row. The number of nodes is small, so the program tries many
// arrangements and keeps the best ones. It uses its own random numbers with a fixed start, and
// only simple arithmetic, so the result is the same on each computer.

export type PNode = { id: string; group: number; lane?: number; /** The last column of a wide node. Its first one is in `cols`. */ to?: number; /** Above all the other nodes in its columns. */ top?: boolean; /** The node can use the free cells above and below it. */ tall?: boolean };              // group: index in groups, or -1
export type PGroup = { parent: number; kind: string };
export type PEdge = { from: number; to: number; kind: 'forward' | 'back' | 'free'; /** The start is directly to the left of the end, if possible. */ next?: boolean; after?: boolean; detour?: boolean; side?: boolean; /** The end can be in any direction from the start. */ loose?: boolean };
export type Problem = {
  nodes: PNode[]; groups: PGroup[]; edges: PEdge[];
  main: number[]; ranks: number[][];
  /** Lanes: rows belong to lanes, and an arrow to a different lane can stay in the same column. */
  lanes?: number;
  /** The largest number of columns. Then the drawing can turn: an arrow can go down or back to the left. */
  turns?: number;
  /** The column of each node, if the type gives it. Then the program tries only the rows. */
  cols?: number[];
  /** Side nodes can be on the two sides of the main path. */
  both?: boolean;
};
export type Cells = { col: number[]; row: number[]; cost: number };

const HARD = 1000;

/** The network below `parent` that has node `i` in it, or -1. */
function childNetwork(p: Problem, i: number, parent: number): number { for (let k = p.nodes[i].group; k >= 0; k = p.groups[k].parent) if (p.groups[k].parent === parent && p.groups[k].kind === 'network') return k; return -1; }
/** Networks in a network are above each other, so an arrow between them can stay in one column. */
function stacked(p: Problem, a: number, b: number): boolean {
  if (p.main.includes(a) && p.main.includes(b)) return false;
  for (let k = p.nodes[a].group; k >= 0; k = p.groups[k].parent) if (p.groups[k].kind === 'network' && depth(p, k) % 2 === 0) { const x = childNetwork(p, a, k), y = childNetwork(p, b, k); if (x >= 0 && y >= 0) return x !== y; }
  return false;
}
const depth = (p: Problem, g: number) => { let d = 0; for (let k = p.groups[g].parent; k >= 0; k = p.groups[k].parent) if (p.groups[k].kind === 'network') d++; return d; };

/** The first column for each node: the longest path from a start. Nodes with a `rank` hint share a column. */
export function columns(p: Problem): number[] {
  const n = p.nodes.length, col = Array<number>(n).fill(0);
  for (let pass = 0; pass <= 2 * n + 2; pass++) {
    let changed = false;
    for (const e of p.edges) if (e.kind === 'forward' && col[e.to] < col[e.from] + 1) { col[e.to] = col[e.from] + 1; changed = true; }
    for (const r of p.ranks) { const max = Math.max(...r.map(i => col[i])); for (const i of r) if (col[i] !== max) { col[i] = max; changed = true; } }
    if (!changed) break;
  }
  // A start with only outgoing arrows goes near its first target.
  for (let i = 0; i < n; i++) { const out = p.edges.filter(e => e.kind === 'forward' && e.from === i); if (out.length && !p.edges.some(e => e.kind === 'forward' && e.to === i) && !p.ranks.some(r => r.includes(i)) && !p.main.includes(i)) col[i] = Math.min(...out.map(e => col[e.to])) - 1; }
  return col;
}

// The nodes in each cell. A cell is full if it has the number of the current call, so nothing has to be erased.
const cells = new Int32Array(1 << 14); let call = 0;

/** The parts of a problem that are the same in each arrangement. The program calculates them one time, because it examines many thousands of arrangements. */
function facts(p: Problem) {
  const n = p.nodes.length, deep = p.groups.map((_, g) => depth(p, g)), above = p.nodes.map(x => { const out: number[] = []; for (let k = x.group; k >= 0; k = p.groups[k].parent) out.push(k); return out; });
  const siblings: [number, number, 0 | 1 | 2][] = [];                        // two groups in the same group; 1: networks in a row, 2: networks in a column
  p.groups.forEach((g, i) => { for (let h = 0; h < i; h++) if (p.groups[h].parent === g.parent) siblings.push([i, h, g.kind !== 'network' || p.groups[h].kind !== 'network' ? 0 : deep[i] % 2 ? 2 : 1]); });
  const pairs: number[] = []; p.edges.forEach((e, i) => { for (const o of p.edges.slice(0, i)) if (e.from !== o.from && e.from !== o.to && e.to !== o.from && e.to !== o.to) pairs.push(e.from, e.to, o.from, o.to); });
  const wide = p.nodes.some(x => x.to !== undefined);
  return { n, within: Int32Array.from(above.flatMap((list, i) => list.flatMap(g => [i, g * 4]))), inside: Uint8Array.from(p.nodes.flatMap((_, i) => p.groups.map((_, g) => above[i].includes(g) ? 1 : 0))), siblings, pairs: Int32Array.from(pairs), wide, admin: p.groups.map(g => g.kind === 'admin'), tall: p.nodes.map(x => !!x.tall), last: Int32Array.from(p.nodes, x => x.to ?? 0),
    arrows: p.edges.map((e, i) => ({ from: e.from, to: e.to, forward: e.kind === 'forward', back: e.kind === 'back', next: !!e.next, after: !!e.after, detour: !!e.detour, side: !!e.side, loose: !!e.loose, free: !!(e.side || e.detour || e.loose),
      // An arrow in one column costs little if its nodes can be above each other.
      same: !!(p.lanes ? p.nodes[e.from].lane !== p.nodes[e.to].lane : e.detour || e.side || stacked(p, e.from, e.to)) })), top: p.nodes.flatMap((x, i) => x.top ? [i] : []), main: p.nodes.map((_, i) => p.main.includes(i)),
    first: p.edges.find(e => e.next)?.from ?? p.main[0] ?? p.nodes.findIndex((_, i) => !p.edges.some(e => e.kind === 'forward' && e.to === i)),
    end: new Int32Array(n), box: new Int32Array(p.groups.length * 4) };
}

/** Gives the function that calculates the cost of an arrangement. Each part adds to it, so the calculation stops when it is more than `limit`. */
export function costOf(p: Problem): (col: number[], rows: number[], limit?: number) => number {
  const { n, within, inside, siblings, pairs, wide, admin, tall, last, arrows, top, main, first, end, box } = facts(p), G = p.groups.length, long = p.main.length > 1;
  return (col, rows, limit = Infinity) => {
    let c = 0, row = rows;
    if (p.lanes) {                                                               // number the rows without the empty ones
      const used = new Set(rows), next: number[] = []; let k = 0; for (let l = 0; l < p.lanes; l++) { const at = k; for (let s = 0; s < 3; s++) { next.push(k); if (used.has(l * 3 + s)) k++; } if (k === at) k++; c += Math.max(0, k - at - 1) * 24; }
      row = rows.map(r => next[r]);
    }
    let c0 = 99, c1 = 0, r0 = 99, r1 = 0; for (let i = 0; i < n; i++) { const e = end[i] = col[i] > last[i] ? col[i] : last[i]; if (col[i] < c0) c0 = col[i]; if (e > c1) c1 = e; if (row[i] < r0) r0 = row[i]; if (row[i] > r1) r1 = row[i]; }
    call++; for (let i = 0; i < n; i++) for (let x = col[i]; x <= end[i]; x++) { const k = (x - c0) * 64 + row[i] - r0; if (cells[k] === call) c += HARD; cells[k] = call; }
    for (const i of top) for (let j = 0; j < n; j++) if (j !== i && row[j] <= row[i] && col[j] <= end[i] && end[j] >= col[i]) c += HARD;
    c += (c1 - c0) * 22 + (r1 - r0) * 14; if (p.turns) c += Math.max(0, c1 - c0 + 1 - p.turns) * 400;

    if (long) for (let i = 1; i < p.main.length; i++) { const a = p.main[i - 1], b = p.main[i];
      if (!p.lanes) c += p.turns ? (row[a] === row[b] ? 0 : 20) : HARD * Math.abs(row[a] - row[b]); else if (p.nodes[a].lane === p.nodes[b].lane && row[a] !== row[b]) c += 60; }
    // An item that is not on the main path must not look like a part of it.
    if (long && !p.lanes && !p.turns) { const y = row[p.main[0]]; let lo = Infinity, hi = -Infinity; for (const i of p.main) { if (col[i] < lo) lo = col[i]; if (col[i] > hi) hi = col[i]; } for (let i = 0; i < n; i++) if (row[i] === y && col[i] > lo && col[i] < hi && !main[i]) c += 90; }
    for (const r of p.ranks) for (const i of r) c += HARD * Math.abs(col[i] - col[r[0]]);
    // A reader starts at the top left. If the drawing turns, its start must stay there, and its arrows go down, not up.
    if (p.turns) { if (first >= 0) c += (row[first] - r0) * 160 + (col[first] - c0) * 60;
      for (const e of arrows) if (e.forward && row[e.to] < row[e.from]) c += 30; }

    if (c > limit) return c;

    // Groups are rectangles. Other nodes and other groups must stay outside.
    for (let g = 0; g < G; g++) { box[g * 4] = box[g * 4 + 2] = 99; box[g * 4 + 1] = box[g * 4 + 3] = -1; }
    for (let q = 0; q < within.length; q += 2) { const i = within[q], b = within[q + 1]; if (col[i] < box[b]) box[b] = col[i]; if (end[i] > box[b + 1]) box[b + 1] = end[i]; if (row[i] < box[b + 2]) box[b + 2] = row[i]; if (row[i] > box[b + 3]) box[b + 3] = row[i]; }
    for (let g = 0; g < G; g++) { const x0 = box[g * 4], x1 = box[g * 4 + 1], y0 = box[g * 4 + 2], y1 = box[g * 4 + 3]; let count = 0;
      for (let i = 0; i < n; i++) if (inside[i * G + g]) count += end[i] - col[i] + 1; else if (end[i] >= x0 && col[i] <= x1 && row[i] >= y0 && row[i] <= y1) c += HARD;
      c += ((x1 - x0 + 1) * (y1 - y0 + 1) - count) * 8;                                  // empty space in a group
      if (admin[g]) c += Math.max(0, y1 - y0 - x1 + x0) * 40; }      // an administrative area is a wide band
    for (const [g, h, net] of siblings) { const b = g * 4, d = h * 4;
      if (box[b] <= box[d + 1] && box[d] <= box[b + 1] && box[b + 2] <= box[d + 3] && box[d + 2] <= box[b + 3]) c += HARD;
      if (net && (net === 2 ? box[b] !== box[d] || box[b + 1] !== box[d + 1] : box[b + 2] !== box[d + 2] || box[b + 3] !== box[d + 3])) c += 60; }    // networks in a network are in a column, and others are in a row

    const base = -c0 * 64 - r0, free = (x: number, y: number) => cells[x * 64 + y + base] === call ? 1 : 0;
    for (const e of arrows) {
      if (c > limit) return c;
      const a = e.from, b = e.to, xa = wide ? Math.min(Math.max(col[a], col[b]), end[a]) : col[a], xb = wide ? Math.min(Math.max(col[a], col[b]), end[b]) : col[b], dc = xb - xa, reach = tall[a] ? [a, b] : tall[b] ? [b, a] : null;
      let dr = Math.abs(row[b] - row[a]); if (reach && dc && dr && dr < 3) { const [t, o] = reach, up = Math.sign(row[o] - row[t]); let clear = true; for (let y = row[t] + up; y !== row[o] + up; y += up) if (free(col[t], y)) clear = false; if (clear) dr = 0; }
      if (e.forward) { if (dc < 1) c += p.turns ? 30 - dc * 25 : e.loose ? 4 - dc * 14 : dc === 0 && e.same ? (e.side ? 0 : 14) : HARD * (1 - dc); c += Math.max(0, dc - 1) * 12 + dr * 9; if (dr) c += 5; if (e.next && (dc !== 1 || dr)) c += 70; if (p.both && e.side && dc) c += 20; if (e.detour && (dc || dr !== 1)) c += 24; }
      else if (e.back) c += dr * 5 + Math.abs(dc) * 3 + (dc >= 0 ? 10 : 0); else c += dr * (p.turns ? 40 : 9) + Math.abs(dc) * 11;
      if (e.after && (dc !== 1 || dr)) c += 40;
      // Count the nodes that are in the way, on the best simple path.
      const lo = Math.min(xa, xb), hi = Math.max(xa, xb), ylo = Math.min(row[a], row[b]), yhi = Math.max(row[a], row[b]);
      let best = 99;
      if (dr === 0) { best = 0; const y = reach ? row[reach[1]] : row[a]; for (let x = lo + 1; x < hi; x++) best += free(x, y); }
      else if (dc === 0) { best = 0; for (let y = ylo + 1; y < yhi; y++) best += free(xa, y); }
      else { const yl = row[xa < xb ? a : b], yr = row[xa < xb ? b : a];
        for (let g = lo; g < hi && best; g++) { let k = 0; for (let x = lo + 1; x <= g; x++) k += free(x, yl); for (let x = g + 1; x < hi; x++) k += free(x, yr); if (k < best) best = k; }
        for (let side = 0; side < 2 && best; side++) { const r = side ? row[b] : row[a], x0 = side ? xa : xb; let k = free(x0, r); for (let x = lo + 1; x < hi; x++) k += free(x, r); for (let y = ylo + 1; y < yhi; y++) k += free(x0, y); if (k < best) best = k; } }
      c += best * 45;
    }
    // Side nodes are all below the main path, or all above it, so the drawing has no empty row.
    let over = 0, below = 0; for (const e of arrows) if (e.forward && e.free && col[e.from] === col[e.to]) { if (row[e.to] < row[e.from]) over++; else below++; }
    if (!p.both) c += Math.min(over, below) * 30 + (over ? 14 : 0);
    if (c > limit) return c;
    // Crossings, with straight lines between the cells.
    for (let i = 0; i < pairs.length; i += 4) { const a = pairs[i], b = pairs[i + 1], d = pairs[i + 2], f = pairs[i + 3], ax = col[a], ay = row[a], bx = col[b] - ax, by = row[b] - ay, dx = col[d], dy = row[d], fx = col[f], fy = row[f];
      const s1 = bx * (dy - ay) - by * (dx - ax), s2 = bx * (fy - ay) - by * (fx - ax); if (!(s1 < 0 && s2 > 0 || s1 > 0 && s2 < 0)) continue;
      const gx = fx - dx, gy = fy - dy, s3 = gx * (ay - dy) - gy * (ax - dx), s4 = gx * (ay + by - dy) - gy * (ax + bx - dx); if (s3 < 0 && s4 > 0 || s3 > 0 && s4 < 0) { c += 26; if (c > limit) return c; } }
    // Small preferences: the order in the file, and a main path that is not at an edge.
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (col[i] === col[j] && row[i] < row[j]) c += 2;
    if (long && !p.lanes) { const m = row[p.main[0]]; let up = 0, down = 0; for (let i = 0; i < n; i++) { if (row[i] < m) up++; if (row[i] > m) down++; } c += Math.abs(up - down) * 1.5; }
    return c;
  };
}

/** The search comes back to the same arrangements many times, so it keeps their costs. If the calculation stopped at a limit, the number is the smallest possible cost. */
function remember(n: number, cost: ReturnType<typeof costOf>): ReturnType<typeof costOf> {
  const SIZE = 1 << 14, one = new Int32Array(SIZE), two = new Int32Array(SIZE), value = new Float64Array(SIZE).fill(-1), full = new Uint8Array(SIZE);
  return (col, row, limit = Infinity) => {
    let a = 17, b = 31; for (let i = 0; i < n; i++) { const v = col[i] * 64 + row[i]; a = Math.imul(a ^ v, 0x01000193) + (a >>> 13) | 0; b = Math.imul(b + v, 0x5bd1e995) ^ b >>> 15; }
    const k = (a ^ a >>> 14) & SIZE - 1; if (value[k] >= 0 && one[k] === a && two[k] === b && (full[k] || value[k] > limit)) return value[k];
    const c = cost(col, row, limit); one[k] = a; two[k] = b; value[k] = c; full[k] = c <= limit ? 1 : 0; return c;
  };
}

function random(seed: number) { let s = seed >>> 0; return (max: number) => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % max; }; }

function normal(p: Problem, col: number[], row: number[]): { col: number[]; row: number[] } {
  if (p.cols) { const used = [...new Set(row)].sort((a, b) => a - b); return { col: [...col], row: p.lanes ? [...row] : row.map(r => used.indexOf(r)) }; }
  const cs = [...new Set(col)].sort((a, b) => a - b); let rs = [...new Set(row)].sort((a, b) => a - b);
  if (!p.lanes) return { col: col.map(c => cs.indexOf(c)), row: row.map(r => rs.indexOf(r)) };
  return { col: col.map(c => cs.indexOf(c)), row };
}

/** A start for a drawing with many nodes: the nodes of each column are in the order that gives few crossings, and each node is near the middle of its neighbours. An arrow that goes past a column keeps a row free there. */
function layered(p: Problem, col: number[]): number[] {
  const n = p.nodes.length, at = [...col], next: number[][] = at.map(() => []), last: number[][] = at.map(() => []);
  const join = (a: number, b: number) => { next[a].push(b); last[b].push(a); };
  for (const e of p.edges) { let [a, b] = col[e.from] <= col[e.to] ? [e.from, e.to] : [e.to, e.from]; if (col[a] === col[b]) continue;
    for (let x = col[a] + 1; x < col[b]; x++) { const k = at.length; at.push(x); next.push([]); last.push([]); join(a, k); a = k; } join(a, b); }
  const layers: number[][] = Array.from({ length: Math.max(...at) + 1 }, () => []), y = at.map(() => 0);
  // The first order follows the arrows, so the parts of one branch are together.
  const seen = new Set<number>(), visit = (i: number) => { if (seen.has(i)) return; seen.add(i); layers[at[i]].push(i); next[i].forEach(visit); last[i].forEach(visit); };
  [...at.keys()].filter(i => !last[i].length).forEach(visit);
  const number = () => layers.forEach(l => l.forEach((i, k) => { y[i] = k; }));
  const crossings = () => { let c = 0; for (const l of layers) { const ends = l.flatMap(i => next[i].map(j => [y[i], y[j]])); for (let a = 0; a < ends.length; a++) for (let b = 0; b < a; b++) if ((ends[a][0] - ends[b][0]) * (ends[a][1] - ends[b][1]) < 0) c++; } return c; };
  const mean = (list: number[], own: number) => list.length ? list.reduce((s, j) => s + y[j], 0) / list.length : own;
  number(); let least = crossings(), best = layers.map(l => [...l]);
  for (let sweep = 0; sweep < 24 && least; sweep++) {
    for (let k = 1; k < layers.length; k++) { const x = sweep % 2 ? layers.length - 1 - k : k, l = layers[x], key = new Map(l.map(i => [i, mean(sweep % 2 ? next[i] : last[i], y[i])])); l.sort((a, b) => key.get(a)! - key.get(b)! || y[a] - y[b]); l.forEach((i, q) => { y[i] = q; }); }
    const c = crossings(); if (c < least) { least = c; best = layers.map(l => [...l]); } }
  best.forEach((l, x) => { layers[x] = l; }); number();
  // Each node goes to the middle of its neighbours. Nodes that want the same place share the distance.
  for (let sweep = 0; sweep < 12; sweep++) for (let k = 0; k < layers.length; k++) { const l = layers[sweep % 2 ? layers.length - 1 - k : k], blocks: { sum: number; size: number }[] = [];
    l.forEach((i, q) => { blocks.push({ sum: mean([...next[i], ...last[i]], y[i]) - q, size: 1 }); while (blocks.length > 1) { const b = blocks.at(-1)!, a = blocks.at(-2)!; if (a.sum / a.size <= b.sum / b.size) break; a.sum += b.sum; a.size += b.size; blocks.pop(); } });
    let q = 0; for (const b of blocks) for (let k = 0; k < b.size; k++, q++) y[l[q]] = b.sum / b.size + q; }
  const row = Array.from({ length: n }, (_, i) => Math.round(y[i])), used = [...new Set(row)].sort((a, b) => a - b);
  return row.map(v => used.indexOf(v));
}

/** The best arrangements, with the best one first. */
export function place(p: Problem, keep: number): Cells[] {
  const n = p.nodes.length, start = p.cols ?? columns(p), low = p.cols ? 0 : Math.min(...start), base = start.map(c => c - low), span = Math.max(...base) + 1;
  const found = new Map<string, Cells>(), rowsPerLane = 3, exact = costOf(p), cost = remember(p.nodes.length, exact);
  const laneRow = (i: number, sub: number) => p.lanes ? p.nodes[i].lane! * rowsPerLane + sub : sub;
  const seen = new Set<number>(), save = (col: number[], row: number[]) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const v = col[i] * 64 + row[i]; a = (a * 8191 + v) % 67108859; b = (b * 131071 + v) % 67108837; } const id = a * 67108864 + b; if (seen.has(id)) return; seen.add(id); const q = normal(p, col, row), key = q.col.join() + '/' + q.row.join(); if (!found.has(key)) found.set(key, { ...q, cost: exact(q.col, q.row) }); };
  // Most searches find the best arrangement early. After three runs with nothing better, the program stops. A drawing that turns is more difficult, so it gets all runs.
  let least = Infinity, dull = 0; const first = n > 24 && !p.lanes ? layered(p, base) : null;
  // With many nodes each run is long, so there are fewer of them.
  const large = n > 24 && !p.groups.length, runs = large ? 4 : 10, calm = large ? 1 : 3;
  for (let run = 0; run < runs && (p.turns && !large || dull < calm); run++) {
    const rnd = random(101 + run * 7919), col = [...base], row = p.nodes.map((_, i) => laneRow(i, p.lanes ? 0 : 0));
    const taken = new Set<string>(); for (let i = 0; i < n; i++) { let r = p.main.includes(i) ? (run % 3) : 0; if (p.lanes) r = 0; while (taken.has(col[i] + ' ' + laneRow(i, r)) && r < (p.lanes ? rowsPerLane - 1 : 9)) r++; row[i] = laneRow(i, r); taken.add(col[i] + ' ' + row[i]); }
    if (first && !p.turns && cost(base, first) < cost(col, row)) row.splice(0, n, ...first);
    // A drawing that turns starts as a snake: each second row goes back to the left.
    if (p.turns) { const L = p.turns, tall = 1 + Math.max(...row); for (let i = 0; i < n; i++) { const r = Math.floor(col[i] / L), c = col[i] % L; row[i] += r * tall; col[i] = r % 2 ? L - 1 - c : c; } }
    let now = cost(col, row), best = now; save(col, row);
    const steps = 2600 + n * 260, oc = [...col], or = [...row];
    for (let s = 0; s < steps; s++) {
      const i = rnd(n), kind = p.cols ? [0, 1, 2, 5][rnd(4)] : rnd(8);
      if (kind <= 1) { if (p.lanes) row[i] = laneRow(i, rnd(rowsPerLane)); else row[i] = Math.max(0, row[i] + (rnd(2) ? 1 : -1) * (1 + rnd(2))); }
      else if (kind === 2) { const j = rnd(n); if (p.cols && col[i] !== col[j]) continue; if (p.lanes) { if (p.nodes[i].lane !== p.nodes[j].lane) continue; } [row[i], row[j]] = [row[j], row[i]]; }
      else if (kind === 3) { const j = rnd(n); if (p.lanes && p.nodes[i].lane !== p.nodes[j].lane) continue; [row[i], row[j]] = [row[j], row[i]]; [col[i], col[j]] = [col[j], col[i]]; }
      else if (kind === 4) col[i] = Math.max(0, Math.min(span, col[i] + (rnd(2) ? 1 : -1)));
      else if (kind === 5) { if (p.lanes) { if (p.cols) continue; const d = rnd(2) ? 1 : -1, c = col[i]; for (let k = 0; k < n; k++) if (col[k] >= c) col[k] = Math.max(0, col[k] + d); } else { const r = row[i], d = rnd(2) ? 1 : -1; for (let k = 0; k < n; k++) if (row[k] >= r) row[k] = Math.max(0, row[k] + d); } }
      else if (kind === 6 && p.groups.length) { const g = rnd(p.groups.length), dr = p.lanes ? 0 : rnd(5) - 2, dc = rnd(3) - 1; for (let k = 0; k < n; k++) { let q = p.nodes[k].group; while (q >= 0 && q !== g) q = p.groups[q].parent; if (q === g) { row[k] = Math.max(0, row[k] + dr); col[k] = Math.max(0, col[k] + dc); } } }
      else { const main = !p.lanes && p.main.length ? p.main : p.ranks[rnd(p.ranks.length || 1)] ?? [i]; if (main === p.main && !p.turns) { const r = rnd(5); for (const k of main) row[k] = r; } else { const d = rnd(2) ? 1 : -1; for (const k of main) col[k] = Math.max(0, col[k] + d); } }
      let same = true; for (let k = 0; k < n; k++) if (col[k] !== oc[k] || row[k] !== or[k]) { same = false; break; } if (same) continue;
      const slack = 60 * (1 - s / steps), next = cost(col, row, now + slack);
      if (next <= now + slack) { now = next; if (now < best + 40) save(col, row); best = Math.min(best, now); for (let k = 0; k < n; k++) { oc[k] = col[k]; or[k] = row[k]; } } else { for (let k = 0; k < n; k++) { col[k] = oc[k]; row[k] = or[k]; } }
    }
    if (best < least) { least = best; dull = 0; } else dull++;
  }
  const all = [...found.values()].sort((a, b) => a.cost - b.cost || (a.col.join() + a.row.join() < b.col.join() + b.row.join() ? -1 : 1));
  return all.filter(c => c.cost < all[0].cost + 45).slice(0, keep);
}
