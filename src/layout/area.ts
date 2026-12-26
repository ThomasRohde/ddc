import type { Item, Model } from '../language/check.ts';
import type { Box, Mark } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { names, tooSmall, r2, show, spread, sum, textLines } from './chart.ts';
import { word } from '../words.ts';

/** A small part has one decimal, and so has a part that is almost everything. A part of the total is never "0%", and it is "100%" only if it is all of it. */
const share = (part: number, total: number) => { const p = part / total * 100, one = Math.round(p * 10) / 10; return p > 0 && p < 0.1 ? '<0.1%' : p < 100 && p > 99.9 ? '>99.9%' : `${p < 1 || p > 99 ? one : Math.round(p)}%`; };
/** The column that `focal "..."` names at the end of a row, or -1. */
const focalColumn = (r: Item, columns: string[]) => r.props.focal === undefined ? -1 : columns.indexOf(r.props.focal);

/** One cell for each value. The numbers are in the cells, so the drawing needs no legend. */
export function heatmap(m: Model, style: Style): Drawing {
  const rows = items(m, 'row'), columns: string[] = items(m, 'columns')[0].args[0], values = rows.map(r => r.args[1] as number[]), hot = rows.map(r => focalColumn(r, columns)), text = names(style, rows.map(r => r.args[0]), 180);
  const long = Math.max(...columns.flatMap(c => c.split(' ')).map(w => textWidth(style, 'category', w))) + 8, W = Math.min(140, Math.max(64, Math.ceil(long), Math.floor(720 / columns.length))), H = Math.max(rows.length > 8 ? 40 : 60, Math.ceil(text.height + 12)), G = 4, head = columns.map(c => wrap(style, 'category', c, W)), lh = lineHeight(style, 'category'), deep = Math.max(...head.map(h => h.length)), marks: Mark[] = [];
  const unit: string = items(m, 'unit')[0].args[0], cell = (v: number) => unit.startsWith('%') ? `${show(v)}%` : show(v);
  // The focal cell has the accent, so the other cells make the scale without it.
  const plain = values.flatMap((v, i) => v.filter((_, k) => k !== hot[i])), hi = Math.max(...plain), lo = hi > 0 ? Math.min(Math.min(...plain), hi * 0.85) : Math.min(...plain);        // values that are almost equal keep almost equal colours
  // The reason for the focus is in its cell, if it fits.
  const nh = lineHeight(style, 'note'), why = rows.map((r, i) => { if (hot[i] < 0 || !r.props.why) return []; const l = wrap(style, 'note', r.props.why, W - 12); return l.every(t => textLength(style, 'note', t) <= W - 12) && l.length * nh + lineHeight(style, 'value') + 10 <= H ? l : []; });
  columns.forEach((c, k) => head[k].forEach((t, j) => marks.push(textMark('category', t, k * (W + G) + W / 2, r2(-12 - (head[k].length - 1 - j) * lh), { anchor: 'middle', focal: hot.includes(k), ...(j ? {} : { data: { axis: '0', col: c } }) }))));
  // Large numbers, if they all fit.
  const role = H >= 56 && values.flat().every(v => textLength(style, 'heading', cell(v)) + 16 <= W) ? 'heading' as const : 'value' as const, vh = lineHeight(style, role);
  rows.forEach((r, i) => { const y = i * (H + G), label = textLines(style, text.lines[i], -16, y + H / 2, { anchor: 'end', focal: hot[i] >= 0 }); marks.push(...label.map((l, j) => j || l.t !== 'text' ? l : { ...l, data: { 'row-label': r.args[0] } }));
    values[i].forEach((v, k) => { const focal = k === hot[i], level = focal || hi === lo ? 0 : (v - lo) / (hi - lo), box = { x: k * (W + G), y, w: W, h: H };
      marks.push({ t: 'box', role: 'cell', focal, level, box, data: { row: r.args[0], col: columns[k], value: String(v), ...(focal ? { focal: 'true' } : {}) } }, textMark(role, cell(v), box.x + W / 2, middle(style, role, y, H - (focal ? why[i].length * nh : 0)), { anchor: 'middle', in: { role: 'cell', focal, level } }));
      if (focal) why[i].forEach((t, j) => marks.push(textMark('note', t, box.x + W / 2, r2(y + (H + vh - why[i].length * nh) / 2 + 1 + (j + 0.78) * nh), { anchor: 'middle', focal, in: { role: 'cell', focal } }))); }); });
  // The scale shows the weakest and the strongest colour with their values.
  const low = Math.min(...plain), first = hi === lo ? 0 : (low - lo) / (hi - lo), legend: LegendEntry[] = low === hi ? [] : [{ steps: [0, 1, 2, 3, 4].map(k => first + (1 - first) * k / 4), low: cell(low), text: cell(hi) }];
  rows.forEach((r, i) => { if (hot[i] >= 0) legend.push({ box: 'cell', focal: true, keep: true, text: `${r.args[0]}, ${columns[hot[i]]}: ${r.props.why && !why[i].length ? r.props.why : cell(values[i][hot[i]])}` }); });
  const top = Math.ceil(12 + deep * lh + lineHeight(style, 'zone') + 6); marks.push(textMark('zone', unit, -16 - text.width, 2 - top + style.text.zone.size));
  return { marks, area: { x: -16 - text.width, y: -top, w: 16 + text.width + columns.length * (W + G) - G, h: top + rows.length * (H + G) - G }, legend, notes: rows.flatMap((r, i) => hot[i] < 0 ? [] : [{ line: r.line }]) };
}

