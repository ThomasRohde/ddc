// Each loop becomes a ring. The program finds positions that keep the rings round and the arrows apart, and it finds which loops grow (R) and which loops limit (B).
import type { Item, Link, Model } from '../language/check.ts';
import { overlaps, type Box, type Mark, type Path, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const WIDE = 1.25, STEPS = 48, STARTS = 16, TURNS = 12;
/** B if the loop has an odd number of `opposite` arrows. */
export const loopKind = (m: Model, loop: Item): 'R' | 'B' => { const l: string[] = loop.args[1]; return l.filter((id, i) => m.links.find(e => e.from === id && e.to === l[(i + 1) % l.length])!.args[0] === 'opposite').length % 2 ? 'B' : 'R'; };

type Curve = { from: Pt; to: Pt; r: number; back: boolean; points: Pt[] };
/** A part of a circle from `p` to `q` that turns by 2 * `bend`, without the parts in the two boxes. All is stretched to the sides. */
function curve(p: Pt, q: Pt, bend: number, a: Box, b: Box): Curve {
  const h = Math.max(0.03, Math.abs(bend)), side = bend < 0 ? -1 : 1, dx = q.x - p.x, dy = q.y - p.y, far = Math.hypot(dx, dy) || 1, r = far / 2 / Math.sin(h), up = side * r * Math.cos(h) / far, cx = (p.x + q.x) / 2 - dy * up, cy = (p.y + q.y) / 2 + dx * up, a0 = Math.atan2(p.y - cy, p.x - cx);
  const at = (t: number): Pt => { const v = a0 + side * 2 * h * t; return { x: (cx + r * Math.cos(v)) * WIDE, y: cy + r * Math.sin(v) }; }, inside = (o: Box, z: Pt, g: number) => z.x > o.x - g && z.x < o.x + o.w + g && z.y > o.y - g && z.y < o.y + o.h + g;
  let s = 0, e = 1; while (s < 0.5 && inside(a, at(s), 3)) s += 0.01; while (e > 0.5 && inside(b, at(e), 4)) e -= 0.01;
  const points = Array.from({ length: STEPS + 1 }, (_, i) => at(s + (e - s) * i / STEPS)); return { from: points[0], to: points[STEPS], r, back: side < 0, points };
}
const cross = (a: Pt, b: Pt, c: Pt, d: Pt) => { const s = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
const hits = (a: Curve, b: Curve) => { let n = 0; for (let i = 3; i <= STEPS; i += 3) for (let j = 3; j <= STEPS; j += 3) if (cross(a.points[i - 3], a.points[i], b.points[j - 3], b.points[j])) n++; return n; };
const length = (c: Curve) => { let n = 0; for (let i = 1; i <= STEPS; i++) n += Math.hypot(c.points[i].x - c.points[i - 1].x, c.points[i].y - c.points[i - 1].y); return n; };
const gap = (b: Box, p: Pt) => Math.hypot(Math.max(0, b.x - p.x, p.x - b.x - b.w), Math.max(0, b.y - p.y, p.y - b.y - b.h));

export function causalLoop(m: Model, style: Style): Drawing {
  const factors = items(m, 'factor'), index = new Map(factors.map((f, i) => [f.id!, i])), rings = items(m, 'loop').map(l => ({ item: l, ids: (l.args[1] as string[]).map(id => index.get(id)!), kind: loopKind(m, l), text: wrap(style, 'pointName', l.args[0], 110) }));
  const nh = lineHeight(style, 'name'), names = factors.map(f => wrap(style, 'name', f.args[0], 124)), size = names.map((t, i) => { const focal = isFocal(factors[i]); return { w: Math.max(...t.map(l => textWidth(style, 'name', l))) + (focal ? 24 : 8), h: t.length * nh + (focal ? 16 : 4) }; });
  const links = m.links.map(l => { const a = index.get(l.from)!, b = index.get(l.to)!; return { l, a, b, rings: rings.filter(r => { const i = r.ids.indexOf(a); return i >= 0 && r.ids[(i + 1) % r.ids.length] === b; }) }; }), n = factors.length;

  type Plan = { at: Pt[]; boxes: Box[]; curves: Curve[]; bends: number[]; score: number };
  const boxesOf = (at: Pt[]): Box[] => at.map((p, i) => ({ x: p.x * WIDE - size[i].w / 2, y: p.y - size[i].h / 2, ...size[i] }));
  const crowd = (c: Curve, k: number, boxes: Box[], all: Curve[]) => {
    let s = Math.max(0, 56 - length(c)) * 2; boxes.forEach((b, i) => { if (i !== links[k].a && i !== links[k].b) { const g = Math.min(...c.points.map(p => gap(b, p))); s += g < 1 ? 160 : Math.max(0, 14 - g) * 3; } });
    all.forEach((o, j) => { if (j !== k && o) s += 60 * hits(c, o); }); return s;
  };
  const clockwise = (at: Pt[], ids: number[]) => ids.reduce((a, id, i) => { const p = at[id], q = at[ids[(i + 1) % ids.length]]; return a + p.x * q.y - q.x * p.y; }, 0) >= 0;
  const plan = (at: Pt[], pull: number): Plan => {
    const boxes = boxesOf(at), turn = new Map(rings.map(r => [r, clockwise(at, r.ids) ? 1 : -1]));
    const bends = links.map(k => k.rings.length ? k.rings.reduce((a, r) => a + turn.get(r)! * Math.PI / r.ids.length, 0) / k.rings.length : 0.25), curves = links.map((k, i) => curve(at[k.a], at[k.b], bends[i], boxes[k.a], boxes[k.b]));
    let score = pull; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (overlaps(boxes[i], boxes[j], 14)) score += 300;
    curves.forEach((c, k) => { score += crowd(c, k, boxes, curves); }); for (const r of rings) if (turn.get(r)! < 0) score += 4;
    const all = [...curves.flatMap(c => c.points), ...boxes.flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }])], xs = all.map(p => p.x), ys = all.map(p => p.y), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    return { at, boxes, curves, bends, score: score + w * h / 9000 + Math.max(0, w - 1040) + Math.max(0, h - 0.8 * w) * 0.3 };
  };

  /** The best drawing with this distance between two factors. */
  const search = (D: number): Plan => {
    // The distance that each pair must have. In a ring, it is the distance on a circle.
    const want: { i: number; j: number; d: number; w: number; far: boolean }[] = [], radius = (k: number) => Math.max(D / 2 / Math.sin(Math.PI / k), k === 2 ? D * 0.68 : D * 0.6);
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
      const both = rings.filter(r => r.ids.includes(i) && r.ids.includes(j)).sort((a, b) => a.ids.length - b.ids.length)[0], near = links.some(k => k.a === i && k.b === j || k.a === j && k.b === i);
      const d = both ? 2 * radius(both.ids.length) * Math.sin(Math.PI * Math.abs(both.ids.indexOf(i) - both.ids.indexOf(j)) / both.ids.length) : near ? D : 1.7 * D; want.push({ i, j, d, w: (both ? 1 : near ? 0.6 : 0.8) / (d * d), far: !both && !near });
    }
    let seed = 7; const random = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % 10007 / 10007 - 0.5; };
    const plans: Plan[] = [];
    for (let s = 0; s < STARTS; s++) {
      let at: Pt[] = factors.map((_, i) => s ? { x: random() * 3 * D, y: random() * 3 * D } : { x: 1.5 * D * Math.sin(2 * Math.PI * i / n), y: -1.5 * D * Math.cos(2 * Math.PI * i / n) });
      for (let step = 0; step < 240; step++) {
        const sum = at.map(() => ({ x: 0, y: 0, w: 0 }));
        for (const { i, j, d, w, far } of want) { const dx = at[i].x - at[j].x, dy = at[i].y - at[j].y, now = Math.hypot(dx, dy) || 1; if (far && now >= d) continue; const k = d / now;
          sum[i].x += w * (at[j].x + dx * k); sum[i].y += w * (at[j].y + dy * k); sum[i].w += w; sum[j].x += w * (at[i].x - dx * k); sum[j].y += w * (at[i].y - dy * k); sum[j].w += w; }
        at = at.map((p, i) => sum[i].w ? { x: sum[i].x / sum[i].w, y: sum[i].y / sum[i].w } : p);
      }
      const pull = 120 * want.reduce((a, { i, j, d, w, far }) => { const now = Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y); return a + (far && now >= d ? 0 : w * (now - d) ** 2); }, 0), mx = at.reduce((a, p) => a + p.x, 0) / n, my = at.reduce((a, p) => a + p.y, 0) / n;
      // The first factor of the first loop gives the zero angle, so a ring stands straight.
      const first = rings[0].ids, z = first.reduce((a, i) => ({ x: a.x + at[i].x / first.length, y: a.y + at[i].y / first.length }), { x: 0, y: 0 }), zero = Math.atan2(at[first[0]].y - z.y, at[first[0]].x - z.x);
      for (const flip of [1, -1]) for (let t = 0; t < TURNS; t++) { const a = -flip * zero + t * 2 * Math.PI / TURNS, c = Math.cos(a), v = Math.sin(a); plans.push(plan(at.map(p => { const x = p.x - mx, y = (p.y - my) * flip; return { x: x * c - y * v, y: x * v + y * c }; }), pull + (t % 3 ? 5 : 0))); }
    }
    // The best drawings also try other curves for the arrows that are in the way.
    const best = plans.map((p, i) => ({ p, i })).sort((a, b) => a.p.score - b.p.score || a.i - b.i).slice(0, 12).map(({ p }) => {
      const curves = [...p.curves]; let score = p.score;
      links.forEach((k, i) => { const now = crowd(curves[i], i, p.boxes, curves); if (now < 1) return; let least = now, pick = curves[i];
        for (const f of k.rings.length ? [0.7, 1.3, 0.4, 1.6, 0.1] : [-1, 0.1, 2, -2, 3, -3, 4, -4]) { const c = curve(p.at[k.a], p.at[k.b], p.bends[i] * f, p.boxes[k.a], p.boxes[k.b]), s = crowd(c, i, p.boxes, curves) + 4; if (s < least - 1e-6) { least = s; pick = c; } }
        score -= now - least; curves[i] = pick; });
      return { ...p, curves, score };
    });
    return best.reduce((a, b) => b.score < a.score - 1e-6 ? b : a);
  };

  const marks = (p: Plan): { marks: Mark[]; area: Box; crowded: number } => {
    const out: Mark[] = [], taken: Box[] = [...p.boxes], points = p.curves.flatMap(c => c.points), vh = lineHeight(style, 'heading'); let crowded = 0;
    p.curves.forEach((c, i) => out.push({ t: 'line', role: 'flow', arrow: true, points: [c.from, c.to], arc: { rx: c.r * WIDE, ry: c.r, ...(c.back ? { back: true } : {}) }, data: { effect: links[i].l.args[0] } }));
    // The delay is two short lines across the middle of the arrow.
    p.curves.forEach((c, i) => { if (!links[i].l.flags.has('delay')) return; for (const k of [STEPS / 2 - 1, STEPS / 2 + 1]) { const q = c.points[k], a = c.points[k - 1], b = c.points[k + 1], d = Math.hypot(b.x - a.x, b.y - a.y), x = -(b.y - a.y) / d * 8, y = (b.x - a.x) / d * 8; out.push({ t: 'line', role: 'flow', points: [{ x: q.x - x, y: q.y - y }, { x: q.x + x, y: q.y + y }] }); }
      const q = c.points[STEPS / 2]; taken.push({ x: q.x - 9, y: q.y - 9, w: 18, h: 18 }); });
    // The loops have their names in the clearest place in the ring.
    for (const r of rings) {
      const line = r.ids.flatMap((a, i) => { const b = r.ids[(i + 1) % r.ids.length]; return p.curves[links.findIndex(k => k.a === a && k.b === b)].points; }), th = lineHeight(style, 'pointName'), w = Math.max(40, ...r.text.map(t => textWidth(style, 'pointName', t))), h = 44 + r.text.length * th;
      const inside = (q: Pt) => line.reduce((odd, a, i) => { const b = line[(i + 1) % line.length]; return (a.y > q.y) !== (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x ? !odd : odd; }, false);
      const xs = line.map(q => q.x), ys = line.map(q => q.y), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2; let best: { q: Pt; free: number } | null = null;
      for (let y = Math.min(...ys); y < Math.max(...ys); y += 8) for (let x = Math.min(...xs); x < Math.max(...xs); x += 8) { const q = { x, y }; if (!inside(q)) continue; const b = { x: x - w / 2, y: y - h / 2, w, h }; if (taken.some(o => overlaps(b, o, 6))) continue;
        const clear = Math.min(...points.map(o => gap(b, o))); if (clear < 7) continue; const free = Math.min(clear, 40) - Math.hypot(x - mx, y - my) * 0.3; if (!best || free > best.free + 1e-9) best = { q, free }; }
      if (!best) { crowded++; best = { q: { x: mx, y: my }, free: 0 }; }
      const { x, y } = best.q, top = y - h / 2, cy = top + 19, right = clockwise(p.at, r.ids), ring = 17, spot = (deg: number): [number, number] => [x + (right ? 1 : -1) * ring * Math.cos(deg), cy + ring * Math.sin(deg)], [ex, ey] = spot(2.55), way = 2.55 + Math.PI / 2 + 0.2, ux = (right ? 1 : -1) * Math.cos(way), uy = Math.sin(way);
      const path: Path = [['M', ...spot(-2.3)], ['A', ring, ring, 0, 1, right ? 1 : 0, ex, ey]]; taken.push({ x: x - w / 2, y: top, w, h });
      out.push({ t: 'area', role: 'curve', path }, { t: 'area', role: 'dot', path: [['M', ex + ux * 6, ey + uy * 6], ['L', ex - uy * 4, ey + ux * 4], ['L', ex + uy * 4, ey - ux * 4], ['Z']] }, textMark('heading', r.kind, x, Math.round(cy + style.text.heading.size * 0.36), { anchor: 'middle' }), ...block(style, 'pointName', r.text, x, top + 44, { anchor: 'middle' }));
    }
    // The sign is near the head of its arrow, on the side that has more space.
    const w = 14, h = Math.min(18, vh);
    p.curves.forEach((c, i) => {
      let best: { b: Box; cost: number } | null = null;
      for (const k of [6, 9, 12, 16, 20]) for (const side of [1, -1]) { const q = c.points[STEPS - k], a = c.points[STEPS - k - 1], z = c.points[STEPS - k + 1], d = Math.hypot(z.x - a.x, z.y - a.y) || 1, out = (c.back ? -1 : 1) * side, x = q.x + out * (z.y - a.y) / d * 13, y = q.y - out * (z.x - a.x) / d * 13, b = { x: x - w / 2, y: y - h / 2, w, h };
        const cost = k * 2 + (side < 0 ? 5 : 0) + (taken.some(o => overlaps(b, o, 2)) ? 500 : 0) + Math.max(0, 3 - Math.min(...points.map(o => gap(b, o)))) * 40; if (!best || cost < best.cost) best = { b, cost }; }
      const { b, cost } = best!; if (cost >= 500) crowded++; taken.push(b); out.push(textMark('heading', links[i].l.args[0] === 'same' ? '+' : '\u2212', b.x + w / 2, Math.round(b.y + h / 2 + style.text.heading.size * 0.36), { anchor: 'middle' }));
    });
    factors.forEach((f, i) => { const b = p.boxes[i]; if (isFocal(f)) out.push({ t: 'box', role: 'step', focal: true, box: b, name: names[i], align: 'middle' }); else out.push(...block(style, 'name', names[i], b.x + b.w / 2, b.y + 2, { anchor: 'middle' })); });
    const all = [...points.map(q => ({ ...q, w: 0, h: 0 })), ...taken], x = Math.min(...all.map(b => b.x)), y = Math.min(...all.map(b => b.y));
    return { marks: out, area: { x, y, w: Math.max(...all.map(b => b.x + b.w)) - x, h: Math.max(...all.map(b => b.y + b.h)) - y }, crowded };
  };

  let done = marks(search(150)); for (const D of [170, 195, 225]) { if (!done.crowded) break; const next = marks(search(D)); if (next.crowded < done.crowded) done = next; }
  const has = (k: string) => m.links.some(l => l.args[0] === k), legend: LegendEntry[] = [];
  if (has('same')) legend.push({ chip: '+', text: word(style, 'Same direction') }); if (has('opposite')) legend.push({ chip: '\u2212', text: word(style, 'Opposite direction') });
  for (const [k, text] of [['R', word(style, 'Reinforcing loop')], ['B', word(style, 'Balancing loop')]]) if (rings.some(r => r.kind === k)) legend.push({ chip: k, text });
  if (m.links.some((l: Link) => l.flags.has('delay'))) legend.push({ chip: '||', text: word(style, 'Delay') }); if (factors.some(isFocal)) legend.push({ box: 'step', focal: true, text: word(style, 'Most important') });
  return { marks: done.marks, area: done.area, legend, crowded: done.crowded };
}
