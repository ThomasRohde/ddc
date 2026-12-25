import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { DATES, dayMonth, month, isFocal, items, labelSize, labelMark, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const { day, of, first } = DATES;

export function gantt(m: Model, style: Style): Drawing {
  const phases = items(m, 'phase'), tasks = items(m, 'task'), markers = items(m, 'marker'), start = (t: typeof tasks[0]) => day(t.args[1]), end = (t: typeof tasks[0]) => day(t.props.to) + 1;
  const lo = Math.min(...tasks.map(start), ...markers.map(x => day(x.args[1]))), hi = Math.max(...tasks.map(end), ...markers.map(x => day(x.args[1]) + 1));
  // Very short plans show days, short plans show weeks, and long plans show months, quarters or years.
  const monday = (d: number) => d - (of(d).getUTCDay() + 6) % 7, total = hi - lo, days = total <= 14, weeks = !days && total <= 126, ticks = days || weeks, step = days ? 1 : 7;
  const a = of(lo), from = days ? lo : weeks ? monday(lo) : first(a.getUTCFullYear(), a.getUTCMonth()), z = of(hi - 1), to = days ? hi : weeks ? monday(hi - 1) + 7 : first(z.getUTCFullYear(), z.getUTCMonth() + 1);
  const W = 760, X = (d: number) => Math.round((d - from) / (to - from) * W), perMonth = W / ((to - from) / 30.4), unit = ticks || perMonth >= 34 ? 1 : perMonth * 3 >= 34 ? 3 : 12;
  // The years get a row of their own if a year does not fit after the name of a month or a quarter.
  const years = !ticks && unit < 12 && perMonth * unit < textWidth(style, 'month', unit === 3 ? 'Q4 2026' : 'May 2026') + 12, line = snap(lineHeight(style, 'month') + 4);
  const oneYear = of(lo).getUTCFullYear() === of(hi - 1).getUTCFullYear(), date = (d: number) => `${dayMonth(style, of(d))}${oneYear ? '' : ` ${of(d).getUTCFullYear()}`}`, dates = tasks.map(t => t.args[1] === t.props.to ? date(start(t)) : `${date(start(t))} \u2013 ${date(end(t) - 1)}`);
  const names = Math.max(...tasks.map(t => textWidth(style, 'row', t.args[0])), ...dates.map(t => textWidth(style, 'sub', t))), label = snap(Math.min(220, Math.max(120, names)) + 28), rowText = tasks.map(t => wrap(style, 'row', t.args[0], label - 24)), lh = lineHeight(style, 'row'), sh = lineHeight(style, 'sub') + 2;
  const ROW = Math.max(36, snap(Math.max(...rowText.map(r => r.length)) * lh + sh + 14)), BAR = Math.min(24, snap(ROW * 0.6)), head = snap(lineHeight(style, 'zone') + 10), marks: Mark[] = [];

  const top = snap(lineHeight(style, 'month') + 8) + (ticks ? snap(lineHeight(style, 'tick') + 4) : 0) + (years ? line : 0) + 4; let y = top + 12;
  const zones = phases.map(p => { const box = { x: -label - 12, y, w: label + W + 24, h: head + p.children.length * ROW + 6 }; y += box.h + 12; return box; }), bottom = y - 4;
  zones.forEach((b, i) => marks.push({ t: 'box', role: 'phase', box: b }, textMark('zone', phases[i].args[0], b.x + 12, b.y + 6 + Math.round(lineHeight(style, 'zone') * 0.85))));

  // Time axis
  const monthY = Math.round(lineHeight(style, 'month') * 0.8); let year = -1;
  if (years) for (let Y = of(from).getUTCFullYear(); first(Y, 0) < to; Y++) { const x1 = X(Math.max(first(Y, 0), from)), x2 = X(Math.min(first(Y + 1, 0), to)); if (textWidth(style, 'month', `${Y}`) + 8 <= x2 - x1) marks.push(textMark('month', `${Y}`, (x1 + x2) / 2, monthY, { anchor: 'middle' })); }
  for (let k = 0; ; k++) { const y0 = of(from).getUTCFullYear(), m0 = Math.floor(of(from).getUTCMonth() / unit) * unit + k * unit, d0 = first(y0, m0), d1 = first(y0, m0 + unit); if (d0 >= to) break;
    const x1 = X(Math.max(d0, from)), x2 = X(Math.min(d1, to)), Y = of(d0).getUTCFullYear(), M = of(d0).getUTCMonth(), name = unit === 1 ? month(style, M) : unit === 3 ? word(style, 'Q{number}', M / 3 + 1) : `${Y}`, long = unit < 12 && !years && Y !== year ? `${name} ${Y}` : name;
    if (d0 > from) marks.push({ t: 'line', role: 'grid', points: [{ x: x1, y: years && M ? line : 0 }, { x: x1, y: bottom }] });
    const text = [long, name].find(t => textWidth(style, 'month', t) + 8 <= x2 - x1); if (text) { marks.push(textMark('month', text, (x1 + x2) / 2, monthY + (years ? line : 0), { anchor: 'middle' })); if (text === long) year = Y; } }
  if (ticks) for (let d = from; d < to; d += step) { if (d > from) marks.push({ t: 'line', role: 'subgrid', points: [{ x: X(d), y: top - 4 }, { x: X(d), y: bottom }] }); if (W / ((to - from) / step) >= textWidth(style, 'tick', '00') + 8) marks.push(textMark('tick', String(of(d).getUTCDate()), X(d) + 3, top - 8)); }
  if (weeks) marks.push(textMark('tick', word(style, 'Weeks from Monday'), -label, top - 8));
  marks.push({ t: 'line', role: 'axis', points: [{ x: 0, y: top }, { x: W, y: top }] }, { t: 'line', role: 'axis', points: [{ x: 0, y: 0 }, { x: 0, y: bottom }] });

  // Markers go behind the bars. Their names are below the chart, on different lines if they are near each other.
  const named = markers.map(k => `${k.args[0]} \u00b7 ${date(day(k.args[1]))}`), sizes = named.map(t => labelSize(style, 'label', t)), ends: number[] = [], under: Mark[] = []; let area = bottom;
  markers.map((k, i) => ({ k, text: named[i], s: sizes[i], x: X(day(k.args[1])) })).sort((p, q) => p.x - q.x).forEach(({ text, s, x }) => { const bx = Math.min(Math.max(Math.round(x - s.w / 2), 0), W - s.w); let row = ends.findIndex(e => e + 8 <= bx); if (row < 0) row = ends.length; ends[row] = bx + s.w; const by = bottom + 16 + row * (s.h + 6);
    marks.push({ t: 'line', role: 'marker', points: [{ x, y: top }, { x, y: by - 2 }] }, { t: 'area', role: 'dot', path: [['M', x, bottom - 2], ['L', x + 6, bottom + 4], ['L', x, bottom + 10], ['L', x - 6, bottom + 4], ['Z']] }); under.push(labelMark(style, 'label', text, { x: bx, y: by, ...s })); area = Math.max(area, by + s.h); });
  marks.push(...under);

  const notes: Drawing['notes'] = [];
  tasks.forEach((t, i) => { const p = phases.indexOf(t.parent!), y = zones[p].y + head + phases[p].children.indexOf(t) * ROW, x = X(start(t)), text = rowText[i];
    marks.push(...text.map((s, j) => textMark('row', s, -label, middle(style, 'row', y + (ROW - text.length * lh - sh) / 2 + j * lh, lh), { focal: isFocal(t) })), textMark('sub', dates[i], -label, middle(style, 'sub', y + (ROW + text.length * lh - sh) / 2 + 2, sh - 2)));
    marks.push({ t: 'box', role: 'task', focal: isFocal(t), box: { x, y: y + (ROW - BAR) / 2, w: Math.max(4, X(end(t)) - x), h: BAR } }); if (isFocal(t)) notes.push({ line: t.line, at: { x, y: y + (ROW - BAR) / 2, w: Math.max(4, X(end(t)) - x), h: BAR } }); });
  // An arrow from the task that decides a day.
  markers.forEach(k => { const i = tasks.findIndex(t => t.id && t.id === k.props.after); if (i < 0) return; const t = tasks[i], p = phases.indexOf(t.parent!), y = zones[p].y + head + phases[p].children.indexOf(t) * ROW + ROW / 2, x1 = X(end(t)), x2 = X(day(k.args[1])); if (x2 - x1 >= 16) marks.push({ t: 'line', role: 'flow', points: [{ x: x1, y }, { x: x2, y }], arrow: true, focal: isFocal(t) }); });
  const legend: LegendEntry[] = []; if (tasks.some(isFocal)) { legend.push({ box: 'task', focal: true, text: word(style, 'Most important task') }); if (tasks.some(t => !isFocal(t)) && !tasks.some(t => t.props.why)) legend.push({ box: 'task', text: word(style, 'Task') }); }
  return { marks, area: { x: -label - 12, y: 0, w: label + W + 24, h: area }, legend, notes };
}