/** Divides an area into tiles that are as near to squares as possible. The weights go from large to small. */
function tiles(weights: number[], area: Box): Box[] {
  const out: Box[] = []; let rest = { ...area }, i = 0;
  while (i < weights.length) {
    const left = weights.slice(i).reduce((a, w) => a + w, 0), unit = rest.w * rest.h / left, side = Math.min(rest.w, rest.h), worst = (row: number[]) => { const s = row.reduce((a, w) => a + w, 0) * unit; return Math.max(...row.map(w => Math.max(side * side * w * unit / (s * s), s * s / (side * side * w * unit)))); };
    let n = 1; while (i + n < weights.length && worst(weights.slice(i, i + n + 1)) <= worst(weights.slice(i, i + n))) n++;
    const row = weights.slice(i, i + n), all = row.reduce((a, w) => a + w, 0), deep = all * unit / side, wide = rest.w >= rest.h; let at = 0;
    for (const w of row) { const len = side * w / all; out.push(wide ? { x: rest.x, y: rest.y + at, w: deep, h: len } : { x: rest.x + at, y: rest.y, w: len, h: deep }); at += len; }
    rest = wide ? { ...rest, x: rest.x + deep, w: rest.w - deep } : { ...rest, y: rest.y + deep, h: rest.h - deep }; i += n;
  }
  return out;
}
/** The area of each tile is its part of the total. The largest is at the top left. */
export function treemap(m: Model, style: Style): Drawing {
  const parts = items(m, 'part').filter(p => p.args[1] > 0).sort((a, b) => b.args[1] - a.args[1] || a.line - b.line), values = parts.map(p => p.args[1] as number), total = sum(values), unit: string = items(m, 'unit')[0].args[0], after = unit.length <= 14, W = 760, H = 400, G = 4, marks: Mark[] = [], legend: LegendEntry[] = [], notes: Drawing['notes'] = [];
  // If the numbers are percentages of the whole, the share is the same number.
  const same = unit.trim() === '%' && Math.abs(total - 100) < 0.5;
  // The space between the tiles takes more from a small tile than from a large one. This changes the sizes until the visible areas are correct.
  let weights = values, boxes: Box[] = [];
  for (let k = 0; k < 24; k++) { boxes = tiles(weights, { x: 0, y: 0, w: W + G, h: H + G }).map(b => ({ x: r2(b.x), y: r2(b.y), w: r2(Math.max(1, b.w - G)), h: r2(Math.max(1, b.h - G)) })); const seen = boxes.reduce((a, b) => a + b.w * b.h, 0), next = weights.map((w, i) => Math.max(total / 1e6, w * Math.min(4, Math.max(0.25, values[i] / total / (boxes[i].w * boxes[i].h / seen))))); if (next.some((w, i) => i && w > next[i - 1])) break; weights = next; }
  parts.forEach((p, i) => { const b = boxes[i], focal = isFocal(p), level = Math.sqrt(values[i] / values[0]), name: string = p.args[0], amount = after ? `${show(values[i])} ${unit}` : show(values[i]), part = same ? '' : share(values[i], total), inside = { role: 'tile', focal, level } as const;
    marks.push({ t: 'box', role: 'tile', focal, level, box: b, data: { share: String(r2(values[i] / total * 100)), name } });
    // A large tile has large text. A tile without space for its text is in the legend.
    const pad = b.w > 90 ? 14 : 8, fits = (role: 'heading' | 'row', sub: 'legend' | 'tick') => { const l = wrap(style, role, name, b.w - 2 * pad), h = l.length * lineHeight(style, role); return l.every(t => textLength(style, role, t) <= b.w - 2 * pad) && textLength(style, sub, amount) <= b.w - 2 * pad && h + 2 * lineHeight(style, sub) + 2 * pad <= b.h ? l : null; };
    const big = b.w * b.h > 24000 ? fits('heading', 'legend') : null, small = big ?? fits('row', 'tick');
    if (small) { const role = big ? 'heading' : 'row', sub = big || Math.max(textLength(style, 'legend', amount), textLength(style, 'legend', part)) <= b.w - 2 * pad && b.h >= 2 * pad + small.length * lineHeight(style, role) + 2 * lineHeight(style, 'legend') ? 'legend' : 'tick', lh = lineHeight(style, role); let y = b.y + pad; small.forEach(t => { marks.push(textMark(role, t, r2(b.x + pad), r2(y + lh * 0.75), { in: inside, focal })); y += lh; });
      const one = part ? `${amount} \u00b7 ${part}` : amount;
      for (const t of textLength(style, sub, one) <= b.w - 2 * pad ? [one] : [part, amount]) { marks.push(textMark(sub, t, r2(b.x + pad), r2(y + 2 + lineHeight(style, sub) * 0.75), { in: inside, focal })); y += lineHeight(style, sub); }
      // The reason for the focus is in the tile, if it fits.
      if (focal && p.props.why) { const nh = lineHeight(style, 'note'), l = wrap(style, 'note', p.props.why, b.w - 2 * pad); if (l.every(t => textLength(style, 'note', t) <= b.w - 2 * pad) && y + 10 + l.length * nh + pad <= b.y + b.h) { l.forEach((t, j) => marks.push(textMark('note', t, r2(b.x + pad), r2(y + 10 + (j + 0.78) * nh), { in: inside, focal }))); notes.push({ line: p.line }); } } return; }
    const one = `${name} ${part || amount}`; if (textLength(style, 'tick', one) + 8 <= b.w && b.h >= lineHeight(style, 'tick') + 4) marks.push(textMark('tick', one, r2(b.x + b.w / 2), middle(style, 'tick', b.y, b.h), { anchor: 'middle', in: inside, focal }));
    legend.push({ box: 'tile', focal, level, text: `${name}: ${amount}${part && `, ${part}`}` }); });
  // If the total is the only entry, its name takes the place of "Legend".
  const alone = !legend.length, sumText = `${show(total)} ${unit}`, legendTitle = alone ? word(style, 'Total') : undefined; if (alone || !parts.some(p => /total/i.test(p.args[0]))) legend.unshift({ plain: true, text: alone ? sumText : word(style, 'Total: {amount}', sumText) });
  // A long unit is above the drawing, so that the tiles have only the numbers.
  if (after) return { marks, area: { x: 0, y: 0, w: W, h: H }, legend, legendTitle, notes };
  const head = Math.ceil(lineHeight(style, 'zone')) + 8; marks.push(textMark('zone', unit, 0, -10)); return { marks, area: { x: 0, y: -head, w: W, h: H + head }, legend, legendTitle, notes };
}

