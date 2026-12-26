// Lines go to the right, and change their row at an angle of 45 degrees. The program tries each order of the lines, and keeps the one with the fewest crossings.
import type { Item, Model } from '../language/check.ts';
import type { Mark, Path } from '../scene.ts';
import { snap } from '../scene.ts';
import { lineHeight, wrap, type Style } from '../style.ts';
import { block, centred, isFocal, items, longest, widest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

type P = [number, number];
const ROW = 80, TRACK = 8, BESIDE = 11, LEAVE = 34;
const orders = (n: number): number[][] => n ? orders(n - 1).flatMap(o => Array.from({ length: n }, (_, i) => [...o.slice(0, i), n - 1, ...o.slice(i)])) : [[]];
const near = ([x, y]: P, [a, b]: P, [c, d]: P) => { const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
const cross = (p: P, q: P, r: P, s: P) => { const side = (a: P, b: P, c: P) => Math.sign(Math.round((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))); return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0; };
/** A band with a constant width along the points. */
function band(points: P[], w: number): Path {
  const q = points.filter((a, i) => !i || a[0] !== points[i - 1][0] || a[1] !== points[i - 1][1]), unit = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const side = (s: number) => q.map((a, i): P => { const e = i ? unit(q[i - 1], a) : unit(a, q[1]), f = i < q.length - 1 ? unit(a, q[i + 1]) : e, nx = -(e[1] + f[1]), ny = e[0] + f[0], k = w / (nx * nx + ny * ny) * s; return [a[0] + nx * k, a[1] + ny * k]; });
  return [...[...side(1), ...side(-1).reverse()].map((a, i): Path[number] => [i ? 'L' : 'M', ...a]), ['Z']];
}

export function transitMap(m: Model, style: Style): Drawing {
  const lines = items(m, 'line'), stops = items(m, 'stop'), index = new Map(stops.map((s, i) => [s.id!, i])), routes = lines.map(l => l.children.map(c => index.get(c.id ?? c.args[0])!)), home = stops.map(s => lines.indexOf(s.parent!)), users = stops.map((_, i) => lines.map((_, k) => k).filter(k => routes[k].includes(i)));
  const LW = Math.max(100, longest(style, 'pointName', stops.map(s => s.args[0])) + 2), COL = snap((LW + 36) / 3), text = stops.map(s => wrap(style, 'pointName', s.args[0], LW)), lh = lineHeight(style, 'pointName'), high = Math.max(ROW, snap(Math.max(...text.map(t => t.length)) * lh + 52));

  const plan = (order: number[]) => {
    const lane = lines.map((_, k) => order.indexOf(k)), y = (k: number) => lane[k] * high, col = stops.map(() => 0), far = (a: number, b: number) => { const d = Math.abs(y(home[a]) - y(home[b])); return d ? Math.ceil(Math.max(LW + 12, d + 2 * LEAVE) / COL) : Math.ceil((LW + 12) / COL); };
    // Two lines that meet are beside each other at the stop, in the order of their rows.
    const shift = (k: number, s: number) => { const u = [...users[s]].sort((a, b) => lane[a] - lane[b]); return (u.indexOf(k) - u.indexOf(home[s])) * BESIDE; };
    for (let n = 0; n < stops.length; n++) for (const r of routes) r.slice(1).forEach((s, i) => { col[s] = Math.max(col[s], col[r[i]] + far(r[i], s)); });
    const at = (k: number, s: number): P => [col[s] * COL, y(home[s]) + shift(k, s)];
    const tracks = routes.map((r, k) => r.flatMap((s, i): P[] => { const p = at(k, s); if (!i) return [p]; const q = at(k, r[i - 1]), d = Math.abs(p[1] - q[1]); if (!d) return [p]; if (d <= 4 * BESIDE) { const x = (q[0] + p[0]) / 2; return [[x - d / 2, q[1]], [x + d / 2, p[1]], p]; }
      // A line leaves its own row late, and comes back early.
      const out = home[r[i - 1]] === k && home[s] !== k, x = out ? p[0] - LEAVE - d : q[0] + LEAVE; return [[x, q[1]], [x + d, p[1]], p]; }));
    let cost = 0; tracks.forEach((t, k) => t.slice(1).forEach((b, i) => { const a = t[i]; cost += Math.abs(b[1] - a[1]) * 0.1; stops.forEach((_, s) => { if (users[s].includes(k)) return; const c: P = [col[s] * COL, y(home[s])]; if (near(c, a, b) < 16) cost += 60; const w = widest(style, 'pointName', text[s]) / 2, h = 18 + text[s].length * lh; if ([-w, 0, w].some(dx => near([c[0] + dx, c[1] + h * 0.7], a, b) < 9)) cost += 25; });
      tracks.slice(0, k).forEach(o => o.slice(1).forEach((d, j) => { if (cross(a, b, o[j], d)) cost += 12; })); }));
    return { lane, col, tracks, at, y, cost: cost + Math.max(...col) * 2 };
  };
  let best = plan(lines.map((_, k) => k)); for (const o of orders(lines.length)) { const p = plan(o); if (p.cost < best.cost - 1e-6) best = p; }

  const marks: Mark[] = [], notes: Drawing['notes'] = [], ch = lineHeight(style, 'category'); let tone = 0, left = 0, right = 0, bottom = 0, top = 0;
  // The name of a line is beside its first stop. If it is so high that it touches the text below that stop, the names go to the left of this text.
  const names = lines.map(l => wrap(style, 'category', l.args[0], 128)), begin = lines.map((_, k) => best.tracks[k][0][0]), away = lines.map((_, k) => { const s = routes[k][0]; return home[s] === k && names[k].length * ch / 2 > (users[s].length > 1 ? 24 : 18) ? Math.max(20, widest(style, 'pointName', text[s]) / 2 + 12) : 20; });
  lines.forEach((l, k) => { const focal = isFocal(l), name = names[k], [x, y] = best.tracks[k][0], gap = Math.max(...away.filter((_, j) => begin[j] === x)), own = home[routes[k][0]] === k; marks.push({ t: 'area', role: 'layer', path: band(best.tracks[k], TRACK), ...(focal ? { focal } : { series: tone++ }) });
    const cy = own ? y : y - 24 - name.length * ch / 2; notes.push({ line: l.line, at: { x: x - gap - widest(style, 'category', name), y: cy - name.length * ch / 2, w: widest(style, 'category', name), h: name.length * ch }, side: 'start' }); marks.push(...centred(style, 'category', name, x - gap, cy, { anchor: 'end', focal })); left = Math.min(left, x - gap - widest(style, 'category', name)); top = Math.min(top, cy - name.length * ch / 2); });
  stops.forEach((s, i) => {
    const focal = isFocal(s), ys = users[i].map(k => best.at(k, i)[1]), x = best.col[i] * COL, a = Math.min(...ys), b = Math.max(...ys), R = 7; if (users[i].length > 1) { const r = 10; marks.push({ t: 'area', role: 'component', focal, path: [['M', x - r, a], ['A', r, r, 0, 0, 1, x + r, a], ['L', x + r, b], ['A', r, r, 0, 0, 1, x - r, b], ['Z']] }); for (const y of ys) marks.push({ t: 'circle', role: 'dot', at: { x, y }, r: 3, focal }); } else marks.push({ t: 'circle', role: 'component', at: { x, y: a }, r: R, focal });
    const ty = b + (users[i].length > 1 ? 15 : 12), w = widest(style, 'pointName', text[i]); marks.push(...block(style, 'pointName', text[i], x, ty, { anchor: 'middle', focal })); notes.push({ line: s.line, at: { x: x - w / 2, y: a - 12, w, h: ty + text[i].length * lh - a + 12 } }); left = Math.min(left, x - w / 2); right = Math.max(right, x + w / 2, x + 12); bottom = Math.max(bottom, ty + text[i].length * lh); top = Math.min(top, a - 12);
  });
  const legend: LegendEntry[] = [{ symbol: 'circle', open: true, text: word(style, 'Stop') }]; if (users.some(u => u.length > 1)) legend.push({ draw: (x, y) => [{ t: 'area', role: 'component', path: [['M', x - 6, y - 4], ['A', 6, 6, 0, 0, 1, x + 6, y - 4], ['L', x + 6, y + 4], ['A', 6, 6, 0, 0, 1, x - 6, y + 4], ['Z']] }, ...[-4, 4].map((d): Mark => ({ t: 'circle', role: 'dot', at: { x, y: y + d }, r: 2 }))], text: word(style, 'The lines meet here') });
  if (lines.some((l: Item) => isFocal(l))) legend.push({ area: 'layer', focal: true, text: word(style, 'Most important line') });
  return { marks, area: { x: left, y: top, w: right - left, h: bottom - top }, legend, notes };
}
