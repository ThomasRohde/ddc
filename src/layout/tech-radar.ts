// Items in rings: the centre is what we use. The names are in lists at the two sides, with the numbers of the dots.
import type { Item, Model } from '../language/check.ts';
import type { Mark, Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { r2, through } from './chart.ts';
import { word } from '../words.ts';

const R = 10, STEP = 27, TIP = 19;
/** The outer radius of each ring. The first one is wider, because its centre has little space. */
const radii = (n: number, size: number) => Array.from({ length: n }, (_, i) => size * (1.5 + i) / (n + 0.5));
/** Places for `k` dots in a part of a ring, in one or more rows. `before` and `after` are the space at the two sides. Null: there is not sufficient space. */
function spread(k: number, from: number, to: number, a: number, angle: number, before: number, after: number): Pt[] | null {
  const inner = Math.max(from, 22);
  for (let rows = 1; rows * STEP <= Math.max(to - inner, STEP); rows++) {
    const at = Array.from({ length: rows }, (_, j) => inner + (to - inner) * (j + 0.5) / rows), long = at.map(r => angle * r - before - after), room = long.map(l => l < 0 ? 0 : Math.floor(l / STEP) + 1), all = room.reduce((s, v) => s + v, 0); if (all < k) continue;
    // The outer rows are longer, so they get more dots.
    const count = room.map(v => Math.floor(v * k / all)); for (let left = k - count.reduce((s, v) => s + v, 0), j = rows - 1; left > 0; j = (j + rows - 1) % rows) if (count[j] < room[j]) { count[j]++; left--; }
    return at.flatMap((r, j) => Array.from({ length: count[j] }, (_, i) => { const t = a + (before + long[j] * (count[j] > 1 ? i / (count[j] - 1) * 0.8 + 0.1 : rows > 1 ? 0.3 + 0.4 * (j % 2) : 0.5)) / r; return { x: r2(r * Math.cos(t)), y: r2(r * Math.sin(t)) }; }));
  }
  return null;
}
export function techRadar(m: Model, style: Style): Drawing {
  const rings: string[] = items(m, 'rings')[0].args[0], sectors = items(m, 'sector'), n = rings.length, angle = 2 * Math.PI / sectors.length, start = (k: number) => -Math.PI / 2 + k * angle, inRing = (s: Item, r: number) => s.children.filter(i => i.props.ring === rings[r]);
  // The names of the rings are on the line to the top, so the dots stay away from it.
  const wide = (j: number) => textWidth(style, 'zone', rings[j]) / 2 + R + 8;
  // The radar grows until each dot has its own place.
  let size = 240, places: Pt[][][] = []; for (; ; size += 20) { const r = radii(n, size); const all = sectors.map((s, k) => rings.map((_, j) => { const list = inRing(s, j); return list.length ? spread(list.length, j ? r[j - 1] : 0, r[j], start(k), angle, k ? 14 : wide(j), k < sectors.length - 1 ? 14 : wide(j)) : []; })); if (all.every(s => s.every(Boolean)) || size >= 640) { places = all.map(s => s.map(p => p ?? [])); break; } }
  const radius = radii(n, size), marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], lh = lineHeight(style, 'body'), zh = lineHeight(style, 'zone'), ch = lineHeight(style, 'heading'), tick = style.text.tick.size;
  under.push({ t: 'circle', role: 'wash', at: { x: 0, y: 0 }, r: r2(radius[0]) }, ...radius.map((r): Mark => ({ t: 'circle', role: 'orbit', at: { x: 0, y: 0 }, r: r2(r) })), ...sectors.map((_, k): Mark => ({ t: 'line', role: 'spoke', spoke: true, points: [{ x: 0, y: 0 }, { x: r2(size * Math.cos(start(k))), y: r2(size * Math.sin(start(k))) }] })));
  const names = new Map(items(m, 'item').map(i => [i, wrap(style, 'body', i.args[0], 190)])), nw = textWidth(style, 'value', '88'), LW = Math.max(120, nw + 8 + widest(style, 'body', [...names.values()].flat()), widest(style, 'heading', sectors.flatMap(s => wrap(style, 'heading', s.args[0], 200))), widest(style, 'zone', rings)), titles = sectors.map(s => wrap(style, 'heading', s.args[0], Math.max(LW, 200)));
  const tall = (s: Item, k: number) => titles[k].length * ch + rings.reduce((h, _, r) => { const l = inRing(s, r); return h + (l.length ? 8 + zh + 2 + l.reduce((q, i) => q + names.get(i)!.length * lh + 3, 0) : 0); }, 0), right = sectors.map((_, k) => k).filter(k => (k + 0.5) * angle < Math.PI - 1e-9), other = sectors.map((_, k) => k).filter(k => !right.includes(k)).reverse(), gx = size + 40; let num = 0; const no = new Map<Item, number>(); sectors.forEach(s => rings.forEach((_, r) => inRing(s, r).forEach(i => no.set(i, ++num))));
  let height = size; for (const [list, x] of [[right, gx], [other, -gx - LW]] as const) { const all = list.map(k => tall(sectors[k], k)), sum = all.reduce((a, b) => a + b, 0), gap = Math.max(24, list.length > 1 ? Math.min(60, (2 * size - sum) / (list.length - 1)) : 0), h = sum + gap * (list.length - 1); let y = -h / 2; height = Math.max(height, h / 2);
    list.forEach((k, q) => { let at = y; marks.push(...block(style, 'heading', titles[k], x, at)); at += titles[k].length * ch; rings.forEach((g, r) => { const l = inRing(sectors[k], r); if (!l.length) return; at += 8; marks.push(...block(style, 'zone', [g], x, at)); at += zh + 2; for (const i of l) { const focal = isFocal(i); marks.push(textMark('value', String(no.get(i)), x + nw, Math.round(at + 0.8 * lh), { anchor: 'end' }), ...block(style, 'body', names.get(i)!, x + nw + 8, at, { focal })); at += names.get(i)!.length * lh + 3; } }); y += all[q] + gap; }); }
  sectors.forEach((s, k) => rings.forEach((_, r) => inRing(s, r).forEach((i, j) => { const p = places[k][r][j]; if (!p) return; const focal = isFocal(i), isNew = i.flags.has('new'), d = i.flags.has('in') ? -1 : i.flags.has('out') ? 1 : 0, far = Math.hypot(p.x, p.y), u = { x: p.x / far, y: p.y / far }, at = (h: number, w: number): [number, number] => [p.x + d * h * u.x - w * u.y, p.y + d * h * u.y + w * u.x];
    if (d) marks.push({ t: 'area', role: d < 0 ? 'dot' : 'ring', focal, path: through([at(TIP, 0), at(R + 1, 6), at(R + 1, -6)], true) }); marks.push({ t: 'circle', role: isNew ? 'ring' : 'dot', focal, at: p, r: R, data: { item: i.args[0], ring: rings[r] } }, textMark('tick', String(no.get(i)), p.x, Math.round(p.y + tick * 0.35), { anchor: 'middle', ...(isNew ? {} : { over: { role: 'dot' as const, focal } }) })); if (focal) notes.push({ line: i.line, at: { x: p.x - R, y: p.y - R, w: 2 * R, h: 2 * R }, side: 'under' }); })));
  // The name of a ring is on the line to the top, where no dot is.
  rings.forEach((g, r) => { const y = -(r ? (radius[r - 1] + radius[r]) / 2 : radius[0] * 0.6), w = Math.ceil(textWidth(style, 'zone', g)) + 8; under.push(textMark('zone', g, 0, Math.round(y + style.text.zone.size * 0.35), { anchor: 'middle', mask: { x: -w / 2, y: y - zh / 2, w, h: zh } })); });
  const some = (f: string) => items(m, 'item').some(i => i.flags.has(f)), 
    // The small circle at the left is the centre of the radar.
    arrow = (dir: number) => (x: number, y: number): Mark[] => { const at = x + (dir < 0 ? 9 : 1), tip = at + dir * 12; return [{ t: 'circle', role: 'wash', at: { x: x - 10, y }, r: 4 }, { t: 'circle', role: 'orbit', at: { x: x - 10, y }, r: 4 }, { t: 'circle', role: 'dot', at: { x: at, y }, r: 5 }, { t: 'area', role: dir < 0 ? 'dot' : 'ring', path: through([[tip, y], [tip - dir * 6, y - 4], [tip - dir * 6, y + 4]], true) }]; }, legend: LegendEntry[] = [{ dot: 'dot', text: word(style, 'No change') }]; if (some('new')) legend.push({ dot: 'ring', text: word(style, 'New') }); if (some('in')) legend.push({ draw: arrow(-1), text: word(style, 'Moved to the centre') }); if (some('out')) legend.push({ draw: arrow(1), text: word(style, 'Moved away from the centre') }); if (some('focal')) legend.push({ dot: 'dot', focal: true, text: word(style, 'Most important') });
  return { marks: [...under, ...marks], area: { x: other.length ? -gx - LW : -size, y: -height - 2, w: (other.length ? gx + LW : size) + (right.length ? gx + LW : size), h: 2 * height + 4 }, legend, notes };
}
