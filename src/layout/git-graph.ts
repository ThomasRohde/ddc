import type { Item, Model } from '../language/check.ts';
import { snap, type Mark, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, longest, middle, textMark, type Drawing } from './common.ts';

export function gitGraph(m: Model, style: Style): Drawing {
  const commits = items(m, 'commit', 'merge'), branches = [...items(m, 'branch')], start = branches.map(b => b.props.from as string | undefined);
  // Two branches that start at the same commit, or whose lines cross, go to different sides of the first branch. The one with the focus goes up.
  const twin = start.flatMap((s, n) => s && n && start.indexOf(s) < n && commits.find(c => c.id === s)!.props.on === branches[0].id ? [start.indexOf(s), n] : []).slice(0, 2), hot = (n: number) => commits.some(c => isFocal(c) && c.props.on === branches[n].id);
  const span = (n: number) => { const own = commits.flatMap((c, i) => c.props.on === branches[n].id ? [i] : []), ends = commits.flatMap((c, i) => c.kind === 'merge' && c.props.on === branches[0].id && commits.find(k => k.id === c.props.from)?.props.on === branches[n].id ? [i] : []); return [commits.findIndex(c => c.id === start[n]), Math.max(...own, ...ends)]; };
  // Only a branch that starts at the first branch, and has no branch or merge with a different one, can go up.
  const alone = (n: number) => n > 0 && commits.some(c => c.id === start[n] && c.props.on === branches[0].id) && branches.every((_, k) => commits.find(c => c.id === start[k])?.props.on !== branches[n].id) && commits.every(c => c.kind !== 'merge' || [c.props.on, commits.find(k => k.id === c.props.from)?.props.on].every(b => b !== branches[n].id) || [c.props.on, commits.find(k => k.id === c.props.from)?.props.on].includes(branches[0].id));
  if (!twin.length) for (let a = 1; a < branches.length && !twin.length; a++) for (let b = a + 1; b < branches.length && !twin.length; b++) { if (!alone(a) || !alone(b)) continue; const [a1, a2] = span(a), [b1, b2] = span(b); if (a1 < b2 && b1 < a2) twin.push(a, b); }
  if (twin.length) { const n = hot(twin[0]) ? twin[0] : hot(twin[1]) ? twin[1] : commits.filter(c => c.props.on === branches[twin[0]].id).length < commits.filter(c => c.props.on === branches[twin[1]].id).length ? twin[0] : twin[1]; branches.unshift(...branches.splice(n, 1)); }
  const id = new Map(commits.map((c, i) => [c.id!, i])), lane = (c: Item) => branches.findIndex(b => b.id === c.props.on), sh = lineHeight(style, 'pointName'), oh = lineHeight(style, 'note');
  const chip = (t: string) => ({ w: Math.ceil(textWidth(style, 'value', t)) + 14, h: lineHeight(style, 'value') + 6 });
  const PITCH = snap(Math.max(56, Math.min(104, Math.floor(880 / commits.length)), longest(style, 'pointName', commits.map(c => c.args[0])) + 10, longest(style, 'note', commits.map(c => c.props.why)) + 10, ...commits.map(c => c.props.tag ? chip(c.props.tag).w + 10 : 0)), 8), x = (i: number) => i * PITCH;
  const roomy = (i: number) => [i - 1, i + 1].every(k => !commits[k] || lane(commits[k]) !== lane(commits[i]) || !commits[k].args[0] && !commits[k].props.tag);
  const text = commits.map((c, i) => ({ sub: c.args[0] ? wrap(style, 'pointName', c.args[0], PITCH - 10) : [], why: c.props.why ? wrap(style, 'note', c.props.why, roomy(i) ? 132 : PITCH - 10) : [] })), tall = (i: number) => text[i].sub.length * sh + text[i].why.length * oh + (text[i].why.length ? 5 : 0) + (commits[i].props.tag ? chip(commits[i].props.tag).h + 6 : 0);

  // Each line between two branches is vertical at its first commit, or at its last one. It must not go on top of a different branch line.
  const links: { a: number; b: number; at: number; merge: boolean }[] = [];
  for (const b of branches) { const a = id.get(b.props.from), to = commits.findIndex(c => c.props.on === b.id); if (a !== undefined && to >= 0) links.push({ a, b: to, at: a, merge: false }); }
  commits.forEach((c, b) => { if (c.kind !== 'merge') return; const a = id.get(c.props.from)!, own = commits.some((k, i) => i > a && i < b && k.props.on === commits[a].props.on); links.push({ a, b, at: own ? a : b, merge: true }); });
  // The text of a commit is on the side that has no vertical line.
  const busy = (i: number, dir: number) => links.some(l => l.at === i && [l.a, l.b].some(k => { const other = lane(commits[k === l.a ? l.b : l.a]); return k === i && Math.sign(other - lane(commits[i])) === dir; }));
  // The texts of a branch are all on the same side, if they can be.
  const whole = branches.map((_, n) => [1, -1].find(d => (n ? n === branches.length - 1 ? d > 0 : true : d < 0) && commits.every((c, i) => lane(c) !== n || !busy(i, d))));
  const down = commits.map((c, i) => whole[lane(c)] ? whole[lane(c)]! > 0 : busy(i, 1) && !busy(i, -1) ? false : busy(i, -1) || lane(c) > 0 || !busy(i, 1)), needs = (n: number, below: boolean) => Math.max(0, ...commits.map((c, i) => lane(c) === n && down[i] === below ? tall(i) + 10 : 0));
  const y: number[] = []; branches.forEach((_, n) => { y[n] = n ? y[n - 1] + Math.max(80, snap(needs(n - 1, true) + needs(n, false) + 28)) : snap(needs(0, false)); });
  const P = (i: number): Pt => ({ x: x(i), y: y[lane(commits[i])] }), left = -snap(Math.max(...branches.map(b => textWidth(style, 'name', b.args[0]))) + 32), marks: Mark[] = [], notes: Mark[] = [];

  // The branch of the most important commit has a stronger line.
  const fixed = (n: number) => branches[n].props.from !== undefined && commits.some(c => isFocal(c) && lane(c) === n);
  branches.forEach((b, n) => { const own = commits.flatMap((c, i) => c.props.on === b.id ? [i] : []); marks.push({ t: 'line', role: 'grid', points: [{ x: left, y: y[n] + 0 }, { x: x(commits.length - 1) + 16, y: y[n] }] }, textMark('name', b.args[0], left, y[n] - 7)); if (own.length > 1) marks.push({ t: 'line', role: 'branch', focal: fixed(n), points: [P(own[0]), P(own.at(-1)!)] }); });
  for (const l of links) { const a = P(l.a), b = P(l.b), turn = { x: x(l.at), y: l.at === l.a ? b.y : a.y }; marks.push({ t: 'line', role: 'branch', focal: fixed(lane(commits[l.merge ? l.a : l.b])), points: [a, turn, b] }); }
  let right = x(commits.length - 1) + 16;
  commits.forEach((c, i) => { const p = P(i), focal = isFocal(c), blocked = busy(i, down[i] ? 1 : -1); if (c.kind === 'merge') marks.push({ t: 'circle', role: 'ring', at: p, r: 10 }); marks.push({ t: 'circle', role: 'dot', focal, at: p, r: 6 });
    // If there are lines on both sides, the text goes beside the line.
    const cx = p.x + (blocked ? 8 : 0), anchor = blocked ? 'start' as const : 'middle' as const; let t = down[i] ? p.y + 14 : p.y - 14 - tall(i);
    if (c.props.tag) { const k = chip(c.props.tag), box = { x: blocked ? cx : cx - k.w / 2, y: t, ...k }; notes.push({ t: 'box', role: 'chip', focal, box }, textMark('value', c.props.tag, box.x + k.w / 2, middle(style, 'value', t, k.h), { anchor: 'middle', in: { role: 'chip', focal } })); t += k.h + 6; }
    notes.push(...block(style, 'pointName', text[i].sub, cx, t, { anchor }), ...block(style, 'note', text[i].why, cx, t + text[i].sub.length * sh + 5, { anchor, focal: true }));
    right = Math.max(right, cx + Math.max(0, ...text[i].sub.map(s => textWidth(style, 'pointName', s)), ...text[i].why.map(s => textWidth(style, 'note', s))) / (blocked ? 1 : 2)); });
  return { marks: [...marks, ...notes], area: { x: left, y: Math.min(0, y[0] - 16 - lineHeight(style, 'name')), w: right - left, h: y.at(-1)! + Math.max(12, needs(branches.length - 1, true) + 4) - Math.min(0, y[0] - 16 - lineHeight(style, 'name')) }, legend: [], notes: commits.map(c => ({ line: c.line })) };
}
