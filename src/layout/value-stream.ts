// The line below the steps is high while the work waits, and low while somebody works. The program adds the times.
import type { Item, Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { exact, percent, show, sum } from './chart.ts';
import { block, items, longest, middle, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

const FULL = 1120, DROP = 28;
export function valueStream(m: Model, style: Style): Drawing {
  const unit = items(m, 'unit')[0].args[0] as string, steps = items(m, 'step'), waits = items(m, 'wait'), time = (x: Item): number => x.kind === 'step' ? x.props.work : x.args[0], work = sum(steps.map(time)), idle = sum(waits.map(time)), most = Math.max(0, ...waits.map(time)), worst = (x?: Item) => !!x && most > 0 && time(x) === most;
  const flow = steps.map(step => ({ step, wait: m.items[m.items.indexOf(step) - 1]?.kind === 'wait' ? m.items[m.items.indexOf(step) - 1] : undefined }));
  const W = snap(Math.max(112, longest(style, 'name', steps.map(s => s.args[0])) + 24, longest(style, 'sub', steps.map(s => s.args[1])) + 24), 8), G = snap(Math.max(80, longest(style, 'legend', waits.map(w => w.args[1])) + 8, ...waits.map(w => textWidth(style, 'value', show(time(w))) + 16)), 8);
  const per = Math.max(2, Math.floor((FULL + G) / (W + G))), rows = Math.ceil(flow.length / per), size = Math.ceil(flow.length / rows), names = flow.map(f => ({ name: wrap(style, 'name', f.step.args[0], W - 20), sub: f.step.args[1] ? wrap(style, 'sub', f.step.args[1], W - 20) : [] })), causes = flow.map(f => f.wait?.args[1] ? wrap(style, 'legend', f.wait.args[1], G - 6) : []);
  const H = snap(Math.max(64, ...names.map(n => n.name.length * lineHeight(style, 'name') + (n.sub.length ? 5 + n.sub.length * lineHeight(style, 'sub') : 0) + 24))), lg = lineHeight(style, 'legend'), mid = H / 2, low = Math.max(H, mid + 20 + Math.max(...causes.map(c => c.length)) * lg), vh = lineHeight(style, 'value'), high = snap(low + 20 + vh), PITCH = high + DROP + vh + 44;
  const marks: Mark[] = [], under: Mark[] = [], left = rows > 1 ? G : 0; let right = 0;
  for (let r = 0; r < rows; r++) {
    const list = flow.slice(r * size, (r + 1) * size), y = r * PITCH, line: [number, number][] = []; let x = r ? 0 : left;
    list.forEach((f, i) => { const k = r * size + i;
      if (k) { const c = x + G / 2, focal = worst(f.wait), t = f.wait ? time(f.wait) : 0; under.push(path('flow', [[x, y + mid], [x + G, y + mid]], { arrow: true, focal }));
        if (t) marks.push({ t: 'area', role: 'component', focal, path: [['M', c - 3, y + mid - 17], ['L', c + 13, y + mid + 11], ['L', c - 19, y + mid + 11], ['Z']] }, textMark('label', word(style, 'W'), c - 3, y + mid + 7, { anchor: 'middle', focal })); marks.push(...block(style, 'legend', causes[k], c, y + mid + 18, { anchor: 'middle', focal }));
        if (f.wait) { line.push([x, y + high], [x + G, y + high]); marks.push(textMark('value', show(t), c, y + high - 7, { anchor: 'middle', focal })); } else line.push([x, y + high + DROP], [x + G, y + high + DROP]); x += G; }
      marks.push({ t: 'box', role: 'service', box: { x, y, w: W, h: H }, ...names[k] }, textMark('value', show(time(f.step)), x + W / 2, Math.round(y + high + DROP + vh + 2), { anchor: 'middle' })); line.push([x, y + high + DROP], [x + W, y + high + DROP]); x += W; });
    under.push(path('strong', line)); right = Math.max(right, x);
  }
  const y = snap((rows - 1) * PITCH + high + DROP + vh + 28), amount = (v: number) => `${show(v)} ${unit}`, say = [[word(style, 'Total time'), amount(exact(work + idle))], [word(style, 'Work'), amount(work)], [word(style, 'Waiting'), amount(idle)], [word(style, 'Share of work'), percent(work, work + idle)]], cw = Math.max((right - 0) / 4, ...say.map(([a, b]) => Math.max(textWidth(style, 'zone', a), textWidth(style, 'heading', b)) + 24)), zh = lineHeight(style, 'zone');
  under.push(path('rule', [[0, y - 8], [Math.max(right, 4 * cw), y - 8]])); say.forEach(([a, b], i) => marks.push(textMark('zone', a, i * cw, Math.round(y + 4 + zh * 0.8)), textMark('heading', b, i * cw, middle(style, 'heading', y + 8 + zh, lineHeight(style, 'heading')))));
  const legend: LegendEntry[] = []; if (waits.some(w => time(w) > 0)) legend.push({ draw: (x, y) => [{ t: 'area', role: 'component', path: [['M', x, y - 10], ['L', x + 11, y + 9], ['L', x - 11, y + 9], ['Z']] }, textMark('label', word(style, 'W'), x, y + 7, { anchor: 'middle' })], text: word(style, 'Waiting') }, { line: 'flow', focal: true, text: word(style, 'Longest wait') }); legend.push({ line: 'strong', bare: true, text: word(style, 'Time in {unit}, not to scale. High: waiting. Low: work', unit) });
  return { marks: [...under, ...marks], area: { x: 0, y: 0, w: Math.max(right, 4 * cw), h: y + 12 + zh + lineHeight(style, 'heading') }, legend };
}
