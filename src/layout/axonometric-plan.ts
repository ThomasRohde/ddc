// A floor or a site, seen from above at an angle. The positions come from the text. This file only projects them.
import type { Item, Model } from '../language/check.ts';
import { overlaps, snap, type Box, type Mark, type Path, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

/** A footprint on the plate, with round corners of radius `r`. */
export type Foot = { x0: number; y0: number; x1: number; y1: number; r: number };
type Solid = { foot: Foot; z: number; h: number; kind: 'wall' | 'furniture' | 'building' | 'tree' | 'rack'; name?: string; label?: string; size?: string; room?: Foot; focal: boolean };

const SPAN = 720, SLAB = 6, WALL = 22, TRUNK = 8, S2 = Math.SQRT2, S = Math.SQRT1_2, r2 = (v: number) => Math.round(v * 100) / 100;
/** Two units to the side are one unit down, so the lines of the floor have the same slope in both directions. */
export const iso = (x: number, y: number, z: number): Pt => ({ x: x - y, y: (x + y) / 2 - z });

const COS = [1, S, 0, -S, -1, -S, 0, S];
/** A point of the outline at `a` eighths of a turn. `k` is its corner: front, left, back or right. */
const point = (f: Foot, a: number, z: number, k = Math.floor(a / 2) & 3): Pt => { const [cx, cy] = [[f.x1 - f.r, f.y1 - f.r], [f.x0 + f.r, f.y1 - f.r], [f.x0 + f.r, f.y0 + f.r], [f.x1 - f.r, f.y0 + f.r]][k]; return iso(cx + f.r * COS[a & 7], cy + f.r * COS[(a + 6) & 7], z); };
/** The outline from `a` to `b`. A round corner is a quarter of an ellipse. */
function walk(f: Foot, a: number, b: number, z: number): Path {
  const out: Path = [], up = b > a, step = up ? 1 : -1;
  while (a !== b) { const next = up ? Math.min(b, (Math.floor(a / 2) + 1) * 2) : Math.max(b, (Math.ceil(a / 2) - 1) * 2), p = point(f, next, z, Math.floor((a + next) / 4) & 3);
    out.push(f.r > 0 ? ['A', f.r * S2, f.r * S, 0, 0, up ? 1 : 0, p.x, p.y] : ['L', p.x, p.y]); a = next;
    if (a !== b) { const q = point(f, a, z, Math.floor((a + step / 2) / 2) & 3); out.push(['L', q.x, q.y]); } }
  return out;
}
const M = (p: Pt): Path[0] => ['M', p.x, p.y], L = (p: Pt): Path[0] => ['L', p.x, p.y];
const flat = (f: Foot, z: number): Path => [M(point(f, 0, z, 0)), ...walk(f, 0, 8, z), ['Z']];
/** The outline of a solid, its two visible sides and its top edge. */
export function prism(f: Foot, z: number, top: number, focal = false): Mark[] {
  const lt = point(f, 3, top), ft = point(f, 1, top), rt = point(f, -1, top), fb = point(f, 1, z), rb = point(f, -1, z);
  return [
    { t: 'area', role: 'solid', focal, data: { role: 'silhouette' }, path: [M(lt), ...walk(f, 3, 7, top), L(rb), ...walk(f, -1, 3, z), ['Z']] },
    { t: 'area', role: 'left', focal, path: [M(lt), ...walk(f, 3, 1, top), L(fb), ...walk(f, 1, 3, z), ['Z']] },
    { t: 'area', role: 'right', focal, path: [M(ft), ...walk(f, 1, -1, top), L(rb), ...walk(f, -1, 1, z), ['Z']] },
    { t: 'area', role: 'edge', focal, path: [M(lt), ...walk(f, 3, -1, top), ...(f.r ? [] : [M(ft), L(fb)])] },
  ];
}
export const rect = (f: Foot) => [f.x0, f.y0, f.x1, f.y1, f.r].map(r2).join(' ');
/** The part of the drawing that a solid covers. */
const cover = (s: Solid): Box => { const f = s.foot, x = f.x0 - f.y1, y = (f.x0 + f.y0) / 2 - s.z - s.h; return { x, y, w: f.x1 - f.y0 - x, h: (f.x1 + f.y1) / 2 - s.z - y }; };
const touch = (a: Foot, b: Foot) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
/** The parts of `a` that are not in `b`. */
const minus = (a: Foot, b: Foot): Foot[] => !touch(a, b) ? [a] : [{ ...a, x1: b.x0 }, { ...a, x0: b.x1 }, { ...a, x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), y1: b.y0 }, { ...a, x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), y0: b.y1 }].filter(p => p.x1 - p.x0 > 0.01 && p.y1 - p.y0 > 0.01);

