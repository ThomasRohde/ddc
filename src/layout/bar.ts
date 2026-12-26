import type { Item, Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, middle, narrow, textMark, wordRoom, type Drawing, type LegendEntry } from './common.ts';
import { bottomAxis, bracket, growthArrow, growthText, percent, leftAxis, names, place, r2, scale, show, spread, sum, textLines, tooSmall, valueMark } from './chart.ts';
import { signed } from './waterfall.ts';
import { word } from '../words.ts';

const H = 320;
/** One bar, or two bars, for each category. */
export function bar(m: Model, style: Style): Drawing {
  const bars = items(m, 'bar'), two: string[] | undefined = items(m, 'columns')[0]?.args[0], values = bars.map(b => b.args[1] as number[]), limits = items(m, 'limit'), s = scale([...values.flat(), ...limits.map(l => l.args[0])]), at = place(s, H);
  const lineAt = (l: Item) => Math.round(H - at(l.args[0])), pitch = Math.max(narrow(style, bars, 104), wordRoom(style, bars), Math.min(two ? 176 : 144, Math.round(840 / bars.length / 8) * 8)), each = Math.round(pitch * (two ? 0.74 : 0.62) / (two ? 2 : 1) / 4) * 4, gap = two ? 4 : 0, W = pitch * bars.length + 16;
  const axis = leftAxis(style, s, W, H, items(m, 'unit')[0].args[0]), marks: Mark[] = [...axis.marks]; const notes: Drawing['notes'] = []; let lines = 1;
  bars.forEach((b, i) => { const mid = 8 + pitch * (i + 0.5), focal = isFocal(b), all = values[i].length * each + (values[i].length - 1) * gap;
    values[i].forEach((v, k) => { const x = Math.round(mid - all / 2 + k * (each + gap)), y = Math.round(H - at(v)), hot = focal && k === values[i].length - 1;
      if (v) marks.push({ t: 'box', role: 'column', focal: hot && !two, level: two ? k : 0.1, box: { x, y, w: each, h: Math.max(1, H - y) }, data: { value: String(v), name: b.args[0] } });
      // With two series the colour of a bar is its year, so the focal bar keeps it and gets an outline.
      if (v && hot && two) marks.push({ t: 'box', role: 'outline', box: { x, y, w: each, h: Math.max(1, H - y) } });
      // A number on the line of a limit would look like the value of the line, so it goes into the bar.
      const crossed = (base: number) => limits.some(l => { const at = lineAt(l); return at > base - style.text.value.size - 3 && at < base + 4; }), from = y + style.text.value.size + 6, low = Array.from({ length: Math.max(0, Math.floor((H - 6 - from) / 4)) }, (_, q) => from + q * 4).find(b => !crossed(b)); if (crossed(y - 8) && low !== undefined) marks.push(textMark('value', show(v), x + each / 2, low, { anchor: 'middle', in: { role: 'column', focal: hot && !two, level: two ? k : 0.1 } })); else marks.push(valueMark(style, show(v), x + each / 2, y - 8, { anchor: 'middle', focal: hot })); if (hot) notes.push({ line: b.line, at: { x, y: y - 8 - style.text.value.size, w: each, h: 8 + style.text.value.size } }); });
    lines = Math.max(lines, category(style, marks, b, mid, pitch, focal)); });
  const last = values.map(v => v.at(-1)!), over = extras(m, style, bars, last, last.map(v => Math.round(H - at(v))), i => { const mid = 8 + pitch * (i + 0.5), all = values[i].length * each + (values[i].length - 1) * gap, right = Math.round(mid + all / 2); return [right - each, right]; }, axis, marks, limits.map(l => ({ y: lineAt(l), text: `${l.args[1]}: ${show(l.args[0])}` })), W, W + 8);
  const legend: LegendEntry[] = two ? two.map((text, k) => ({ box: 'column', level: k, text })) : [];
  return { marks, area: { x: -axis.left, y: -axis.head - over.up, w: axis.left + W + over.right, h: axis.head + over.up + H + 16 + Math.ceil(lines * lineHeight(style, 'category')) }, legend, notes };
}
function category(style: Style, marks: Mark[], b: Item, x: number, pitch: number, focal: boolean): number {
  const name = wrap(style, 'category', b.args[0], pitch - 8); name.forEach((t, j) => marks.push(textMark('category', t, x, H + 12 + Math.round((j + 0.8) * lineHeight(style, 'category')), { anchor: 'middle', focal }))); return name.length;
}

