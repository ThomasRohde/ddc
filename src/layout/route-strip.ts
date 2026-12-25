import type { Item, Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { lineHeight, textWidth, type Style } from '../style.ts';
import { block, isFocal, items, type Drawing, type LegendEntry } from './common.ts';
import { flags, pieces, scale, slashes, why, type Flag } from './strip.ts';
import { symbol } from './symbol.ts';
import { number } from './waterfall.ts';
import { word, type Word } from '../words.ts';

const W = 920, H = 24, SITES: Record<string, string> = { terminal: 'square', station: 'circle', junction: 'diamond', enclosure: 'hexagon', chamber: 'wide', support: 'up' };
const capital = (s: string) => (s[0].toUpperCase() + s.slice(1)) as Word;

export function routeStrip(m: Model, style: Style): Drawing {
  const sites = items(m, 'site'), drops = items(m, 'drop'), spans = items(m, 'span'), breaks = items(m, 'break').sort((a, b) => a.args[0] < b.args[0] ? -1 : 1), unit: string = items(m, 'unit')[0].args[0], far = (v: number) => `${v < 0 ? '\u2212' : ''}${number(v)} ${unit}`;
  const all = [...sites, ...drops].map(x => x.props.at as number), s = scale(Math.min(...all), Math.max(...all), breaks.map(b => [b.args[0], b.props.to]), W), marks: Mark[] = [], mid = H / 2;
  const at = (x: Item) => ({ role: 'sub' as const, text: [far(x.props.at), x.props.basis && word(style, x.props.basis)].filter(Boolean).join(', ') });

  const list: Flag[] = [...sites.map(x => ({ x: s.X(x.props.at), focal: isFocal(x), lines: [{ role: 'name' as const, text: x.args[0], focal: isFocal(x) }, at(x), ...why(x)] })),
    ...drops.map(x => ({ x: s.X(x.props.at), lines: [{ role: 'body' as const, text: x.args[0] }, at(x)] })),
    ...breaks.map((b, i) => ({ x: (s.gaps[i].from + s.gaps[i].to) / 2, foot: -6, lines: [{ role: 'sub' as const, text: word(style, '{distance} not shown', far(b.props.to - b.args[0])) }] }))];
  const f = flags(style, list, 0, true); marks.push(...f.marks);

  // The band. A thin line shows a part with no span.
  const covered = spans.map(x => ({ from: s.X(x.args[0]) - 11, to: s.X(x.props.to) + 11 })); marks.push(...pieces(0, W, [...covered, ...s.gaps]).map(([a, b]): Mark => ({ t: 'line', role: 'axis', points: [{ x: a, y: mid }, { x: b, y: mid }] })));
  spans.forEach(x => { for (const [a, b] of pieces(s.X(x.args[0]), s.X(x.props.to), s.gaps)) marks.push({ t: 'box', role: 'track', box: { x: a, y: 0, w: b - a, h: H } }); }); marks.push(...slashes(s.gaps, mid, H / 2 + 6));
  marks.push(...drops.map((x): Mark => ({ t: 'circle', role: 'dot', at: { x: s.X(x.props.at), y: 0 }, r: 4 })), ...sites.map(x => symbol(SITES[x.props.as], s.X(x.props.at), mid, 9, { role: 'dot', focal: isFocal(x) })));

  // The text of a span is below it. If it is wider than the span, it goes on a pole.
  const nh = lineHeight(style, 'name'), poles: Flag[] = []; let bottom = H, right = f.right;
  const text = spans.map(x => ({ a: s.X(x.args[0]), b: s.X(x.props.to), name: word(style, capital(x.props.as)), sub: [far(x.props.to - x.args[0]), x.props.basis && word(style, x.props.basis)].filter(Boolean).join(', ') })), low = H + 20;
  for (const t of text) { const c = Math.round((t.a + t.b) / 2), w = Math.max(textWidth(style, 'name', t.name), textWidth(style, 'sub', t.sub));
    if (w + 12 <= t.b - t.a) { marks.push({ t: 'line', role: 'axis', points: [{ x: t.a + 3, y: H + 12 }, { x: t.b - 3, y: H + 12 }] }, ...block(style, 'name', [t.name], c, low, { anchor: 'middle' }), ...block(style, 'sub', [t.sub], c, low + nh, { anchor: 'middle' })); bottom = Math.max(bottom, low + nh + lineHeight(style, 'sub')); }
    else poles.push({ x: c, lines: [{ role: 'name', text: t.name }, { role: 'sub', text: t.sub }] }); }
  if (poles.length) { const foot = bottom > H ? bottom - 8 : H, p = flags(style, poles.map(q => ({ ...q, foot: H + 4 })), foot, false); marks.push(...p.marks); bottom = foot + p.h; right = Math.max(right, p.right); }

  const legend: LegendEntry[] = [...new Set(sites.map(x => x.props.as as string))].map(k => ({ symbol: SITES[k], text: word(style, capital(k)) })); if (drops.length) legend.push({ dot: 'dot', text: word(style, 'Drop') });
  return { marks, area: { x: -12, y: -f.h, w: Math.max(W + 12, right) + 12, h: f.h + bottom }, legend, notes: sites.map(x => ({ line: x.line })) };
}