/** Moves texts with different widths apart. Texts that would touch become one group, and the group stays in the middle of its positions. */
function apart(at: number[], widths: number[]): number[] {
  let list = at.map((x, i) => ({ x, w: widths[i], of: [i] }));
  for (let k = 0; k + 1 < list.length;) { const a = list[k], b = list[k + 1]; if (a.x + a.w / 2 <= b.x - b.w / 2 + 0.01) { k++; continue; }
    const of = [...a.of, ...b.of], w = a.w + b.w; let left = 0, sum = 0; for (const i of of) { sum += at[i] - (left + widths[i] / 2 - w / 2); left += widths[i]; }
    list = [...list.slice(0, k), { x: sum / of.length, w, of }, ...list.slice(k + 2)]; k = Math.max(0, k - 1); }
  return list.flatMap(g => { let left = g.x - g.w / 2; return g.of.map(i => { left += widths[i]; return r2(g.of.length > 1 ? left - widths[i] / 2 : at[i]); }); });
}

/** The width of a column is the part of its group in the total. The height of a segment is its part of the group. */
export function marimekko(m: Model, style: Style): Drawing {
  const groups = items(m, 'group'), columns: string[] = items(m, 'columns')[0].args[0], values = groups.map(g => g.args[1] as number[]), totals = values.map(sum), total = sum(totals), W = 760, H = 340, G = 4, free = W - G * (groups.length - 1), marks: Mark[] = [], unit: string = items(m, 'unit')[0].args[0];
  // All groups have the same sequence: the largest series is at the bottom.
  const each = columns.map((_, k) => sum(values.map(v => v[k]))), order = columns.map((_, k) => k).sort((a, b) => each[b] - each[a] || a - b), level = (k: number) => columns.length < 2 ? 0 : 1 - order.indexOf(k) / (columns.length - 1), hot = groups.map(g => focalColumn(g, columns));
  const hidden: string[] = [], notes: Drawing['notes'] = []; let left = 0; const boxes = groups.map((_, i) => { const w = free * totals[i] / total, b = { x: r2(left), w: r2(w) }; left += w + G; return b; }), last = new Map<number, number>();
  const full = values.at(-1)!.every(Boolean);
  // Draws a group. `beside`: each part has its own name, if it has space. The result is false if a part has no space.
  const draw = (g: Item, i: number, beside: boolean): boolean => { const { x, w } = boxes[i], key = (k: number) => full && i === groups.length - 1 ? { data: { segment: columns[k], role: 'key' } } : {}; let run = 0, all = true;
    for (const k of order) { const v = values[i][k]; if (!v) continue; let said = false; const y2 = H - run / totals[i] * H; run = sum([run, v]); const y = r2(H - run / totals[i] * H), h = r2(y2 - y), focal = k === hot[i], inside = { role: 'column', focal, level: level(k) } as const;
      if (i === groups.length - 1) last.set(k, y + h / 2);
      marks.push({ t: 'box', role: 'column', focal, level: level(k), box: { x, y, w, h }, data: { column: g.args[0], segment: columns[k], amount: String(v), ...(focal ? { focal: 'true' } : {}) } });
      const t = show(v), part = share(v, totals[i]), lh = lineHeight(style, 'value'), sh = lineHeight(style, 'tick'), why = focal && g.props.why ? wrap(style, 'note', g.props.why, w - 16) : [], nh = lineHeight(style, 'note'), room = why.length && why.every(l => textLength(style, 'note', l) <= w - 16) && h >= lh + sh + why.length * nh + 20 ? why.length * nh + 6 : 0, data = { column: g.args[0], segment: columns[k], role: 'label' }, wide = Math.max(textLength(style, 'value', t), textLength(style, 'tick', part)) + 8 <= w,
        own = beside && textLength(style, 'tick', columns[k]) + 8 <= w && h >= lh + 2 * sh + room + 12 ? sh : 0;
      if (wide && h >= lh + sh + 8 && v !== totals[i]) { const top = y + (h - lh - sh - room - own) / 2 + own; if (own) { said = true; marks.push(textMark('tick', columns[k], r2(x + w / 2), r2(top - sh * 0.1), { anchor: 'middle', in: inside, ...key(k) })); } if (room) { why.forEach((l, j) => marks.push(textMark('note', l, r2(x + w / 2), r2(top + lh + sh + 6 + (j + 0.78) * nh), { anchor: 'middle', in: inside, focal }))); notes.push({ line: g.line }); } marks.push(textMark('value', t, r2(x + w / 2), r2(top + lh * 0.78), { anchor: 'middle', in: inside, data }), textMark('tick', beside && !own && textLength(style, 'tick', `${columns[k]} \u00b7 ${part}`) + 8 <= w ? (said = i < groups.length - 1, `${columns[k]} \u00b7 ${part}`) : part, r2(x + w / 2), r2(top + lh + sh * 0.78), { anchor: 'middle', in: inside, data })); }
      else if (textLength(style, 'value', t) + 8 <= w && h >= lh + 6) { const n = textLength(style, 'tick', columns[k]) + 6, named = beside && n + textLength(style, 'value', t) + 12 <= w, dx = named ? n / 2 : 0;
        if (named) { said = true; marks.push(textMark('tick', columns[k], r2(x + w / 2 + dx - textLength(style, 'value', t) / 2 - 6), middle(style, 'value', y, h), { anchor: 'end', in: inside, ...key(k) })); }
        marks.push(textMark('value', t, r2(x + w / 2 + dx), middle(style, 'value', y, h), { anchor: 'middle', in: inside, data })); }
      else if (textLength(style, 'tick', t) + 4 <= w && h >= style.text.tick.size + 4) marks.push(textMark('tick', beside && textLength(style, 'tick', `${columns[k]} ${t}`) + 8 <= w ? (said = i < groups.length - 1, `${columns[k]} ${t}`) : t, r2(x + w / 2), middle(style, 'tick', y, h), { anchor: 'middle', in: inside, data }));
      else hidden.push(`${show(v)} (${g.args[0]}, ${columns[k]})`); all &&= said; } return all; };
  // If a part of the last group has no space for its name, all the names of that group are beside it.
  let inside = !full;
  groups.forEach((g, i) => { if (i < groups.length - 1 || !full) { draw(g, i, true); return; } const back = [marks.length, hidden.length, notes.length]; inside = draw(g, i, true); if (!inside) { marks.length = back[0]; hidden.length = back[1]; notes.length = back[2]; draw(g, i, false); } });
  // A narrow column can have a name that is wider than the column. Then the names move apart, and each one gets a thin line to its column.
  const lh = lineHeight(style, 'category'), sh = lineHeight(style, 'tick'), text = groups.map((g, i) => { const lines = wrap(style, 'category', g.args[0], Math.max(boxes[i].w - 8, 84)), sub = `${show(totals[i])} · ${share(totals[i], total)}`; return { lines, sub, w: Math.ceil(Math.max(textWidth(style, 'tick', sub), ...lines.map(l => textWidth(style, 'category', l)))) + 14 }; });
  const mids = boxes.map(b => r2(b.x + b.w / 2)), xs = apart(mids, text.map(t => t.w)), moved = mids.map((x, i) => Math.abs(x - xs[i]) >= 1), low = moved.some(Boolean) ? 26 : 10, foot = low + Math.max(...text.map(t => t.lines.length)) * lh + sh + 4, side = Math.max(0, ...xs.map((x, i) => text[i].w / 2 - x)), over = Math.max(0, ...xs.map((x, i) => x + text[i].w / 2 - W));
  groups.forEach((g, i) => { const { lines, sub } = text[i], x = xs[i], y = H + low, data = { column: g.args[0], role: 'caption' };
    if (low > 10) marks.push({ t: 'area', role: 'edge', path: moved[i] ? [['M', mids[i], H + 4], ['L', mids[i], H + 8], ['L', x, H + 20], ['L', x, H + 24]] : [['M', x, H + 4], ['L', x, H + 24]] });
    lines.forEach((l, j) => marks.push(textMark('category', l, x, r2(y + 2 + (j + 0.78) * lh), { anchor: 'middle', focal: hot[i] >= 0, ...(lines.length > 1 ? {} : { data }) }))); marks.push(textMark('tick', sub, x, r2(y + 2 + lines.length * lh + sh * 0.78), { anchor: 'middle' })); });
  const head = Math.ceil(lineHeight(style, 'zone')) + 8; marks.push(textMark('zone', unit, 0, -10)); const legend: LegendEntry[] = []; let right = Math.ceil(over);
  // The names of the series are next to the last group, if it has all of them but no space for them.
  if (full && !inside) { const text = names(style, columns, 150), at = columns.map((_, k) => last.get(k)!), ys = spread(at, text.height + 4, text.height / 2, H - text.height / 2);
    columns.forEach((c, k) => { const a = r2(at[k]), b = r2(ys[k]); marks.push({ t: 'line', role: 'whisker', points: Math.abs(a - b) < 1 ? [{ x: W + 6, y: a }, { x: W + 20, y: a }] : [{ x: W + 6, y: a }, { x: W + 13, y: a }, { x: W + 13, y: b }, { x: W + 20, y: b }] }, ...textLines(style, text.lines[k], W + 26, Math.abs(a - b) < 1 ? a : b).map((t, j) => j || t.t !== 'text' ? t : { ...t, data: { segment: c, role: 'key' } })); }); right = Math.max(right, 26 + text.width);
  } else if (!full) for (const k of [...order].reverse()) legend.push({ box: 'column', level: level(k), text: columns[k], data: { segment: columns[k], role: 'key' } });
  return { marks, area: { x: -Math.ceil(side), y: -head, w: Math.ceil(side) + W + right, h: head + H + Math.ceil(foot) }, legend, warnings: tooSmall(hidden), notes: [...notes, ...groups.flatMap((g, i) => hot[i] < 0 ? [] : [{ line: g.line, at: { x: boxes[i].x, y: 0, w: boxes[i].w, h: 1 } }])] };
}

