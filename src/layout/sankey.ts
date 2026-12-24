import type { Model } from '../language/check.ts';
import { near, overlaps, type Box, type Mark, type Path } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { number } from './waterfall.ts';

const BAR = 12, PLOT = 408, THIN = 4;
function orders(n: number): number[][] { if (!n) return [[]]; return orders(n - 1).flatMap(o => Array.from({ length: n }, (_, i) => [...o.slice(0, n - 1 - i), n - 1, ...o.slice(n - 1 - i)])); }

export function sankey(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), unit: string = items(m, 'unit')[0].args[0], nodes = stages.map(s => s.children), flows = m.links.map(l => ({ l, from: l.from, to: l.to, v: l.args[0] as number }));
  const sum = (list: typeof flows) => Math.round(list.reduce((a, f) => a + Math.round(f.v * 1e6), 0)) / 1e6, value = new Map(nodes.flatMap((list, s) => list.map(x => [x.id!, sum(flows.filter(f => s === 0 ? f.from === x.id : f.to === x.id))] as const)));

  // The order in each stage that has the fewest crossings. The program tries all orders.
  let best = { cost: Infinity, order: nodes.map(l => l.map((_, i) => i)) }; const all = nodes.map(l => orders(l.length)), total = sum(flows.filter(f => nodes[0].some(x => x.id === f.from)));
  const pairs = [0, 1].map(s => flows.filter(f => nodes[s].some(x => x.id === f.from)).map(f => ({ a: nodes[s].findIndex(x => x.id === f.from), b: nodes[s + 1].findIndex(x => x.id === f.to), v: f.v })));
  const cross = (list: typeof pairs[0], p: number[], q: number[]) => { let c = 0; list.forEach((f, i) => list.slice(0, i).forEach(g => { if ((p[f.a] - p[g.a]) * (q[f.b] - q[g.b]) < 0) c += 1 + 4 * Math.min(f.v, g.v) / total; })); return c; };
  const moved = (o: number[]) => o.reduce((a, v, i) => a + o.slice(0, i).filter(w => w > v).length, 0), places = (o: number[]) => { const at: number[] = []; o.forEach((v, i) => { at[v] = i; }); return at; };
  for (const y of all[1]) { const Y = places(y); const pick = (s: number) => { let b = { cost: Infinity, o: [] as number[] }; for (const o of all[s]) { const P = places(o), cost = (s === 0 ? cross(pairs[0], P, Y) : cross(pairs[1], Y, P)) + moved(o) * 0.01; if (cost < b.cost - 1e-9) b = { cost, o }; } return b; };
    const x = pick(0), z = pick(2), cost = x.cost + z.cost + moved(y) * 0.01; if (cost < best.cost - 1e-9) best = { cost, order: [x.o, y, z.o] }; }
  const ordered = nodes.map((l, s) => best.order[s].map(i => l[i]));

  // One scale for all bars and bands. The names of the middle stage are above their bars.
  const nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), show = (id: string) => `${number(value.get(id)!)} ${unit}`, names = ordered.map(l => l.map(x => wrap(style, 'name', x.args[0], 170)));
  const label = (s: number) => Math.ceil(Math.max(...ordered[s].map((x, i) => Math.max(textWidth(style, 'sub', show(x.id!)), ...names[s][i].map(t => textWidth(style, 'name', t)))))) + 16, left = label(0), right = label(2);
  const SPAN = Math.max(300, Math.min(380, near((940 - left - right) / 2)));                    // all the drawing is visible on a usual page
  const block = (lines: number) => lines * nh + 2 + sh, gap = (s: number, i: number) => s === 1 ? Math.ceil(block(names[1][i].length) + 12) : 0;
  const side = (s: number, i: number) => Math.ceil(block(names[s][i].length) + 6), head = Math.ceil(lineHeight(style, 'zone') + 12), spaces = ordered.map((l, s) => s === 1 ? l.reduce((a, _, i) => a + gap(1, i), 0) : 0);
  let k = Math.min(...ordered.map((_, s) => (PLOT - spaces[s]) / total)); k = Math.min(k, 280 / total);
  const height = (id: string) => value.get(id)! * k, tops = new Map<string, number>(), X = [0, SPAN, 2 * SPAN];
  ordered.forEach((l, s) => { const gaps = l.map((x, i) => s === 1 ? gap(1, i) : i === 0 ? 0 : Math.max(12, side(s, i - 1) / 2 + side(s, i) / 2 + 4 - (height(l[i - 1].id!) + height(x.id!)) / 2)), h = l.reduce((a, x) => a + height(x.id!), 0) + gaps.reduce((a, b) => a + b, 0); let y = head + Math.max(0, (PLOT - h) / 2);
    l.forEach((x, i) => { y += gaps[i]; tops.set(x.id!, y); y += height(x.id!); }); });

  const marks: Mark[] = [], at = (id: string) => ordered.flat().findIndex(x => x.id === id), out = new Map<object, number>(), into = new Map<object, number>();
  for (const x of ordered.flat()) { let y = tops.get(x.id!)!; for (const f of flows.filter(f => f.from === x.id).sort((a, b) => at(a.to) - at(b.to))) { out.set(f, y); y += f.v * k; } y = tops.get(x.id!)!; for (const f of flows.filter(f => f.to === x.id).sort((a, b) => at(a.from) - at(b.from))) { into.set(f, y); y += f.v * k; } }
  stages.forEach((s, i) => marks.push(textMark('zone', s.args[0], X[i] + BAR / 2, Math.round(lineHeight(style, 'zone') * 0.8), { anchor: 'middle' })));
  for (const focal of [false, true]) for (const f of flows) if (isFocal(f.l) === focal) { const s = nodes[0].some(x => x.id === f.from) ? 0 : 1, x1 = X[s] + BAR, x2 = X[s + 1], c = (x1 + x2) / 2, a = out.get(f)!, b = into.get(f)!, h = f.v * k;
    marks.push({ t: 'area', role: 'ribbon', focal, path: [['M', x1, a], ['C', c, a, c, b, x2, b], ['L', x2, b + h], ['C', c, b + h, c, a + h, x1, a + h], ['Z']] as Path }); }
  // Each band has its quantity, near its middle. If the band is too thin for a text, the quantity is above it or below it.
  const th = style.text.value.size, texts: Box[] = [], from = (f: typeof flows[0]) => nodes[0].some(x => x.id === f.from) ? 0 : 1, along = (f: typeof flows[0], t: number) => { const a = out.get(f)!, b = into.get(f)!; return a + (b - a) * (3 * t * t - 2 * t ** 3); };
  for (const f of [...flows].sort((a, b) => b.v - a.v)) { const s = from(f), x1 = X[s] + BAR, x2 = X[s + 1], h = f.v * k, text = number(f.v), w = textLength(style, 'value', text) + 8, thin = h < th + 2, same = flows.filter(g => g !== f && from(g) === s);
    const at = (t: number, side: number): Box & { bad: number } => { const y = along(f, t), box = { x: Math.round(x1 + (x2 - x1) * (1.5 * t * (1 - t) + t ** 3)) - w / 2, y: Math.round(!thin ? y + h / 2 - th / 2 - 2 : side < 0 ? y - th - 4 : y + h + 1), w, h: th + 4 };
      return { ...box, bad: +texts.some(o => overlaps(o, box, 2)) * 4 + same.filter(g => along(g, t) < box.y + box.h - 2 && along(g, t) + g.v * k > box.y + 2).length + Math.abs(t - 0.5) }; };
    const box = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].flatMap(t => thin ? [at(t, -1), at(t, 1)] : [at(t, 0)]).reduce((a, b) => b.bad < a.bad - 1e-9 ? b : a);
    texts.push(box); marks.push(textMark('value', text, box.x + w / 2, middle(style, 'value', box.y, box.h), { anchor: 'middle' })); }
  ordered.forEach((l, s) => l.forEach((x, i) => { const y = tops.get(x.id!)!, h = height(x.id!), lines = names[s][i]; marks.push({ t: 'box', role: 'bar', box: { x: X[s], y, w: BAR, h } });
    const anchor = s === 0 ? 'end' as const : s === 1 ? 'middle' as const : 'start' as const, tx = s === 0 ? -12 : s === 1 ? SPAN + BAR / 2 : X[2] + BAR + 12; let ty = s === 1 ? y - block(lines.length) - 5 : y + h / 2 - block(lines.length) / 2;
    for (const t of lines) { marks.push(textMark('name', t, tx, Math.round(ty + nh * 0.78), { anchor })); ty += nh; } marks.push(textMark('sub', show(x.id!), tx, Math.round(ty + 2 + sh * 0.78), { anchor })); }));

  const hot = flows.filter(f => isFocal(f.l)), name = (id: string) => ordered.flat().find(x => x.id === id)!.args[0], shared = hot.length ? ordered.flat().filter(x => hot.every(f => f.from === x.id || f.to === x.id)).map(x => x.id!) : [];
  // The name of the focal colour says which flow it is.
  const title = hot.length === 1 ? `From ${name(hot[0].from)} to ${name(hot[0].to)}` : shared.length ? `${hot.every(f => f.from === shared[0]) ? 'From' : hot.every(f => f.to === shared[0]) ? 'To' : 'Through'} ${name(shared[0])}` : 'Most important flows';
  const legend: LegendEntry[] = [{ area: 'ribbon', text: `${hot.length ? 'Other flows' : 'Flow'}, in ${unit}` }]; if (hot.length) legend.unshift({ area: 'ribbon', focal: true, keep: true, text: title });
  const notes: Drawing['notes'] = hot.map(f => { const h = f.v * k, x1 = X[from(f)] + BAR, w = X[from(f) + 1] - x1; return { line: f.l.line, at: { x: x1 + w / 2 - 50, y: Math.min(along(f, 0.35), along(f, 0.65)), w: 100, h: h + Math.abs(along(f, 0.65) - along(f, 0.35)) } }; });
  const thin = flows.filter(f => f.v * k < THIN).length, warnings = thin ? [`${thin} ${thin === 1 ? 'flow is' : 'flows are'} too thin to see well. Put small quantities together in one node, such as "Other".`] : [];
  return { marks, area: { x: -left, y: 0, w: left + X[2] + BAR + right, h: head + PLOT + 28 }, legend, warnings, notes };
}
