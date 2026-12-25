import type { Item, Model } from '../language/check.ts';
import { overlaps, type Box, type Mark, type Pt } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { isFocal, items, textMark, type Drawing, type LegendEntry } from './common.ts';
import { bottomAxis, leftAxis, names, place, r2, scale, show, textLines, valueMark } from './chart.ts';
import { word } from '../words.ts';

export type Dot = { x: Item; at: Pt; r: number };
/** Puts names next to dots, where they touch no dot and no other name. `value` is a number that comes after the name. `blocked` are places for no name. A name without a free place is left out, but the focal name is always there. */
export function dotNames(style: Style, dots: Dot[], area: Box, value: (x: Item) => string = () => '', blocked: Box[] = []): { marks: Mark[]; left: string[] } {
  const h = Math.ceil(style.text.pointName.size * 1.3), taken: Box[] = [...blocked], marks: Mark[] = [], left: string[] = [], later: Dot[] = [];
  const touches = (b: Box, d: Dot) => Math.hypot(d.at.x - Math.min(Math.max(d.at.x, b.x), b.x + b.w), d.at.y - Math.min(Math.max(d.at.y, b.y), b.y + b.h)) < d.r + 1, outside = (b: Box) => b.x < area.x || b.y < area.y || b.x + b.w > area.x + area.w || b.y + b.h > area.y + area.h;
  // Bubbles have different sizes. The nearest centre must be the one of its own bubble, or a reader gives the name to a different one.
  const near = (b: Box, name: number, d: Dot) => { const far = (q: Dot) => Math.hypot(q.at.x - b.x - 3 - name / 2, q.at.y - b.y - h * 0.77); return !value(d.x) || dots.every(q => q === d || far(q) > far(d)); };
  const width = (d: Dot) => { const name = textWidth(style, 'pointName', d.x.args[0]), v = value(d.x), num = v ? textWidth(style, 'tick', v) : 0; return { name, num, w: Math.ceil(name + (v ? num + 6 : 0)) + 6 }; };
  const put = (d: Dot, b: Box) => { const { name, num } = width(d), v = value(d.x), focal = isFocal(d.x), y = r2(b.y + h * 0.77), data = { name: d.x.args[0], role: 'label' }; taken.push(b);
    marks.push(textMark('pointName', d.x.args[0], r2(b.x + 3 + name / 2), y, { anchor: 'middle', focal, mask: b, data })); if (v) marks.push(textMark('tick', v, r2(b.x + b.w - 3 - num / 2), y, { anchor: 'middle', focal })); };
  for (const d of [...dots].sort((a, b) => +isFocal(b.x) - +isFocal(a.x) || b.r - a.r || a.x.line - b.x.line)) {
    const { name, num, w } = width(d), v = value(d.x), focal = isFocal(d.x), g = d.r + 4, k = d.r * 0.7 + 3;
    // A name in its own bubble needs no more space, but a smaller bubble must not cover it. The value is below the name.
    const high = v ? h * 2 : h, wide = Math.max(name, num), own = { x: d.at.x - wide / 2, y: d.at.y - high / 2, w: wide, h: high };
    if (Math.hypot(wide, high) < 2 * d.r - 4 && !dots.some(q => q !== d && q.r <= d.r && touches(own, q))) { taken.push(own); marks.push(textMark('pointName', d.x.args[0], d.at.x, r2(own.y + h * 0.77), { anchor: 'middle', focal, data: { name: d.x.args[0], role: 'label' } })); if (v) marks.push(textMark('tick', v, d.at.x, r2(own.y + h * 1.77), { anchor: 'middle', focal })); continue; }
    const spots: [number, number][] = [[g, -h / 2], [-g - w, -h / 2], [-w / 2, -g - h], [-w / 2, g], [k, -k - h], [k, k], [-k - w, -k - h], [-k - w, k]];
    const free = spots.map(([dx, dy]) => ({ x: d.at.x + dx, y: d.at.y + dy, w, h })).find(b => !outside(b) && near(b, name, d) && !dots.some(q => touches(b, q)) && !taken.some(q => overlaps(b, q, 2)));
    if (free) put(d, free); else later.push(d);
  }
  // If all places next to a dot are full, its name goes further away and gets a thin line to the dot.
  for (const d of later) {
    const { w, name } = width(d); let found = false;
    for (let far = 14; far <= 80 && !found; far += 6) for (let k = 0; k < 16 && !found; k++) {
      const a = k * Math.PI / 8, ux = Math.cos(a), uy = Math.sin(a), to = (r: number): Pt => ({ x: r2(d.at.x + ux * r), y: r2(d.at.y + uy * r) }), from = to(d.r + 1), end = to(d.r + far);
      const b = Math.abs(ux) < 0.5 ? { x: end.x - w / 2, y: uy < 0 ? end.y - h - 1 : end.y + 1, w, h } : { x: ux < 0 ? end.x - w : end.x, y: end.y - h / 2, w, h }, steps = Array.from({ length: 9 }, (_, i) => ({ x: from.x + (end.x - from.x) * i / 8 - 1, y: from.y + (end.y - from.y) * i / 8 - 1, w: 2, h: 2 }));
      if (outside(b) || !near(b, name, d) && far < 50 || dots.some(q => touches(b, q) || q !== d && steps.some(p => touches(p, q))) || taken.some(q => overlaps(b, q, 2) || steps.some(p => overlaps(p, q, 1)))) continue;
      marks.push({ t: 'line', role: 'whisker', points: [from, end] }); taken.push(...steps); put(d, b); found = true;
    }
    if (found) continue; if (isFocal(d.x)) { const { w } = width(d); put(d, { x: d.at.x - w / 2, y: d.at.y - d.r - 4 - h, w, h }); } else left.push(d.x.args[0]);
  }
  return { marks, left };
}
export const missing = (left: string[]) => left.length ? [`There is no clear space for ${left.length === 1 ? 'the name' : 'the names'} ${left.map(t => `"${t}"`).join(', ')}. The drawing has the ${left.length === 1 ? 'dot' : 'dots'}, but not the ${left.length === 1 ? 'name' : 'names'}. Use shorter names or fewer points.`] : [];

