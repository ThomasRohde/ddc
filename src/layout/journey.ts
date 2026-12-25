import type { Model } from '../language/check.ts';
import { snap, type Mark, type Path, type TextRole } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, heads, items, longest, middle, textMark, type Drawing } from './common.ts';
import { word, type Word } from '../words.ts';

const FEELINGS = ['high', 'good', 'neutral', 'poor', 'low'], NAMES = ['Happy', 'Neutral', 'Unhappy'] as const, STEP = 72, GAP = 16;
const ROWS = [{ kind: 'action', title: 'Does', role: 'body' }, { kind: 'touchpoint', title: 'Uses', role: 'sub' }, { kind: 'note', title: 'Notes', role: 'sub' }] as const satisfies { kind: string; title: Word; role: TextRole }[];

export function journey(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), persona: string = items(m, 'persona')[0].args[0], words = (kind: string) => items(m, kind).map(x => x.args[0] as string);
  const W = snap(Math.max(Math.min(200, Math.floor(1000 / stages.length) - GAP), longest(style, 'name', stages.map(s => s.args[0])), longest(style, 'body', [...words('action'), ...words('need'), ...words('pain')]) + 24, longest(style, 'sub', [...words('touchpoint'), ...words('note')]), ...stages.map(s => s.props.mood ? textWidth(style, 'pointName', s.props.mood) - 8 : 0)), 8), PITCH = W + GAP;
  const left = -snap(Math.max(...[...NAMES, 'Problem' as const].map(t => textWidth(style, 'zone', word(style, t)))) + 28), x = (i: number) => i * PITCH, right = x(stages.length) - GAP, mid = (i: number) => x(i) + W / 2;
  const marks: Mark[] = [...block(style, 'zone', [word(style, 'Person')], left, 0), ...block(style, 'name', [persona], 0, 0 - (lineHeight(style, 'name') - lineHeight(style, 'zone')) * 0.8)];
  const head = heads(style, stages.map(s => s.args[0]), x, W, 36); marks.push(...head.marks); const mood = stages.some(s => s.props.mood), top = snap(36 + head.h + (mood ? 40 : 28)), at = (i: number) => top + FEELINGS.indexOf(stages[i].props.feeling) * STEP / 2;
  NAMES.forEach((t, i) => marks.push({ t: 'line', role: 'grid', points: [{ x: 0, y: top + i * STEP }, { x: right, y: top + i * STEP }] }, textMark('zone', word(style, t), left, middle(style, 'zone', top + i * STEP, 0))));

  // The curve is horizontal at each stage. The part that goes down to a problem has the accent colour.
  const bad = stages.map((s, i) => s.children.some(c => c.kind === 'pain') || !items(m, 'pain').length && ['low', 'poor'].includes(s.props.feeling) && at(i) === Math.max(...stages.map((_, k) => at(k))) && stages.findIndex(q => q.props.feeling === s.props.feeling) === i);
  const part = (i: number): Path => { const a = mid(i - 1), b = mid(i), c = (a + b) / 2; return [['M', a, at(i - 1)], ['C', c, at(i - 1), c, at(i), b, at(i)]]; };
  for (const focal of [false, true]) stages.forEach((_, i) => { if (i && bad[i] === focal) marks.push({ t: 'area', role: 'curve', focal, path: part(i) }); });
  stages.forEach((_, i) => marks.push({ t: 'circle', role: 'dot', focal: bad[i], at: { x: mid(i), y: at(i) }, r: 5 }));

  // The mood is above its point, and below the lowest points. On a slope it is at the side where the curve is not.
  stages.forEach((s, i) => { if (!s.props.mood) return; const before = i ? at(i - 1) - at(i) : 0, after = i < stages.length - 1 ? at(i + 1) - at(i) : 0, low = before <= 0 && after <= 0 && before + after < 0, side = low ? 0 : before < 0 && after > 0 ? 1 : before > 0 && after < 0 ? -1 : 0;
    marks.push(textMark('pointName', s.props.mood, mid(i) + side * -8, at(i) + (low ? 14 + style.text.pointName.size : -13), { anchor: side ? side > 0 ? 'start' : 'end' : 'middle', focal: bad[i] })); });

  let y = top + 2 * STEP + (mood ? 36 : 24);
  const row = (title: string, h: number, draw: (y: number) => void) => { marks.push({ t: 'line', role: 'rule', points: [{ x: left, y }, { x: right, y }] }, ...block(style, 'zone', [title], left, y + 14)); draw(y + 12); y += snap(h + 24); };
  // If only a few stages have a `touchpoint`, it is below the action, because a row with one text has no use.
  const few = items(m, 'action').length > 0 && stages.filter(s => s.children.some(c => c.kind === 'touchpoint')).length * 2 < stages.length;
  for (const r of ROWS) { if (few && r.kind === 'touchpoint') continue;
    if (few && r.kind === 'action') { const cells = stages.map(s => [...s.children.filter(c => c.kind === 'action').map(c => ['body', wrap(style, 'body', c.args[0], W)] as const), ...s.children.filter(c => c.kind === 'touchpoint').map(c => ['sub', wrap(style, 'sub', c.args[0], W)] as const)]), high = (c: typeof cells[0]) => c.reduce((a, [q, l]) => a + l.length * lineHeight(style, q) + 2, -2);
      row(word(style, r.title), Math.max(...cells.map(high)), top => cells.forEach((c, i) => { let yy = top; for (const [q, l] of c) { marks.push(...block(style, q, l, mid(i), yy, { anchor: 'middle' })); yy += l.length * lineHeight(style, q) + 2; } })); continue; }
    const lines = stages.map(s => s.children.filter(c => c.kind === r.kind).flatMap(c => wrap(style, r.role, c.args[0], W))), most = Math.max(...lines.map(l => l.length)); if (most) row(word(style, r.title), most * lineHeight(style, r.role), top => lines.forEach((l, i) => marks.push(...block(style, r.role, l, mid(i), top, { anchor: 'middle' })))); }
  const pains = stages.map(s => s.children.filter(c => c.kind === 'pain').map(c => wrap(style, 'body', c.args[0], W - 16))), lh = lineHeight(style, 'body'), tall = (p: string[]) => snap(p.length * lh + 16), height = (list: string[][]) => list.reduce((a, p) => a + tall(p) + 8, -8);
  if (items(m, 'pain').length) row(word(style, 'Problem'), Math.max(...pains.map(height)), top => pains.forEach((list, i) => { let yy = top; for (const p of list) { marks.push({ t: 'box', role: 'problem', box: { x: x(i), y: yy, w: W, h: tall(p) } }, ...block(style, 'body', p, mid(i), yy + (tall(p) - p.length * lh) / 2, { anchor: 'middle' })); yy += tall(p) + 8; } }));
  const needs = stages.map(s => s.children.filter(c => c.kind === 'need').flatMap(c => wrap(style, 'body', c.args[0], W)));
  if (items(m, 'need').length) row(word(style, 'Need'), Math.max(...needs.map(l => l.length)) * lh, top => needs.forEach((l, i) => marks.push(...block(style, 'body', l, mid(i), top, { anchor: 'middle' }))));
  return { marks, area: { x: left, y: 0, w: right - left, h: y - 8 }, legend: [] };
}
