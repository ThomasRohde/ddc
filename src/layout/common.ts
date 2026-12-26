// Parts that all layouts use.
import type { Item, Model } from '../language/check.ts';
import { move, near, snap, type AreaRole, type Box, type BoxRole, type Data, type LineRole, type Mark, type Pt, type Scene, type TextRole } from '../scene.ts';
import { lineHeight, subText, tagSize, textLength, textWidth, wrap, type Style } from '../style.ts';
import { ball, symbol } from './symbol.ts';
import { word } from '../words.ts';

export type Layout = (model: Model, style: Style) => Drawing;
/** Marks at any position, and the area that they use. `finish` adds the legend and the margins. */
export type Drawing = { marks: Mark[]; area: Box; legend: LegendEntry[]; /** Values on the drawing itself. The function gets the final position of the point 0 0. */ data?: Data | ((x: number, y: number) => Data); /** Values on the background, for a checker. */ background?: Data; crowded?: number; warnings?: string[]; /** Where the reason of a focal item goes, if the item is not a box with its name. `line` is its line in the text. `side`: the reason can only be on this side, or only start at the left side of `at`. `under`: below or above is better, because `at` is only a text and the two must not look like one text. Without `at`, the layout shows the reason itself. */ notes?: { line: number; at?: Box; side?: 'right' | 'start' | 'under' }[]; /** The area has a frame, so a reason cannot go out of it. */ framed?: boolean; /** Used in place of "Legend". */ legendTitle?: string; /** Puts the legend in a group, for a checker that needs it. */ legendGroup?: boolean };
export type LegendEntry = { text: string; /** The reason of the focus does not replace this entry. */ keep?: boolean } & ({ box: BoxRole; /** The box is a square in the drawing. */ square?: boolean; focal?: boolean; optional?: boolean; level?: number; data?: Data } | { mark: LineRole } | { dot: AreaRole; focal?: boolean } | { line: LineRole; focal?: boolean; head?: 'circle' | 'both'; /** The symbol at the end, or at the start if it is a diamond. */ end?: LineEnd; /** The line has no arrow. */ bare?: boolean } | { area: AreaRole; focal?: boolean; tone?: number; series?: number; data?: Data } | { /** The same shape as in the drawing, with its middle at `x` `y`. It is 28 wide and 20 high at most. */ draw: (x: number, y: number) => Mark[]; focal?: boolean } | { chip: string; /** The chip looks like this box. */ as?: BoxRole } | { /** A row of cells, from the weakest to the strongest colour. The text is the highest value. */ steps: number[]; low: string } | { /** The five circles of a score, with this radius. */ balls: number; low: string } | { symbol: string; /** Only the outline. */ open?: boolean } | { /** Only a text, such as a scale. */ plain: true });

