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

/** The cost of an arrangement. Each part adds to it, so the calculation stops when it is more than `limit`. */
export function cost(p: Problem, col: number[], rows: number[], limit = Infinity): number {
  const n = p.nodes.length; let c = 0, row = rows;
  if (p.lanes) {                                                               // number the rows without the empty ones
    const used = new Set(rows), next: number[] = []; let k = 0; for (let l = 0; l < p.lanes; l++) { const at = k; for (let s = 0; s < 3; s++) { next.push(k); if (used.has(l * 3 + s)) k++; } if (k === at) k++; c += Math.max(0, k - at - 1) * 24; }
    row = rows.map(r => next[r]);
  }
  const end = (i: number) => Math.max(col[i], p.nodes[i].to ?? 0), beside = (i: number, j: number) => Math.min(Math.max(col[i], col[j]), end(i));
  let c0 = 99, c1 = 0, r0 = 99, r1 = 0; for (let i = 0; i < n; i++) { c0 = Math.min(c0, col[i]); c1 = Math.max(c1, end(i)); r0 = Math.min(r0, row[i]); r1 = Math.max(r1, row[i]); }
  call++; for (let i = 0; i < n; i++) for (let x = col[i]; x <= end(i); x++) { const k = (x - c0) * 64 + row[i] - r0; if (cells[k] === call) c += HARD; cells[k] = call; }
  for (let i = 0; i < n; i++) if (p.nodes[i].top) for (let j = 0; j < n; j++) if (j !== i && row[j] <= row[i] && col[j] <= end(i) && end(j) >= col[i]) c += HARD;
  c += (c1 - c0) * 22 + (r1 - r0) * 14; if (p.turns) c += Math.max(0, c1 - c0 + 1 - p.turns) * 400;

  if (p.main.length > 1) for (let i = 1; i < p.main.length; i++) { const a = p.main[i - 1], b = p.main[i];
    if (!p.lanes) c += p.turns ? (row[a] === row[b] ? 0 : 20) : HARD * Math.abs(row[a] - row[b]); else if (p.nodes[a].lane === p.nodes[b].lane && row[a] !== row[b]) c += 60; }
  // An item that is not on the main path must not look like a part of it.
  if (p.main.length > 1 && !p.lanes && !p.turns) { const y = row[p.main[0]], ends = p.main.map(i => col[i]), lo = Math.min(...ends), hi = Math.max(...ends); for (let i = 0; i < n; i++) if (row[i] === y && col[i] > lo && col[i] < hi && !p.main.includes(i)) c += 90; }
  for (const r of p.ranks) for (const i of r) c += HARD * Math.abs(col[i] - col[r[0]]);
  // A reader starts at the top left. If the drawing turns, its start must stay there, and its arrows go down, not up.
  if (p.turns) { const first = p.edges.find(e => e.next)?.from ?? p.main[0] ?? p.nodes.findIndex((_, i) => !p.edges.some(e => e.kind === 'forward' && e.to === i));
    if (first >= 0) c += (row[first] - r0) * 160 + (col[first] - c0) * 60;
    for (const e of p.edges) if (e.kind === 'forward' && row[e.to] < row[e.from]) c += 30; }

  if (c > limit) return c;

  // Groups are rectangles. Other nodes and other groups must stay outside.
  const G = p.groups.length, box = Array.from({ length: G }, () => [99, -1, 99, -1]);
  const inside = (i: number, g: number) => { for (let k = p.nodes[i].group; k >= 0; k = p.groups[k].parent) if (k === g) return true; return false; };
  for (let i = 0; i < n; i++) for (let g = p.nodes[i].group; g >= 0; g = p.groups[g].parent) { const b = box[g]; b[0] = Math.min(b[0], col[i]); b[1] = Math.max(b[1], end(i)); b[2] = Math.min(b[2], row[i]); b[3] = Math.max(b[3], row[i]); }
  for (let g = 0; g < G; g++) { const b = box[g]; let count = 0;
    for (let i = 0; i < n; i++) if (inside(i, g)) count += end(i) - col[i] + 1; else if (end(i) >= b[0] && col[i] <= b[1] && row[i] >= b[2] && row[i] <= b[3]) c += HARD;
    c += ((b[1] - b[0] + 1) * (b[3] - b[2] + 1) - count) * 8;                                  // empty space in a group
    if (p.groups[g].kind === 'admin') c += Math.max(0, b[3] - b[2] - b[1] + b[0]) * 40;      // an administrative area is a wide band
    for (let h = 0; h < g; h++) if (p.groups[h].parent === p.groups[g].parent) { const d = box[h];
      if (b[0] <= d[1] && d[0] <= b[1] && b[2] <= d[3] && d[2] <= b[3]) c += HARD;
      if (p.groups[g].kind === 'network' && p.groups[h].kind === 'network') { if (depth(p, g) % 2 ? b[0] !== d[0] || b[1] !== d[1] : b[2] !== d[2] || b[3] !== d[3]) c += 60; }    // networks in a network are in a column, and others are in a row
    } }

  const free = (x: number, y: number) => cells[(x - c0) * 64 + y - r0] === call ? 1 : 0;
  for (const e of p.edges) {
    if (c > limit) return c;
    const a = e.from, b = e.to, xa = beside(a, b), xb = beside(b, a), dc = xb - xa, reach = p.nodes[a].tall ? [a, b] : p.nodes[b].tall ? [b, a] : null;
    let dr = Math.abs(row[b] - row[a]); if (reach && dc && dr && dr < 3) { const [t, o] = reach, up = Math.sign(row[o] - row[t]); let clear = true; for (let y = row[t] + up; y !== row[o] + up; y += up) if (free(col[t], y)) clear = false; if (clear) dr = 0; }
    const sameLane = p.lanes && p.nodes[a].lane === p.nodes[b].lane;
    if (e.kind === 'forward') { if (dc < 1) c += p.turns ? 30 - dc * 25 : e.loose ? 4 - dc * 14 : dc === 0 && (p.lanes ? !sameLane : e.detour || e.side || stacked(p, a, b)) ? (e.side ? 0 : 14) : HARD * (1 - dc); c += Math.max(0, dc - 1) * 12 + dr * 9; if (dr) c += 5; if (e.next && (dc !== 1 || dr)) c += 70; if (p.both && e.side && dc) c += 20; if (e.detour && (dc || dr !== 1)) c += 24; }
    else if (e.kind === 'back') c += dr * 5 + Math.abs(dc) * 3 + (dc >= 0 ? 10 : 0); else c += dr * (p.turns ? 40 : 9) + Math.abs(dc) * 11;
    if (e.after && (dc !== 1 || dr)) c += 40;
    // Count the nodes that are in the way, on the best simple path.
    const lo = Math.min(xa, xb), hi = Math.max(xa, xb), ylo = Math.min(row[a], row[b]), yhi = Math.max(row[a], row[b]);
    let best = 99;
    if (dr === 0) { best = 0; const y = reach ? row[reach[1]] : row[a]; for (let x = lo + 1; x < hi; x++) best += free(x, y); }
    else if (dc === 0) { best = 0; for (let y = ylo + 1; y < yhi; y++) best += free(xa, y); }
    else { const left = xa < xb ? a : b, right = left === a ? b : a;
      for (let g = lo; g < hi; g++) { let k = 0; for (let x = lo + 1; x <= g; x++) k += free(x, row[left]); for (let x = g + 1; x < hi; x++) k += free(x, row[right]); best = Math.min(best, k); }
      for (const [r, x0] of [[row[a], xb], [row[b], xa]]) { let k = 0; for (let x = lo + 1; x < hi; x++) k += free(x, r); k += free(x0, r); for (let y = ylo + 1; y < yhi; y++) k += free(x0, y); best = Math.min(best, k); } }
    c += best * 45;
  }
  // Side nodes are all below the main path, or all above it, so the drawing has no empty row.
  let above = 0, below = 0; for (const e of p.edges) if (e.kind === 'forward' && (e.side || e.detour || e.loose) && col[e.from] === col[e.to]) { if (row[e.to] < row[e.from]) above++; else below++; }
  if (!p.both) c += Math.min(above, below) * 30 + (above ? 14 : 0);
  if (c > limit) return c;
  // Crossings, with straight lines between the cells.
  const side = (a: number, b: number, q: number) => Math.sign((col[b] - col[a]) * (row[q] - row[a]) - (row[b] - row[a]) * (col[q] - col[a]));
  for (let i = 0; i < p.edges.length; i++) for (let j = 0; j < i; j++) { const { from: a, to: b } = p.edges[i], { from: d, to: f } = p.edges[j]; if (a === d || a === f || b === d || b === f) continue;
    if (side(a, b, d) * side(a, b, f) < 0 && side(d, f, a) * side(d, f, b) < 0) c += 26; }
  // Small preferences: the order in the file, and a main path that is not at an edge.
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (col[i] === col[j] && row[i] < row[j]) c += 2;
  if (p.main.length > 1 && !p.lanes) { const m = row[p.main[0]]; let up = 0, down = 0; for (let i = 0; i < n; i++) { if (row[i] < m) up++; if (row[i] > m) down++; } c += Math.abs(up - down) * 1.5; }
  return c;
}

