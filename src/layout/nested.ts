import type { Item, Model } from '../language/check.ts';
import { snap, type Box, type Mark } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, type Style } from '../style.ts';
import { block, detail, isFocal, items, textMark, whyLine, type Drawing } from './common.ts';

const PAD = 24, GAP = 16, PAGE = 1000;
type Part = { parts?: number[]; item: Item; w: number; h: number; rows: Part[][]; name: string[]; sub: string[] };

export function nested(m: Model, style: Style): Drawing {
  const nh = lineHeight(style, 'name'), HEAD = snap(nh + 24), second = (x: Item) => detail(x).replace('\n', ' \u00b7 '), title = (x: Item) => textWidth(style, 'name', x.args[0]) + (detail(x) ? 12 + textWidth(style, 'sub', second(x)) : 0);
  // Each level is as large as the levels in it need. The levels in a wide level go in rows.
  const size = (x: Item, room: number): Part => {
    if (!x.children.length) { const s = nodeSize(style, x.args[0], detail(x)); return { item: x, name: s.name, sub: s.sub, parts: s.parts, rows: [], w: Math.max(s.w, x.parent?.children.length === 1 ? 280 : 144), h: Math.max(s.h, x.parent?.children.length === 1 ? 88 : 64) }; }
    const kids = x.children.map(c => size(c, room - 2 * PAD)), rows: Part[][] = [[]]; let w = 0;
    for (const k of kids) { if (rows.at(-1)!.length && w + k.w > room - 2 * PAD) { rows.push([]); w = 0; } rows.at(-1)!.push(k); w += k.w + GAP; }
    for (const r of rows) { const h = Math.max(...r.map(k => k.h)); r.forEach(k => { k.h = h; }); }
    const inner = Math.max(...rows.map(r => r.reduce((a, k) => a + k.w, 0) + GAP * (r.length - 1)), snap(title(x) + 32 - 2 * PAD));
    return { item: x, name: [], sub: [], rows, w: inner + 2 * PAD, h: HEAD + rows.reduce((a, r) => a + r[0].h, 0) + GAP * (rows.length - 1) + PAD };
  };
  const marks: Mark[] = [], put = (p: Part, b: Box): void => {
    const focal = isFocal(p.item);
    if (!p.rows.length) { marks.push({ t: 'box', role: 'step', focal, box: b, name: p.name, sub: p.sub, parts: p.parts, why: whyLine(p.item, p) }); return; }
    marks.push({ t: 'box', role: focal ? 'focus' : 'level', box: b }, ...block(style, 'name', [p.item.args[0]], b.x + 16, b.y + 12, { focal }));
    if (detail(p.item)) { const why = p.item.props.why as string | undefined, all = second(p.item), own = why ? all.slice(0, -why.length) : all, x = b.x + 28 + textWidth(style, 'name', p.item.args[0]), y = Math.round(b.y + 12 + nh * 0.8);
      if (own) marks.push(textMark('sub', own.trimEnd(), x, y)); if (why) marks.push(textMark('sub', why, x + textWidth(style, 'sub', own), y, { focal })); }
    // The space that is left goes to all the levels of a row.
    let y = b.y + HEAD; const spare = (b.h - p.h) / p.rows.length;
    for (const r of p.rows) { const w = r.reduce((a, k) => a + k.w, 0) + GAP * (r.length - 1), more = (b.w - 2 * PAD - w) / r.length; let x = b.x + PAD; for (const k of r) { put(k, { x, y, w: k.w + more, h: k.h + spare }); x += k.w + more + GAP; } y += r[0].h + spare + GAP; }
  };
  const top = size(items(m, 'level').find(x => !x.parent)!, PAGE), box = { x: 0, y: 0, w: top.w, h: top.h }; put(top, box);
  return { marks, area: box, legend: [], notes: items(m, 'level').map(x => ({ line: x.line })) };
}
