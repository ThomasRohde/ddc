// What people expect of a new thing, from the first ideas to normal use. The curve is a picture and has no scale.
import type { Item, Model } from '../language/check.ts';
import type { AreaRole, Box, Mark } from '../scene.ts';
import { lineHeight, wrap, type Style } from '../style.ts';
import { block, isFocal, items, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { r2, through } from './chart.ts';
import { dotNames, missing, spot, type Dot } from './scatter.ts';
import { word } from '../words.ts';

const W = 960, H = 340, EDGE = [0, 0.14, 0.31, 0.53, 0.77, 1], PHASES = ['trigger', 'peak', 'trough', 'slope', 'plateau'];
/** The part of each phase that can have items. It stays away from the phase before it. */
const ROOM: [number, number][] = [[0.03, 0.125], [0.158, 0.285], [0.34, 0.51], [0.56, 0.75], [0.8, 0.97]];
/** The height of the curve, from 0 to 1. The numbers are fixed, so all computers draw the same curve. */
const height = (u: number) => { const bell = 1 / (1 + Math.abs((u - 0.21) / (u < 0.21 ? 0.06 : 0.072)) ** 3 * 0.5), rise = Math.min(1, Math.max(0, (u - 0.42) / 0.42)); return 0.08 + 0.86 * bell + 0.5 * rise * rise * (3 - 2 * rise); };
/** The colour of a dot says how many years. The focus is a ring around it, so that the reader sees the two. */
const look = (years: number): AreaRole => years < 2 ? 'ring' : years <= 5 ? 'bubble' : 'dot';
export function expectationCurve(m: Model, style: Style): Drawing {
  const X = (u: number) => r2(u * W), Y = (u: number) => r2(H - height(u) * H * 0.92), points = Array.from({ length: 161 }, (_, i): [number, number] => [X(i / 160), Y(i / 160)]), marks: Mark[] = [], lh = lineHeight(style, 'category');
  const list = items(m, 'item'), dots: Dot[] = PHASES.flatMap((p, k) => { const own = list.filter(i => i.args[0] !== undefined && i.props.phase === p), [a, b] = ROOM[k]; return own.map((x: Item, i): Dot => { const u = a + (b - a) * (i + 0.5) / own.length; return { x, at: { x: X(u), y: Y(u) }, r: isFocal(x) ? 12 : 7 }; }); });
  const titles = [word(style, 'First ideas'), word(style, 'Large hopes'), word(style, 'Disappointment'), word(style, 'Practical use'), word(style, 'Normal use')].map((t, i) => wrap(style, 'category', t, (EDGE[i + 1] - EDGE[i]) * W - 10)), foot = H + 14 + Math.max(...titles.map(t => t.length)) * lh;
  titles.forEach((t, i) => { if (i) marks.push(path('grid', [[X(EDGE[i]), 0], [X(EDGE[i]), foot]])); marks.push(...block(style, 'category', t, (EDGE[i] + EDGE[i + 1]) / 2 * W, H + 10, { anchor: 'middle' })); });
  marks.push(path('axis', [[0, H], [W, H]]), { t: 'area', role: 'curve', path: through(points) }, textMark('zone', word(style, 'Expectations'), 0, -10), textMark('zone', word(style, 'Time'), W, Math.round(foot + 4 + lineHeight(style, 'zone')), { anchor: 'end' }));
  const on = points.slice(1).map(([x, y], i): Box => ({ x: points[i][0], y: Math.min(y, points[i][1]) - 1, w: x - points[i][0], h: Math.abs(y - points[i][1]) + 2 })), named = dotNames(style, dots, { x: 0, y: -4, w: W, h: H }, undefined, on);
  marks.push(...dots.map((d): Mark => ({ t: 'circle', role: 'clear', at: d.at, r: d.r })), ...dots.filter(d => isFocal(d.x)).map((d): Mark => ({ t: 'circle', role: 'bubble', focal: true, at: d.at, r: 12 })), ...dots.map((d): Mark => ({ t: 'circle', role: look(d.x.props.years), at: d.at, r: 7, data: { item: d.x.args[0], years: String(d.x.props.years) } })), ...named.marks);
  const kinds: [AreaRole, string][] = [['ring', word(style, 'less than 2')], ['bubble', word(style, '2 to 5')], ['dot', word(style, 'more than 5')]], legend: LegendEntry[] = [{ plain: true, text: word(style, 'Years to normal use:') }, ...kinds.filter(([k]) => list.some(i => look(i.props.years) === k)).map(([dot, text]): LegendEntry => ({ dot, text }))]; if (list.some(isFocal)) legend.push({ dot: 'bubble', focal: true, text: word(style, 'Most important') });
  // A long name at the first or the last dot can go past the end of the curve.
  const wide = named.marks.flatMap(q => q.t === 'text' && q.mask ? [q.mask] : []), left = Math.min(0, ...wide.map(q => Math.floor(q.x))), right = Math.max(W, ...wide.map(q => Math.ceil(q.x + q.w)));
  const zh = Math.ceil(lineHeight(style, 'zone')); return { marks, area: { x: left, y: -zh - 10, w: right - left, h: zh + 10 + foot + 8 + zh }, legend, notes: spot(dots.filter(d => isFocal(d.x)), named.marks), warnings: missing(named.left) };
}
