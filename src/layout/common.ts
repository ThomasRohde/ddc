// Parts that all layouts use.
import type { Item, Model } from '../language/check.ts';
import { near, snap, type AreaRole, type Box, type BoxRole, type Data, type LineRole, type Mark, type Scene, type TextRole } from '../scene.ts';
import { lineHeight, textLength, textWidth, type Style } from '../style.ts';

export type Layout = (model: Model, style: Style) => Drawing;
/** Marks at any position, and the area that they use. `finish` adds the legend and the margins. */
export type Drawing = { marks: Mark[]; area: Box; legend: LegendEntry[]; data?: Data; crowded?: number; warnings?: string[]; /** Puts the legend in a group, for a checker that needs it. */ legendGroup?: boolean };
export type LegendEntry = { text: string } & ({ box: BoxRole; focal?: boolean; optional?: boolean; level?: number } | { mark: LineRole } | { dot: AreaRole; focal?: boolean } | { line: LineRole; focal?: boolean; head?: 'circle' | 'both' } | { area: AreaRole; focal?: boolean; tone?: number; series?: number; data?: Data } | { chip: string });

export const labelSize = (s: Style, role: TextRole, text: string) => ({ w: snap(textWidth(s, role, text) + 8), h: snap(s.text[role].size + 3) });
/** Baseline of a text that is in the middle of `y`..`y + h`. */
export const middle = (s: Style, role: TextRole, y: number, h: number) => Math.round(y + h / 2 + s.text[role].size * 0.35);
export const textMark = (role: TextRole, text: string, x: number, y: number, more: Partial<Extract<Mark, { t: 'text' }>> = {}): Mark => ({ t: 'text', role, text, at: { x, y }, ...more });
export const labelMark = (s: Style, role: TextRole, text: string, b: Box, focal?: boolean, on?: BoxRole[]): Mark => textMark(role, text, b.x + b.w / 2, middle(s, role, b.y, b.h), { anchor: 'middle', mask: b, focal, on });
export const isFocal = (x: { flags: Set<string> }) => x.flags.has('focal');
export const items = (m: Model, ...kinds: string[]): Item[] => m.items.filter(x => kinds.includes(x.kind));

export const within = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

/** The kinds of nodes: the tag in the node, and the text in the legend. */
export const KINDS = { input: ['INPUT', 'User or input'], service: ['SERVICE', 'Service'], store: ['STORE', 'Store'], external: ['EXTERNAL', 'External'], security: ['SECURITY', 'Security'], managed: ['CLOUD', 'Cloud service'], endpoint: ['ENDPOINT', 'Private endpoint'] } as const;
export const kindTag = (s: Style, kind: string) => s.node.tags ? KINDS[kind as keyof typeof KINDS][0] : undefined;

const MARGIN = 24;
export function finish(d: Drawing, style: Style, withLegend: boolean): Scene {
  const legend = withLegend && d.legend.length > 0, inner = Math.max(snap(d.area.w), legend ? 440 : 0);          // a narrow diagram still needs space for its legend
  const dx = MARGIN + near((inner - d.area.w) / 2) - near(d.area.x), dy = MARGIN - near(d.area.y), width = inner + 2 * MARGIN; let height = snap(d.area.h) + 2 * MARGIN;
  const marks = d.marks.map(m => move(m, dx, dy));
  if (legend) {
    const out: Mark[] = [], lh = snap(lineHeight(style, 'legend') + 8), left = MARGIN + near(textWidth(style, 'legendTitle', 'Legend') + 28), key = 28; let x = left, y = height + 16;
    out.push({ t: 'line', role: 'rule', points: [{ x: MARGIN, y: height }, { x: width - MARGIN, y: height }] }, textMark('legendTitle', 'Legend', MARGIN, middle(style, 'legendTitle', y, 12)));
    for (const e of d.legend) { const w = key + 8 + textLength(style, 'legend', e.text);
      if (x > left && x + w > width - MARGIN) { x = left; y += lh; }
      if ('box' in e) out.push({ t: 'box', role: e.box, box: { x: x + 4, y, w: 20, h: 12 }, focal: e.focal, optional: e.optional, level: e.level });
      else if ('dot' in e) out.push({ t: 'circle', role: e.dot, at: { x: x + 16, y: y + 6 }, r: 5, focal: e.focal });
      else if ('mark' in e) out.push({ t: 'line', role: e.mark, points: e.mark === 'median' ? [{ x: x + 16, y: y - 1 }, { x: x + 16, y: y + 13 }] : [{ x: x + 2, y: y + 6 }, { x: x + key, y: y + 6 }] });
      else if ('line' in e) out.push({ t: 'line', role: e.line, points: [{ x, y: y + 6 }, { x: x + key, y: y + 6 }], arrow: !['peering', 'marker'].includes(e.line), head: e.head, focal: e.focal });
      else if ('chip' in e) out.push(...chip(style, e.chip, x + key, y + 6));
      else out.push({ t: 'box', role: 'bar', box: { x: x + 8, y: y + 2, w: 16, h: 8 }, area: e });
      out.push(textMark('legend', e.text, x + key + 8, middle(style, 'legend', y, 12), 'area' in e && e.data ? { data: e.data } : {})); x += snap(w + 24); }
    height = y + 12 + MARGIN;
    if (d.legendGroup) marks.push({ t: 'group', data: { role: 'legend' }, marks: out }); else marks.push(...out);
  }
  return { width, height: snap(height), marks, data: d.data };
}
/** A small box with a code, such as PK. `right` is its right side, and `y` is its middle. */
export function chip(s: Style, text: string, right: number, y: number): Mark[] {
  const w = chipWidth(s, text), h = snap(s.text.chip.size + 5); return [{ t: 'box', role: 'chip', box: { x: right - w, y: y - h / 2, w, h } }, textMark('chip', text, right - w / 2, middle(s, 'chip', y - h / 2, h), { anchor: 'middle' })];
}
export const chipWidth = (s: Style, text: string) => snap(textWidth(s, 'chip', text) + 8);
function move(m: Mark, dx: number, dy: number): Mark {
  const b = (x: Box): Box => ({ ...x, x: x.x + dx, y: x.y + dy }), p = (q: { x: number; y: number }) => ({ x: q.x + dx, y: q.y + dy });
  if (m.t === 'group') return { ...m, origin: m.origin && p(m.origin), marks: m.marks.map(q => move(q, dx, dy)) };
  if (m.t === 'circle') return { ...m, at: p(m.at) };
  if (m.t === 'area') return { ...m, base: m.base === undefined ? undefined : m.base + dy, path: m.path.map(([c, ...v]) => c === 'A' ? [c, ...v.slice(0, 5), v[5] + dx, v[6] + dy] : [c, ...v.map((n, i) => n + (i % 2 ? dy : dx))]) };
  return m.t === 'box' ? { ...m, box: b(m.box) } : m.t === 'line' ? { ...m, points: m.points.map(p), hops: m.hops?.map(p) } : { ...m, at: p(m.at), mask: m.mask && b(m.mask) };
}
