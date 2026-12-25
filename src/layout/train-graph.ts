// Time goes to the right, and the route goes down. The angle of a line is the speed of its train.
import type { Model } from '../language/check.ts';
import { overlaps, snap, type Box, type Mark } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { names, show, spread, textLines } from './chart.ts';
import { DATES, dayMonth, isFocal, items, middle, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const minutes = (t: string) => { const [d, c] = t.includes('T') ? t.split('T') : [null, t], [h, m] = c.split(':').map(Number); return (d ? DATES.day(d) * 1440 : 0) + h * 60 + m; }, clock = (v: number) => { const t = (v % 1440 + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 2880, 10080];
export function trainGraph(m: Model, style: Style): Drawing {
  const stations = [...items(m, 'station')].sort((a, b) => a.props.at - b.props.at), unit = items(m, 'unit')[0].args[0] as string, start: number = stations[0].props.at, far = stations.at(-1)!.props.at - start, W = 800, H = Math.max(320, (stations.length - 1) * 48), Y = (v: number) => Math.round((v - start) / far * H), at = new Map(stations.map(s => [s.id!, Y(s.props.at)]));
  const trains = items(m, 'train').map(t => ({ t, focal: isFocal(t), p: t.children.flatMap(c => [c.args[1], ...(c.args[2] && c.args[2] !== c.args[1] ? [c.args[2]] : [])].map((v: string): [number, number] => [minutes(v), at.get(c.args[0])!])) }));
  const all = trains.flatMap(r => r.p.map(p => p[0])), a = Math.min(...all), b = Math.max(...all), step = STEPS.find(s => (b - a) / s <= 9) ?? Math.ceil((b - a) / 9 / 1440) * 1440, lo = Math.floor(a / step) * step, hi = Math.max(Math.ceil(b / step) * step, lo + step), X = (v: number) => Math.round((v - lo) / (hi - lo) * W * 10) / 10, days = String(items(m, 'stop')[0].args[1]).includes('T');
  const marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], small = step % 3 === 0 ? 3 : step % 5 === 0 && step > 5 ? 5 : 2, th = lineHeight(style, 'tick'), high = trains.some(r => !r.p[0][1] || !r.p.at(-1)![1]) ? -14 - Math.ceil(lineHeight(style, 'pointName')) : -10;
  for (let v = lo; v <= hi; v += step) { under.push(path('grid', [[X(v), 0], [X(v), H]]), textMark('tick', clock(v), X(v), high, { anchor: 'middle' })); if (days && (v === lo || v % 1440 === 0)) under.push(textMark('tick', dayMonth(style, DATES.of(Math.floor(v / 1440))), X(v), high - th, { anchor: 'middle' })); if (v < hi && step > 1) for (let k = 1; k < small; k++) under.push(path('subgrid', [[X(v + step * k / small), 0], [X(v + step * k / small), H]])); }
  const name = names(style, stations.map(s => s.args[0]), 180), sh = lineHeight(style, 'sub'), ys = spread(stations.map(s => at.get(s.id!)!), name.height + sh + 6, 0, H), left = snap(name.width + 24);
  stations.forEach((s, i) => { const y = at.get(s.id!)!; under.push(path('axis', [[0, y], [W, y]])); if (Math.abs(ys[i] - y) > 3) under.push(path('axis', [[-14, ys[i]], [0, y]], { spoke: true })); marks.push(...textLines(style, name.lines[i], -20, ys[i] - sh / 2, { anchor: 'end' }), textMark('sub', `${show(s.props.at)} ${unit}`, -20, Math.round(ys[i] + name.lines[i].length * lineHeight(style, 'row') / 2 + sh * 0.35), { anchor: 'end' })); });

  // The lines first, and then the names in the places where they hide the least.
  const wires = trains.flatMap(r => r.p.slice(1).map((q, i) => [X(r.p[i][0]), r.p[i][1], X(q[0]), q[1]])), taken: Box[] = [];
  for (const f of [false, true]) for (const r of trains.filter(q => q.focal === f)) { marks.push({ t: 'area', role: 'ranks', focal: f, path: r.p.map(([x, y], i) => [i ? 'L' : 'M', X(x), y]) });
    // A stop is a thick bar from the arrival to the departure.
    for (const c of r.t.children) { const y = at.get(c.args[0])!, a = X(minutes(c.args[1])), b = c.args[2] ? X(minutes(c.args[2])) : a, R = 3; marks.push(b > a ? { t: 'area', role: 'dot', focal: f, path: [['M', a, y - R], ['L', b, y - R], ['A', R, R, 0, 0, 1, b, y + R], ['L', a, y + R], ['A', R, R, 0, 0, 1, a, y - R], ['Z']] } : { t: 'circle', role: 'dot', at: { x: a, y }, r: 2.5, focal: f }); } }
  const hits = (b: Box) => wires.reduce((n, [x1, y1, x2, y2]) => { const c = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 6)); for (let k = 0; k <= c; k++) { const x = x1 + (x2 - x1) * k / c, y = y1 + (y2 - y1) * k / c; if (x > b.x - 2 && x < b.x + b.w + 2 && y > b.y - 1 && y < b.y + b.h + 1) return n + 1; } return n; }, 0) + 3 * taken.filter(t => overlaps(b, t, 3)).length; let x0 = 0, x1 = W, y1 = H, y0 = 0;
  const put = (text: string, role: 'pointName' | 'tick', x: number, y: number, first: boolean, focal: boolean, away: number) => {
    const w = Math.ceil(textWidth(style, role, text)) + 4, h = Math.ceil(lineHeight(style, role)), list: [Box, number][] = []; for (const side of [away, -away]) for (const far of [6, 20, 34]) for (const dx of [-w / 2, first ? -w - 5 : 5, first ? 3 : -w - 3, first ? 14 : -w - 14]) list.push([{ x: x + dx, y: side < 0 ? y - far - h : y + far, w, h }, (side === away ? 0 : 1.2) + far / 24 + (dx === -w / 2 ? 0 : Math.abs(dx) === 14 ? 0.5 : 0.3)]);
    const out = (b: Box) => (b.y < high ? 9 : 0) + (b.x < -10 ? 9 : 0), best = list.map(([b, c]) => [b, c + 2 * hits(b) + out(b)] as const).reduce((p, q) => q[1] < p[1] - 1e-9 ? q : p)[0];
    taken.push(best); marks.push(textMark(role, text, best.x + w / 2, middle(style, role, best.y, h), { anchor: 'middle', focal, mask: best })); x0 = Math.min(x0, best.x); x1 = Math.max(x1, best.x + w); y0 = Math.min(y0, best.y); y1 = Math.max(y1, best.y + h); return best; };
  // The names of the departures come before those of the arrivals, because a reader starts there.
  const said: [number, ...Box[]][] = [];
  for (const f of [true, false]) for (const first of [true, false]) for (const r of trains.filter(q => q.focal === f)) { const [s, t] = [r.p[0], r.p.at(-1)!], down = r.p.find(p => p[1] !== s[1])?.[1] ?? s[1], way = down >= s[1] ? 1 : -1, [v, y] = first ? s : t;
    const box = put(`${r.t.args[0]} ${clock(v)}`, first ? 'pointName' : 'tick', X(v), y, first, f, y === 0 ? -1 : y === H ? 1 : first ? -way : way); if (f) { const own = said.find(q => q[0] === r.t.line); if (own) own.push(box); else said.push([r.t.line, box]); } }
  // The reason of the focus is beside the first name, or beside the last time if there is no space.
  for (const [line, ...at] of said) notes.push({ line, at: at.find(b => !taken.some(t => t !== b && overlaps({ x: b.x + b.w, y: b.y, w: 140, h: b.h }, t, 0))) ?? at[0] });
  const legend: LegendEntry[] = [{ line: 'trend', bare: true, text: word(style, 'Steep line: fast. Thick line: a stop') }]; if (trains.some(r => r.focal)) legend.push({ line: 'trend', bare: true, focal: true, text: word(style, 'Most important train') });
  const top = Math.min(y0, high - 4 - th * (days ? 2 : 1)); return { marks: [...under, ...marks], area: { x: Math.min(-left, x0), y: top, w: x1 - Math.min(-left, x0) + 16, h: Math.max(y1, H + 8) - top }, legend, notes };
}