export const labelSize = (s: Style, role: TextRole, text: string) => ({ w: snap(textWidth(s, role, text) + 8), h: snap(s.text[role].size + 3) });
/** The label of an arrow. A long one has two lines of almost the same width, so that the space between two boxes stays small. */
export function labelLines(s: Style, text: string): string[] {
  const words = text.split(' '), all = textWidth(s, 'label', text); if (text.length <= 18 || words.length < 2) return [text];
  if (text.length > 48) { const n = Math.min(6, Math.ceil(text.length / 26)); let max = all / n, l = wrap(s, 'label', text, max); while (l.length > n) l = wrap(s, 'label', text, max *= 1.06); return l; }
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]).filter(([a]) => (a.match(/[[(]/g)?.length ?? 0) === (a.match(/[\])]/g)?.length ?? 0)), wide = (l: string[]) => Math.max(...l.map(t => textWidth(s, 'label', t))), best = cuts.reduce((a, b) => wide(b) < wide(a) ? b : a, [text]); return wide(best) < all * 0.8 ? best : [text];
}
export const labelBox = (s: Style, text: string) => { const l = labelLines(s, text), one = labelSize(s, 'label', l[0]); return l.length < 2 ? one : { w: Math.max(...l.map(t => labelSize(s, 'label', t).w)), h: snap(s.text.label.size * 1.125 * l.length + 3) }; };
/** Baseline of a text that is in the middle of `y`..`y + h`. */
export const middle = (s: Style, role: TextRole, y: number, h: number) => Math.round(y + h / 2 + s.text[role].size * 0.35);
export const textMark = (role: TextRole, text: string, x: number, y: number, more: Partial<Extract<Mark, { t: 'text' }>> = {}): Mark => ({ t: 'text', role, text, at: { x, y }, ...more });
export const labelMark = (s: Style, role: TextRole, text: string, b: Box, focal?: boolean, on?: BoxRole[]): Mark => role === 'label' && b.h > s.text.label.size * 2 ? { t: 'group', data: {}, marks: labelLines(s, text).map((t, i, all) => { const half = b.h / all.length; return textMark(role, t, b.x + b.w / 2, middle(s, role, b.y + i * half + (all.length > 2 ? 0 : i ? -1 : 1), half), { anchor: 'middle', mask: { ...b, y: b.y + i * half, h: half }, focal, on }); }) } : textMark(role, text, b.x + b.w / 2, middle(s, role, b.y, b.h), { anchor: 'middle', mask: b, focal, on });
const DAY = 86400000;
/** Dates as numbers of days. They do not use the time zone or the locale of the computer. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
export const month = (s: Style, m: number) => word(s, MONTHS[m]);
/** A day of a year, such as 4 Jan. */
export const dayMonth = (s: Style, d: Date) => word(s, '{day} {month}', d.getUTCDate(), month(s, d.getUTCMonth()));
export const DATES = { day: (s: string) => Date.parse(s + 'T00:00:00Z') / DAY, of: (d: number) => new Date(d * DAY), first: (y: number, m: number) => Date.UTC(y, m, 1) / DAY };
export const isFocal = (x: { flags: Set<string> }) => x.flags.has('focal');
/** The second text of an item, with the reason of its focus on a new line. For a box that has space for the two. */
export const detail = (x: Item): string => [x.args[1], x.props.why].filter(Boolean).join('\n');
/** The line of the second text where the reason of the focus starts. It has the colour of the focus. */
export const whyLine = (x: Item, t: { parts?: number[] }) => isFocal(x) && x.props.why ? t.parts?.at(-1) ?? 0 : undefined;
export const items = (m: Model, ...kinds: string[]): Item[] => m.items.filter(x => kinds.includes(x.kind));

export const within = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

/** The kinds of nodes: the tag in the node, and the text in the legend. */
export const KINDS = { input: ['CLIENT', 'User or client'], service: ['SERVICE', 'Service'], store: ['DATA', 'Data'], external: ['EXTERNAL', 'External system'], security: ['SECURITY', 'Security'], managed: ['CLOUD', 'Cloud service'], endpoint: ['ENDPOINT', 'Private endpoint'] } as const;
export const kindTag = (s: Style, kind: string) => s.node.tags ? word(s, KINDS[kind as keyof typeof KINDS][0]) : undefined;

/** Wide boxes below a drawing, for the services that all its parts use. */
export function bands(style: Style, list: Item[], x: number, y: number, w: number): { marks: Mark[]; h: number } {
  const h = 48, marks = list.map((b, i): Mark => ({ t: 'box', role: 'band', box: { x, y: y + 16 + i * (h + 8), w, h }, name: [b.args[0]], sub: b.args[1] ? [b.args[1]] : [], icon: b.props.icon }));
  return { marks, h: list.length ? 16 + list.length * (h + 8) - 8 : 0 };
}

