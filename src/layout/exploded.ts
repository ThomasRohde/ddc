// The parts of one object, pulled apart from bottom to top.
import type { Item, Model } from '../language/check.ts';
import type { Mark, Path } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { iso, prism, rect, type Foot } from './axonometric-plan.ts';
import { r2 } from './chart.ts';
import { isFocal, items, textMark, type Drawing } from './common.ts';
import { word } from '../words.ts';

type Part = { x: Item; foot: Foot; t: number; z: number; level: number };
/** The highest and the lowest point of a part on the vertical line at `x` of the drawing, or null. */
function slice({ foot: f, z, t }: Part, x: number): [number, number] | null {
  if (x <= f.x0 - f.y1 || x >= f.x1 - f.y0) return null;
  const a = Math.max(f.x0, f.y0 + x), b = Math.min(f.x1, f.y1 + x); return [a - x / 2 - z - t, b - x / 2 - z];
}
const right = (p: Part) => iso(p.foot.x1, p.foot.y0, p.z + p.t / 2);

/** The opening in the top of a part that is a box or a pipe: the two inner sides at the back, and the bottom in front of them. */
function hollow(f: Foot, top: number, t: number, focal: boolean): Mark[] {
  const side = Math.max(4, Math.min(f.x1 - f.x0, f.y1 - f.y0) * 0.06), o = { x0: f.x0 + side, y0: f.y0 + side, x1: f.x1 - side, y1: f.y1 - side, r: Math.max(0, f.r - side) }, deep = Math.max(t * 0.6, t - side);
  // The outline is the same at each height, so the bottom is the outline, moved down. The front sides hide a part of it.
  const c = o.r * (1 - Math.SQRT1_2), edge = (x: number): [number, number] => {
    // The two points of the outline on the vertical line at `x`, found in the footprint.
    const hit = (lower: boolean) => { let a = Math.max(o.x0, o.y0 + x), b = Math.min(o.x1, o.y1 + x); const inside = (u: number) => { const v = u - x, du = Math.max(o.x0 + o.r - u, 0, u - o.x1 + o.r), dv = Math.max(o.y0 + o.r - v, 0, v - o.y1 + o.r); return du * du + dv * dv <= o.r * o.r + 1e-9; }, mid = (a + b) / 2; if (!inside(mid)) return mid;
      let [out, into] = lower ? [b, mid] : [a, mid]; if (inside(out)) return out; for (let i = 0; i < 30; i++) { const q = (out + into) / 2; if (inside(q)) into = q; else out = q; } return into; };
    return [hit(false) - x / 2 - top, hit(true) - x / 2 - top]; };
  const x0 = o.x0 - o.y1 + 2 * c, x1 = o.x1 - o.y0 - 2 * c, bends = [o.x0 - o.y0, o.x1 - o.y1], xs = [...Array.from({ length: 49 }, (_, i) => x0 + (x1 - x0) * i / 48), ...bends].sort((a, b) => a - b), path = (list: [number, number][]): Path => [...list.map(([x, y], i): Path[0] => [i ? 'L' : 'M', r2(x), r2(y)]), ['Z']];
  const back = xs.map((x): [number, number] => [x, edge(x)[0]]), front = xs.map((x): [number, number] => [x, edge(x)[1]]).reverse(), seen = xs.filter(x => edge(x)[0] + deep < edge(x)[1]), corner = bends[0];
  const area = (role: 'solid' | 'left' | 'right' | 'edge', list: [number, number][]): Mark => ({ t: 'area', role, focal, path: path(list) }), wall = (keep: (x: number) => boolean): [number, number][] => { const q = xs.filter(keep); return [...q.map((x): [number, number] => [x, edge(x)[0]]), ...q.map((x): [number, number] => [x, Math.min(edge(x)[0] + deep, edge(x)[1])]).reverse()]; };
  return [area('solid', [...back, ...front]), area('right', wall(x => x <= corner)), area('left', wall(x => x >= corner)), ...(seen.length > 1 ? [area('edge', [...seen.map((x): [number, number] => [x, edge(x)[0] + deep]), ...[...seen].reverse().map((x): [number, number] => [x, edge(x)[1]])])] : [])];
}