/** The dot and its name together, for the reason of the focus. */
export const spot = (dots: Dot[], text: Mark[]) => dots.map(d => { const b = text.flatMap(t => t.t === 'text' && t.focal && t.mask ? [t.mask] : [])[0], x = Math.min(d.at.x - d.r, b?.x ?? Infinity), y = Math.min(d.at.y - d.r, b?.y ?? Infinity); return { line: d.x.line, side: 'under' as const, at: { x, y, w: Math.max(d.at.x + d.r, b ? b.x + b.w : -Infinity) - x, h: Math.max(d.at.y + d.r, b ? b.y + b.h : -Infinity) - y } }; });

const W = 720, H = 380;
export function scatter(m: Model, style: Style): Drawing {
  const points = items(m, 'point'), size = items(m, 'size')[0]?.args[0] as string | undefined, from = size ? 0.6 : 0.3, xs = scale(points.map(p => p.props.x), true, from), ys = scale(points.map(p => p.props.y), true, from);
  // The area of a bubble shows its value. The largest one has a radius of 44, and a very small one is still visible.
  const max = Math.max(...points.map(p => p.props.size ?? 1)), K = 44 / Math.sqrt(max), X = place(xs, W), Y = place(ys, H), radius = (p: Item) => size ? r2(K * Math.sqrt(p.props.size)) : isFocal(p) ? 7 : 6;
  const dots = points.map(p => ({ x: p, at: { x: r2(X(p.props.x)), y: r2(H - Y(p.props.y)) }, r: radius(p) })), left = leftAxis(style, ys, W, H, items(m, 'y')[0].args[0]), foot = bottomAxis(style, xs, W, H, items(m, 'x')[0].args[0]);
  const marks: Mark[] = [...foot.marks, ...left.marks], legend: LegendEntry[] = size ? [{ dot: 'bubble', text: word(style, 'Area and number: {name}', size) }] : [];
  // The straight line with the smallest sum of squares. The focal point is not in it, because the question is how far it is from the others.
  const rest = points.filter(p => !isFocal(p)), hot = points.find(isFocal), mean = (k: 'x' | 'y') => rest.reduce((a, p) => a + p.props[k], 0) / rest.length, mx = mean('x'), my = mean('y'), across = rest.reduce((a, p) => a + (p.props.x - mx) ** 2, 0), blocked: Box[] = [];
  if (items(m, 'trend').length && across > 0) { const slope = rest.reduce((a, p) => a + (p.props.x - mx) * (p.props.y - my), 0) / across, on = (x: number) => my + slope * (x - mx), at = (x: number): Pt => ({ x: r2(X(x)), y: r2(H - Y(on(x))) });
    let [a, b] = [xs.lo, xs.hi]; if (slope) { const [p, q] = [ys.lo, ys.hi].map(y => mx + (y - my) / slope).sort((p, q) => p - q); a = Math.max(a, p); b = Math.min(b, q); }
    const A = at(a), B = at(b); marks.push({ t: 'line', role: 'peering', points: [A, B], spoke: true });
    for (let i = 0; i < 60; i++) blocked.push({ x: A.x + (B.x - A.x) * i / 60, y: Math.min(A.y + (B.y - A.y) * i / 60, A.y + (B.y - A.y) * (i + 1) / 60), w: (B.x - A.x) / 60, h: Math.abs(B.y - A.y) / 60 });
    legend.push({ line: 'peering', bare: true, text: hot ? word(style, 'Trend of the other points') : word(style, 'Trend') });
    if (hot) { const d = hot.props.y - on(hot.props.x), y = at(hot.props.x).y, x = r2(X(hot.props.x)), e = r2(H - Y(hot.props.y)), digits = Math.max(0, 1 - Math.floor(Math.log10(Math.max(Math.abs(d), 1e-9)))), t = Number(Math.abs(d).toFixed(Math.min(4, digits)));
      if (Math.abs(y - e) > 12) { marks.push({ t: 'line', role: 'flow', focal: true, points: [{ x, y }, { x, y: e }] }); blocked.push({ x: x - 1, y: Math.min(y, e), w: 2, h: Math.abs(y - e) }); }
      // The distance is beside its line, if there is space.
      const said = word(style, d < 0 ? '{number} below the trend' : '{number} above the trend', show(t)), w = Math.ceil(textWidth(style, 'note', said)), h = lineHeight(style, 'note'), spot = [x + 8, x - 8 - w].flatMap(bx => [0.5, 0.35, 0.65].map(u => ({ x: bx, y: y + (e - y) * u - h / 2, w, h }))).find(b => Math.abs(y - e) > h + 8 && b.x > 0 && b.x + w < W && !points.some(p => overlaps(b, { x: X(p.props.x) - 7, y: H - Y(p.props.y) - 7, w: 14, h: 14 }, 4)) && !blocked.slice(0, 60).some(o => overlaps(b, o, 3)));
      if (spot) { marks.push(textMark('note', said, spot.x, r2(spot.y + h * 0.78), { focal: true })); blocked.push(spot); } else legend.push({ dot: 'point', focal: true, keep: true, text: `${hot.args[0]}: ${said}` }); } }
  // The grid is not visible through a dot. The large bubbles are behind the small ones.
  marks.push(...dots.map((d): Mark => ({ t: 'circle', role: 'clear', at: d.at, r: d.r })));
  for (const d of [...dots].sort((a, b) => size ? b.r - a.r : +isFocal(a.x) - +isFocal(b.x))) marks.push({ t: 'circle', role: size ? 'bubble' : 'point', focal: isFocal(d.x), at: d.at, r: d.r, data: size ? { name: d.x.args[0], x: String(d.x.props.x), y: String(d.x.props.y), size: String(d.x.props.size) } : { name: d.x.args[0] } });
  // A bubble near the edge can go out of the plot. The drawing gets more space, and the bubble stays at its position.
  const over = (f: (d: Dot) => number) => Math.max(0, Math.ceil(Math.max(...dots.map(f)))), up = over(d => d.r - d.at.y), side = over(d => d.at.x + d.r - W), named = dotNames(style, dots, { x: 0, y: -up, w: W + side, h: H + up - 2 }, p => size ? show(p.props.size) : '', blocked); marks.push(...named.marks);
  const head = Math.max(left.head, up + left.head - 8);
  return { marks, area: { x: -left.left, y: -head, w: left.left + W + Math.max(side, 12), h: head + H + foot.foot }, legend, notes: spot(dots.filter(d => isFocal(d.x)), named.marks), warnings: missing(named.left) };
}

