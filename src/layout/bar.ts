import type { Item, Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, middle, narrow, textMark, type Drawing, type LegendEntry } from './common.ts';
import { bottomAxis, leftAxis, names, place, r2, scale, show, spread, sum, textLines, tooSmall, valueMark } from './chart.ts';
import { signed } from './waterfall.ts';
import { word } from '../words.ts';

const H = 320;
/** One bar, or two bars, for each category. */
export function bar(m: Model, style: Style): Drawing {
  const bars = items(m, 'bar'), two: string[] | undefined = items(m, 'columns')[0]?.args[0], values = bars.map(b => b.args[1] as number[]), s = scale(values.flat()), at = place(s, H);
  const pitch = Math.max(narrow(style, bars, 104), Math.min(two ? 176 : 144, Math.round(840 / bars.length / 8) * 8)), each = Math.round(pitch * (two ? 0.74 : 0.62) / (two ? 2 : 1) / 4) * 4, gap = two ? 4 : 0, W = pitch * bars.length + 16;
  const axis = leftAxis(style, s, W, H, items(m, 'unit')[0].args[0]), marks: Mark[] = [...axis.marks]; const notes: Drawing['notes'] = []; let lines = 1;
  bars.forEach((b, i) => { const mid = 8 + pitch * (i + 0.5), focal = isFocal(b), all = values[i].length * each + (values[i].length - 1) * gap;
    values[i].forEach((v, k) => { const x = Math.round(mid - all / 2 + k * (each + gap)), y = Math.round(H - at(v)), hot = focal && k === values[i].length - 1;
      if (v) marks.push({ t: 'box', role: 'column', focal: hot && !two, level: two ? k : 0.1, box: { x, y, w: each, h: Math.max(1, H - y) }, data: { value: String(v), name: b.args[0] } });
      // With two series the colour of a bar is its year, so the focal bar keeps it and gets an outline.
      if (v && hot && two) marks.push({ t: 'box', role: 'outline', box: { x, y, w: each, h: Math.max(1, H - y) } });
      marks.push(valueMark(style, show(v), x + each / 2, y - 8, { anchor: 'middle', focal: hot })); if (hot) notes.push({ line: b.line, at: { x, y: y - 8 - style.text.value.size, w: each, h: 8 + style.text.value.size } }); });
    lines = Math.max(lines, category(style, marks, b, mid, pitch, focal)); });
  const legend: LegendEntry[] = two ? two.map((text, k) => ({ box: 'column', level: k, text })) : [];
  return { marks, area: { x: -axis.left, y: -axis.head, w: axis.left + W, h: axis.head + H + 16 + Math.ceil(lines * lineHeight(style, 'category')) }, legend, notes };
}
function category(style: Style, marks: Mark[], b: Item, x: number, pitch: number, focal: boolean): number {
  const name = wrap(style, 'category', b.args[0], pitch - 8); name.forEach((t, j) => marks.push(textMark('category', t, x, H + 12 + Math.round((j + 0.8) * lineHeight(style, 'category')), { anchor: 'middle', focal }))); return name.length;
}

/** The first column is at the bottom of each bar. The names of the parts are next to the last bar. */
export function stackedBar(m: Model, style: Style): Drawing {
  const bars = items(m, 'bar'), parts: string[] = items(m, 'columns')[0].args[0], values = bars.map(b => b.args[1] as number[]), totals = values.map(sum), s = scale(totals), at = place(s, H), n = parts.length;
  const pitch = Math.max(narrow(style, bars, 104), Math.min(152, Math.round(800 / bars.length / 8) * 8)), w = Math.round(pitch * 0.62 / 8) * 8, W = pitch * bars.length + 16, level = (k: number) => (n - 1 - k) / (n - 1);
  const axis = leftAxis(style, s, W, H, items(m, 'unit')[0].args[0]), marks: Mark[] = [...axis.marks], size = style.text.value.size, hidden: string[] = []; let lines = 1;
  bars.forEach((b, i) => { const mid = 8 + pitch * (i + 0.5), x = mid - w / 2; let run = 0;
    values[i].forEach((v, k) => { const y2 = Math.round(H - at(run)); run = sum([run, v]); const y1 = Math.round(H - at(run)), h = y2 - y1; if (!v) return;
      marks.push({ t: 'box', role: 'column', level: level(k), box: { x, y: y1, w, h: Math.max(1, h) }, data: { part: parts[k], value: String(v), name: b.args[0] } });
      if (h >= size + 6 && textWidth(style, 'tick', show(v)) + 8 <= w) marks.push(textMark('tick', show(v), mid, middle(style, 'tick', y1, h), { anchor: 'middle', in: { role: 'column', level: level(k) } })); else hidden.push(`${show(v)} (${b.args[0]}, ${parts[k]})`); });
    marks.push(valueMark(style, show(totals[i]), mid, Math.round(H - at(totals[i])) - 8, { anchor: 'middle' }));
    lines = Math.max(lines, category(style, marks, b, mid, pitch, false)); });
  // Each name is at the height of its part in the last bar.
  let run = 0; const last = values.at(-1)!, want = last.map(v => { run += v; return H - at(run - v / 2); }), text = names(style, parts, 160), ys = spread(want, text.height + 4, text.height / 2, H - text.height / 2), x0 = 8 + pitch * (bars.length - 0.5) + w / 2 + 6, x1 = W + 8;
  parts.forEach((_, k) => { const a = r2(want[k]), b = r2(ys[k]), points = Math.abs(a - b) < 1 ? [{ x: x0, y: a }, { x: x1, y: a }] : [{ x: x0, y: a }, { x: x1 - 8, y: a }, { x: x1 - 8, y: b }, { x: x1, y: b }];
    marks.push({ t: 'line', role: 'whisker', points }, ...textLines(style, text.lines[k], x1 + 6, points.at(-1)!.y)); });
  return { marks, area: { x: -axis.left, y: -axis.head, w: axis.left + x1 + 6 + text.width, h: axis.head + H + 16 + Math.ceil(lines * lineHeight(style, 'category')) }, legend: [], warnings: tooSmall(hidden) };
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
