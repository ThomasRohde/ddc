import type { Item, Model } from '../language/check.ts';
import type { Box, Mark } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { alike, r2 } from './chart.ts';
import { word } from '../words.ts';
import { isFocal, items, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { dotNames, missing, spot, type Dot } from './scatter.ts';

/** Two axes that cross in the middle, with a word at each end. The space is `W` by `H`, and `gap` is the space between an axis and its word. */
function cross(m: Model, style: Style, W: number, H: number, both: boolean): { marks: Mark[]; area: Box } {
  const [left, right, across] = items(m, 'x')[0].args as string[], [low, high, up] = items(m, 'y')[0].args as string[], role = 'category', lh = lineHeight(style, role), out = 14, zh = lineHeight(style, 'zone'), marks: Mark[] = [];
  const line = (a: [number, number], b: [number, number]): Mark => ({ t: 'line', role: 'axis', points: [{ x: a[0], y: a[1] }, { x: b[0], y: b[1] }], arrow: true, ...(both ? { head: 'both' as const } : {}) });
  marks.push(line([0, H / 2], [W, H / 2]), line([W / 2, H], [W / 2, 0]));
  const side = (t: string, x: number, anchor: 'start' | 'end') => { const lines = wrap(style, role, t, 120); lines.forEach((l, j) => marks.push(textMark(role, l, x, middle(style, role, H / 2 + (j - lines.length / 2) * lh, lh), { anchor }))); const name = anchor === 'end' && across ? wrap(style, 'zone', across, 120) : [];
    // The name of an axis is above the word at its start, or above the word at its top.
    name.forEach((l, j) => marks.push(textMark('zone', l, x, Math.round(H / 2 - lines.length / 2 * lh - 6 - (name.length - 1 - j) * zh), { anchor }))); return Math.ceil(Math.max(...lines.map(l => textWidth(style, role, l)), ...name.map(l => textWidth(style, 'zone', l)))) + out; };
  const a = side(left, -out, 'end'), b = side(right, W + out, 'start'); marks.push(textMark(role, high, W / 2, -out + 4, { anchor: 'middle' }), textMark(role, low, W / 2, H + out + Math.round(style.text[role].size * 0.7), { anchor: 'middle' }));
  if (up) marks.push(textMark('zone', up, W / 2, Math.round(-out + 4 - lh), { anchor: 'middle' }));
  const h = Math.ceil(lh) + out - 4, top = h + (up ? Math.ceil(zh) : 0); return { marks, area: { x: -a, y: -top, w: a + W + b, h: H + h + top } };
}

/** Items with a value from 0 to 1 on two axes. The quarter of the focal item has a light colour. */
export function quadrant(m: Model, style: Style): Drawing {
  const W = 680, H = 400, list = items(m, 'item'), dots: Dot[] = list.map(x => ({ x, at: { x: r2(12 + x.props.x * (W - 24)), y: r2(H - 12 - x.props.y * (H - 24)) }, r: isFocal(x) ? 7 : 6 }));
  const sized = list[0].props.size !== undefined, nine = items(m, 'grid').length > 0; if (sized || nine) return portfolio(m, style, list, sized, nine);
  const axes = cross(m, style, W, H, false), marks: Mark[] = [];
  const hot = dots.find(d => isFocal(d.x)); if (hot) marks.push({ t: 'box', role: 'region', focal: true, box: { x: hot.at.x < W / 2 ? 0 : W / 2, y: hot.at.y < H / 2 ? 0 : H / 2, w: W / 2, h: H / 2 } });
  for (const [a, b] of [[[0, 0], [W, 0]], [[W, 0], [W, H]], [[W, H], [0, H]], [[0, H], [0, 0]]]) marks.push({ t: 'line', role: 'grid', points: [{ x: a[0], y: a[1] }, { x: b[0], y: b[1] }] });
  marks.push(...axes.marks, ...dots.map((d): Mark => ({ t: 'circle', role: 'clear', at: d.at, r: d.r })), ...dots.map((d): Mark => ({ t: 'circle', role: 'point', focal: isFocal(d.x), at: d.at, r: d.r, data: { name: d.x.args[0] } })));
  const named = dotNames(style, dots, { x: 4, y: 4, w: W - 8, h: H - 8 }, undefined, [{ x: 0, y: H / 2 - 1, w: W, h: 2 }, { x: W / 2 - 1, y: 0, w: 2, h: H }]); 
  // A name at the right of its point starts at a fixed distance from it, also if the font is narrower than the calculation.
  const right = (b: Box) => dots.some(d => b.x > d.at.x && b.x < d.at.x + d.r + 16 && d.at.y > b.y && d.at.y < b.y + b.h);
  marks.push(...named.marks.map((t): Mark => t.t !== 'text' ? t : t.mask && right(t.mask) ? { ...t, anchor: 'start', at: { ...t.at, x: t.mask.x + 2 }, mask: undefined } : { ...t, mask: undefined }));
  return { marks, area: axes.area, legend: [], notes: spot(dots.filter(d => isFocal(d.x)), named.marks.filter(t => t.t === 'text')).map(n => { const t = named.marks.find(q => q.t === 'text' && q.focal && q.mask); return t?.t === 'text' && t.mask && right(t.mask) ? { line: n.line, at: { ...t.mask, x: t.mask.x + 2 }, side: 'start' as const } : n; }), warnings: missing(named.left) };
}

/** A quadrant in which the area of a dot shows a quantity, or a space with nine squares. */
function portfolio(m: Model, style: Style, list: Item[], sized: boolean, nine: boolean): Drawing {
  const W = 680, H = 440, most = Math.max(...list.map(x => x.props.size ?? 1)), radius = (x: Item) => sized ? Math.max(4, r2(34 * Math.sqrt(x.props.size / most))) : isFocal(x) ? 8 : 7, pad = Math.max(...list.map(radius)) + 4, 
    // With nine squares, each third of the scale is one square, and all squares have the same size. Only the outer thirds have a margin for the dots.
    inside = (v: number, L: number) => !nine ? pad + v * (L - 2 * pad) : v <= 1 / 3 ? pad + v * 3 * (L / 3 - pad) : v >= 2 / 3 ? 2 * L / 3 + (v * 3 - 2) * (L / 3 - pad) : v * L, X = (v: number) => r2(inside(v, W)), Y = (v: number) => r2(H - inside(v, H)), dots: Dot[] = list.map(x => ({ x, at: { x: X(x.props.x), y: Y(x.props.y) }, r: radius(x) })), marks: Mark[] = [], legend: LegendEntry[] = [], blocked: Box[] = []; let area: Box;
  const frame = () => { for (const [a, b] of [[[0, 0], [W, 0]], [[W, 0], [W, H]], [[W, H], [0, H]], [[0, H], [0, 0]]]) marks.push({ t: 'line', role: 'grid', points: [{ x: a[0], y: a[1] }, { x: b[0], y: b[1] }] }); };
  if (nine) {
    // The colour of a square says how near it is to the top right corner.
    const xs = [0, r2(W / 3), r2(2 * W / 3), W], ys = [H, r2(2 * H / 3), r2(H / 3), 0]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) marks.push({ t: 'box', role: 'tile', level: (i + j) / 4, box: { x: xs[i] + 1, y: ys[j + 1] + 1, w: r2(xs[i + 1] - xs[i] - 2), h: r2(ys[j] - ys[j + 1] - 2) }, data: { behind: `${i + 1} ${j + 1}` } });
    const [left, right, across] = items(m, 'x')[0].args as string[], [low, high, up] = items(m, 'y')[0].args as string[], lh = lineHeight(style, 'category'), zh = lineHeight(style, 'zone'), side = [wrap(style, 'category', high, 120), wrap(style, 'category', low, 120), up ? wrap(style, 'zone', up, 120) : []], put = (role: 'category' | 'zone', lines: string[], y: number, h: number) => lines.forEach((t, i) => marks.push(textMark(role, t, -12, Math.round(y + (i + 0.8) * h), { anchor: 'end' })));
    put('category', side[0], 0, lh); put('category', side[1], H - side[1].length * lh, lh); put('zone', side[2], (H - side[2].length * zh) / 2, zh); const y = H + 8, w = (role: 'category' | 'zone', t: string) => textWidth(style, role, t), below = w('category', left) + w('category', right) + (across ? w('zone', across) : 0) + 40 > W ? y + lh + 4 : y;
    marks.push(textMark('category', left, 0, Math.round(y + lh * 0.8)), textMark('category', right, W, Math.round(y + lh * 0.8), { anchor: 'end' })); if (across) marks.push(textMark('zone', across, W / 2, Math.round(below + lh * 0.8), { anchor: 'middle' })); const l = 12 + Math.ceil(Math.max(...side[0].concat(side[1]).map(t => w('category', t)), ...side[2].map(t => w('zone', t)))); area = { x: -l, y: 0, w: l + W, h: Math.ceil((across ? below : y) + lh + 4) };
  } else { const axes = cross(m, style, W, H, false); frame(); marks.push(...axes.marks); area = axes.area; blocked.push({ x: 0, y: H / 2 - 1, w: W, h: 2 }, { x: W / 2 - 1, y: 0, w: 2, h: H }); }
  const text = alike(list.map(x => x.props.size ?? 0)), front = [...dots].sort((a, b) => b.r - a.r), sides: Box[] = nine ? [1, 2].flatMap(k => [{ x: k * W / 3 - 1, y: 0, w: 2, h: H }, { x: 0, y: k * H / 3 - 1, w: W, h: 2 }]) : [], names = (more: Box[]) => dotNames(style, dots, { x: 4, y: 4, w: W - 8, h: H - 8 }, sized ? x => text(x.props.size) : undefined, [...blocked, ...more]);
  // A name stays in one square, if there is space for all names.
  let named = names(sides); if (nine && named.left.length) { const free = names([]); if (free.left.length < named.left.length) named = free; }
  marks.push(...front.flatMap((d): Mark[] => [...(sized ? [] : [{ t: 'circle', role: 'clear', at: d.at, r: d.r } as Mark]), { t: 'circle', role: sized ? 'bubble' : 'point', focal: isFocal(d.x), at: d.at, r: d.r, data: { name: d.x.args[0], ...(sized ? { size: String(d.x.props.size) } : {}) } }]), ...named.marks.map((q): Mark => nine && q.t === 'text' ? { ...q, mask: undefined } : q));
  if (sized) legend.push({ dot: 'bubble', text: word(style, 'Area of a dot: {name}', items(m, 'size')[0].args[0]) }); if (sized && list.some(isFocal)) legend.push({ dot: 'bubble', focal: true, text: word(style, 'Most important') }); return { marks, area, legend, notes: spot(dots.filter(d => isFocal(d.x)), named.marks), warnings: missing(named.left) };
}

