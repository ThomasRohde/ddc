import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, DATES, isFocal, items, textMark, type Drawing } from './common.ts';
import { flags, pieces, scale, slashes, why, type Flag } from './strip.ts';
import { number } from './waterfall.ts';

const { day, of, first, MONTHS } = DATES, W = 880;
/** The places of the ticks, and their names. The first tick of a year has the year. */
function ticks(lo: number, hi: number, dates: boolean, unit: string, room: (n: number) => number): { at: number; text: string; year?: string }[] {
  if (!dates) { const raw = Math.max((hi - lo) / room(number(hi).length + unit.length + 1), 1e-9), p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(k => k * p).find(k => k >= raw * (1 - 1e-9))!, digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)), from = Math.ceil(lo / step - 1e-9), n = Math.floor(hi / step + 1e-9) - from + 1;
    return Array.from({ length: Math.max(0, n) }, (_, i) => { const at = Number(((from + i) * step).toFixed(digits)); return { at, text: `${at < 0 ? '\u2212' : ''}${number(at)} ${unit}` }; }); }
  const days = hi - lo, most = room(8), out: { at: number; text: string; year?: string }[] = [], y0 = of(lo).getUTCFullYear(), y1 = of(hi).getUTCFullYear();
  const add = (at: number, name: string) => { if (at >= lo && at <= hi) { const y = `${of(at).getUTCFullYear()}`; out.push({ at, text: name || y, year: name ? y : undefined }); } };
  const short = [1, 2, 7, 14].find(n => days / n <= room(11)); if (days <= 100 && short) { const from = short < 7 ? lo : lo + (8 - of(lo).getUTCDay()) % 7; for (let d = from; d <= hi; d += short) add(d, `${of(d).getUTCDate()} ${MONTHS[of(d).getUTCMonth()]}`); return out; }
  const months = [1, 3, 6].find(n => days / (30.4 * n) <= most); if (months) { for (let y = y0; y <= y1; y++) for (let m = 0; m < 12; m += months) add(first(y, m), MONTHS[m]); return out; }
  const p = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(n => days / (365 * n) <= most) ?? 2000; for (let y = Math.ceil(y0 / p) * p; y <= y1; y += p) add(first(y, 0), ''); return out;
}