type Axis = ReturnType<typeof leftAxis>;
/** The marks on top of the bars: a line for a target, an arrow for the growth, and a bracket for the difference. `ends` gives the left and the right side of the bar with the value. */
function extras(m: Model, style: Style, bars: Item[], values: number[], tops: number[], ends: (i: number) => [number, number], axis: Axis, marks: Mark[], limits: { y: number; text: string }[], W: number, from: number): { up: number; right: number } {
  const g = items(m, 'growth')[0], d = items(m, 'difference')[0], find = (x: Item) => [x.args[0], x.props.to].map(t => bars.findIndex(b => b.args[0] === t)), size = style.text.value.size; let up = 0, right = 0;
  if (limits.length) { const lines = limits.map(l => wrap(style, 'value', l.text, 148)), lh = lineHeight(style, 'value'), ys = spread(limits.map(l => l.y), Math.max(...lines.map(l => l.length)) * lh + 4, 0, H); 
    // The lines are on top of the bars, but below the values.
    const texts = marks.filter(q => q.t === 'text'), rest = marks.filter(q => q.t !== 'text'); marks.splice(0, marks.length, ...rest, ...limits.map((l): Mark => ({ t: 'line', role: 'limit', points: [{ x: 0, y: l.y }, { x: W, y: l.y }] })), ...texts);
    limits.forEach((l, i) => { marks.push(...lines[i].map((t, k) => textMark('value', t, W + 8, Math.round(ys[i] + (k - (lines[i].length - 1) / 2) * lh + size * 0.35), { mask: { x: W + 5, y: Math.round(ys[i] + (k - lines[i].length / 2) * lh), w: Math.ceil(textWidth(style, 'value', t)) + 6, h: Math.ceil(lh) } }))); }); right = 8 + Math.ceil(Math.max(...lines.flat().map(t => textWidth(style, 'value', t)))); }
  if (g) { const [i, j] = find(g), mid = (k: number) => { const [a, b] = ends(k); return Math.round((a + b) / 2); }, y = -Math.ceil(size) - 26; up = Math.ceil(size) + 22; marks.unshift(...growthArrow(style, growthText(style, values[i], values[j], g.args[0], g.props.to, items(m, 'unit')[0].args[0]), mid(i), tops[i] - size - 12, mid(j), tops[j] - size - 12, y)); const unit = marks.find(q => q.t === 'text' && q.role === 'zone'); if (unit?.t === 'text') unit.at = { ...unit.at, y: unit.at.y - up }; }
  if (d) { const [i, j] = find(d), x = Math.max(from, W + right + 12), b = bracket(style, values[i], values[j], ends(i)[1], tops[i], ends(j)[1], tops[j], x, H, [d.args[0], d.props.to], items(m, 'unit')[0].args[0]); marks.unshift(...b.lines); marks.push(...b.marks); right = x + b.w - W; }
  return { up, right };
}
/** The first column is at the bottom of each bar. The names of the parts are next to the last bar. */
export function stackedBar(m: Model, style: Style): Drawing {
  const bars = items(m, 'bar'), parts: string[] = items(m, 'columns')[0].args[0], share = items(m, 'share').length > 0, facts = bars.map(b => b.args[1] as number[]), totals = facts.map(sum), values = share ? facts.map((v, i) => v.map(q => q / totals[i] * 100)) : facts, s = share ? { lo: 0, hi: 100, ticks: [0, 25, 50, 75, 100] } : scale(totals), at = place(s, H), n = parts.length;
  const pitch = Math.max(narrow(style, bars, 104), wordRoom(style, bars), Math.min(152, Math.round(800 / bars.length / 8) * 8)), w = Math.round(pitch * 0.62 / 8) * 8, W = pitch * bars.length + 16, level = (k: number) => (n - 1 - k) / (n - 1);
  const axis = leftAxis(style, s, W, H, share ? '%' : items(m, 'unit')[0].args[0]), marks: Mark[] = [...axis.marks], size = style.text.value.size, hidden: string[] = []; let lines = 1;
  bars.forEach((b, i) => { const mid = 8 + pitch * (i + 0.5), x = mid - w / 2; let run = 0;
    values[i].forEach((v, k) => { const y2 = Math.round(H - at(run)); run = sum([run, v]); const y1 = Math.round(H - at(run)), h = y2 - y1, text = share ? percent(facts[i][k], totals[i]) : show(v); if (!v) return;
      marks.push({ t: 'box', role: 'column', level: level(k), box: { x, y: y1, w, h: Math.max(1, h) }, data: { part: parts[k], value: String(facts[i][k]), name: b.args[0] } });
      if (h >= size + 6 && textWidth(style, 'tick', text) + 8 <= w) marks.push(textMark('tick', text, mid, middle(style, 'tick', y1, h), { anchor: 'middle', in: { role: 'column', level: level(k) } })); else hidden.push(`${text} (${b.args[0]}, ${parts[k]})`); });
    marks.push(valueMark(style, show(totals[i]), mid, Math.round(H - at(share ? 100 : totals[i])) - 8, { anchor: 'middle' }));
    lines = Math.max(lines, category(style, marks, b, mid, pitch, false)); });
  // Each name is at the height of its part in the last bar.
  let run = 0; const last = values.at(-1)!, want = last.map(v => { run += v; return H - at(run - v / 2); }), text = names(style, parts, 160), ys = spread(want, text.height + 4, text.height / 2, H - text.height / 2), x0 = 8 + pitch * (bars.length - 0.5) + w / 2 + 6, x1 = W + 8;
  parts.forEach((_, k) => { const a = r2(want[k]), b = r2(ys[k]), points = Math.abs(a - b) < 1 ? [{ x: x0, y: a }, { x: x1, y: a }] : [{ x: x0, y: a }, { x: x1 - 8, y: a }, { x: x1 - 8, y: b }, { x: x1, y: b }];
    marks.push({ t: 'line', role: 'whisker', points }, ...textLines(style, text.lines[k], x1 + 6, points.at(-1)!.y)); });
  const over = extras(m, style, bars, totals, share ? [] : totals.map(t => Math.round(H - at(t))), i => { const mid = 8 + pitch * (i + 0.5); return [mid - w / 2, mid + w / 2]; }, axis, marks, [], W, x1 + 6 + text.width + 12), right = Math.max(x1 + 6 + text.width, W + over.right);
  return { marks, area: { x: -axis.left, y: -axis.head - over.up, w: axis.left + right, h: axis.head + over.up + H + 16 + Math.ceil(lines * lineHeight(style, 'category')) }, legend: share ? [{ plain: true, text: word(style, 'In the bars: percentages. Above them: the total in {unit}', items(m, 'unit')[0].args[0]) }] : [], warnings: tooSmall(hidden) };
}

