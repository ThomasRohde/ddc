import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, items, labelMark, labelSize, middle, textMark, type Drawing, type LegendEntry } from './common.ts';

const PAD = 14, GAP = 20, ROWS = [['tool', 'Tool'], ['format', 'Format'], ['writer', 'Writer'], ['example', 'Examples']] as const;
export function medallion(m: Model, style: Style): Drawing {
  const tiers = items(m, 'tier'), index = new Map(tiers.map((x, i) => [x.id!, i])), arrows = m.links.map(l => l.args[0] ? labelSize(style, 'label', l.args[0]) : null), nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub') * 1.15, zh = lineHeight(style, 'zone') + 4;
  const words = tiers.flatMap(t => [...t.children.flatMap(c => c.args.flat() as string[]), t.args[1] ?? '']), one = Math.max(...words.map(t => textWidth(style, 'sub', t)), ...tiers.map(t => textWidth(style, 'name', t.args[0]))), w = snap(Math.min(208, Math.max(168, one + 2 * PAD, ...arrows.map(a => a ? a.w + 28 - GAP : 0))), 8), x = (i: number) => i * (w + GAP), inner = w - 2 * PAD;
  const heads = tiers.map(t => ({ name: wrap(style, 'name', t.args[0], inner), sub: t.args[1] ? wrap(style, 'sub', t.args[1], inner) : [] })), HEAD = snap(Math.max(...heads.map(t => t.name.length * nh + t.sub.length * sh + (t.sub.length ? 4 : 0))) + 24);
  // The same kind of line is at the same height in all tiers, so a reader can compare them.
  const cell = (i: number, kind: string) => tiers[i].children.filter(c => c.kind === kind).flatMap(c => c.args.flat() as string[]).flatMap(t => wrap(style, 'sub', t, inner)), rows = ROWS.map(([kind, title]) => { const cells = tiers.map((_, i) => cell(i, kind)), n = Math.max(...cells.map(c => c.length)); return { title, cells, h: n ? snap(zh + n * sh + 12) : 0 }; }).filter(r => r.h);
  const height = HEAD + rows.reduce((s, r) => s + r.h, 0) + (rows.length ? 8 + (rows.length - 1) : 0), marks: Mark[] = [], RY = 44, dashed = (t: typeof tiers[0]) => t.flags.has('archive');
  m.links.forEach((l, k) => { const i = index.get(l.from)!, a = { x: x(i) + w / 2 + 14, y: 0 }, b = { x: x(i + 1) + w / 2 - 14, y: 0 }, size = arrows[k]; marks.push({ t: 'line', role: l.flags.has('async') ? 'async' : 'flow', points: [a, b], arc: { rx: (b.x - a.x) / 2, ry: RY }, arrow: true, focal: isFocal(l) });
    if (size) marks.push(labelMark(style, 'label', l.args[0], { x: (a.x + b.x - size.w) / 2, y: -RY + 14, ...size }, isFocal(l))); });
  tiers.forEach((t, i) => { const X = x(i), focal = isFocal(t), cx = X + w / 2, rule = (y: number): Mark => ({ t: 'line', role: 'rule', points: [{ x: X, y }, { x: X + w, y }] }), text = heads[i], into = { role: 'header' as const, focal };
    marks.push({ t: 'box', role: 'table', box: { x: X, y: 0, w, h: height }, optional: dashed(t) }, { t: 'box', role: 'header', box: { x: X + 1, y: 1, w: w - 2, h: HEAD - 1 }, focal });
    let y = (HEAD - text.name.length * nh - text.sub.length * sh - (text.sub.length ? 4 : 0)) / 2; for (const l of text.name) { marks.push(textMark('name', l, cx, Math.round(y + nh * 0.78), { anchor: 'middle', in: into })); y += nh; } y += 4; for (const l of text.sub) { marks.push(textMark('sub', l, cx, Math.round(y + sh * 0.78), { anchor: 'middle', in: into })); y += sh; }
    y = HEAD; rows.forEach((r, k) => { marks.push(rule(y)); if (k) y += 1; if (r.cells[i].length) { marks.push(textMark('zone', r.title, X + PAD, Math.round(y + 6 + zh * 0.75))); r.cells[i].forEach((l, j) => marks.push(textMark('sub', l, X + PAD, Math.round(y + 6 + zh + (j + 0.78) * sh)))); } y += r.h; }); });
  // The reason for the focus is below its tier.
  const gap = GAP + (tiers.some(t => t.props.why) ? 20 : 0); let bottom = height; const right = x(tiers.length - 1) + w, paths = items(m, 'path');
  if (paths.length) { const each = (right - GAP * (paths.length - 1)) / paths.length, tag = Math.max(...paths.map(p => textWidth(style, 'zone', p.args[0]))) + 20, lines = paths.map(p => wrap(style, 'category', p.args[1], each - tag - 2 * PAD)), lh = lineHeight(style, 'category'), h = snap(Math.max(...lines.map(l => l.length)) * lh + 24);
    paths.forEach((p, i) => { const b = { x: Math.round(i * (each + GAP)), y: height + gap, w: Math.round(each), h }; marks.push({ t: 'box', role: 'band', box: b }, textMark('zone', p.args[0], b.x + PAD, middle(style, 'zone', b.y, h))); lines[i].forEach((l, k) => marks.push(textMark('category', l, b.x + PAD + tag, middle(style, 'category', b.y + (h - lines[i].length * lh) / 2 + k * lh, lh)))); }); bottom += gap + h; }
  const legend: LegendEntry[] = [];
  if (tiers.some(isFocal)) legend.push({ box: 'header', focal: true, text: 'Most important' }); else if (m.links.some(isFocal)) legend.push({ line: 'flow', focal: true, text: 'Most important' });
  if (tiers.some(dashed)) legend.push({ box: 'table', optional: true, text: 'Archive' });
  if (m.links.some(l => l.flags.has('async'))) legend.push({ line: 'async', text: 'Moves later' });
  return { marks, area: { x: 0, y: m.links.length ? -RY - 4 : 0, w: right, h: bottom + (m.links.length ? RY + 4 : 0) }, legend, notes: tiers.map((t, i) => ({ line: t.line, at: { x: x(i), y: 0, w, h: height } })) };
}