export function timeline(m: Model, style: Style): Drawing {
  const events = items(m, 'event'), spans = items(m, 'span'), breaks = items(m, 'break').sort((a, b) => a.args[0] < b.args[0] ? -1 : 1), dates = typeof events[0].args[1] === 'string', unit: string = items(m, 'unit')[0]?.args[0] ?? '';
  // A year is at its first day, and a month too. A period goes to the end of its last month.
  const v = (x: string | number) => typeof x === 'string' ? day(x + '-01-01'.slice(x.length - 4)) : x, end = (x: string | number) => { if (typeof x === 'number' || x.length !== 7) return v(x); const [y, k] = x.split('-').map(Number); return first(y, k); };
  const show = (x: string | number, year = true) => { if (typeof x === 'number') return `${x < 0 ? '\u2212' : ''}${number(x)}${year ? ` ${unit}` : ''}`; const d = of(v(x)); if (x.length === 4) return x; return `${x.length === 7 ? '' : `${d.getUTCDate()} `}${MONTHS[d.getUTCMonth()]}${year ? ` ${d.getUTCFullYear()}` : ''}`; };
  const period = (a: string | number, b: string | number) => `${show(a, typeof a === 'string' && a.slice(0, 4) !== String(b).slice(0, 4))} \u2013 ${show(b)}`;
  const all = [...events.map(e => v(e.args[1])), ...spans.flatMap(s => [v(s.args[1]), end(s.props.to)])], lo = Math.min(...all), hi = Math.max(...all), s = scale(lo, hi, breaks.map(b => [v(b.args[0]), v(b.props.to)]), W), marks: Mark[] = [];

  const list: Flag[] = [...events.map(e => ({ x: s.X(v(e.args[1])), focal: isFocal(e), lines: [{ role: 'tick' as const, text: show(e.args[1]), focal: isFocal(e) }, { role: 'name' as const, text: e.args[0], focal: isFocal(e) }, ...(e.props.note ? [{ role: 'sub' as const, text: e.props.note }] : []), ...why(e)] })),
    ...breaks.map((b, i) => ({ x: (s.gaps[i].from + s.gaps[i].to) / 2, foot: -12, lines: [{ role: 'tick' as const, text: period(b.args[0], b.props.to) }, { role: 'sub' as const, text: 'Not shown' }] }))];
  // If the texts need more than one level above the axis, every second one goes below it. The focal event stays above.
  const lh = lineHeight(style, 'tick'), one = flags(style, list, 0, true), order = [...list].sort((a, b) => a.x - b.x), odd = order.findIndex(q => q.focal) % 2 === 1 ? 0 : 1, low = one.levels > 1 && !spans.length && !breaks.length ? order.filter((_, i) => i % 2 === odd) : [], f = low.length ? flags(style, list.filter(q => !low.includes(q)), 0, true) : one, under = low.length ? flags(style, low.map(q => ({ ...q, foot: 0 })), lh + 4, false) : null;
  marks.push(...f.marks, ...under?.marks ?? []);
  marks.push(...pieces(-20, W + 20, s.gaps).map(([a, b]): Mark => ({ t: 'line', role: 'flow', points: [{ x: a, y: 0 }, { x: b, y: 0 }], arrow: b === W + 20 })), ...slashes(s.gaps, 0, 8));

  // The ticks have the same distance in time. A tick that is too near a different one, or in a break, is not there.
  let last = -Infinity, year = '', right = W + 20; const live = s.gaps.reduce((a, g) => a - (g.to - g.from), W), hidden = breaks.reduce((a, b) => a + v(b.props.to) - v(b.args[0]), 0), room = (n: number) => Math.max(1, live / (textWidth(style, 'tick', '0'.repeat(n)) + 20) * (hi - lo) / Math.max(hi - lo - hidden, 1e-9));
  const ty = 12 + lineHeight(style, 'tick'); for (const t of ticks(lo, hi, dates, unit, room)) { const x = s.X(t.at), text = t.year && t.year !== year ? `${t.text} ${t.year}` : t.text, w = textWidth(style, 'tick', text); if (s.hidden(t.at) || x - w / 2 < last + 8 || low.some(q => Math.abs(q.x - x) < w / 2 + 5) || s.gaps.some(g => x + w / 2 > g.from && x - w / 2 < g.to)) continue; last = x + w / 2; year = t.year ?? year; right = Math.max(right, last); marks.push({ t: 'line', role: 'axis', points: [{ x, y: 4 }, { x, y: 10 }] }, textMark('tick', text, x, ty, { anchor: 'middle' })); }
  marks.push(...events.map((e): Mark => ({ t: 'circle', role: 'dot', focal: isFocal(e), at: { x: s.X(v(e.args[1])), y: 0 }, r: isFocal(e) ? 7 : 5 })));

  // Periods are bars below the axis, in as few rows as possible.
  const rows: { bar: number; text: number }[] = [], BAR = 10, nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), top = snap(ty + 16); let bottom = snap(under ? lh + 4 + under.h : ty + 4);
  const texts = spans.map(x => wrap(style, 'name', x.args[0], 200)), ROW = snap(BAR + 8 + Math.max(1, ...texts.map(t => t.length)) * nh + 2 + sh + 14);
  spans.map((x, i) => ({ x, i, a: s.X(v(x.args[1])), b: Math.max(s.X(end(x.props.to)), s.X(v(x.args[1])) + 4) })).sort((p, q) => p.a - q.a).forEach(({ x, i, a, b }) => {
    const sub = period(x.args[1], x.props.to), end = a + Math.max(...texts[i].map(t => textWidth(style, 'name', t)), textWidth(style, 'sub', sub)); let r = rows.findIndex(e => e.bar <= a && e.text + 16 <= a); if (r < 0) r = rows.length; rows[r] = { bar: b, text: end }; right = Math.max(right, b, end); const y = top + r * ROW;
    for (const [p, q] of pieces(a, b, s.gaps)) marks.push({ t: 'box', role: 'task', box: { x: p, y, w: Math.max(4, q - p - 2), h: BAR } });
    marks.push(...slashes(s.gaps.filter(g => a < g.from && b > g.to), y + BAR / 2, 8), ...block(style, 'name', texts[i], a, y + BAR + 6), ...block(style, 'sub', [sub], a, y + BAR + 8 + texts[i].length * nh)); bottom = Math.max(bottom, y + ROW - 14); });
  return { marks, area: { x: -20, y: -f.h, w: Math.max(right, f.right, under?.right ?? 0) + 20, h: f.h + bottom }, legend: [], notes: events.map(e => ({ line: e.line })) };
}
