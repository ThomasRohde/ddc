// `pyramid`, `funnel` and `layers`: parts on top of each other.
import type { Model } from '../language/check.ts';
import { near, snap, type Mark, type Path } from '../scene.ts';
import { boxLook, lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, middle, textMark, upAxis, type Drawing } from './common.ts';
import { number } from './waterfall.ts';
import { show } from './chart.ts';
import { word } from '../words.ts';

export function pyramid(m: Model, style: Style): Drawing {
  const layers = items(m, 'layer'), axis = items(m, 'axis')[0], nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), GAP = 6, TOP = 120, H = 68, n = layers.length;
  const y = (i: number) => i ? TOP + (i - 1) * H + i * GAP : 0, h = (i: number) => i ? H : TOP, bottom = y(n - 1) + h(n - 1), BASE = 8 * near(bottom * 1.5 / 8), half = (v: number) => v / bottom * BASE / 2;
  const marks: Mark[] = [], width = (i: number) => Math.max(textWidth(style, 'name', layers[i].args[0]), layers[i].args[1] ? textWidth(style, 'sub', layers[i].args[1]) : 0), high = (i: number) => nh + (layers[i].args[1] ? 3 + sh : 0);
  const from = (i: number) => i ? y(i) + (H - high(i)) / 2 : TOP - high(0) - 10;
  // All the names are in the pyramid, or all of them are on its right. A mixture is difficult to read.
  const inside = layers.every((_, i) => width(i) + 16 <= 2 * half(from(i) + 4)), side = half(bottom) + 40;
  layers.forEach((l, i) => { const a = half(y(i)), b = half(y(i) + h(i)), focal = isFocal(l), path: Path = [...(i ? [['M', -a, y(i)], ['L', a, y(i)]] : [['M', 0, 0]]), ['L', b, y(i) + h(i)], ['L', -b, y(i) + h(i)], ['Z']] as Path;
    marks.push({ t: 'area', role: 'slab', focal, path }); const mid = y(i) + h(i) * (i ? 0.5 : 0.62), top = inside ? from(i) : mid - high(i) / 2, x = inside ? 0 : side, anchor = inside ? 'middle' as const : 'start' as const;
    if (!inside) marks.push({ t: 'line', role: 'rule', points: [{ x: Math.ceil(half(mid)) + 8, y: near(mid) }, { x: side - 12, y: near(mid) }] });
    marks.push(...block(style, 'name', [l.args[0]], x, top, { anchor }), ...(l.args[1] ? block(style, 'sub', [l.args[1]], x, top + nh + 3, { anchor }) : [])); });
  const right = inside ? BASE / 2 : side + Math.max(...layers.map((_, i) => width(i))); let left = -BASE / 2;
  if (axis) { const w = textWidth(style, 'zone', axis.args[0]), x = -BASE / 2 - 24; marks.push(...upAxis(style, axis.args[0], x, 28, bottom)); left = Math.min(x - 8, x - w / 2); }
  return { marks, area: { x: left, y: 0, w: right - left, h: bottom }, legend: [], notes: layers.map((l, i) => ({ line: l.line, at: { x: -half(y(i) + h(i)), y: y(i), w: 2 * half(y(i) + h(i)), h: h(i) } })) };
}