const MARGIN = 24;
export function finish(d: Drawing, style: Style, withLegend: boolean, source?: string): Scene {
  const legend = withLegend && d.legend.length > 0, inner = Math.max(snap(d.area.w), legend ? 440 : 0);          // a narrow diagram still needs space for its legend
  const dx = MARGIN + near((inner - d.area.w) / 2) - near(d.area.x), dy = MARGIN - near(d.area.y), width = inner + 2 * MARGIN; let height = snap(d.area.h) + 2 * MARGIN;
  const marks = d.marks.map(m => move(m, dx, dy));
  if (legend) {
    const title = d.legendTitle ?? word(style, 'Legend'), out: Mark[] = [], lh = snap(lineHeight(style, 'legend') + 8), left = MARGIN + near(textWidth(style, 'legendTitle', title) + 28), key = 28; let x = left, y = height + 16;
    out.push({ t: 'line', role: 'rule', points: [{ x: MARGIN, y: height }, { x: width - MARGIN, y: height }] }, textMark('legendTitle', title, MARGIN, middle(style, 'legendTitle', y, 12)));
    // The rows get almost the same length, so that no entry is alone on the last row.
    const pre = (e: LegendEntry) => 'plain' in e ? (d.legend.every(q => 'plain' in q) ? 0 : key + 8) : 'balls' in e ? textLength(style, 'legend', e.low) + 8 + 5 * (2 * e.balls + 6) + 2 : 'steps' in e ? textLength(style, 'legend', e.low) + 8 + e.steps.length * 20 + 8 : key + 8, size = (e: LegendEntry) => pre(e) + textLength(style, 'legend', e.text), rows = (max: number) => { let n = 1, x = 0; for (const e of d.legend) { if (x && x + size(e) > max) { n++; x = 0; } x += snap(size(e) + 24); } return n; };
    let max = width - MARGIN - left; const least = Math.max(...d.legend.map(size)), n = rows(max); while (n > 1 && max - 8 >= least && rows(max - 8) === n) max -= 8;
    // With more than one row, the entries are in columns, if the columns fit.
    const per = Math.ceil(d.legend.length / n), cols = Array.from({ length: per }, (_, c) => snap(Math.max(...d.legend.filter((_, i) => i % per === c).map(size)) + 24)), grid = n > 1 && cols.reduce((a, w) => a + w, 0) - 24 <= width - MARGIN - left ? cols : null; let turn = 0;
    for (const e of d.legend) { const w = size(e);
      if (grid ? turn && turn % per === 0 : x > left && x + w > left + max) { x = left; y += lh; }
      if ('box' in e) out.push({ t: 'box', role: e.box, box: e.square ? { x: x + 8, y, w: 12, h: 12 } : { x: x + 4, y, w: 20, h: 12 }, focal: e.focal, optional: e.optional, level: e.level });
      else if ('draw' in e) out.push(...e.draw(x + 16, y + 6));
      else if ('dot' in e) out.push({ t: 'circle', role: e.dot, at: { x: x + 16, y: y + 6 }, r: 5, focal: e.focal });
      else if ('symbol' in e) out.push(symbol(e.symbol, x + 16, y + 6, 6, { role: e.open ? 'symbol' : 'dot' }));
      else if ('mark' in e) out.push({ t: 'line', role: e.mark, points: e.mark === 'median' ? [{ x: x + 16, y: y - 1 }, { x: x + 16, y: y + 13 }] : [{ x: x + 2, y: y + 6 }, { x: x + key, y: y + 6 }] });
      else if ('line' in e) out.push({ t: 'line', role: e.line, points: [{ x, y: y + 6 }, { x: x + key - (e.end === 'bar' ? 4 : 0), y: y + 6 }], arrow: !e.end && !e.bare && !['peering', 'marker', 'limit'].includes(e.line), head: e.head, focal: e.focal }, ...(e.end ? [e.end.startsWith('diamond') ? lineEnd(e.end, { x, y: y + 6 }, { x: x + key, y: y + 6 }, e.focal) : lineEnd(e.end, { x: x + key, y: y + 6 }, { x, y: y + 6 }, e.focal)] : []));
      else if ('steps' in e) { const x0 = x + textLength(style, 'legend', e.low) + 8; out.push(textMark('legend', e.low, x, middle(style, 'legend', y, 12)), ...e.steps.map((level, i): Mark => ({ t: 'box', role: 'cell', level, box: { x: x0 + i * 20, y, w: 19, h: 12 } }))); }
      else if ('balls' in e) { const x0 = x + textLength(style, 'legend', e.low) + 8 + e.balls; out.push(textMark('legend', e.low, x, middle(style, 'legend', y, 12)), ...[0, 1, 2, 3, 4].flatMap(q => ball({ x: x0 + q * (2 * e.balls + 6), y: y + 6 }, e.balls, q, false))); }
      else if ('chip' in e && e.as) out.push({ t: 'box', role: e.as, box: { x: x + 4, y: y - 2, w: 24, h: 16 } }, textMark('chip', e.chip, x + 16, middle(style, 'chip', y - 2, 16), { anchor: 'middle', in: { role: e.as } }));
      else if ('chip' in e) out.push(...chip(style, e.chip, x + key, y + 6));
      else if (!('plain' in e)) out.push({ t: 'box', role: 'bar', box: { x: x + 8, y: y + 2, w: 16, h: 8 }, area: e });
      out.push(textMark('legend', e.text, x + pre(e), middle(style, 'legend', y, 12), ('area' in e || 'box' in e) && e.data ? { data: e.data } : {})); x += grid ? grid[turn % per] : snap(w + 24); turn++; }
    height = y + 12 + MARGIN;
    if (d.legendGroup) marks.push({ t: 'group', data: { role: 'legend' }, marks: out }); else marks.push(...out);
  }
  // Where the facts come from is the last thing below a drawing.
  if (source) { const lines = wrap(style, 'legend', word(style, 'Source: {name}', source), width - 2 * MARGIN), top = legend ? height - 8 : height - 4; marks.push(...block(style, 'legend', lines, MARGIN, top)); height = top + Math.ceil(lines.length * lineHeight(style, 'legend')) + 16; }
  return { width, height: snap(height), marks, data: typeof d.data === 'function' ? d.data(dx, dy) : d.data, background: d.background };
}
/** The texts that a side of the drawing cuts. */
export function outside(scene: Scene, style: Style): string[] {
  const out = new Set<string>(), walk = (marks: Mark[]) => { for (const m of marks) if (m.t === 'group') walk(m.marks); else if (m.t === 'text') { const w = textLength(style, m.role, m.text), x = m.at.x - (m.anchor === 'middle' ? w / 2 : m.anchor === 'end' ? w : 0); if (x < -2 || x + w > scene.width + 2 || m.at.y < style.text[m.role].size * 0.7 || m.at.y > scene.height) out.add(m.text); } };
  walk(scene.marks); return [...out];
}
/** The symbols at the end of a line that have a meaning: a hollow triangle, a diamond, a full arrowhead, and a short bar across the line. */
export type LineEnd = 'triangle' | 'diamond' | 'diamondFull' | 'arrow' | 'bar';
export const END_SIZE: Record<LineEnd, number> = { triangle: 12, diamond: 16, diamondFull: 16, arrow: 8, bar: 4 };
/** `tip` is the end of the line, and the line comes from `from`. The symbol is on top of the line. */
export function lineEnd(kind: LineEnd, tip: Pt, from: Pt, focal?: boolean): Mark {
  const dx = Math.sign(from.x - tip.x), dy = Math.sign(from.y - tip.y), len = END_SIZE[kind], half = kind === 'arrow' ? 3 : kind === 'triangle' ? 7 : 5, at = (far: number, side: number): [number, number] => [tip.x + dx * far + dy * side, tip.y + dy * far + dx * side];
  if (kind === 'bar') return { t: 'area', role: 'lineEndFull', focal, path: [['M', ...at(3, 8)], ['L', ...at(5, 8)], ['L', ...at(5, -8)], ['L', ...at(3, -8)], ['Z']] };
  return { t: 'area', role: kind === 'diamondFull' || kind === 'arrow' ? 'lineEndFull' : 'lineEnd', focal, path: kind === 'triangle' || kind === 'arrow' ? [['M', tip.x, tip.y], ['L', ...at(len, half)], ['L', ...at(len, -half)], ['Z']] : [['M', tip.x, tip.y], ['L', ...at(len / 2, half)], ['L', ...at(len, 0)], ['L', ...at(len / 2, -half)], ['Z']] };
}
/** A small box with a code, such as PK. `right` is its right side, and `y` is its middle. */
export function chip(s: Style, text: string, right: number, y: number): Mark[] {
  const w = chipWidth(s, text), h = snap(s.text.chip.size + 5); return [{ t: 'box', role: 'chip', box: { x: right - w, y: y - h / 2, w, h } }, textMark('chip', text, right - w / 2, middle(s, 'chip', y - h / 2, h), { anchor: 'middle' })];
}
export const chipWidth = (s: Style, text: string) => snap(textWidth(s, 'chip', text) + 8);
/** The text of a node with a fixed width, and the smallest height for it. */
export function fit(s: Style, name: string, sub: string | null | undefined, w: number, tag?: string): { name: string[]; sub: string[]; parts?: number[]; h: number } {
  const max = w - 2 * s.node.pad, lines = { name: wrap(s, 'name', name, max), ...subText(s, sub, max) };
  return { ...lines, h: snap(lines.name.length * lineHeight(s, 'name') + (lines.sub.length ? 5 + lines.sub.length * lineHeight(s, 'sub') : 0) + 2 * Math.min(s.node.pad, 12) + (tag ? tagSize(s, tag).h - 4 : 0)) };
}
/** The width of the longest word. A column must not be narrower. */
export const longest = (s: Style, role: TextRole, texts: (string | null | undefined)[]) => Math.max(0, ...texts.flatMap(t => (t ?? '').split(/\s+/)).map(w => textWidth(s, role, w)));
/** Lines of text below each other. `y` is the top of the first line. */
export const block = (s: Style, role: TextRole, lines: string[], x: number, y: number, more: Partial<Extract<Mark, { t: 'text' }>> = {}): Mark[] => lines.map((t, i) => textMark(role, t, x, Math.round(y + (i + 0.8) * lineHeight(s, role)), more));
/** Lines of text with their middle at `y`. */
export const centred = (s: Style, role: TextRole, lines: string[], x: number, y: number, more: Partial<Extract<Mark, { t: 'text' }>> = {}): Mark[] => block(s, role, lines, x, y - lines.length * lineHeight(s, role) / 2, more);
/** A line from its x and y values. */
export const path = (role: LineRole, points: [number, number][], more: Partial<Extract<Mark, { t: 'line' }>> = {}): Mark => ({ t: 'line', role, points: points.map(([x, y]) => ({ x, y })), ...more });
/** The width of the longest line. */
export const widest = (s: Style, role: TextRole, lines: string[]) => Math.ceil(Math.max(0, ...lines.map(t => textWidth(s, role, t))));
/** An axis on the left of a drawing: an arrow that goes up, with its name above it. */
export const upAxis = (s: Style, name: string, x: number, top: number, bottom: number): Mark[] => [{ t: 'line', role: 'flow', points: [{ x, y: bottom }, { x, y: top }], arrow: true }, textMark('zone', name, x, top - 10, { anchor: 'middle' })];
/** The largest height that a list of nodes with a fixed width needs. */
export const tallest = (s: Style, w: number, least: number, list: { args: any[] }[]) => Math.max(least, ...list.map(x => fit(s, x.args[0], x.args[1], w).h));
/** The width of a column: its longest word must fit, and it is between two limits if possible. */
export const column = (s: Style, list: { args: any[] }[], least: number) => snap(Math.max(least, longest(s, 'name', list.map(x => x.args[0])) + 2 * s.node.pad, longest(s, 'sub', list.map(x => x.args[1])) + 2 * s.node.pad), 8);
/** The title of a column, on one line or more. They have the same last line in all columns. */
export function heads(s: Style, titles: string[], x: (i: number) => number, w: number, top = 0): { marks: Mark[]; h: number } {
  const lines = titles.map(t => wrap(s, 'name', t, w)), most = Math.max(...lines.map(l => l.length)), lh = lineHeight(s, 'name'), num = lineHeight(s, 'zone') + 4;
  return { marks: lines.flatMap((l, i) => [...block(s, 'zone', [String(i + 1).padStart(2, '0')], x(i) + w / 2, top + (most - l.length) * lh, { anchor: 'middle' }), ...block(s, 'name', l, x(i) + w / 2, top + num + (most - l.length) * lh, { anchor: 'middle' })]), h: Math.ceil(num + most * lh) };
}

/** The smallest space for one bar. With more than 8 bars it can be less than usual, but each word of a name must fit. */
export const narrow = (style: Style, bars: { args: any[] }[], usual: number): number => bars.length > 8 ? Math.min(usual, Math.max(56, snap(longest(style, 'category', bars.map(b => b.args[0])) + 12, 8))) : usual;
/** The space that the longest word below a bar needs. A word does not break, so it must not touch its neighbour. */
export const wordRoom = (style: Style, bars: { args: any[] }[]): number => Math.ceil(longest(style, 'category', bars.map(b => b.args[0]))) + 8;
