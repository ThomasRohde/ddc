// Finds a position for the label of each arrow: near its own line, and not on a different thing.
import { overlaps, type Box, type Pt } from '../scene.ts';

export type LabelInput = { paths: Pt[][]; sizes: ({ w: number; h: number } | null)[]; boxes: Box[]; walls: Box[]; frames: Box[]; /** The label is the answer to a question, so it must be near the start of its arrow. */ early?: boolean[] };
export type Labels = { at: (Box | null)[]; cost: number; /** Labels that touch a different thing. */ missing: number; /** Labels between their own arrow and a different one that are near each other. */ squeezed: number };

const SQUEEZED = 45;
const strip = (a: Pt, b: Pt): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

const onBorder = (b: Box, f: Box): boolean => { const near = (v: number, a: number, s: number) => v > a - 2 && v < a + s + 2;
  return (near(f.y, b.y, b.h) || near(f.y + f.h, b.y, b.h)) && b.x < f.x + f.w && b.x + b.w > f.x || (near(f.x, b.x, b.w) || near(f.x + f.w, b.x, b.w)) && b.y < f.y + f.h && b.y + b.h > f.y; };

export function placeLabels(inp: LabelInput): Labels {
  const lines = inp.paths.flatMap((p, e) => p.slice(1).map((q, i) => ({ e, box: strip(p[i], q) })));
  // One line is directly above the label and another one is directly below it, and one of them is its own.
  const between = (b: Box, e: number) => { const near = (up: boolean) => lines.filter(l => l.box.h === 0 && l.box.x < b.x + b.w && l.box.x + l.box.w > b.x && Math.abs(l.box.y - (up ? b.y : b.y + b.h)) < 11), a = near(true), z = near(false); return a.length > 0 && z.length > 0 && [...a, ...z].some(l => l.e === e) && [...a, ...z].some(l => l.e !== e); };
  const options = inp.paths.map((p, e) => { const size = inp.sizes[e]; if (!size || p.length < 2) return [];
    const out: { box: Box; cost: number }[] = [], total = p.slice(1).reduce((s, q, i) => s + Math.abs(q.x - p[i].x) + Math.abs(q.y - p[i].y), 0);
    p.slice(1).forEach((q, i) => { const o = p[i], first = i === 0, last = i === p.length - 2;
      if (o.y === q.y) { const len = Math.abs(q.x - o.x), lo = Math.min(o.x, q.x), dir = Math.sign(q.x - o.x);
        // The visible middle of a line with an arrowhead is a little before its real middle.
        const mid = (o.x + q.x) / 2 - (last ? dir * 4 : 0) + (first && !last ? dir * 2 : 0), tight = len < size.w + (last ? 12 : 4);
        for (const shift of [0, -0.2, 0.2, -0.35, 0.35]) { const x = Math.round(mid + shift * (len - size.w) - size.w / 2); if (shift && len < size.w * 1.4) continue;
          for (const [y, k] of [[o.y - 7 - size.h, 0], [o.y + 7, 5], [o.y - 6 - size.h, 9], [o.y + 6, 12]]) out.push({ box: { x, y, ...size }, cost: k + Math.abs(shift) * 24 + (tight ? 14 : 0) + (1 - len / total) * 16 + (lo > x + size.w ? 99 : 0) }); }
      } else { const len = Math.abs(q.y - o.y), lo = Math.min(o.y, q.y);
        // The labels of two arrows that are beside each other have the same height.
        const pair = lines.some(l => l.e !== e && l.box.w === 0 && Math.abs(l.box.x - o.x) < 40 && Math.abs(l.box.y - lo) < 2 && Math.abs(l.box.h - len) < 4);
        for (const shift of [0, -0.25, 0.25, -0.4, 0.4]) { const y = Math.round((o.y + q.y) / 2 - (last && !pair ? Math.sign(q.y - o.y) * 4 : 0) + shift * (len - size.h) - size.h / 2); if (len < size.h + 6) continue;
          for (const [x, k] of [[o.x + 7, 6], [o.x - 7 - size.w, 8]]) out.push({ box: { x, y, ...size }, cost: k + Math.abs(shift) * 24 + (1 - len / total) * 16 }); } } });
    // An answer is near its question. On a long line it is directly after the start, and not in the middle.
    if (inp.early?.[e]) { const start = p[0], gap = 10;
      for (let i = 1; i < Math.min(p.length, 3); i++) { const o = p[i - 1], q = p[i];
        if (o.x === q.x && Math.abs(q.y - o.y) > size.h + 2 * gap) { const y = q.y > o.y ? o.y + gap : o.y - gap - size.h; out.push({ box: { x: o.x + 7, y, ...size }, cost: 9 }, { box: { x: o.x - 7 - size.w, y, ...size }, cost: 11 }); }
        if (o.y === q.y && Math.abs(q.x - o.x) > size.w + 2 * gap) { const x = Math.round(q.x > o.x ? o.x + gap : o.x - gap - size.w); out.push({ box: { x, y: o.y - 7 - size.h, ...size }, cost: 3 }, { box: { x, y: o.y + 7, ...size }, cost: 8 }); } }
      for (const c of out) c.cost += Math.max(0, Math.abs(c.box.x + size.w / 2 - start.x) - size.w / 2 + Math.abs(c.box.y + size.h / 2 - start.y) - size.h / 2 - 30) * 0.12; }
    return out.map(c => { let cost = c.cost;
      if (inp.boxes.some(b => overlaps(c.box, b, 3)) || inp.walls.some(b => overlaps(c.box, b, 3)) || lines.some(l => overlaps(c.box, l.box, l.e === e ? 5 : 1.5))) cost += 1000;
      // A label that is near a different line can look like its label.
      else if (lines.some(l => l.e !== e && overlaps(c.box, l.box, 11))) cost += between(c.box, e) ? SQUEEZED : 9;
      cost += 40 * inp.frames.filter(f => onBorder(c.box, f)).length;
      return { box: c.box, cost }; }).sort((a, b) => a.cost - b.cost); });

  const at: (Box | null)[] = inp.paths.map(() => null); let cost = 0, missing = 0;
  const good = (e: number) => options[e].filter(o => o.cost < 900).length;
  const order = options.map((_, i) => i).filter(i => inp.sizes[i]).sort((a, b) => good(a) - good(b) || a - b);
  for (const e of order) { const c = options[e].find(o => o.cost < 900 && !at.some(b => b && overlaps(o.box, b, 4))); if (c) { at[e] = c.box; cost += c.cost; } else { missing++; at[e] = options[e][0]?.box ?? null; } }   // no good position: use the least bad one, because a text must not disappear
  return { at, cost, missing, squeezed: at.filter((b, e) => b && between(b, e)).length };
}
