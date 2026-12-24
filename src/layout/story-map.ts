import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { textWidth, wrap, lineHeight, type Style } from '../style.ts';
import { block, column, fit, items, tallest, type Drawing, type LegendEntry } from './common.ts';

const GAP = 24, PAD = 14;
export function storyMap(m: Model, style: Style): Drawing {
  const activities = items(m, 'activity'), steps = items(m, 'step'), stories = items(m, 'story'), releases = items(m, 'release');
  const W = column(style, [...activities, ...steps, ...stories], Math.min(216, Math.floor(1000 / activities.length / 8) * 8 - GAP)), x = (i: number) => i * (W + GAP), right = x(activities.length) - GAP + PAD;
  const labels = releases.map(r => wrap(style, 'lane', r.args[0], 120)), left = -snap(Math.max(...labels.flat().map(t => textWidth(style, 'lane', t))) + 32) - PAD, marks: Mark[] = [];
  const top = tallest(style, W, 52, activities), low = tallest(style, W, 36, steps), high = tallest(style, W, 52, stories); let y = top + 12;
  activities.forEach((a, i) => { const t = fit(style, a.args[0], null, W); marks.push({ t: 'box', role: 'heading', box: { x: x(i), y: 0, w: W, h: top }, name: t.name });
    a.children.filter(c => c.kind === 'step').forEach((s, j) => marks.push({ t: 'box', role: 'leaf', box: { x: x(i), y: y + j * (low + 8), w: W, h: low }, name: fit(style, s.args[0], null, W).name })); });
  y += Math.max(0, ...activities.map(a => a.children.filter(c => c.kind === 'step').length)) * (low + 8) + 12;
  releases.forEach((r, k) => {
    const lists = activities.map(a => a.children.filter(c => c.kind === 'story' && c.props.in === r.id)), n = Math.max(1, ...lists.map(l => l.length)), h = n * (high + 8) - 8 + 2 * PAD, lh = lineHeight(style, 'lane');
    marks.push({ t: 'box', role: 'phase', box: { x: left, y, w: right - left, h } }, ...block(style, 'lane', labels[k], left + 14, y + (h - labels[k].length * lh) / 2));
    lists.forEach((l, i) => l.forEach((s, j) => { const t = fit(style, s.args[0], s.args[1], W); marks.push({ t: 'box', role: s.flags.has('risk') ? 'problem' : 'step', box: { x: x(i), y: y + PAD + j * (high + 8), w: W, h: high }, name: t.name, sub: t.sub, align: 'start' }); }));
    y += h; if (k === 0 && releases.length > 1) { marks.push({ t: 'line', role: 'limit', focal: true, points: [{ x: left, y: y + 14 }, { x: right, y: y + 14 }] }); y += 28; } else y += 12;
  });
  const legend: LegendEntry[] = stories.some(s => s.flags.has('risk')) ? [{ box: 'problem', text: 'Highest risk' }] : [];
  // The line needs no text beside it, because a text there is as near to the next release as to this one.
  if (releases.length > 1) legend.push({ line: 'limit', focal: true, bare: true, text: `The first release ends here: "${releases[0].args[0]}" is above` });
  return { marks, area: { x: left, y: 0, w: right - left, h: y - 12 }, legend };
}