/** Two dots for each row. The values are outside the two dots, and the change is at the right side. */
export function dumbbell(m: Model, style: Style): Drawing {
  const rows = items(m, 'row'), [from, to]: string[] = items(m, 'columns')[0].args[0], values = rows.map(r => r.args[1] as [number, number]), s = scale(values.flat()), W = 600, X = place(s, W), text = names(style, rows.map(r => r.args[0]), 180);
  const pitch = Math.max(48, Math.ceil(text.height + 20)), top = pitch / 2 + 4, height = pitch * rows.length + 8, axis = bottomAxis(style, s, W, height, items(m, 'unit')[0].args[0]), marks: Mark[] = [...axis.marks], size = style.text.value.size;
  // The value on the left side can be to the left of the axis. The names move to the left to give it space.
  const left = Math.max(0, ...values.map(([a, b]) => textWidth(style, 'value', show(Math.min(a, b))) + 14 - X(Math.min(a, b)))), gutter = Math.ceil(left) + 16, right = W + Math.ceil(Math.max(0, ...values.map(([a, b]) => X(Math.max(a, b)) + 14 + textWidth(style, 'value', show(Math.max(a, b))) - W))) + 20;
  const head = Math.ceil(lineHeight(style, 'zone')) + 10, change = Math.ceil(Math.max(textWidth(style, 'zone', word(style, 'Change')), ...values.map(([a, b]) => textWidth(style, 'value', b === a ? '0' : signed(b - a)))));
  marks.push(textMark('zone', word(style, 'Change'), right + change, -10, { anchor: 'end' }));
  rows.forEach((r, i) => { const [a, b] = values[i], y = top + pitch * i, xa = Math.round(X(a)), xb = Math.round(X(b)), low = Math.min(xa, xb), high = Math.max(xa, xb), base = y + Math.round(size * 0.35), near = high - low < 14, d = sum([b, -a]);
    marks.push(...textLines(style, text.lines[i], -gutter, y, { anchor: 'end' }));
    if (a !== b) marks.push({ t: 'line', role: 'whisker', points: [{ x: low, y }, { x: high, y }] });
    // Two dots that are very near each other stay at their correct positions, but they are smaller.
    marks.push({ t: 'circle', role: 'ring', at: { x: xa, y }, r: near ? 4 : 6 }, { t: 'circle', role: 'dot', focal: true, at: { x: xb, y }, r: near ? 3.5 : 6 });
    marks.push(valueMark(style, show(Math.min(a, b)), low - 13, base, { anchor: 'end' }), valueMark(style, show(Math.max(a, b)), high + 13, base), textMark('value', d ? signed(d) : '0', right + change, base, { anchor: 'end' })); });
  return { marks, area: { x: -gutter - text.width, y: -head, w: gutter + text.width + right + change, h: head + height + axis.foot }, legend: [{ dot: 'ring', text: from }, { dot: 'dot', focal: true, text: to }] };
}
