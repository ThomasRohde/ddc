import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { textWidth, type Style } from '../style.ts';
import { block, column, detail, fit, heads, isFocal, items, middle, tallest, whyLine, type Drawing } from './common.ts';
import { word } from '../words.ts';

const ROWS = [{ kind: 'command', text: 'Command', role: 'write' }, { kind: 'event', text: 'Event', role: 'step' }, { kind: 'view', text: 'View', role: 'leaf' }] as const, GAP = 24, SPACE = 40;

export function eventModeling(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), used = ROWS.filter(r => items(m, r.kind).length), all = items(m, 'command', 'event', 'view'), full = all.map(c => ({ args: [c.args[0], detail(c)] })), marks: Mark[] = [];
  const W = column(style, [...full, ...stages], Math.min(216, Math.floor((960 - GAP * (stages.length - 1)) / stages.length))), H = tallest(style, W, 56, full), x = (i: number) => i * (W + GAP), right = x(stages.length) - GAP;
  const head = heads(style, stages.map(s => s.args[0]), x, W), left = -snap(Math.max(...used.map(r => textWidth(style, 'zone', word(style, r.text)))) + 40), top = snap(head.h + 24), y = (k: number) => top + k * (H + SPACE); marks.push(...head.marks);
  used.forEach((r, k) => marks.push({ t: 'box', role: 'phase', box: { x: left, y: y(k) - 12, w: right - left + 12, h: H + 24 } }, ...block(style, 'zone', [word(style, r.text)], left + 12, middle(style, 'zone', y(k), H) - 0.8 * style.text.zone.size * 1.25)));
  const words = (c: Item) => { const { name, sub, parts } = fit(style, c.args[0], detail(c), W); return { name, sub, parts, why: whyLine(c, { parts }) }; };
  // In each stage, a command makes an event, and an event changes a view.
  const at = (s: Item, i: number) => used.flatMap((r, k) => s.children.filter(c => c.kind === r.kind).map(c => ({ c, r, box: { x: x(i), y: y(k), w: W, h: H } })));
  stages.forEach((s, i) => { const list = at(s, i); list.slice(1).forEach((b, k) => marks.push({ t: 'line', role: 'flow', arrow: true, points: [{ x: x(i) + W / 2, y: list[k].box.y + H }, { x: x(i) + W / 2, y: b.box.y }] }));
    for (const { c, r, box } of list) marks.push({ t: 'box', role: r.role, focal: isFocal(c), box, ...words(c) }); });
  return { marks, area: { x: left, y: 0, w: right - left + 12, h: y(used.length - 1) + H + 12 }, legend: [], notes: all.map(c => ({ line: c.line })) };
}