export function exploded(m: Model, style: Style): Drawing {
  const all = items(m, 'part'), given = all.map((x, i) => (x.props.level as number | undefined) ?? i + 1), order = [...new Set(given)].sort((a, b) => a - b), floors = order.map(l => all.filter((_, i) => given[i] === l)), size = (x: Item) => x.props.size as [number, number, number];
  // The largest part gives the scale. With many levels the object is smaller, so that the drawing is not too high.
  const wide = Math.max(...floors.map(l => l.reduce((a, x) => a + size(x)[0], 0) + Math.max(...l.map(x => size(x)[1])))), broad = Math.max(...all.map(x => (size(x)[0] + size(x)[1]) / 2)), tall = floors.reduce((a, l) => a + Math.max(...l.map(x => size(x)[2])), 0) + broad * (1 + (floors.length - 1) / 2), k = Math.min(Math.min(400 - 30 * Math.max(0, floors.length - 2), 400) / wide, 720 / tall), thin = (v: number) => Math.max(4, r2(v * k));
  const place = (gap: number, apart: number): Part[] => { let z = 0; return floors.flatMap((l, level) => { const w = l.reduce((a, x) => a + size(x)[0] * k, 0) + apart * (l.length - 1), high = Math.max(...l.map(x => thin(size(x)[2]))); let x0 = -w / 2;
    const out = l.map((x): Part => { const pw = size(x)[0] * k, d = size(x)[1] * k, f = { x0: r2(x0), y0: r2(-d / 2), x1: r2(x0 + pw), y1: r2(d / 2), r: r2(x.flags.has('round') ? Math.min(pw, d) / 2 : Math.min((x.props.corner ?? 0) * k, pw / 2, d / 2)) }; x0 += pw + apart; return { x, foot: f, t: thin(size(x)[2]), z: r2(z), level }; }); z += high + gap; return out; }); };
  const text = all.map(x => { const inside = x.children.map(d => d.args[0] as string), why = x.props.why ? wrap(style, 'note', x.props.why, 230) : []; return { x, sub: x.args[1] as string | undefined, more: inside.length ? wrap(style, 'sub', word(style, 'with {names}', inside.join(', ')), 230) : [], why }; }), hh = lineHeight(style, 'heading'), sh = lineHeight(style, 'sub'), nh = lineHeight(style, 'note');
  const height = (x: Item) => { const t = text.find(t => t.x === x)!; return hh / 2 + 4 + (t.sub ? sh : 0) + t.more.length * sh + t.why.length * nh; }, clean = (list: Part[]) => {
    const column = Math.max(...list.map(p => right(p).x)) + 60, by = [...list].sort((a, b) => right(a).y - right(b).y);
    if (by.some((p, i) => i && right(p).y - right(by[i - 1]).y < Math.max(36, height(by[i - 1].x) + hh / 2 + 4))) return false;
    // The line from a part to its name must not go over a different part.
    return list.every(p => { const a = right(p); for (let x = a.x + 2; x < column; x += 4) if (list.some(q => { const s = q !== p && slice(q, x); return s && a.y > s[0] - 3 && a.y < s[1] + 3; })) return false; return true; }); };
  const top = Math.max(...all.map(x => (size(x)[0] + size(x)[1]) * k / 2)), plates = all.map(x => thin(size(x)[2])).filter(t => 3 * t <= top), thick = Math.max(0, ...plates);        // a high part, such as a pole, does not make the other gaps larger
  const start = Math.ceil(Math.max(0.5 * top, 3 * thick) / 4 + 0.01) * 4, side = floors.some(l => l.length > 1) ? 16 : 0; let gap = start, apart = side, list = place(gap, apart);
  // The gap grows until each name has its own clear line.
  search: for (let a = 0; a <= (side ? 96 : 0); a += 12) for (let g = 0; g <= 160; g += 8) { const next = place(start + g, side + a); if (clean(next)) { list = next; gap = start + g; apart = side + a; break search; } }
  const column = Math.ceil(Math.max(...list.map(p => right(p).x)) + 64), marks: Mark[] = [], bottom = list.filter(p => p.level === 0), last = list.filter(p => p.level === floors.length - 1), foot = (l: Part[]) => ({ x0: Math.min(...l.map(p => p.foot.x0)), x1: Math.max(...l.map(p => p.foot.x1)), y0: Math.min(...l.map(p => p.foot.y0)), y1: Math.max(...l.map(p => p.foot.y1)), r: l.length === 1 ? l[0].foot.r : 0, z: l[0].z, t: l[0].t });
  const low = foot(bottom), high = foot(last), inset = low.r * (1 - Math.SQRT1_2) * 2;
  // Each line goes up to the highest part above it. A smaller part above does not get a line that ends in the air.
  for (const s of [-1, 1]) { const x = r2(s < 0 ? low.x0 - low.y1 + inset : low.x1 - low.y0 - inset), y = (s < 0 ? low.x0 + low.y1 : low.x1 + low.y0) / 2, over = list.filter(p => p.level && slice(p, x - s)).at(-1); if (!over) continue;
    const same = over.level === floors.length - 1 && high.x0 === low.x0 && high.x1 === low.x1 && high.y0 === low.y0 && high.y1 === low.y1; marks.push({ t: 'line', role: 'trace', points: [{ x, y: r2(y - low.t) }, { x, y: r2(same ? y - high.z : slice(over, x - s)![1]) }], data: { role: 'trace' } }); }
  let right2 = column, floor = 0;
  const pit = (p: Part, focal: boolean): Mark[] => p.x.flags.has('hollow') ? hollow(p.foot, p.z + p.t, p.t, focal) : [];
  for (const p of [...list].sort((a, b) => a.level - b.level || a.foot.x0 + a.foot.y0 - b.foot.x0 - b.foot.y0)) {
    const focal = isFocal(p.x), t = text.find(t => t.x === p.x)!, name: string = p.x.args[0], own: Mark[] = [...prism(p.foot, p.z, p.z + p.t, focal), ...pit(p, focal)], label: Mark[] = [], cut = p.foot.r * (1 - Math.SQRT1_2) * 2, a = { x: r2(right(p).x - cut), y: r2(right(p).y) };
    for (const d of p.x.children) { const [w, dd, dt] = size(d), [dx, dy] = d.props.at as [number, number], x0 = p.foot.x0 + dx * k, y0 = p.foot.y0 + dy * k, z = p.z + p.t, h = Math.max(2, r2(dt * k)); own.push(...prism({ x0: r2(x0), y0: r2(y0), x1: r2(x0 + w * k), y1: r2(y0 + dd * k), r: d.flags.has('round') ? r2(Math.min(w, dd) * k / 2) : 0 }, z, z + h, focal).map((q, i): Mark => i || q.t !== 'area' ? q : { ...q, data: undefined })); }
    label.push({ t: 'line', role: 'whisker', focal, points: [{ x: a.x + 6, y: a.y }, { x: column - 12, y: a.y }], data: { role: 'leader' } }, { t: 'circle', role: 'dot', focal, at: a, r: 2 }, textMark('heading', name, column, r2(a.y + style.text.heading.size * 0.35), { data: { role: 'name' } })); let y = a.y + hh / 2 + 2; right2 = Math.max(right2, column + textWidth(style, 'heading', name));
    for (const [role, lines, lh] of [['sub', t.sub ? [t.sub] : [], sh], ['sub', t.more, sh], ['note', t.why, nh]] as const) for (const l of lines) { label.push(textMark(role, l, column, r2(y + lh * 0.75), { focal: role === 'note' })); y += lh; right2 = Math.max(right2, column + textWidth(style, role, l)); }
    floor = Math.max(floor, y);
    marks.push({ t: 'group', data: { part: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, rect: rect(p.foot), z: String(p.z), t: String(p.t), level: String(p.level), ...(focal ? { focal: 'true' } : {}) }, marks: [...own, { t: 'group', data: { role: 'label' }, marks: label }] });
  }
  const x = Math.min(...list.map(p => p.foot.x0 - p.foot.y1)), y = Math.min(...list.map(p => Math.min((p.foot.x0 + p.foot.y0) / 2 - p.z - p.t - Math.max(0, ...p.x.children.map(d => size(d)[2] * k)), right(p).y - hh / 2))), end = Math.max(floor, ...list.map(p => (p.foot.x1 + p.foot.y1) / 2 - p.z));
  return { marks: [{ t: 'group', data: { exploded: '', gap: String(r2(gap)) }, origin: { x: 0, y: 0 }, marks }], area: { x: Math.floor(x), y: Math.floor(y), w: Math.ceil(right2 - x), h: Math.ceil(end - y) }, legend: [], notes: all.map(x => ({ line: x.line })) };
}