/** Is a point of the page on the solid? */
const within = (c: Box, x: number, y: number, s: Solid) => { if (x < c.x || x > c.x + c.w || y < c.y || y > c.y + c.h) return false; const f = s.foot, left = iso(f.x0, f.y1, 0), back = iso(f.x0, f.y0, 0), right = iso(f.x1, f.y0, 0), front = iso(f.x1, f.y1, 0);
  const top = x < back.x ? left.y - (x - left.x) / 2 : back.y + (x - back.x) / 2, low = x < front.x ? left.y + (x - left.x) / 2 : front.y - (x - front.x) / 2; return x >= left.x - 3 && x <= right.x + 3 && y >= top - s.z - s.h - 3 && y <= low - s.z + 3; };

/** How much of the top of `f`, at the height `z`, is behind a solid. A solid that stands on `f` does not count. */
function hidden(f: Foot, z: number, solids: Solid[]): number {
  const N = 8, others = solids.filter(s => !touch(s.foot, f)); let count = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = f.x0 + (f.x1 - f.x0) * (i + 0.5) / N, y = f.y0 + (f.y1 - f.y0) * (j + 0.5) / N;
    // The line from this point to the eye goes through (x + t, y + t, z + t).
    if (others.some(({ foot: o, z: oz, h }) => Math.max(o.x0 - x, o.y0 - y, oz - z, 0.01) < Math.min(o.x1 - x, o.y1 - y, oz + h - z))) count++; }
  return count / (N * N);
}

/** The usual view has the corner 0 0 at the back. If something high hides a room or a building, the program looks from a different corner. */
export function axonometricPlan(m: Model, style: Style): Drawing {
  const views = [0, 1, 2, 3].map(turn => plan(m, style, turn)), bad = views.map(v => v.hides.length), least = Math.min(...bad), best = views[bad[0] === least ? 0 : bad[2] === least ? 2 : bad.indexOf(least)], turn = views.indexOf(best);
  const warnings = [...turn ? [`The view is turned by ${turn * 90} degrees, because ${list(views[0].hides)} ${views[0].hides.length === 1 ? 'was' : 'were'} hidden behind something high.`] : [], ...best.hides.length ? [`${list(best.hides)} ${best.hides.length === 1 ? 'is' : 'are'} almost fully hidden behind something high. Use a smaller height, or make two diagrams.`] : []];
  return { ...best.drawing, warnings: [...warnings, ...best.drawing.warnings ?? []] };
}
const list = (names: string[]) => names.map(n => `"${n}"`).join(', ').replace(/, ([^,]*)$/, ' and $1');

