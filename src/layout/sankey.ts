import type { Item, Model } from '../language/check.ts';
import { near, overlaps, type Box, type Mark, type Path } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { number } from './waterfall.ts';
import { word } from '../words.ts';

const BAR = 12, PLOT = 408, THIN = 4;
function orders(n: number): number[][] { if (!n) return [[]]; return orders(n - 1).flatMap(o => Array.from({ length: n }, (_, i) => [...o.slice(0, n - 1 - i), n - 1, ...o.slice(n - 1 - i)])); }

export function sankey(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), unit: string = items(m, 'unit')[0].args[0], place = new Map(stages.flatMap((s, i) => s.children.map(x => [x.id!, i] as const))), nodes: Item[][] = stages.map(s => [...s.children]);
  // A flow that goes past a stage has an empty place there, so that it does not go behind a node. `pass` has these places.
  const pass = new Set<string>(), flows = m.links.flatMap((l, i) => { const a = place.get(l.from)!, b = place.get(l.to)!, ids = [l.from]; for (let s = a + 1; s < b; s++) { const id = `${i}~${s}`; pass.add(id); ids.push(id); nodes[s].push({ ...stages[s], id, args: [''], children: [] }); } ids.push(l.to); return ids.slice(1).map((to, k) => ({ l, from: ids[k], to, v: l.args[0] as number })); });
  const sum = (list: typeof flows) => Math.round(list.reduce((a, f) => a + Math.round(f.v * 1e6), 0)) / 1e6, value = new Map(nodes.flat().map(x => [x.id!, Math.max(sum(flows.filter(f => f.from === x.id)), sum(flows.filter(f => f.to === x.id)))] as const));

  // A stage with many nodes has too many orders. Then the program tries the order of the file, the order of the neighbours, and each of these with one node at a different place.
  const mean = (list: number[], or: number) => list.length ? list.reduce((a, b) => a + b, 0) / list.length : or, row = (id: string) => nodes.flat().findIndex(x => x.id === id);
  const some = (ids: string[], s: number) => { const file = ids.map((_, i) => i), by = (key: (id: string) => number) => { const v = ids.map(key); return [...file].sort((a, b) => v[a] - v[b] || a - b); }, starts = [file, by(id => mean(flows.filter(f => f.to === id).map(f => row(f.from)), s)), by(id => mean(flows.filter(f => f.from === id).map(f => row(f.to)), 0))], out = new Map<string, number[]>();
    for (const o of starts) for (const i of file) for (const j of file) { const q = o.filter((_, k) => k !== i); q.splice(j, 0, o[i]); out.set(q.join(), q); } return [...out.values()]; };
  // The order in each stage that has the fewest crossings. The program tries all orders of a stage with all orders of the stage before it.
  const last = nodes.length - 1, all = nodes.map((l, s) => l.length < 7 ? orders(l.length) : some(l.map(x => x.id!), s)), total = Math.max(...nodes.map(l => sum(l.map(x => ({ v: value.get(x.id!)! }) as typeof flows[0])))), stage = new Map(nodes.flatMap((l, s) => l.map(x => [x.id!, s] as const)));
  const pairs = nodes.slice(1).map((_, s) => flows.filter(f => stage.get(f.from) === s).map(f => ({ a: nodes[s].findIndex(x => x.id === f.from), b: nodes[s + 1].findIndex(x => x.id === f.to), v: f.v })));
  const moved = (o: number[]) => o.reduce((a, v, i) => a + o.slice(0, i).filter(w => w > v).length, 0), places = (o: number[]) => { const at: number[] = []; o.forEach((v, i) => { at[v] = i; }); return at; };
  type Way = { cost: number; order: number[][]; at: number[] };
  let ways: Way[] = all[0].map(o => ({ cost: moved(o) * 0.01, order: [o], at: places(o) }));
  for (let s = 1; s <= last; s++) {
    const list = pairs[s - 1], two = list.flatMap((f, i) => list.slice(0, i).filter(g => g.a !== f.a && g.b !== f.b).map(g => ({ f, g, c: 1 + 4 * Math.min(f.v, g.v) / total })));
    ways = all[s].map(o => { const at = places(o), own = moved(o) * 0.01; let best = ways[0], cost = Infinity;
      for (const w of ways) { let c = w.cost; for (const { f, g, c: x } of two) if ((w.at[f.a] - w.at[g.a]) * (at[f.b] - at[g.b]) < 0) c += x; if (c < cost - 1e-9) { cost = c; best = w; } }
      return { cost: cost + own, order: [...best.order, o], at }; });
  }
  const best = ways.reduce((a, b) => b.cost < a.cost - 1e-9 ? b : a), inner = (s: number) => s > 0 && s < last;
  const ordered = nodes.map((l, s) => best.order[s].map(i => l[i]));

  // One scale for all bars and bands. The names of the middle stages are above their bars.
  const nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), show = (id: string) => `${number(value.get(id)!)} ${unit}`, names = ordered.map(l => l.map(x => pass.has(x.id!) ? [] : wrap(style, 'name', x.args[0], last > 2 ? 140 : 170)));
  const label = (s: number) => Math.ceil(Math.max(...ordered[s].map((x, i) => Math.max(textWidth(style, 'sub', show(x.id!)), ...names[s][i].map(t => textWidth(style, 'name', t)))))) + 16, left = label(0), right = label(last);
  const SPAN = Math.max(last > 2 ? 190 : 300, Math.min(380, near((940 - left - right) / last)));                    // all the drawing is visible on a usual page
  const block = (lines: number) => lines * nh + 2 + sh, gap = (s: number, i: number) => !inner(s) ? 0 : pass.has(ordered[s][i].id!) ? i ? 20 : 0 : Math.ceil(block(names[s][i].length) + 12);
  const side = (s: number, i: number) => Math.ceil(block(names[s][i].length) + 6), head = Math.ceil(lineHeight(style, 'zone') + 12), spaces = ordered.map((l, s) => l.reduce((a, _, i) => a + gap(s, i), 0));
  // If the names of many nodes use most of the height, the drawing becomes higher, and the bands stay visible.
  const k = Math.max(Math.min(...spaces.map(x => (PLOT - x) / total), 280 / total), 140 / total);
  const height = (id: string) => value.get(id)! * k, tops = new Map<string, number>(), X = nodes.map((_, s) => s * SPAN);
  const gaps = ordered.map((l, s) => l.map((x, i) => inner(s) ? gap(s, i) : i === 0 ? 0 : Math.max(28, side(s, i - 1) / 2 + side(s, i) / 2 + 4 - (height(l[i - 1].id!) + height(x.id!)) / 2)));
  const high = ordered.map((l, s) => l.reduce((a, x) => a + height(x.id!), 0) + gaps[s].reduce((a, b) => a + b, 0)), plot = Math.max(PLOT, Math.ceil(Math.max(...high)));
  ordered.forEach((l, s) => { let y = head + (plot - high[s]) / 2; l.forEach((x, i) => { y += gaps[s][i]; tops.set(x.id!, y); y += height(x.id!); }); });

  const marks: Mark[] = [], at = (id: string) => ordered.flat().findIndex(x => x.id === id), out = new Map<object, number>(), into = new Map<object, number>();
  for (const x of ordered.flat()) { let y = tops.get(x.id!)!; for (const f of flows.filter(f => f.from === x.id).sort((a, b) => at(a.to) - at(b.to))) { out.set(f, y); y += f.v * k; } y = tops.get(x.id!)!; for (const f of flows.filter(f => f.to === x.id).sort((a, b) => at(a.from) - at(b.from))) { into.set(f, y); y += f.v * k; } }
  stages.forEach((s, i) => marks.push(textMark('zone', s.args[0], X[i] + BAR / 2, Math.round(lineHeight(style, 'zone') * 0.8), { anchor: 'middle' })));
  for (const focal of [false, true]) for (const l of m.links) if (isFocal(l) === focal) { const own = flows.filter(f => f.l === l), h = own[0].v * k, there: Path = [], back: Path = [];
    own.forEach((f, i) => { const s = stage.get(f.from)!, x1 = X[s] + BAR, x2 = X[s + 1], c = (x1 + x2) / 2, a = out.get(f)!, b = into.get(f)!; if (i) { there.push(['L', x1, a]); back.unshift(['L', x1 - BAR, a + h]); }
      there.push(['C', c, a, c, b, x2, b]); back.unshift(['C', c, b + h, c, a + h, x1, a + h]); });
    const end = own.at(-1)!; marks.push({ t: 'area', role: 'ribbon', focal, path: [['M', X[stage.get(own[0].from)!] + BAR, out.get(own[0])!], ...there, ['L', X[stage.get(end.to)!], into.get(end)! + h], ...back, ['Z']] as Path }); }
  // The names of the nodes between two stages are in `texts` first. Each band has its quantity, near its middle. If the band is too thin for a text, the quantity is above it or below it.
  const th = style.text.value.size, texts: Box[] = ordered.flatMap((l, s) => inner(s) ? l.flatMap((x, i) => { if (pass.has(x.id!)) return []; const lines = names[s][i], w = Math.max(textLength(style, 'sub', show(x.id!)), ...lines.map(t => textLength(style, 'name', t))) + 8, h = block(lines.length); return [{ x: X[s] + BAR / 2 - w / 2, y: tops.get(x.id!)! - h - 5, w, h }]; }) : []), from = (f: typeof flows[0]) => stage.get(f.from)!, along = (f: typeof flows[0], t: number) => { const a = out.get(f)!, b = into.get(f)!; return a + (b - a) * (3 * t * t - 2 * t ** 3); };
  for (const f of flows.filter(f => !pass.has(f.from)).sort((a, b) => b.v - a.v)) { const s = from(f), x1 = X[s] + BAR, x2 = X[s + 1], h = f.v * k, text = number(f.v), w = textLength(style, 'value', text) + 8, thin = h < th + 2, same = flows.filter(g => g !== f && from(g) === s);
    const at = (t: number, side: number): Box & { bad: number } => { const y = along(f, t), box = { x: Math.round(x1 + (x2 - x1) * (1.5 * t * (1 - t) + t ** 3)) - w / 2, y: Math.round(!thin ? y + h / 2 - th / 2 - 2 : side < 0 ? y - th - 4 : y + h + 1), w, h: th + 4 };
      return { ...box, bad: +texts.some(o => overlaps(o, box, 2)) * 4 + same.filter(g => [-1, 0, 1].some(d => { const u = Math.max(0, Math.min(1, t + d * (w / 2 + 2) / (x2 - x1))); return along(g, u) < box.y + box.h - 1 && along(g, u) + g.v * k > box.y + 1; })).length + (thin ? 0 : [-1, 1].filter(d => { const u = t + d * (w / 2 - 4) / (x2 - x1); return along(f, u) > box.y + 3 || along(f, u) + h < box.y + box.h - 3; }).length * 0.6)
        // Near a crossing, the reader does not see which band has the value.
        + (same.some(g => (out.get(g)! - out.get(f)!) * (into.get(g)! - into.get(f)!) < 0 && [-1, 0, 1].some(d => { const u = Math.max(0, Math.min(1, t + d * (w / 2 + 2) / (x2 - x1))); return along(g, u) < box.y + box.h + 9 && along(g, u) + g.v * k > box.y - 9; })) ? 0.45 : 0) + Math.abs(t - 0.5) + (t > 0.5 ? 0.02 : 0) }; };
    // The value is where its band is alone, and the band behind it is as high as the text.
    const box = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7, 0.25, 0.75, 0.2, 0.8, 0.15, 0.85, 0.1, 0.9].flatMap(t => thin ? [at(t, -1), at(t, 1)] : [at(t, 0)]).reduce((a, b) => b.bad < a.bad - 1e-9 ? b : a);
    texts.push(box); marks.push(textMark('value', text, box.x + w / 2, middle(style, 'value', box.y, box.h), { anchor: 'middle' })); }
  ordered.forEach((l, s) => l.forEach((x, i) => { if (pass.has(x.id!)) return; const y = tops.get(x.id!)!, h = height(x.id!), lines = names[s][i]; marks.push({ t: 'box', role: 'bar', box: { x: X[s], y, w: BAR, h } });
    const anchor = s === 0 ? 'end' as const : inner(s) ? 'middle' as const : 'start' as const, tx = s === 0 ? -12 : inner(s) ? X[s] + BAR / 2 : X[s] + BAR + 12; let ty = inner(s) ? y - block(lines.length) - 5 : y + h / 2 - block(lines.length) / 2;
    for (const t of lines) { marks.push(textMark('name', t, tx, Math.round(ty + nh * 0.78), { anchor })); ty += nh; } marks.push(textMark('sub', show(x.id!), tx, Math.round(ty + 2 + sh * 0.78), { anchor })); }));

  const hot = flows.filter(f => isFocal(f.l) && !pass.has(f.from)).map(f => ({ ...f, to: f.l.to })), name = (id: string) => ordered.flat().find(x => x.id === id)!.args[0] as string, shared = hot.length ? ordered.flat().filter(x => hot.every(f => f.from === x.id || f.to === x.id)).map(x => x.id!) : [];
  // The name of the focal colour says which flow it is.
  const title = hot.length === 1 ? word(style, 'From {name} to {other}', name(hot[0].from), name(hot[0].to)) : shared.length ? word(style, hot.every(f => f.from === shared[0]) ? 'From {name}' : hot.every(f => f.to === shared[0]) ? 'To {name}' : 'Through {name}', name(shared[0])) : word(style, 'Most important flows');
  const legend: LegendEntry[] = [{ area: 'ribbon', text: word(style, hot.length ? 'Other flows, in {unit}' : 'Flow, in {unit}', unit) }]; if (hot.length) legend.unshift({ area: 'ribbon', focal: true, keep: true, text: title });
  const notes: Drawing['notes'] = flows.filter(f => isFocal(f.l) && !pass.has(f.from)).map(f => { const h = f.v * k, x1 = X[from(f)] + BAR, w = X[from(f) + 1] - x1; return { line: f.l.line, at: { x: x1 + w / 2 - 50, y: Math.min(along(f, 0.35), along(f, 0.65)), w: 100, h: h + Math.abs(along(f, 0.65) - along(f, 0.35)) } }; });
  const thin = m.links.filter(l => l.args[0] * k < THIN).length, warnings = thin ? [`${thin} ${thin === 1 ? 'flow is' : 'flows are'} too thin to see well. Put small quantities together in one node, such as "Other".`] : [];
  return { marks, area: { x: -left, y: 0, w: left + X[last] + BAR + right, h: head + plot + 28 }, legend, warnings, notes };
}
