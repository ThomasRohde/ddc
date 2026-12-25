// Risks by likelihood and impact, now and after a measure.
import type { Item, Model } from '../language/check.ts';
import type { Mark, Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { centred, isFocal, items, middle, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { r2 } from './chart.ts';
import { word } from '../words.ts';

const S = 76, GRID = 24, R = 10;
type Dot = { x: Item; cell: [number, number]; after: boolean; at: Pt };
const distance = (p: Pt, a: Pt, b: Pt) => { const dx = b.x - a.x, dy = b.y - a.y, d = dx * dx + dy * dy, t = d ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / d)) : 0; return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
export const score = (x: Item) => x.props.likelihood * x.props.impact;
/** Each dot has one of nine places in its square. The places change until no arrow goes through a different dot, if that is possible. */
function arrange(risks: Item[]): Dot[] {
  const centre = ([i, l]: [number, number]): Pt => ({ x: (i - 0.5) * S, y: (5.5 - l) * S }), dots: Dot[] = risks.flatMap(x => [x, ...x.children].map((q, k): Dot => { const cell: [number, number] = [q.props.impact, q.props.likelihood]; return { x, cell, after: k > 0, at: centre(cell) }; }));
  const places = (d: Dot) => { const c = centre(d.cell); return [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ x: c.x + a * GRID, y: c.y + b * GRID })); }, pair = (d: Dot) => dots.find(q => q.x === d.x && q.after !== d.after), same = (p: Pt, q: Pt) => p.x === q.x && p.y === q.y, set: Dot[] = [];
  for (const d of dots) { d.at = places(d).find(p => !set.some(q => same(p, q.at)))!; set.push(d); }
  const cost = (d: Dot) => { const other = pair(d), c = centre(d.cell); let sum = Math.hypot(d.at.x - c.x, d.at.y - c.y) / 40; for (const q of dots) { if (q === d || q === other) continue; if (other && distance(q.at, d.at, other.at) < R + 5) sum += 10; const o = !d.after && pair(q); if (o && o !== d && distance(d.at, q.at, o.at) < R + 5) sum += 10; else if (d.after && pair(q) && pair(q) !== d && distance(d.at, q.at, pair(q)!.at) < R + 5) sum += 10; } return sum; };
  for (let round = 0; round < 4; round++) for (const d of dots) { let best = d.at, least = cost(d); for (const p of places(d)) { const q = dots.find(o => o !== d && same(o.at, p)), old = d.at; if (q) { if (q.cell[0] !== d.cell[0] || q.cell[1] !== d.cell[1]) continue; const was = least + cost(q); d.at = p; q.at = old; const now = cost(d) + cost(q); if (now < was - 1e-6) { best = d.at; least = cost(d); } else { d.at = old; q.at = p; } continue; } d.at = p; const c = cost(d); if (c < least - 1e-6) { best = p; least = c; } d.at = old; } d.at = best; }
  return dots;
}
export function riskMatrix(m: Model, style: Style): Drawing {
  const risks = items(m, 'risk').sort((a, b) => score(b) - score(a) || a.line - b.line), dots = arrange(risks), some = risks.some(r => r.children.length), marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], side = 5 * S, tick = style.text.tick.size, zh = Math.ceil(lineHeight(style, 'zone'));
  for (let i = 1; i <= 5; i++) { for (let l = 1; l <= 5; l++) under.push({ t: 'box', role: 'cell', level: i * l / 25, box: { x: (i - 1) * S + 1, y: (5 - l) * S + 1, w: S - 2, h: S - 2 } }); marks.push(textMark('tick', String(i), (i - 0.5) * S, side + tick + 6, { anchor: 'middle' }), textMark('tick', String(i), -8, Math.round((5.5 - i) * S + tick * 0.35), { anchor: 'end' })); }
  const left = 8 + Math.ceil(textWidth(style, 'tick', '5')) + 4; marks.push(textMark('zone', word(style, 'Likelihood'), -left, -10), textMark('zone', word(style, 'Impact'), side, side + tick + 6 + zh + 4, { anchor: 'end' }));
  for (const d of dots.filter(d => d.after)) { const from = dots.find(q => q.x === d.x && !q.after)!.at, far = Math.hypot(d.at.x - from.x, d.at.y - from.y), focal = isFocal(d.x), e = (k: number): Pt => ({ x: r2(d.at.x - (d.at.x - from.x) / far * k), y: r2(d.at.y - (d.at.y - from.y) / far * k) }); if (far > GRID + 4) under.push({ t: 'line', role: 'flow', arrow: true, spoke: true, focal, points: [from, e(R + 1)] }); marks.push({ t: 'circle', role: 'ring', focal, at: d.at, r: R }, textMark('tick', String(risks.indexOf(d.x) + 1), d.at.x, Math.round(d.at.y + tick * 0.35), { anchor: 'middle' })); }
  const names = risks.map(r => wrap(style, 'row', r.args[0], 224)), NW = widest(style, 'row', names.flat()), RH = Math.max(32, Math.ceil(Math.max(...names.map(n => n.length)) * lineHeight(style, 'row') + 12)), LX = side + 44, nw = textWidth(style, 'value', String(risks.length)), titles = some ? [word(style, 'Now'), word(style, 'After')] : [word(style, 'Score')], cw = titles.map(t => Math.ceil(Math.max(textWidth(style, 'zone', t), textWidth(style, 'heading', '25')))), c1 = LX + nw + 12 + NW + 24 + cw[0], c2 = some ? c1 + 20 + cw[1] : c1;
  titles.forEach((t, i) => marks.push(textMark('zone', t, i ? c2 : c1, -10, { anchor: 'end' }))); under.push(path('axis', [[LX, 0], [c2, 0]]));
  risks.forEach((r, k) => { const d = dots.find(q => q.x === r && !q.after)!.at, focal = isFocal(r), y = k * RH, u = r.children[0], num = String(k + 1); marks.push({ t: 'circle', role: 'dot', focal, at: d, r: R, data: { risk: r.args[0], score: String(score(r)) } }, textMark('tick', num, d.x, Math.round(d.y + tick * 0.35), { anchor: 'middle', over: { role: 'dot', focal } }));
    marks.push(textMark('value', num, LX + nw, middle(style, 'value', y, RH), { anchor: 'end' }), ...centred(style, 'row', names[k], LX + nw + 12, y + RH / 2, { focal }), textMark('heading', String(score(r)), c1, middle(style, 'heading', y, RH), { anchor: 'end', focal })); if (some) marks.push(textMark('value', u ? String(score(u)) : '\u2013', c2, middle(style, 'value', y, RH), { anchor: 'end' })); under.push(path('rule', [[LX, y + RH], [c2, y + RH]])); if (focal) notes.push({ line: r.line, at: { x: d.x - R, y: d.y - R, w: 2 * R, h: 2 * R }, side: 'under' }); });
  const legend: LegendEntry[] = [...(some ? [{ dot: 'dot' as const, text: word(style, 'Now') }, { dot: 'ring' as const, text: word(style, 'After the measure') }] : []), ...(risks.some(isFocal) ? [{ dot: 'dot' as const, focal: true, text: word(style, 'Most important') }] : []), { plain: true, text: word(style, 'Score: likelihood \u00d7 impact') }], head = zh + 12;
  return { marks: [...under, ...marks], area: { x: -left, y: -head, w: left + c2, h: head + Math.max(side + tick + 6 + zh + 8, risks.length * RH + 2) }, legend, notes };
}