function plan(m: Model, style: Style, turn: number): { drawing: Drawing; hides: string[] } {
  const [PW, PD] = items(m, 'plate')[0].args as [number, number], [W, D] = turn % 2 ? [PD, PW] : [PW, PD], k = SPAN / (W + D),
    /** A point of the text, in the view that has `turn` quarter turns. */ at = ([x, y]: [number, number]): [number, number] => [[x, y], [PD - y, x], [PW - x, PD - y], [y, PW - x]][turn] as [number, number], unit = items(m, 'unit')[0]?.args[0] as string | undefined, warnings: string[] = [];
  const plate: Foot = { x0: 0, y0: 0, x1: r2(W * k), y1: r2(D * k), r: 0 };
  /** The footprint of an item. A wall or a road with no width gets the width `min`. */
  const foot = (x: Item, min = 0): Foot => { const [ax, ay] = at(x.props.at), [bx, by] = at(x.props.size ? [x.props.at[0] + x.props.size[0], x.props.at[1] + x.props.size[1]] : x.props.to);
    const side = (a: number, b: number, end: number) => { let lo = r2(Math.min(a, b) * k), hi = r2(Math.max(a, b) * k); if (hi - lo < min) { lo = Math.max(0, Math.min((lo + hi - min) / 2, end - min)); hi = lo + min; } return [lo, hi]; };
    const [x0, x1] = side(ax, bx, plate.x1), [y0, y1] = side(ay, by, plate.y1); return { x0, y0, x1, y1, r: 0 }; };

  /** The size in the text, if there is a unit. */
  const sized = (x: Item) => unit && x.props.size ? `${x.props.size[0]} \u00d7 ${x.props.size[1]}` : undefined;
  const rooms = items(m, 'room').map(x => ({ x, foot: foot(x) })), solids: Solid[] = [], walls: Foot[] = [];
  for (const w of items(m, 'wall')) { let parts = [foot(w, 4)]; for (const b of [...walls]) parts = parts.flatMap(p => minus(p, b)); walls.push(...parts); }
  for (const f of walls) solids.push({ foot: f, z: SLAB, h: WALL, kind: 'wall', focal: false });
  const high = (x: Item, usual: number) => 'height' in x.props ? Math.max(2, r2(x.props.height * k)) : usual;
  for (const x of items(m, 'building')) solids.push({ foot: foot(x), z: SLAB, h: high(x, 36), kind: 'building', name: x.args[0], focal: isFocal(x) });
  for (const x of items(m, 'box', 'rack')) solids.push({ foot: foot(x), z: SLAB, h: high(x, x.kind === 'rack' ? 26 : 12), kind: x.kind === 'rack' ? 'rack' : 'furniture', label: x.args[0], size: sized(x), room: rooms.find(r => r.x === x.parent)?.foot, focal: false });
  for (const t of items(m, 'tree')) { const [cx, cy] = at(t.props.at).map(v => v * k), away = solids.map(({ foot: f }) => Math.max(f.x0 - cx, cx - f.x1, f.y0 - cy, cy - f.y1) - 1), r = r2(Math.max(3, Math.min(10, cx, cy, plate.x1 - cx, plate.y1 - cy, ...away)));
    const x0 = r2(cx - r), y0 = r2(cy - r); solids.push({ foot: { x0, y0, x1: x0 + 2 * r, y1: y0 + 2 * r, r }, z: SLAB + TRUNK, h: r2(r * 1.4), kind: 'tree', focal: false }); }

  // A solid that is behind a different one is drawn before it.
  const behind = (a: Solid, b: Solid) => a.foot.x1 <= b.foot.x0 + 1e-6 || a.foot.y1 <= b.foot.y0 + 1e-6, left = [...solids], order: Solid[] = [];
  while (left.length) { const i = Math.max(0, left.findIndex(a => left.every(b => a === b || !(behind(b, a) && !behind(a, b) && overlaps(cover(a), cover(b)))))); order.push(...left.splice(i, 1)); }

  const ground: Mark[] = [{ t: 'group', data: { plate: '', rect: rect(plate), z: '0', t: String(SLAB) }, marks: prism(plate, 0, SLAB) }];
  for (const r of items(m, 'road')) ground.push({ t: 'area', role: 'road', path: flat(foot(r, 16), SLAB) });
  for (const r of [...rooms].sort((a, b) => +isFocal(a.x) - +isFocal(b.x))) ground.push({ t: 'group', data: { room: '', name: r.x.args[0], rect: rect(r.foot), ...(isFocal(r.x) ? { focal: '' } : {}) }, marks: [{ t: 'area', role: 'floor', focal: isFocal(r.x), path: flat(r.foot, SLAB) }] });
  for (const s of order) { const f = s.foot, marks: Mark[] = [];
    if (s.kind === 'tree') { const c = iso((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, 0); marks.push({ t: 'line', role: 'rule', points: [{ x: c.x, y: c.y - SLAB }, { x: c.x, y: c.y - s.z }] }); }
    marks.push(...prism(f, s.z, s.z + s.h, s.focal));
    // Lines on the two visible sides show the boards of a rack.
    if (s.kind === 'rack') { const line = (a: Pt, b: Pt) => marks.push({ t: 'area', role: 'edge', path: [M(a), L(b)] }), top = s.z + s.h, wx = f.x1 - f.x0, wy = f.y1 - f.y0, parts = (w: number) => Math.max(1, Math.round(w / 34));
      for (const u of [1 / 3, 2 / 3]) { const z = s.z + s.h * u; line(iso(f.x0, f.y1, z), iso(f.x1, f.y1, z)); line(iso(f.x1, f.y0, z), iso(f.x1, f.y1, z)); }
      for (let i = 1; i < parts(wx); i++) { const x = f.x0 + wx * i / parts(wx); line(iso(x, f.y1, s.z), iso(x, f.y1, top)); }
      for (let i = 1; i < parts(wy); i++) { const y = f.y0 + wy * i / parts(wy); line(iso(f.x1, y, s.z), iso(f.x1, y, top)); } }
    ground.push({ t: 'group', data: { box: '', rect: rect(f), z: String(s.z), h: String(s.h), kind: s.kind, ...(s.name ? { name: s.name } : {}), ...(s.focal ? { focal: '' } : {}) }, marks }); }

  // Each name is in its room or on its roof, near the middle, where it hides the least.
  const nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), H = 32;
  const places = [...rooms.map(r => ({ x: r.x, foot: r.foot, z: SLAB, roof: undefined as Solid | undefined })), ...items(m, 'building').map(x => { const s = solids.find(s => s.name === x.args[0] && s.kind === 'building')!; return { x, foot: s.foot, z: s.z + s.h, roof: s }; })].sort((a, b) => a.x.line - b.x.line);
  const tags = places.map(({ x, foot: f, z, roof }) => { const lines = wrap(style, 'name', x.args[0], 150), own = sized(x), sub = [...x.args[1] ? wrap(style, 'sub', x.args[1], 170) : [], ...own && !own.split(' \u00d7 ').every(n => String(x.args[1] ?? '').includes(n)) ? [`${own} ${unit}`] : []], w = snap(Math.max(...lines.map(l => textWidth(style, 'name', l)), ...sub.map(l => textWidth(style, 'sub', l))) + 16), h = Math.max(H, Math.ceil(lines.length * nh + sub.length * sh + 8));
    const spots = Array.from({ length: 361 }, (_, i) => { const u = (1 + i % 19) / 20, v = (1 + Math.floor(i / 19)) / 20, at = { x: r2(f.x0 + (f.x1 - f.x0) * u), y: r2(f.y0 + (f.y1 - f.y0) * v) }, p = iso(at.x, at.y, z), box = { x: p.x - w / 2, y: p.y - 16, w, h };
      // A name can go a little into the next room, but not over the edge of the floor.
      const outside = (o: Foot, dx: number, dy: number) => [[-dx, -dy], [w + dx, -dy], [-dx, h + dy], [w + dx, h + dy]].filter(([a, b]) => { const X = box.x + a, Y = box.y + b + z, px = Y + X / 2, py = Y - X / 2; return px < o.x0 || px > o.x1 || py < o.y0 || py > o.y1; }).length, corners = outside(f, 0, 0) * (roof ? 0.6 : 1.5) + (roof ? 0 : outside(plate, 2, 2) * 3);
      const hides = solids.reduce((a, s) => { if (s === roof) return a; const c = cover(s); if (!overlaps(c, box, 5)) return a; let on = 0; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) if (within(c, box.x - 5 + (w + 10) * i / 8, box.y - 5 + (h + 10) * j / 4, s)) on++; return a + on / 45 + (on ? s.kind === 'wall' ? 1 : 2.5 : 0); }, 0);
      return { at, box, cost: corners + hides * 2 + (Math.abs(u - 0.5) + Math.abs(v - 0.5)) * 1.5 }; });
    return { x, z, roof, lines, sub, w, h, spots, best: spots[180] }; });
  // Each name takes its best place, and the names look again until no name moves.
  const hit = (i: number, b: Box) => tags.reduce((a, t, j) => j !== i && overlaps(t.best.box, b, 4) ? a + 50 : a, 0);
  for (let round = 0; round < 12; round++) { let still = true; tags.forEach((t, i) => { let best = t.best, cost = best.cost + hit(i, best.box); for (const s of t.spots) { const c = s.cost + hit(i, s.box); if (c < cost - 1e-9) { best = s; cost = c; } } if (best !== t.best) { t.best = best; still = false; } }); if (still) break; }
  for (const t of tags) if (t.roof) { const c = cover(t.roof), b = t.best.box; if (b.x <= c.x && b.x + b.w >= c.x + c.w && b.y + b.h >= c.y + c.h - 8) warnings.push(`The name "${t.x.args[0]}" hides its building, because the building is small on this plate.`); }
  tags.forEach((t, i) => tags.slice(0, i).forEach(o => { if (overlaps(o.best.box, t.best.box)) warnings.push(`The names "${o.x.args[0]}" and "${t.x.args[0]}" are on top of each other. Use shorter names, or make two diagrams.`); }));
  for (const t of tags) { const b = t.best.box, focal = isFocal(t.x), inside = { role: 'tag', focal } as const, marks: Mark[] = [{ t: 'box', role: 'tag', box: b, focal }]; let y = b.y + (b.h - t.lines.length * nh - t.sub.length * sh) / 2;
    for (const l of t.lines) { marks.push(textMark('name', l, b.x + b.w / 2, Math.round(y + nh * 0.78), { anchor: 'middle', focal, in: inside, data: { role: 'name' } })); y += nh; } for (const l of t.sub) { marks.push(textMark('sub', l, b.x + b.w / 2, Math.round(y + sh * 0.78), { anchor: 'middle', in: inside })); y += sh; }
    ground.push({ t: 'group', data: { role: 'tag', name: t.x.args[0], at: `${t.best.at.x} ${t.best.at.y} ${r2(t.z)}` }, marks }); }

  // The name of a box, and its size, are on its top if there is space. If not, they are near it, on the floor or beside the floor.
  const beyond: string[] = [], names: Box[] = [], onFloor = (b: Box) => [[0, 0], [b.w, 0], [0, b.h], [b.w, b.h]].every(([a, c]) => { const X = b.x + a, Y = b.y + c + SLAB, px = Y + X / 2, py = Y - X / 2; return px >= 0 && px <= plate.x1 && py >= 0 && py <= plate.y1; });
  const slab = cover({ foot: plate, z: 0, h: SLAB, kind: 'wall', focal: false }), beside = (b: Box) => Array.from({ length: 9 }, (_, i) => b.x + b.w * i / 8).every(x => [b.y - 2, b.y + b.h + 2].every(y => !within(slab, x, y, { foot: plate, z: 0, h: SLAB, kind: 'wall', focal: false })));
  // The size of the floor is on a line beside its two front edges.
  if (unit) for (const [n, a, b, dir] of [[W, iso(0, plate.y1 + 12, 0), iso(plate.x1, plate.y1 + 12, 0), -1], [D, iso(plate.x1 + 12, 0, 0), iso(plate.x1 + 12, plate.y1, 0), 1]] as const) {
    const t = `${n} ${unit}`, w = textWidth(style, 'sub', t), lh = style.text.sub.size + 2, x = (a.x + b.x) / 2 + dir * 8, y = (a.y + b.y) / 2 + 4, tick = (p: Pt): Path => [M({ x: p.x - dir * 6, y: p.y - 3 }), L({ x: p.x + dir * 6, y: p.y + 3 })];
    names.push({ x: dir < 0 ? x - w : x, y, w, h: lh }); ground.push({ t: 'area', role: 'edge', path: [M(a), L(b), ...tick(a), ...tick(b)] }, textMark('sub', t, x, middle(style, 'sub', y, lh), { anchor: dir < 0 ? 'end' : 'start' })); }
  const wide = new Set(items(m, 'wall').map(w => { const [a, b] = w.props.size ?? [w.props.to[0] - w.props.at[0], w.props.to[1] - w.props.at[1]]; return r2(Math.min(Math.abs(a), Math.abs(b))); })), wall = unit && wide.size === 1 && [...wide][0] ? word(style, items(m, 'wall').length === 1 ? 'Wall {size}' : 'Walls {size}', `${[...wide][0]} ${unit}`) : ''; let named = false;
  if (wall && solids.filter(s => s.kind === 'wall').length === 1) solids.push({ ...solids.find(s => s.kind === 'wall')!, label: wall });
  for (const s of solids) if (s.label) { const f = s.foot, c = iso((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, s.z + s.h), role = 'sub', full = s.size ? `${s.label} ${s.size}` : s.label, lh = style.text[role].size + 2, half = Math.min(f.x1 - f.x0, f.y1 - f.y0) / 2;
    const fits = (t: string) => textWidth(style, role, t) / 4 + style.text[role].size * 0.36 + 4.5 <= half, own = cover(s), put = (t: string, x: number, y: number) => { names.push({ x: x - textWidth(style, role, t) / 2, y, w: textWidth(style, role, t), h: lh }); ground.push(textMark(role, t, x, middle(style, role, y, lh), { anchor: 'middle' })); };
    const covered = (t: string) => { const w = textWidth(style, role, t) / 2; return order.slice(order.indexOf(s) + 1).some(o => [-w, -w / 2, 0, w / 2, w].some(d => [-lh / 2, lh / 2].some(e => within(cover(o), c.x + d, c.y + e, o)))); };
    if (fits(full) && !covered(full)) { put(full, c.x, c.y - lh / 2); continue; }
    if (s.size && Math.max(textWidth(style, role, s.label), textWidth(style, role, s.size)) / 4 + lh + 2 <= half) { put(s.label, c.x, c.y - lh); put(s.size, c.x, c.y); continue; }
    const away = () => { const kind = `${s.label!.replace(/ \d+$/, '')} ${s.size}`; if (!beyond.includes(kind)) beyond.push(kind); };
    const inRoom = (x: number, y: number) => { const o = s.room, px = y + SLAB + x / 2, py = y + SLAB - x / 2; return !o || px >= o.x0 && px <= o.x1 && py >= o.y0 && py <= o.y1; };
    // A name that is nearer to a different item belongs to that item, for the reader.
    const others = solids.filter(o => o !== s && (o.label || o.kind === 'rack')).map(o => { const c = cover(o); return { x: c.x + c.w / 2, y: c.y + c.h / 2 }; });
    const spots = (lines: string[]) => { const w = Math.max(...lines.map(t => textWidth(style, role, t))), h = lines.length * lh; return Array.from({ length: 17 * 21 }, (_, i) => { const x = own.x - w / 2 - 12 + (own.w + w + 24) * (i % 17) / 16, y = own.y - h - 6 + (own.h + h + 24) * Math.floor(i / 17) / 20; return { x, y, lines, box: { x: x - w / 2, y, w, h }, far: Math.abs(x - own.x - own.w / 2) * 0.6 + Math.abs(y + h / 2 - own.y - own.h / 2) + (y < own.y + own.h / 2 ? 12 : 0) + (inRoom(x, y + h / 2) ? 0 : 80) + (others.some(o => (x - o.x) ** 2 + (y + h / 2 - o.y) ** 2 < (x - own.x - own.w / 2) ** 2 + (y + h / 2 - own.y - own.h / 2) ** 2) ? 50 : 0) }; }).sort((a, b) => a.far - b.far); };
    const free = ({ x: bx, y: by, w, h }: Box, on: (b: Box) => boolean) => on({ x: bx, y: by, w, h }) && !names.some(o => overlaps(o, { x: bx, y: by, w, h }, 3)) && !tags.some(t => overlaps(t.best.box, { x: bx, y: by, w, h }, 5)) && !solids.some(o => overlaps(cover(o), { x: bx, y: by, w, h }) && Array.from({ length: 9 }, (_, i) => i).some(i => [0, h / 2, h].some(c => within(cover(o), bx + w * i / 8, by + c, o))));
    // A name on its item is clear. The size is then near the item, or in the legend if there is no space.
    if (s.size && fits(s.label) && !covered(s.label)) { put(s.label, c.x, c.y - lh / 2); const q = spots([s.size]).find(q => q.far < 60 && free(q.box, onFloor)); if (q) put(s.size, q.x, q.y); else away(); continue; }
    // One line, then two lines, then no size, then beside the floor. A name must not disappear.
    const forms = [[full], ...s.size ? [[s.label, s.size], [s.label]] : [], ...s.label.includes(' ') ? [wrap(style, role, s.label, textWidth(style, role, s.label) * 0.62)] : []], spot = [40, 64, Infinity].flatMap(most => [onFloor, beside].flatMap(on => forms.map(l => () => spots(l).find(q => q.far < most && free(q.box, on))))).reduce<ReturnType<typeof spots>[0] | undefined>((a, f) => a ?? f(), undefined);
    if (s.kind === 'wall') { const q = [onFloor, beside].flatMap(on => spots([s.label!]).filter(q => free(q.box, on)).slice(0, 1))[0]; if (q) { put(s.label, q.x, q.y); named = true; } continue; }
    if (spot) { spot.lines.forEach((t, i) => put(t, spot.x, spot.y + i * lh)); if (s.size && !spot.lines.join(' ').includes(s.size)) away(); } else if (fits(s.label)) put(s.label, c.x, c.y - lh / 2); else warnings.push(`There is no space for the name "${s.label}" in the drawing. Move the item, use a shorter name, or put the name in the text of its room.`); }

  const boxes = [...solids.map(cover), ...tags.map(t => t.best.box), ...names, slab], x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y)), area = { x, y, w: Math.max(...boxes.map(b => b.x + b.w)) - x, h: Math.max(...boxes.map(b => b.y + b.h)) - y };
  const legend: LegendEntry[] = []; const hot = places.find(p => isFocal(p.x)); if (hot) legend.push({ area: hot.roof ? 'right' : 'floor', focal: true, keep: true, text: hot.x.props.why ? `${hot.x.args[0]}: ${hot.x.props.why}` : hot.roof ? word(style, 'Most important building') : word(style, 'Most important room') });
  if (items(m, 'road').length) legend.push({ area: 'road', text: word(style, 'Road') }); if (wall && !named) legend.push({ plain: true, text: wall });
  for (const t of beyond) legend.push({ plain: true, text: `${t} ${unit}` });
  const hides = places.filter(p => hidden(p.foot, p.z, solids) >= 0.7).map(p => p.x.args[0] as string);
  return { drawing: { marks: [{ t: 'group', data: { 'axo-plan': '' }, origin: { x: 0, y: 0 }, marks: ground }], area, legend, warnings, notes: hot ? [{ line: hot.x.line }] : [] }, hides };
}