export function funnel(m: Model, style: Style): Drawing {
  const stages = items(m, 'stage'), unit: string = items(m, 'unit')[0].args[0], max = Math.max(...stages.map(s => s.args[1]), 1e-9), W = 480, H = 48, GAP = 36, y = (i: number) => i * (H + GAP);
  const names = stages.map(s => wrap(style, 'name', s.args[0], 200)), nh = lineHeight(style, 'name'), left = snap(Math.max(...names.flat().map(t => textWidth(style, 'name', t)))) + 24, w = (i: number) => Math.max(2, stages[i].args[1] / max * W), c = left + W / 2;
  const marks: Mark[] = [], X = left + W + 24, percent = (v: number) => `${v > 0 && v < 0.01 ? '<1' : Math.round(v * 100)}%`, bottom = y(stages.length - 1) + H; let right = X;
  stages.forEach((s, i) => { if (!i) return; const a = w(i - 1) / 2, b = w(i) / 2, from = stages[i - 1].args[1]; marks.push({ t: 'area', role: 'bridge', focal: isFocal(s), path: [['M', c - a, y(i) - GAP], ['L', c + a, y(i) - GAP], ['L', c + b, y(i)], ['L', c - b, y(i)], ['Z']] });
    const lost = from ? word(style, '{percent} continue', percent(s.args[1] / from)) : ''; if (lost) { marks.push(...block(style, 'sub', [lost], X, y(i) - GAP / 2 - lineHeight(style, 'sub') / 2, { focal: isFocal(s) })); right = Math.max(right, X + textWidth(style, 'sub', lost)); } });
  stages.forEach((s, i) => { const value = `${number(s.args[1])} ${unit}`, focal = isFocal(s); right = Math.max(right, X + textWidth(style, 'value', value));
    marks.push({ t: 'area', role: 'slab', focal, path: [['M', c - w(i) / 2, y(i)], ['L', c + w(i) / 2, y(i)], ['L', c + w(i) / 2, y(i) + H], ['L', c - w(i) / 2, y(i) + H], ['Z']] },
      ...block(style, 'name', names[i], 0, y(i) + (H - names[i].length * nh) / 2, { focal }), textMark('value', value, X, middle(style, 'value', y(i), H), { focal })); });
  return { marks, area: { x: 0, y: 0, w: right, h: bottom }, legend: [], notes: stages.map((s, i) => ({ line: s.line, at: { x: c - w(i) / 2, y: y(i), w: w(i), h: H } })) };
}

/** Layers with a thickness: the heights are to scale. The names are on the left, and the sizes and texts are on the right, because a thin layer has no space for them. */
function thickness(m: Model, style: Style): Drawing {
  const list = items(m, 'layer'), axis = items(m, 'axis')[0], unit: string = items(m, 'unit')[0]?.args[0] ?? '', all = list.reduce((a, l) => a + (l.props.size ?? 0), 0), k = Math.min(440, 90 * list.length) / all, W = 280, G = 20, nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), nl = lineHeight(style, 'note');
  const h = list.map(l => 'size' in l.props ? Math.max(1.5, Math.round(l.props.size * k * 2) / 2) : 14), y = h.map((_, i) => h.slice(0, i).reduce((a, v) => a + v, 0)), bottom = y.at(-1)! + h.at(-1)!, marks: Mark[] = [];
  const names = list.map(l => wrap(style, 'name', l.args[0], 200)), value = list.map(l => [l.props.size === undefined ? '' : `${show(l.props.size)}${unit ? ` ${unit}` : ''}`, l.props.tag].filter(Boolean).join(' \u00b7 ')), text = list.map(l => l.args[1] ? wrap(style, 'sub', l.args[1], 250) : []), why = list.map(l => l.props.why ? wrap(style, 'note', l.props.why, 250) : []), vw = Math.max(...value.map(t => textWidth(style, 'value', t)));
  const high = list.map((_, i) => Math.max(names[i].length * nh, text[i].length * sh + why[i].length * nl, lineHeight(style, 'value'))), mid = y.map((v, i) => v + h[i] / 2);
  // The texts stay near their layers. Thin lines go from a text to its layer.
  const at = [...mid]; for (let pass = 0; pass < 200; pass++) for (let i = 1; i < at.length; i++) { const need = (high[i] + high[i - 1]) / 2 + 9 - (at[i] - at[i - 1]); if (need > 0.01) { at[i] += need / 2; at[i - 1] -= need / 2; } }
  const wide = Math.max(...names.flat().map(t => textWidth(style, 'name', t))), tw = Math.max(0, ...text.flat().map(t => textWidth(style, 'sub', t)), ...why.flat().map(t => textWidth(style, 'note', t))), RUN = 36, line = (i: number, x1: number, x2: number, turn: number): Mark => { const a = Math.round(mid[i] * 2) / 2, b = Math.round(at[i] * 2) / 2; return { t: 'line', role: 'whisker', points: Math.abs(a - b) < 1 ? [{ x: x1, y: a }, { x: x2, y: a }] : [{ x: x1, y: a }, { x: turn, y: a }, { x: turn, y: b }, { x: x2, y: b }] }; };
  [...list.keys()].sort((a, b) => +isFocal(list[a]) - +isFocal(list[b])).forEach(i => { const l = list[i], focal = isFocal(l), tone = 1 - (i % 4) / 3;
    marks.push({ t: 'group', data: { role: 'layer', name: l.args[0] }, marks: [{ t: 'box', role: 'column', focal, level: tone, box: { x: 0, y: y[i], w: W, h: h[i] }, data: 'size' in l.props ? { size: String(l.props.size) } : undefined }, line(i, -3, -RUN + 8, -RUN / 2), line(i, W + 3, W + RUN - 8, W + RUN / 2),
      ...block(style, 'name', names[i], -RUN, at[i] - names[i].length * nh / 2, { anchor: 'end', focal }), textMark('value', value[i], W + RUN, middle(style, 'value', at[i] - 10, 20), { focal }),
      ...block(style, 'sub', text[i], W + RUN + vw + G, at[i] - (text[i].length * sh + why[i].length * nl) / 2), ...block(style, 'note', why[i], W + RUN + vw + G, at[i] - (text[i].length * sh + why[i].length * nl) / 2 + text[i].length * sh, { focal: true })] }); });
  const top = Math.min(0, ...at.map((v, i) => v - high[i] / 2)), end = Math.max(bottom, ...at.map((v, i) => v + high[i] / 2)); let left = -RUN - wide, head = top; if (axis) { const w = textWidth(style, 'zone', axis.args[0]), x = left - Math.max(28, w / 2 + 12); marks.push(...upAxis(style, axis.args[0], x, 0, bottom)); left = x - w / 2; head = Math.min(top, -10 - Math.ceil(style.text.zone.size)); }
  const loose = list.filter(l => !('size' in l.props)).map(l => l.args[0]);
  return { marks, area: { x: left, y: head, w: W + RUN + vw + (tw ? G + tw : 0) - left, h: end - head }, legend: [{ plain: true, text: loose.length ? word(style, 'The heights are to scale, but not {names}.', loose.join(', ')) : word(style, 'The heights are to scale.') }], legendTitle: word(style, 'Scale'), notes: list.map(l => ({ line: l.line })) };
}

