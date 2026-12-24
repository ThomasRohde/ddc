import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, wrap, type Style } from '../style.ts';
import { block, isFocal, textMark, items, longest, type Drawing } from './common.ts';

export function steps(m: Model, style: Style): Drawing {
  const list = items(m, 'step'), n = list.length, R = 28, nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), oh = lineHeight(style, 'note');
  const W = snap(Math.max(Math.min(216, Math.floor(1040 / n)), longest(style, 'name', list.map(x => x.args[0])) + 20, longest(style, 'sub', list.map(x => x.args[1])) + 20), 8), names = list.map(x => wrap(style, 'name', x.args[0], W - 20)), high = Math.max(...names.map(t => t.length)) * nh, icons = list.some(x => x.props.icon), num = icons ? Math.ceil(lineHeight(style, 'zone') + 4) : 0, marks: Mark[] = []; let bottom = 0;
  const box = (i: number) => ({ x: i * W + W / 2 - R, y: 0, w: 2 * R, h: 2 * R });
  // The band shows that the steps are one method. The arrows show the order.
  marks.push(...list.slice(1).map((_, i): Mark => ({ t: 'line', role: 'flow', points: [{ x: box(i).x + 2 * R, y: R }, { x: box(i + 1).x, y: R }], arrow: true })));
  list.forEach((x, i) => { const c = i * W + W / 2, focal = isFocal(x), sub = x.args[1] ? wrap(style, 'sub', x.args[1], W - 20) : [], why = x.props.why ? wrap(style, 'note', x.props.why, W - 20) : []; let y = 2 * R + 16 + num;
    marks.push({ t: 'box', role: 'bead', focal, box: box(i), name: [x.props.icon ? '' : String(i + 1)], icon: x.props.icon }, ...(icons ? [textMark('zone', String(i + 1).padStart(2, '0'), c, y - 6, { anchor: 'middle' })] : []), ...block(style, 'name', names[i], c, y, { anchor: 'middle', focal })); y += (n > 4 ? names[i].length * nh : high) + 4;
    marks.push(...block(style, 'sub', sub, c, y, { anchor: 'middle' })); y += sub.length * sh + (sub.length ? 6 : 0); marks.push(...block(style, 'note', why, c, y, { anchor: 'middle', focal: true })); bottom = Math.max(bottom, y + why.length * oh); });
  return { marks, area: { x: 0, y: 0, w: n * W, h: bottom }, legend: [], notes: list.map(x => ({ line: x.line })) };
}