function random(seed: number) { let s = seed >>> 0; return (max: number) => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % max; }; }

function normal(p: Problem, col: number[], row: number[]): { col: number[]; row: number[] } {
  if (p.cols) { const used = [...new Set(row)].sort((a, b) => a - b); return { col: [...col], row: p.lanes ? [...row] : row.map(r => used.indexOf(r)) }; }
  const cs = [...new Set(col)].sort((a, b) => a - b); let rs = [...new Set(row)].sort((a, b) => a - b);
  if (!p.lanes) return { col: col.map(c => cs.indexOf(c)), row: row.map(r => rs.indexOf(r)) };
  return { col: col.map(c => cs.indexOf(c)), row };
}

/** The best arrangements, with the best one first. */
export function place(p: Problem, keep: number): Cells[] {
  const n = p.nodes.length, start = p.cols ?? columns(p), low = p.cols ? 0 : Math.min(...start), base = start.map(c => c - low), span = Math.max(...base) + 1;
  const found = new Map<string, Cells>(), rowsPerLane = 3;
  const laneRow = (i: number, sub: number) => p.lanes ? p.nodes[i].lane! * rowsPerLane + sub : sub;
  const save = (col: number[], row: number[]) => { const q = normal(p, col, row), key = q.col.join() + '/' + q.row.join(); if (!found.has(key)) found.set(key, { ...q, cost: cost(p, q.col, q.row) }); };
  for (let run = 0; run < 10; run++) {
    const rnd = random(101 + run * 7919), col = [...base], row = p.nodes.map((_, i) => laneRow(i, p.lanes ? 0 : 0));
    const taken = new Set<string>(); for (let i = 0; i < n; i++) { let r = p.main.includes(i) ? (run % 3) : 0; if (p.lanes) r = 0; while (taken.has(col[i] + ' ' + laneRow(i, r)) && r < (p.lanes ? rowsPerLane - 1 : 9)) r++; row[i] = laneRow(i, r); taken.add(col[i] + ' ' + row[i]); }
    // A drawing that turns starts as a snake: each second row goes back to the left.
    if (p.turns) { const L = p.turns, tall = 1 + Math.max(...row); for (let i = 0; i < n; i++) { const r = Math.floor(col[i] / L), c = col[i] % L; row[i] += r * tall; col[i] = r % 2 ? L - 1 - c : c; } }
    let now = cost(p, col, row), best = now; save(col, row);
    const steps = 2600 + n * 260;
    for (let s = 0; s < steps; s++) {
      const oc = [...col], or = [...row], i = rnd(n), kind = p.cols ? [0, 1, 2, 5][rnd(4)] : rnd(8);
      if (kind <= 1) { if (p.lanes) row[i] = laneRow(i, rnd(rowsPerLane)); else row[i] = Math.max(0, row[i] + (rnd(2) ? 1 : -1) * (1 + rnd(2))); }
      else if (kind === 2) { const j = rnd(n); if (p.cols && col[i] !== col[j]) continue; if (p.lanes) { if (p.nodes[i].lane !== p.nodes[j].lane) continue; } [row[i], row[j]] = [row[j], row[i]]; }
      else if (kind === 3) { const j = rnd(n); if (p.lanes && p.nodes[i].lane !== p.nodes[j].lane) continue; [row[i], row[j]] = [row[j], row[i]]; [col[i], col[j]] = [col[j], col[i]]; }
      else if (kind === 4) col[i] = Math.max(0, Math.min(span, col[i] + (rnd(2) ? 1 : -1)));
      else if (kind === 5) { if (p.lanes) { if (p.cols) continue; const d = rnd(2) ? 1 : -1, c = col[i]; for (let k = 0; k < n; k++) if (col[k] >= c) col[k] = Math.max(0, col[k] + d); } else { const r = row[i], d = rnd(2) ? 1 : -1; for (let k = 0; k < n; k++) if (row[k] >= r) row[k] = Math.max(0, row[k] + d); } }
      else if (kind === 6 && p.groups.length) { const g = rnd(p.groups.length), dr = p.lanes ? 0 : rnd(5) - 2, dc = rnd(3) - 1; for (let k = 0; k < n; k++) { let q = p.nodes[k].group; while (q >= 0 && q !== g) q = p.groups[q].parent; if (q === g) { row[k] = Math.max(0, row[k] + dr); col[k] = Math.max(0, col[k] + dc); } } }
      else { const main = !p.lanes && p.main.length ? p.main : p.ranks[rnd(p.ranks.length || 1)] ?? [i]; if (main === p.main && !p.turns) { const r = rnd(5); for (const k of main) row[k] = r; } else { const d = rnd(2) ? 1 : -1; for (const k of main) col[k] = Math.max(0, col[k] + d); } }
      const slack = 60 * (1 - s / steps), next = cost(p, col, row, now + slack);
      if (next <= now + slack) { now = next; if (now < best + 40) save(col, row); best = Math.min(best, now); } else { for (let k = 0; k < n; k++) { col[k] = oc[k]; row[k] = or[k]; } }
    }
  }
  const all = [...found.values()].sort((a, b) => a.cost - b.cost || (a.col.join() + a.row.join() < b.col.join() + b.row.join() ? -1 : 1));
  return all.filter(c => c.cost < all[0].cost + 45).slice(0, keep);
}