export function layers(m: Model, style: Style): Drawing {
  if (items(m, 'layer').some(l => 'size' in l.props)) return thickness(m, style);
  const list = items(m, 'layer'), axis = items(m, 'axis')[0], tags = list.some(l => l.props.tag), tag = tags ? Math.max(...list.map(l => l.props.tag ? textWidth(style, 'sub', l.props.tag) : 0)) + 28 : 0, PAD = 20;
  const names = Math.max(...list.map(l => textWidth(style, 'name', l.args[0]))), notes = list.map(l => l.args[1] ? wrap(style, 'sub', l.args[1], 320) : []), note = Math.max(0, ...notes.flat().map(t => textWidth(style, 'sub', t)));
  const W = snap(Math.max(640, 2 * PAD + tag + names + 48 + note)), sh = lineHeight(style, 'sub'), H = Math.max(64, snap(Math.max(...notes.map(n => n.length)) * sh + 24)), look = boxLook(style, 'step'), GAP = [look.fill, 'none'].includes(look.stroke) ? 3 : 0, y = (i: number) => i * (H + GAP), marks: Mark[] = [];         // the layers are one stack: they touch, if they have an outline
  [...list.keys()].sort((a, b) => +isFocal(list[a]) - +isFocal(list[b])).forEach(i => { const l = list[i], focal = isFocal(l), it = { role: 'step' as const, focal }, my = middle(style, 'name', y(i), H);
    marks.push({ t: 'group', data: { role: 'layer', name: l.args[0] }, marks: [{ t: 'box', role: 'step', focal, box: { x: 0, y: y(i), w: W, h: H } }, ...(l.props.tag ? [textMark('sub', l.props.tag, PAD, middle(style, 'sub', y(i), H), { in: it })] : []), textMark('name', l.args[0], PAD + tag, my, { in: it }), ...block(style, 'sub', notes[i], W - PAD, y(i) + (H - notes[i].length * sh) / 2, { anchor: 'end', in: it })] }); });
  let left = 0, top = 0; if (axis) { const w = textWidth(style, 'zone', axis.args[0]), x = -Math.max(28, w / 2 + 12 > 60 ? 28 : w / 2 + 12); marks.push(...upAxis(style, axis.args[0], x, 0, y(list.length - 1) + H)); left = Math.min(x - w / 2, x - 8); top = -10 - Math.ceil(style.text.zone.size); }
  return { marks, area: { x: left, y: top, w: W - left, h: y(list.length - 1) + H - top }, legend: [] };
}
