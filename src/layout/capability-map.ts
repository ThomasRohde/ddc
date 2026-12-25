// CapViz Flush places the boxes: all capabilities have the same size, their order does not change, and the outer edges are in line.
import { layout } from '../capviz/layout.ts';
import type { Capability } from '../capviz/types.ts';
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, longest, middle, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const PAD = 12, GAP = 8, DOT = 3, STEP = 10;
export function capabilityMap(m: Model, style: Style): Drawing {
  const scale = items(m, 'scale')[0], max: number = scale?.args[1] ?? 0, leaves = items(m, 'capability'), groups = items(m, 'group'), nh = lineHeight(style, 'pointName');
  const by = new Map(m.items.map((x, i) => [`n${i}`, x])), tree = (x: Item): Capability => ({ id: `n${m.items.indexOf(x)}`, name: x.args[0], ...(x.children.length ? { children: x.children.map(tree) } : {}) });
  let W = snap(Math.max(120, longest(style, 'pointName', leaves.map(x => x.args[0])) + 20)), names = new Map<Item, string[]>();
  const role = (x: Item) => x.parent ? 'zone' : 'category', title = (x: Item, w: number) => wrap(style, role(x), x.args[0], w - 2 * PAD);
  const place = (rows: number) => {
    names = new Map(leaves.map(x => [x, wrap(style, 'pointName', x.args[0], W - 20)])); const leafHeight = snap(Math.max(...[...names.values()].map(t => t.length)) * nh + (scale ? 32 : 20));
    return layout({ roots: m.items.filter(x => !x.parent && x !== scale).map(tree) }, { frame: { width: 1600, height: 1000 }, leafWidth: W, leafHeight, gap: GAP, padding: PAD, titleHeight: snap(rows * lineHeight(style, 'category') + 12) });
  };
  // If the name of a group does not fit on one line, the boxes become wider. If that is not sufficient, all groups get more space for the name.
  let rows = 1, map = place(rows);
  for (;;) { const need = Math.max(1, ...map.nodes.filter(n => by.get(n.id)?.kind === 'group').map(n => title(by.get(n.id)!, n.width).length)); if (need <= rows) break; if (W < 152) W += 8; else rows = need; map = place(rows); }

  const marks: Mark[] = [], notes: Drawing['notes'] = [];
  for (const n of map.nodes) {
    const x = by.get(n.id)!, focal = isFocal(x), box = { x: n.x, y: n.y, w: n.width, h: n.height }; if (focal) notes.push({ line: x.line, at: box });
    if (x.kind === 'group') { const r = role(x); marks.push({ t: 'box', role: focal ? 'focus' : x.parent ? 'phase' : 'zone', box }, ...block(style, r, title(x, n.width), n.x + PAD, n.y + 10, { focal })); continue; }
    const t = names.get(x)!, level = x.props.level as number | undefined, y = n.y + n.height - 12;
    marks.push({ t: 'box', role: focal ? 'focus' : 'tag', box }, ...block(style, 'pointName', t, n.x + 10, scale ? n.y + 7 : n.y + (n.height - t.length * nh) / 2, { focal }));
    if (scale && level === undefined) marks.push(textMark('sub', word(style, 'not known'), n.x + 10, middle(style, 'sub', y - 5, 10)));
    else for (let i = 0; i < max; i++) marks.push({ t: 'circle', role: i < level! ? 'dot' : 'ring', at: { x: n.x + 10 + DOT + i * STEP, y }, r: DOT, focal });
  }
  const legend: LegendEntry[] = []; if (scale) legend.push({ chip: '\u25cf\u25cf' + '\u25cb'.repeat(max - 2), text: `${scale.args[0]}: ${word(style, '{part} of {whole}', 2, max)}` });
  if (leaves.some(isFocal) || groups.some(isFocal)) legend.push({ box: 'focus', focal: true, text: word(style, 'Most important') });
  return { marks, area: { x: 0, y: 0, w: map.width, h: map.height }, legend, notes };
}
