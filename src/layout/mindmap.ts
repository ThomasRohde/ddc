import type { Item, Model } from '../language/check.ts';
import { snap, type Box, type Mark, type Path, type TextRole } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, type Drawing } from './common.ts';

const COL = 44, GAP = 10;
/** Stems from one point. Each is thick at its start and thin at its end. The stems of one colour are one shape, so they are not darker where they meet. */
function stems(x1: number, y1: number, x2: number, a: number, b: number, ends: { y: number; hot: boolean }[]): Mark[] {
  const c = (x1 + x2) / 2, one = (y2: number): Path => [['M', x1, y1 - a / 2], ['C', c, y1 - a / 2, c, y2 - b / 2, x2, y2 - b / 2], ['L', x2, y2 + b / 2], ['C', c, y2 + b / 2, c, y1 + a / 2, x1, y1 + a / 2], ['Z']];
  return [false, true].flatMap((hot): Mark[] => { const list = ends.filter(e => e.hot === hot); return list.length ? [{ t: 'area', role: 'stem', focal: hot, path: list.flatMap(e => one(e.y)) }] : []; });
}

export function mindmap(m: Model, style: Style): Drawing {
  const role = (d: number): TextRole => d ? 'pointName' : 'category', center = wrap(style, 'name', items(m, 'centre')[0].args[0], 160), nh = lineHeight(style, 'name');
  const cw = snap(Math.max(...center.map(t => textWidth(style, 'name', t))) + 40), ch = snap(center.length * nh + 32), tops = items(m, 'branch').filter(x => !x.parent);
  type Node = { x: Item; d: number; text: string[]; w: number; h: number; kids: Node[]; tall: number; hot: boolean };
  const node = (x: Item, d: number): Node => { const text = wrap(style, role(d), x.args[0], d ? 170 : 150), kids = x.children.map(c => node(c, d + 1)), h = text.length * lineHeight(style, role(d));
    return { x, d, text, kids, h, w: Math.max(...text.map(t => textWidth(style, role(d), t))), tall: Math.max(h + GAP, kids.reduce((a, k) => a + k.tall, 0)), hot: isFocal(x) || kids.some(k => k.hot) }; };
  const all = tops.map(x => node(x, 0)), space = 18, sum = (list: Node[]) => list.reduce((a, n) => a + n.tall + space, 0);
  // The first branches go down on the right side, and the others go up on the left side, so a person reads clockwise. Both sides have almost the same height.
  let half = 1; for (let k = 1; k < all.length; k++) if (Math.abs(2 * sum(all.slice(0, k)) - sum(all)) < Math.abs(2 * sum(all.slice(0, half)) - sum(all)) - 1e-9) half = k;

  const lines: Mark[] = [], marks: Mark[] = [], notes: Drawing['notes'] = [], area = { l: -cw / 2, r: cw / 2, t: -ch / 2, b: ch / 2 };
  for (const [side, list] of [[1, all.slice(0, half)], [-1, all.slice(half).reverse()]] as const) {
    const wide: number[] = [], each = (n: Node) => { wide[n.d] = Math.max(wide[n.d] ?? 0, n.w); n.kids.forEach(each); }; list.forEach(each);
    const at = (d: number) => cw / 2 + COL * (d + 1) + wide.slice(0, d).reduce((a, w) => a + w + 14, 0);
    const draw = (n: Node, top: number): number => {
      let next = top + (n.tall - n.kids.reduce((a, k) => a + k.tall, 0)) / 2; const ys = n.kids.map(k => { const y = draw(k, next); next += k.tall; return y; }), y = ys.length ? (ys[0] + ys.at(-1)!) / 2 : top + n.tall / 2;
      const x = side * at(n.d), focal = isFocal(n.x), box: Box = { x: side > 0 ? x + 6 : x - 6 - n.w, y: y - n.h / 2, w: n.w, h: n.h }; if (focal) notes.push({ line: n.x.line, at: box, side: 'under' });
      marks.push(...block(style, role(n.d), n.text, x + side * 6, box.y, { anchor: side > 0 ? 'start' : 'end', focal }));
      if (ys.length) lines.push(...stems(x + side * (n.w + 11), y, side * at(n.d + 1), 3.6, 2.2, n.kids.map((k, i) => ({ y: ys[i], hot: k.hot }))));
      area.l = Math.min(area.l, box.x - 4); area.r = Math.max(area.r, box.x + box.w + 4); area.t = Math.min(area.t, box.y - 4); area.b = Math.max(area.b, box.y + box.h + 4); return y;
    };
    let y = -(sum(list) - space) / 2; lines.push(...stems(side * (cw / 2 - 14), 0, side * at(0), 9, 3.4, list.map(n => { const end = draw(n, y); y += n.tall + space; return { y: end, hot: n.hot }; })));
  }
  return { marks: [...lines, ...marks, { t: 'box', role: 'hub', box: { x: -cw / 2, y: -ch / 2, w: cw, h: ch }, name: center, align: 'middle' }], area: { x: area.l, y: area.t, w: area.r - area.l, h: area.b - area.t }, legend: [], notes };
}