/** One dot for each value. Dots that would touch move up or down, but never to the side. */
export function beeswarm(m: Model, style: Style): Drawing {
  const named = items(m, 'point'), all = [...items(m, 'values').flatMap(v => (v.args[0] as number[]).map(value => ({ value, item: undefined as Item | undefined }))), ...named.map(p => ({ value: p.args[1] as number, item: p }))].sort((a, b) => a.value - b.value || +!!a.item - +!!b.item);
  const s = scale(all.map(d => d.value), true), X = place(s, W), pack = (r: number) => { const pitch = 2 * r + 1.5, placed: Pt[] = []; for (const d of all) { const x = r2(X(d.value)), near = placed.filter(p => x - p.x < pitch); let y = 0; for (let k = 0; ; k++) { y = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (r + 0.75) || 0; if (near.every(p => (p.x - x) ** 2 + (p.y - y) ** 2 >= pitch * pitch)) break; } placed.push({ x, y }); } return placed; };
  // The dots are as large as possible in a band that is not too high.
  let r = 7, at = pack(r); while (r > 2.5 && Math.max(...at.map(p => Math.abs(p.y))) > 105) at = pack(r -= 0.5);
  const half = Math.ceil(Math.max(...at.map(p => Math.abs(p.y))) + r), lh = Math.ceil(style.text.pointName.size + 8), marks: Mark[] = [], text: Mark[] = [];
  // The names are above and below the dots, each with a line to its dot. Names that would touch use a different row.
  const rows: [number, number][][] = [], marked = all.flatMap((d, i) => d.item ? [{ item: d.item, p: at[i] }] : []);
  marked.forEach(({ item, p }) => { const w = Math.ceil(textWidth(style, 'pointName', item.args[0])) + 8, x = Math.min(Math.max(p.x, w / 2 - 20), W + 20 - w / 2); let k = 0; for (; ; k++) { const row = rows[k] ??= []; if (row.every(([a, b]) => x + w / 2 < a || x - w / 2 > b) && !(k > 1 && rows[k - 2].some(([a, b]) => p.x > a && p.x < b))) break; } rows[k].push([x - w / 2, x + w / 2]);
    const side = k % 2 ? 1 : -1, y = side * (half + 16 + Math.floor(k / 2) * lh); marks.push({ t: 'line', role: 'whisker', points: [{ x: p.x, y: p.y + side * (r + 1) }, { x: p.x, y }] });
    text.push(textMark('pointName', item.args[0], x, side < 0 ? y - 4 : y + 4 + Math.round(style.text.pointName.size * 0.75), { anchor: 'middle', focal: isFocal(item), data: { name: item.args[0], role: 'label' } })); });
  const deep = (odd: number) => { const n = rows.filter((_, k) => k % 2 === odd).length; return half + (n ? 24 + n * lh : 16); }, up = deep(0), H2 = up + deep(1), axis = bottomAxis(style, s, W, H2, items(m, 'unit')[0].args[0]), shift = (y: number) => y + up;
  const down = (q: Mark): Mark => q.t === 'line' ? { ...q, points: q.points.map(p => ({ x: p.x, y: shift(p.y) })) } : q.t === 'text' ? { ...q, at: { x: q.at.x, y: shift(q.at.y) } } : q;
  const dots = all.map((d, i): Mark => ({ t: 'circle', role: 'speck', focal: !!d.item && isFocal(d.item), at: { x: at[i].x, y: r2(shift(at[i].y)) }, r, data: { value: String(d.value), ...(d.item ? { name: d.item.args[0] } : {}) } }));
  return { marks: [...axis.marks, ...marks.map(down), ...dots, ...text.map(down)], area: { x: -24, y: -4, w: W + 48, h: H2 + axis.foot + 4 }, legend: [{ dot: 'speck', text: word(style, 'One of {number} values', all.length) }], notes: marked.flatMap(({ item }) => { if (!isFocal(item)) return []; const t = text.map(down).find(q => q.t === 'text' && q.focal), w = textWidth(style, 'pointName', item.args[0]), h = lineHeight(style, 'pointName'); return t?.t === 'text' ? [{ line: item.line, side: 'under' as const, at: { x: t.at.x - w / 2, y: t.at.y - h * 0.8, w, h } }] : []; }) };
}

