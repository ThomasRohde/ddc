// A question and its smaller questions. The smallest questions have the way to find the answer beside them.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, centred, isFocal, items, middle, path, textMark, widest, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

export type Answer = 'yes' | 'no' | 'open';
/** A question is "yes" if one of its smaller questions is "yes", and "no" if all of them are "no". */
export const answer = (x: Item): Answer => { if (!x.children.length) return x.flags.has('yes') ? 'yes' : x.flags.has('no') ? 'no' : 'open'; const all = x.children.map(answer); return all.includes('yes') ? 'yes' : all.every(a => a === 'no') ? 'no' : 'open'; };
const GAP = 12, PAD = 12;
export function issueTree(m: Model, style: Style): Drawing {
  const all = items(m, 'issue'), root = all[0], ends = all.filter(x => !x.children.length), deep = Math.max(...all.map(x => x.depth)), GX = deep > 2 ? 32 : 44, BW = deep > 2 ? 176 : 196, some = ends.some(x => answer(x) !== 'open'), say = { yes: word(style, 'Yes'), no: word(style, 'No'), open: word(style, 'Open') }, role = { yes: 'full', no: 'read', open: 'none' } as const, tag = some ? Math.ceil(Math.max(...Object.values(say).map(t => textWidth(style, 'legend', t)))) + 12 : 0, th = Math.ceil(lineHeight(style, 'legend')) + 4;
  const name = new Map(all.map(x => [x, wrap(style, 'category', x.args[0], BW - 2 * PAD - (tag && x.parent ? tag + 6 : 0))])), how = new Map(ends.map(x => [x, { way: x.args[1] ? wrap(style, 'body', x.args[1], 232) : [], who: x.props.owner ? wrap(style, 'sub', x.props.owner, 232) : [] }])), bh = lineHeight(style, 'body'), sh = lineHeight(style, 'sub'), hh = (x: Item) => { const h = how.get(x); return h ? h.way.length * bh + h.who.length * sh : 0; };
  const H = snap(Math.max(44, ...all.map(x => name.get(x)!.length * lineHeight(style, 'category') + 18), ...ends.map(x => hh(x) + 8))), y = new Map<Item, number>(); let next = 0;
  const put = (x: Item): number => { let v = next; if (x.children.length) { const k = x.children.map(put); v = (k[0] + k.at(-1)!) / 2; } else next += H + GAP; y.set(x, v); return v; }; put(root);
  const X = (d: number) => d * (BW + GX), AX = X(deep) + BW + 28, marks: Mark[] = [], under: Mark[] = [], notes: Drawing['notes'] = [], has = ends.some(x => hh(x)), AW = has ? Math.max(textWidth(style, 'zone', word(style, 'How to find out')), ...ends.flatMap(x => [widest(style, 'body', how.get(x)!.way), widest(style, 'sub', how.get(x)!.who)])) : 0;
  for (const x of all) { const px = X(x.depth), py = y.get(x)!, cy = Math.round(py + H / 2), focal = isFocal(x), box = { x: px, y: py, w: BW, h: H }, on = x.parent ? 'tag' as const : 'step' as const, a = answer(x); marks.push({ t: 'box', role: on, focal, box, data: { issue: x.args[0], ...(x.parent ? { answer: a } : {}) } }, ...centred(style, 'category', name.get(x)!, px + PAD, cy, { in: { role: on, focal } })); if (focal) notes.push({ line: x.line, at: box });
    // The first question has no simple answer: the reader sees it in the questions below.
    if (tag && x.parent) { const b = { x: px + BW - PAD + 4 - tag, y: cy - th / 2, w: tag, h: th }; marks.push({ t: 'box', role: role[a], box: b }, textMark('legend', say[a], b.x + tag / 2, middle(style, 'legend', b.y, th), { anchor: 'middle', in: { role: role[a] } })); }
    if (x.children.length) { const mx = px + BW + GX / 2; for (const c of x.children) { const t = Math.round(y.get(c)! + H / 2); under.push(path('branch', Math.abs(t - cy) < 1 ? [[px + BW, cy], [X(c.depth), cy]] : [[px + BW, cy], [mx, cy], [mx, t], [X(c.depth), t]])); } continue; }
    const h = how.get(x)!, top = cy - hh(x) / 2; if (!hh(x)) continue; marks.push(...block(style, 'body', h.way, AX, top), ...block(style, 'sub', h.who, AX, top + h.way.length * bh)); if (px + BW < AX - 40) under.push(path('trace', [[px + BW + 6, cy], [AX - 10, cy]])); }
  // A thin line between the rows of the right column shows which text belongs to which question.
  if (has) { ends.slice(1).forEach(x => under.push(path('rule', [[AX, y.get(x)! - GAP / 2], [AX + AW, y.get(x)! - GAP / 2]]))); marks.push(textMark('zone', word(style, 'How to find out'), AX, -12)); }
  const head = has ? Math.ceil(lineHeight(style, 'zone')) + 12 : 0, done = ends.filter(x => answer(x) !== 'open').length, legend: LegendEntry[] = some ? [{ plain: true, text: word(style, '{part} of {whole} questions have an answer', done, ends.length) }] : []; if (all.some(isFocal)) legend.push({ box: 'tag', focal: true, text: word(style, 'Most important') });
  return { marks: [...under, ...marks], area: { x: 0, y: -head, w: has ? AX + Math.ceil(AW) : X(deep) + BW, h: head + next - GAP }, legend, notes };
}