/** Four cards, one for each pair of ends of the two axes. */
export function scenarios(m: Model, style: Style): Drawing {
  const CW = 320, PAD = 20, GAP = 24, [left, right] = items(m, 'x')[0].args as string[], [low, high] = items(m, 'y')[0].args as string[], hs = lineHeight(style, 'heading'), bs = lineHeight(style, 'body') + 2, ns = lineHeight(style, 'note'), zs = lineHeight(style, 'zone');
  const one = [left, right].every(x => [low, high].every(y => textLength(style, 'zone', `${x} \u00b7 ${y}`) <= (CW - 2 * PAD) * 0.85));
  const cards = items(m, 'scenario').map((s: Item) => { const [at, name, text] = s.args as string[], where = [at.endsWith('left') ? left : right, at.startsWith('top') ? high : low]; return { s, at, focal: isFocal(s), where: one ? [where.join(' \u00b7 ')] : where, name: wrap(style, 'heading', name, CW - 2 * PAD), text: wrap(style, 'body', text ?? '', CW - 2 * PAD), why: s.props.why ? wrap(style, 'note', s.props.why, CW - 2 * PAD) : [] }; });
  const tall = Math.max(...cards.map(c => 2 * PAD + c.where.length * zs + 8 + c.name.length * hs + 6 + c.text.length * bs + (c.why.length ? 10 + c.why.length * ns : 0))), CH = Math.max(136, Math.ceil(tall / 4) * 4), W = 2 * (CW + GAP) + 24, H = 2 * (CH + GAP) + 24, axes = cross(m, style, W, H, true), marks: Mark[] = [...axes.marks];
  for (const c of cards) { const x = c.at.endsWith('left') ? 12 : W / 2 + GAP, y0 = c.at.startsWith('top') ? 12 : H / 2 + GAP, inside = { role: 'card', focal: c.focal } as const; let y = y0 + PAD;
    marks.push({ t: 'box', role: 'card', focal: c.focal, box: { x, y: y0, w: CW, h: CH }, data: { scenario: c.at } });
    const put = (role: 'zone' | 'heading' | 'body' | 'note', lines: string[], lh: number, gap: number, focal?: boolean) => { for (const l of lines) { marks.push(textMark(role, l, x + PAD, r2(y + lh * 0.78), role === 'zone' && !c.focal ? {} : { in: inside, focal })); y += lh; } y += gap; };
    put('zone', c.where, zs, 8, c.focal); put('heading', c.name, hs, 6); put('body', c.text, bs, 10); put('note', c.why, ns, 0, c.focal); }
  return { marks, area: axes.area, legend: [], notes: cards.map(c => ({ line: c.s.line })) };
}