/** The box has the middle half of the values, and the thick line is the median. */
export function boxPlot(m: Model, style: Style): Drawing {
  const boxes = items(m, 'box'), out = (b: Item) => b.children.flatMap(o => o.args[0] as number[]), s = scale(boxes.flatMap(b => [b.props.low, b.props.high, ...out(b)]), true), WIDE = 640, X = (v: number) => r2(place(s, WIDE)(v)), text = names(style, boxes.map(b => b.args[0]), 180);
  const B = 28, two = boxes.some(b => { const { low, q1, median, q3, high } = b.props as Record<string, number>, list = [[low, 0], [q1, 0], [median, 1], [q3, 0], [high, 0], ...out(b).map(v => [v, 0])].sort((p, q) => p[0] - q[0]).map(([v, m]) => ({ x: X(v), w: textWidth(style, m ? 'value' : 'tick', show(v)) / 2 + 3 })); return list.some((q, j) => j > 0 && q.x - q.w < list[j - 1].x + list[j - 1].w); });
  const pitch = Math.max(two ? 76 : 60, Math.ceil(text.height + 24)), H = pitch * boxes.length + 8, axis = bottomAxis(style, s, WIDE, H, items(m, 'unit')[0].args[0]), marks: Mark[] = [...axis.marks], size = style.text.value.size;
  boxes.forEach((b, i) => { const y = 4 + pitch * (i + 0.5), focal = isFocal(b), { low, q1, median, q3, high } = b.props as Record<string, number>, name: string = b.args[0], role = (r: string) => ({ role: r }), up = y - B / 2, end = (x: number): Mark => ({ t: 'line', role: 'whisker', points: [{ x, y: y - 7 }, { x, y: y + 7 }] });
    const label = textLines(style, text.lines[i], -16, y, { anchor: 'end', focal }); label[0].data = { name };
    marks.push({ t: 'group', data: { name, q1: String(q1), q2: String(median), q3: String(q3), wlo: String(low), whi: String(high) }, marks: [...label,
      { t: 'line', role: 'whisker', points: [{ x: X(low), y }, { x: X(q1), y }], data: role('whisker-lo') }, { t: 'line', role: 'whisker', points: [{ x: X(q3), y }, { x: X(high), y }], data: role('whisker-hi') }, end(X(low)), end(X(high)),
      { t: 'box', role: 'column', level: 0.1, focal, box: { x: X(q1), y: up, w: Math.max(0.5, r2(X(q3) - X(q1))), h: B }, data: role('box') }, { t: 'line', role: 'median', points: [{ x: X(median), y: up }, { x: X(median), y: up + B }], data: role('median') },
      ...out(b).map((v): Mark => ({ t: 'circle', role: 'clear', at: { x: X(v), y }, r: 4 })), ...out(b).map((v): Mark => ({ t: 'circle', role: 'point', focal, at: { x: X(v), y }, r: 4, data: { outlier: name, x: String(v) } }))] });
    // Each number is above its line. If they do not all fit there, the numbers of the whisker and the outliers go below the box, and near numbers move apart.
    const above = [[q1, 'tick'], [median, 'value'], [q3, 'tick']] as const, ends = [low, high, ...out(b)].map(v => [v, 'tick'] as const);
    const row = (list: readonly (readonly [number, 'tick' | 'value'])[], y: number) => { const sorted = [...list].sort((p, q) => p[0] - q[0]), at = sorted.map(([v]) => X(v)), half = sorted.map(([v, role]) => textWidth(style, role, show(v)) / 2 + 3);
      for (let round = 0; round < 40; round++) for (let j = 1; j < at.length; j++) { const over = at[j - 1] + half[j - 1] + half[j] - at[j]; if (over > 0) { at[j - 1] -= over / 2; at[j] += over / 2; } }
      for (let j = at.length - 1, x = WIDE + 14; j >= 0; j--) { at[j] = Math.min(at[j], x - half[j]); x = at[j] - half[j]; } for (let j = 0, x = -10; j < at.length; j++) { at[j] = Math.max(at[j], x + half[j]); x = at[j] + half[j]; }
      sorted.forEach(([v, role], j) => marks.push(role === 'value' ? valueMark(style, show(v), r2(at[j]), y, { anchor: 'middle', focal }) : textMark('tick', show(v), r2(at[j]), y, { anchor: 'middle' }))); };
    if (two) { row(above, up - 5); row(ends, y + B / 2 + 4 + style.text.tick.size); } else row([...above, ...ends], up - 5); });
  const legend: LegendEntry[] = [{ box: 'column', level: 0.1, text: word(style, 'Middle half of the values') }, { mark: 'median', text: word(style, 'Median') }, { mark: 'whisker', text: word(style, boxes.some(b => out(b).length) ? 'Lowest to highest, without outliers' : 'Lowest to highest') }]; if (boxes.some(b => out(b).length)) legend.push({ dot: 'point', text: word(style, 'Outlier') });
  const notes = boxes.flatMap((b, i) => { if (!isFocal(b)) return []; const x = Math.max(...[b.props.high, ...out(b)].map(X)); return [{ line: b.line, at: { x: X(b.props.low), y: 4 + pitch * (i + 0.5) - B / 2, w: x - X(b.props.low) + 4, h: B + (two ? 6 + style.text.tick.size : 0) } }]; });
  return { marks, notes, area: { x: -16 - text.width, y: -8 - Math.max(0, size - 12), w: 16 + text.width + WIDE + 16, h: 8 + H + axis.foot }, legend };
}
