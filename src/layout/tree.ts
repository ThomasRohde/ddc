// A hierarchy: `tree` and `org-chart`.
import type { Item, Model } from '../language/check.ts';
import { near, snap, type BoxRole, type Mark, type Pt } from '../scene.ts';
import { lineHeight, nodeSize, textWidth, wrap, type NodeText, type Style } from '../style.ts';
import { block, detail, isFocal, items, whyLine, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const GAP = 20, INDENT = 28, PAGE = 1080;
type Look = { role: BoxRole; optional?: boolean; sub: string | null; tag?: string };
type Node = { item: Item; look: Look; text: NodeText; h: number; kids: Node[]; depth: number; x: number; y: number; /** The items below are in a column, not in a row. */ hang: boolean };

/** Puts the items in rows, with the top item in the middle. If the rows are too wide, the last items go in columns. If that is also too wide, the tree goes from left to right. */
function hierarchy(tops: Item[], style: Style, look: (x: Item) => Look): { marks: Mark[]; w: number; h: number } {
  const all: Node[] = [];
  const make = (item: Item, depth: number): Node => { const l = look(item), size = nodeSize(style, item.args[0], l.sub, { tag: l.tag }), n: Node = { item, look: l, text: size, h: size.h, kids: [], depth, x: 0, y: 0, hang: false }; all.push(n); W = Math.max(W, size.w); n.kids = item.children.map(c => make(c, depth + 1)); return n; };
  let W = 0; const root = make(tops[0], 0), levels = Array.from({ length: Math.max(...all.map(n => n.depth)) + 1 }, (_, d) => Math.max(...all.filter(n => n.depth === d).map(n => n.h)));
  const width = (n: Node): number => !n.kids.length ? W : n.hang ? W + INDENT : Math.max(W, n.kids.reduce((a, k) => a + width(k), 0) + gaps(n).reduce((a, g) => a + g, 0));
  const gaps = (n: Node) => n.kids.slice(1).map((k, i) => k.kids.length || n.kids[i].kids.length ? GAP * 1.6 : GAP);
  let across = false; if (width(root) > PAGE) for (const n of all) n.hang = n.kids.length > 0 && n.kids.every(k => !k.kids.length); if (width(root) > PAGE) { across = true; for (const n of all) n.hang = false; }
  const marks: Mark[] = [], line = (points: Pt[]) => marks.push({ t: 'line', role: 'branch', points });
  if (across) {
    const X = (d: number) => d * (W + 56); let next = 0;
    const put = (n: Node): void => { n.x = X(n.depth); if (!n.kids.length) { n.y = next; next += n.h + 12; return; } const top = next; n.kids.forEach(put); const a = n.kids[0], z = n.kids.at(-1)!; n.y = near((a.y + a.h / 2 + z.y + z.h / 2) / 2 - n.h / 2); if (n.y < top) { const d = top - n.y; const move = (k: Node) => { k.y += d; k.kids.forEach(move); }; move(n); next += d; } next = Math.max(next, n.y + n.h + 12) + 8; };
    put(root);
    for (const n of all) for (const k of n.kids) { const y1 = n.y + n.h / 2, y2 = k.y + k.h / 2, x = n.x + W + 28; line(y1 === y2 ? [{ x: n.x + W, y: y1 }, { x: k.x, y: y2 }] : [{ x: n.x + W, y: y1 }, { x, y: y1 }, { x, y: y2 }, { x: k.x, y: y2 }]); }
  } else {
    const Y = levels.map((_, d) => levels.slice(0, d).reduce((a, h) => a + h + 48, 0));
    const put = (n: Node, left: number): void => { n.y = Y[n.depth]; const w = width(n); if (!n.hang) n.h = levels[n.depth];
      if (!n.kids.length) { n.x = left; return; }
      if (n.hang) { n.x = left; let y = n.y + n.h + 24; for (const k of n.kids) { k.x = left + INDENT; k.y = y; y += k.h + 12; } return; }
      const inner = n.kids.reduce((a, k) => a + width(k), 0) + gaps(n).reduce((a, g) => a + g, 0); let x = left + (w - inner) / 2; n.kids.forEach((k, i) => { put(k, x); x += width(k) + (gaps(n)[i] ?? 0); });
      const mid = (n.kids[0].x + n.kids.at(-1)!.x) / 2; n.x = n.kids.find(k => Math.abs(k.x - mid) <= 16)?.x ?? mid; };   // a line with a very small bend looks like an error
    put(root, 0);
    for (const n of all) for (const k of n.kids) { const x1 = n.x + W / 2, x2 = k.x + W / 2, y = k.y - 24;
      line(n.hang ? [{ x: n.x + INDENT / 2, y: n.y + n.h }, { x: n.x + INDENT / 2, y: k.y + k.h / 2 }, { x: k.x, y: k.y + k.h / 2 }] : Math.abs(x1 - x2) < 1 ? [{ x: x1, y: n.y + n.h }, { x: x1, y: k.y }] : [{ x: x1, y: n.y + n.h }, { x: x1, y }, { x: x2, y }, { x: x2, y: k.y }]); }
  }
  for (const n of all) marks.push({ t: 'box', role: n.look.role, optional: n.look.optional, focal: isFocal(n.item), box: { x: n.x, y: n.y, w: W, h: n.h }, name: n.text.name, sub: n.text.sub, parts: n.text.parts, why: whyLine(n.item, n.text), tag: n.look.tag });
  return { marks, w: Math.max(...all.map(n => n.x)) + W - Math.min(...all.map(n => n.x)), h: Math.max(...all.map(n => n.y + n.h)) };
}
const left = (marks: Mark[]) => Math.min(...marks.flatMap(m => m.t === 'box' ? [m.box.x] : []));

export function tree(m: Model, style: Style): Drawing {
  const { marks, w, h } = hierarchy(items(m, 'node').filter(x => !x.parent), style, x => ({ role: !x.parent ? 'heading' : x.children.length ? 'step' : 'leaf', sub: detail(x) }));
  return { marks, area: { x: left(marks), y: 0, w, h }, legend: [], notes: m.items.map(x => ({ line: x.line })) };
}

const KINDS = { team: { role: 'step', tag: 'TEAM', text: 'Team' }, person: { role: 'leaf', tag: 'PERSON', text: 'Person' }, gap: { role: 'leaf', optional: true, tag: 'GAP', text: 'Nobody is responsible' }, gate: { role: 'security', tag: 'APPROVAL', text: 'Approval' } } as const;
export function orgChart(m: Model, style: Style): Drawing {
  const all = items(m, 'team', 'person', 'gap', 'gate'), of = (x: Item) => KINDS[x.kind as keyof typeof KINDS], tags = style.node.tags;
  // The two texts are on one line if there is space. A line never starts or ends with the dot between them.
  const facts = (x: Item) => { const list = [x.args[1], x.props.scope].filter(Boolean) as string[], one = list.join(' \u00b7 '); return textWidth(style, 'sub', one) <= style.node.maxText ? [one] : list; };
  const { marks, w, h } = hierarchy(all.filter(x => !x.parent), style, x => ({ role: of(x).role, optional: 'optional' in of(x), tag: tags ? word(style, of(x).tag) : undefined, sub: [...facts(x), x.props.why].filter(Boolean).join('\n') || null }));
  // The notes are below the chart, on a strip with the full width.
  const x = left(marks), W = Math.max(w, 360); let y = h;
  for (const n of items(m, 'note')) { const lines = wrap(style, 'legend', n.args[0], W - 32 - textWidth(style, 'zone', word(style, 'Note'))), lh = lineHeight(style, 'legend'), box = { x: x - (W - w) / 2, y: y + 24, w: W, h: snap(lines.length * lh + 16) }, side = box.x + 24 + textWidth(style, 'zone', word(style, 'Note'));
    marks.push({ t: 'group', data: { role: 'note' }, marks: [{ t: 'box', role: 'fragment', box }, ...block(style, 'zone', [word(style, 'Note')], box.x + 12, box.y + (lines.length === 1 ? (box.h - lineHeight(style, 'zone')) / 2 : 9)), ...block(style, 'legend', lines, side, box.y + (box.h - lines.length * lh) / 2)] }); y = box.y + box.h - (n === items(m, 'note')[0] ? 12 : 0); }
  const legend: LegendEntry[] = (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter(k => all.some(a => a.kind === k && !isFocal(a)) && (!tags || k === 'gap')).map(k => ({ box: KINDS[k].role, optional: 'optional' in KINDS[k], text: word(style, KINDS[k].text) }));
  return { marks, area: { x: x - (W - w) / 2, y: 0, w: W, h: Math.max(h, ...marks.flatMap(q => q.t === 'group' ? q.marks.flatMap(b => b.t === 'box' ? [b.box.y + b.box.h] : []) : [])) }, legend: legend.length > 1 || tags ? legend : [], notes: all.map(x => ({ line: x.line })) };
}