/** 100 equal squares, and the number next to them. */
export function unitGrid(m: Model, style: Style): Drawing {
  const f = items(m, 'filled')[0], n: number = f.args[0], part = items(m, 'part')[0], few: number = part?.args[0] ?? 0, unit: string = items(m, 'unit')[0].args[0], S = 28, G = 4, side = 10 * S + 9 * G, marks: Mark[] = [], hot = f.props.focal as number | undefined;
  for (let i = 0; i < 100; i++) marks.push({ t: 'box', role: i < n ? 'unit' : 'blank', focal: i + 1 === hot || i < few, box: { x: i % 10 * (S + G), y: Math.floor(i / 10) * (S + G), w: S, h: S }, data: { 'unit-cell': i < n ? 'filled' : 'empty', 'unit-index': String(i) } });
  if (part) {                                                                  // two numbers: the part, and all the filled squares
    const big = lineHeight(style, 'figure'), lh = lineHeight(style, 'heading'), sh = lineHeight(style, 'legend'), x = side + 48, why = part.props.why as string | undefined, focal = isFocal(part), of = (v: number, t: string, sub: string[], focal: boolean) => ({ v: String(v), name: wrap(style, 'heading', t, 280), sub, focal });
    const all = [of(few, part.args[1], [word(style, '{part} of the {whole}', few, n), ...why ? wrap(style, 'legend', why, 280) : []], focal), of(n, f.args[1], [word(style, '{number} of 100 {unit}', n, unit), ...(n < 100 ? [word(style, '{number} others', 100 - n)] : [])], false)], high = (q: typeof all[0]) => big + q.name.length * lh + 6 + q.sub.length * sh, gap = Math.max(16, Math.min(36, side - high(all[0]) - high(all[1]))), h = high(all[0]) + gap + high(all[1]); let y = Math.max(0, (side - h) / 2), w = 0;
    all.forEach((q, i) => { const at = y; marks.push(textMark('figure', q.v, x - 3, r2(at + big * 0.78), { focal: q.focal, ...(i ? { data: { 'unit-percent': 'true' } } : {}) })); y += big; for (const t of q.name) { marks.push(textMark('heading', t, x, r2(y + lh * 0.75), { focal: q.focal })); y += lh; w = Math.max(w, textWidth(style, 'heading', t)); } y += 6; for (const t of q.sub) { marks.push(textMark('legend', t, x, r2(y + sh * 0.75))); y += sh; w = Math.max(w, textWidth(style, 'legend', t)); } y = at + high(q) + gap; });
    return { marks, area: { x: 0, y: 0, w: x + Math.ceil(w), h: Math.max(side, Math.ceil(h)) }, legend: [], notes: [{ line: part.line }], data: { 'unit-grid': 'true', 'unit-total': '100', 'unit-filled': String(n), 'unit-rows': '10', 'unit-columns': '10' } }; }
  const x = side + 48, name = wrap(style, 'heading', f.args[1], 280), big = lineHeight(style, 'figure'), lh = lineHeight(style, 'heading'), sh = lineHeight(style, 'legend'), sub = [word(style, '{number} of 100 {unit}', n, unit), ...(n < 100 && n > 0 ? [word(style, '{number} remaining', 100 - n)] : [])], h = big + name.length * lh + 8 + sub.length * sh; let y = (side - h) / 2;
  marks.push(textMark('figure', `${n}%`, x - 3, r2(y + big * 0.78), { data: { 'unit-percent': 'true' } })); y += big; for (const t of name) { marks.push(textMark('heading', t, x, r2(y + lh * 0.75))); y += lh; } y += 8;
  for (const t of sub) { marks.push(textMark('legend', t, x, r2(y + sh * 0.75))); y += sh; }
  const w = Math.ceil(Math.max(textWidth(style, 'figure', `${n}%`), ...name.map(t => textWidth(style, 'heading', t)), ...sub.map(t => textWidth(style, 'legend', t))));
  return { marks, area: { x: 0, y: 0, w: x + w, h: side }, legend: hot ? [{ box: 'unit', focal: true, text: `${word(style, 'Number {number}', hot)}${f.props.why ? `: ${f.props.why}` : ''}` }] : [], notes: [{ line: f.line }], data: { 'unit-grid': 'true', 'unit-total': '100', 'unit-filled': String(n), 'unit-rows': '10', 'unit-columns': '10' } };
}
