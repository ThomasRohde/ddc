import type { Model } from '../language/check.ts';
import { overlaps, snap, type Box, type Mark, type Pt } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { items, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const W = 800, H = 432, R = 6, BANDS = ['Genesis', 'Custom-built', 'Product', 'Commodity'] as const;
const between = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** Break a name into lines of about the same length, so that no word is alone. */
function even(style: Style, text: string, max: number): string[] {
  let best = wrap(style, 'category', text, max);
  for (let w = max - 8; w >= 80; w -= 8) { const t = wrap(style, 'category', text, w); if (t.length > best.length) break; best = t; }
  return best;
}

export function wardley(m: Model, style: Style): Drawing {
  const list = items(m, 'component'), index = new Map(list.map((x, i) => [x.id!, i])), at = list.map((x): Pt => ({ x: Math.round(x.props.evolution * W), y: Math.round((1 - x.props.visible) * H) })), goal = list.map((x, i) => x.props.to === undefined ? null : { x: Math.round(x.props.to * W), y: at[i].y });
  const side = snap(Math.max(...[word(style, 'Visible'), word(style, 'to the user'), word(style, 'Invisible')].map(t => textWidth(style, 'zone', t))) + 12), marks: Mark[] = [], line = (x1: number, y1: number, x2: number, y2: number, role: 'axis' | 'divider'): Mark => ({ t: 'line', role, points: [{ x: x1, y: y1 }, { x: x2, y: y2 }] }), pad = 24, lh = lineHeight(style, 'zone');
  for (const k of [1, 2, 3]) marks.push(line(k * W / 4, -pad, k * W / 4, H + pad, 'divider'));
  marks.push(line(-pad, -pad, -pad, H + pad, 'axis'), line(-pad, H + pad, W + pad, H + pad, 'axis'));
  BANDS.forEach((t, k) => marks.push(textMark('zone', word(style, t), (k + 0.5) * W / 4, H + pad + 20, { anchor: 'middle' })));
  marks.push(textMark('zone', word(style, 'Visible'), -pad - 12, -pad + lh * 0.8, { anchor: 'end' }), textMark('zone', word(style, 'to the user'), -pad - 12, -pad + lh * 1.9, { anchor: 'end' }), textMark('zone', word(style, 'Invisible'), -pad - 12, H + pad, { anchor: 'end' }));
  // A line here can slope, because the position of a component has a meaning.
  const cut = (a: Pt, b: Pt): [Pt, Pt] => { const t = R / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), r = (p: Pt) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }); return [r(between(a, b, t)), r(between(b, a, t))]; };
  const links = m.links.map(l => cut(at[index.get(l.from)!], at[index.get(l.to)!])), moves = goal.flatMap((g, i): [Pt, Pt][] => g ? [[{ x: at[i].x + R, y: at[i].y }, g]] : []);
  links.forEach(points => marks.push({ t: 'line', role: 'flow', points })); moves.forEach(points => marks.push({ t: 'line', role: 'return', points, arrow: true, focal: true }));
  // Each name goes where it touches the fewest lines. Some rounds are necessary, because the names also move away from each other.
  const nh = lineHeight(style, 'category'), sh = lineHeight(style, 'sub'), text = list.map(x => ({ name: even(style, x.args[0], 168), sub: x.args[1] ? wrap(style, 'sub', x.args[1], 168) : [] })), dots = at.map((p): Box => ({ x: p.x - R - 2, y: p.y - R - 2, w: 2 * R + 4, h: 2 * R + 4 }));
  const options = list.map((_, i) => { const t = text[i], w = Math.ceil(Math.max(...t.name.map(l => textLength(style, 'category', l)), ...t.sub.map(l => textLength(style, 'sub', l)))) + 6, h = Math.ceil(t.name.length * nh + t.sub.length * sh), p = at[i], out: { b: Box; cost: number }[] = [];
    for (const [k, far] of [9, 16, 26].entries()) for (const [j, [x, y]] of [[p.x - w / 2, p.y - far - h], [p.x - w / 2, p.y + far], [p.x + far + 1, p.y - h / 2], [p.x - far - w - 1, p.y - h / 2], [p.x + far / 2, p.y - far - h], [p.x - far / 2 - w, p.y - far - h], [p.x + far / 2, p.y + far], [p.x - far / 2 - w, p.y + far]].entries()) {
      const b = { x: Math.round(x), y: Math.round(y), w, h }; let cost = k * 9 + [0, 4, 3, 5, 5, 6, 7, 8][j]; if (b.x < -pad + 4 || b.x + w > W + pad || b.y < -pad - 12 || b.y + h > H + pad - 2) cost += 400;
      for (const [a, z] of [...links, ...moves]) { let hits = 0; for (let s = 0; s <= 40; s++) { const q = between(a, z, s / 40); if (q.x > b.x - 2 && q.x < b.x + w + 2 && q.y > b.y - 2 && q.y < b.y + h + 2) hits++; } if (hits) cost += 40 + hits * 4; }
      for (const d of dots) if (overlaps(b, d, 1)) cost += 200; for (const v of [1, 2, 3]) if (b.x < v * W / 4 + 2 && b.x + w > v * W / 4 - 2) cost += 3;
      // The name is in the column of its component, if possible.
      const from = Math.min(3, Math.floor(p.x * 4 / W)) * W / 4, inside = Math.max(0, Math.min(b.x + w, from + W / 4) - Math.max(b.x, from)) / w; if (inside < 0.5) cost += 30; out.push({ b, cost }); }
    return out; });
  const pick = options.map(o => o.reduce((a, c) => c.cost < a.cost ? c : a).b);
  for (let round = 0; round < 6; round++) options.forEach((o, i) => { const full = (c: { b: Box; cost: number }) => c.cost + pick.reduce((s, q, j) => s + (j !== i && overlaps(c.b, q, 3) ? 300 : 0), 0); pick[i] = o.reduce((a, c) => full(c) < full(a) ? c : a).b; });
  list.forEach((_, i) => { const b = pick[i], p = at[i], anchor = b.x > p.x ? 'start' : b.x + b.w < p.x ? 'end' : 'middle', x = anchor === 'start' ? b.x + 3 : anchor === 'end' ? b.x + b.w - 3 : b.x + b.w / 2; let y = b.y;
    // The area behind the name hides a line that goes through it.
    text[i].name.forEach((t, k) => { marks.push(textMark('category', t, x, Math.round(y + nh * 0.78), { anchor, mask: { ...b, y: b.y + k * nh, h: nh } })); y += nh; }); for (const t of text[i].sub) { marks.push(textMark('sub', t, x, Math.round(y + sh * 0.78), { anchor })); y += sh; } });
  at.forEach((p, i) => marks.push({ t: 'circle', role: 'component', at: p, r: R, focal: !!goal[i] }));
  const legend: LegendEntry[] = []; if (links.length) legend.push({ line: 'flow', bare: true, text: word(style, 'Needs') }); if (moves.length) legend.push({ line: 'return', focal: true, text: word(style, 'Moves to') });
  const top = Math.min(-pad, ...pick.map(b => b.y)); return { marks, area: { x: -pad - side, y: top, w: W + 2 * pad + side, h: H + pad + 24 - top }, legend };
}
