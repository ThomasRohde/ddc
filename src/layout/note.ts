// The reason for the focus: `focal "why"`. It is a short text near the item. If there is no clear space, the legend has it.
import type { Item, Link, Model } from '../language/check.ts';
import { overlaps, snap, type AreaRole, type Box, type BoxRole, type Mark, type Pt, type TextRole } from '../scene.ts';
import { lineHeight, textLength, textWidth, wrap, type Style } from '../style.ts';
import { isFocal, textMark, type Drawing, type LegendEntry } from './common.ts';

/** Boxes that contain other things. A text can be in them, but not on their border. */
const AREAS: BoxRole[] = ['zone', 'admin', 'network', 'phase', 'fragment', 'compartment', 'level', 'focus'];
const edges = (b: Box): Box[] => [{ ...b, h: 0 }, { ...b, y: b.y + b.h, h: 0 }, { ...b, w: 0 }, { ...b, x: b.x + b.w, w: 0 }];

/** Shapes that a text can be on, and shapes that are only a line. */
const BEHIND: AreaRole[] = ['wash', 'orbit', 'clear'], CURVES: AreaRole[] = ['curve', 'ranks', 'edge'];
/** The places that a line uses. A line that is not horizontal or vertical is a row of small places. */
const along = (p: Pt[]): Box[] => p.slice(1).flatMap((q, i) => { const a = p[i], w = Math.abs(a.x - q.x), h = Math.abs(a.y - q.y), n = Math.min(w, h) < 4 ? 1 : Math.ceil(Math.max(w, h) / 8), at = (k: number) => ({ x: a.x + (q.x - a.x) * k / n, y: a.y + (q.y - a.y) * k / n });
  return Array.from({ length: n }, (_, k) => { const s = at(k), t = at(k + 1); return { x: Math.min(s.x, t.x), y: Math.min(s.y, t.y), w: w / n, h: h / n }; }); });

/** The places that the marks use. */
function used(marks: Mark[], s: Style): Box[] {
  return marks.flatMap((m): Box[] => {
    if (m.t === 'group') return used(m.marks, s).map(b => ({ ...b, x: b.x + (m.at?.x ?? 0), y: b.y + (m.at?.y ?? 0) }));
    if (m.t === 'box' && (m.role === 'region' || m.data?.behind)) return [];
    if (m.t === 'box') return AREAS.includes(m.role) ? edges(m.box) : [m.box];
    if (m.t === 'line') return m.role === 'grid' || m.role === 'subgrid' || m.role === 'spoke' ? [] : along(m.points);
    if (m.t !== 'text' && BEHIND.includes(m.role)) return [];
    if (m.t === 'circle') return [{ x: m.at.x - m.r, y: m.at.y - m.r, w: 2 * m.r, h: 2 * m.r }];
    if (m.t === 'text') { const w = textLength(s, m.role, m.text), h = lineHeight(s, m.role); return [m.mask ?? { x: m.at.x - (m.anchor === 'middle' ? w / 2 : m.anchor === 'end' ? w : 0), y: m.at.y - h * 0.8, w, h }]; }
    if (m.role === 'ribbon') { const p = m.path as [string, ...number[]][], turn = p.findIndex(([c], i) => c === 'L' && p[i - 1][0] === 'C' && p[i][1] === p[i - 1][5]), h = p[turn][2] - (p[turn - 1][6]); return p.slice(1, turn).flatMap((q, j) => { if (q[0] !== 'C') return []; const [x1, a] = p[j].slice(-2) as number[], x2 = q[5], b = q[6]; return Array.from({ length: 24 }, (_, i) => { const at = (t: number) => a + (b - a) * (3 * t * t - 2 * t ** 3), y1 = at(i / 24), y2 = at((i + 1) / 24); return { x: x1 + (x2 - x1) * i / 24, y: Math.min(y1, y2), w: (x2 - x1) / 24, h: h + Math.abs(y2 - y1) }; }); }); }
    if (CURVES.includes(m.role) && m.path.every(([c]) => c !== 'A')) return along(m.path.flatMap(([c, ...v]) => c === 'Z' ? [] : [{ x: v.at(-2)!, y: v.at(-1)! }]));
    const xs: number[] = [], ys: number[] = []; for (const [c, ...v] of m.path) (c === 'A' ? v.slice(5) : v).forEach((n, i) => (i % 2 ? ys : xs).push(n));
    const x = Math.min(...xs), y = Math.min(...ys); return [{ x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }];
  });
}

type Place = { lines: string[]; box: Box; anchor: 'start' | 'middle' | 'end'; cost: number };
/** The best clear place beside, below or above `at`. */
export function clear(text: string, at: Box, d: Drawing, s: Style, role: TextRole = 'note', side?: 'right' | 'start' | 'under'): Place | null {
  const full = used(d.marks, s), lh = lineHeight(s, role), wide = at.w > 2.5 * at.h, one = [text], two = wrap(s, role, text, Math.max(at.w, textWidth(s, role, text) * 0.62)), three = wrap(s, role, text, Math.max(at.w, textWidth(s, role, text) * 0.42)), out: Place[] = [], right = d.area.x + d.area.w, bottom = d.area.y + d.area.h;
  for (const lines of [one, ...two.length === 2 ? [two] : [], ...three.length === 3 && text.length > 24 ? [three] : []]) { const w = Math.ceil(Math.max(...lines.map(l => textWidth(s, role, l)))), h = Math.ceil(lines.length * lh), k = lines.length - 1, y = at.y + (at.h - h) / 2;
    const add = (x: number, y: number, anchor: Place['anchor'], cost: number) => { const box = { x, y, w, h }; if (full.some(o => overlaps(box, o, 4))) return;
      const beside = full.some(o => (o.w < 1 || o.h < 1) && overlaps(box, o, 14)) ? 9 : 0;        // a reader can think that a text near an arrow belongs to it
      const over = Math.max(0, d.area.x - x) + Math.max(0, x + w - right) + 1.5 * (Math.max(0, d.area.y - y) + Math.max(0, y + h - bottom)); if (!(over && d.framed)) out.push({ lines, box, anchor, cost: cost + beside + k * 6 + over * 0.6 }); };
    if (side === 'start') { add(at.x, at.y + at.h + 6, 'start', 0); add(at.x, at.y - 6 - h, 'start', 4); continue; }
    add(at.x + at.w + 12, y, 'start', side === 'under' ? 32 : wide ? 0 : 14); if (side === 'right') continue; add(at.x - 12 - w, y, 'end', side === 'under' ? 36 : wide ? 20 : 24);
    for (const [y, c] of [[at.y + at.h + 8, 0], [at.y - 8 - h, 4]]) { add(at.x + (at.w - w) / 2, y, 'middle', c + 6); add(at.x, y, 'start', c + 8); add(at.x + at.w - w, y, 'end', c + 10); for (const far of [0, 14]) { add(at.x + at.w / 2 + 10, y + (c ? -far : far), 'start', c + far + 12); add(at.x + at.w / 2 - 10 - w, y + (c ? -far : far), 'end', c + far + 14); } } }
  // An arrow often leaves the middle of a box. A narrow text at one end of that side stays away from the arrow.
  const half = at.w / 2 - 20, lines = side || half < 40 ? [] : wrap(s, role, text, half), w = Math.ceil(Math.max(0, ...lines.map(l => textWidth(s, role, l)))), h = Math.ceil(lines.length * lh);
  if (lines.length > 1 && lines.length < 4 && w <= half) for (const [y, c] of [[at.y + at.h + 8, 0], [at.y - 8 - h, 4]]) for (const [x, anchor, e] of [[at.x + at.w - w, 'end', 0], [at.x, 'start', 2]] as const) { const box = { x, y, w, h }; if (!full.some(o => !(o.x === at.x && o.y === at.y) && overlaps(box, o, (o.w < 1 || o.h < 1) ? 14 : 7)) && !(d.framed && (y + h > bottom || y < d.area.y))) out.push({ lines, box, anchor, cost: 8 + c + e + (lines.length - 1) * 4 + 0.9 * (Math.max(0, d.area.y - y) + Math.max(0, y + h - bottom)) }); }
  return out.sort((a, b) => a.cost - b.cost)[0] ?? null;
}

/** The marks of a text that has its place. */
export const placed = ({ lines, box: b, anchor }: Pick<Place, 'lines' | 'box' | 'anchor'>, s: Style, role: TextRole, focal: boolean): Mark[] => lines.map((t, i) => textMark(role, t, b.x + (anchor === 'middle' ? b.w / 2 : anchor === 'end' ? b.w : 0), Math.round(b.y + (i + 0.78) * lineHeight(s, role)), { anchor, focal }));

/** Puts the reasons in the drawing, near the items or in the legend. */
export function explain(d: Drawing, m: Model, s: Style): Drawing {
  const marks = [...d.marks], area = { ...d.area }; let legend = [...d.legend];
  const flat = (list: Mark[]): Mark[] => list.flatMap(q => q.t === 'group' && !q.at ? flat(q.marks) : [q]), boxes = flat(marks).flatMap(q => q.t === 'box' && q.focal && q.role !== 'tag' ? [q] : []);
  for (const link of [false, true]) { const list: (Item | Link)[] = (link ? m.links : m.items).filter(x => isFocal(x) || !link && 'focal' in x.props), left: string[] = [];
    for (const x of list) { const why = x.props.why as string | undefined; if (!why) continue;
      const own = d.notes?.find(n => n.line === x.line); if (own && !own.at) continue; const at = own?.at ?? (link ? undefined : (boxes.find(b => b.name?.join(' ') === x.args[0]) ?? (list.length === 1 && boxes.length === 1 ? boxes[0] : undefined))?.box), place = at && clear(why, at, { ...d, marks, area }, s, 'note', own?.side);
      if (!place) { left.push(why); continue; }
      const b = place.box; marks.push(...placed(place, s, 'note', true));
      const x2 = Math.max(area.x + area.w, b.x + b.w), y2 = Math.max(area.y + area.h, b.y + b.h); area.x = Math.min(area.x, b.x); area.y = Math.min(area.y, b.y); area.w = x2 - area.x; area.h = snap(y2 - area.y); }
    if (!list.some(x => x.props.why)) continue;
    // A reason in the drawing also explains the colour, so the legend does not.
    const mine = (e: LegendEntry) => !e.keep && 'focal' in e && !!e.focal && (link === 'line' in e || link && 'area' in e && !m.items.some(isFocal)), first = legend.find(mine);
    if (left.length) { const text = left.join('. '); if (first) legend = legend.map(e => e === first ? { ...e, text: 'area' in e && e.area === 'layer' ? `${e.text}. ${text}` : text } : e); else if (legend.some(e => e.keep && (link ? 'area' in e : 'box' in e) && 'focal' in e && e.focal)) legend = legend.map(e => e.keep && (link ? 'area' in e : 'box' in e) && 'focal' in e && e.focal ? { ...e, text: `${e.text}: ${text}` } : e); else legend.push(link ? { line: 'flow', focal: true, text } : { box: 'service', focal: true, text }); }
    else if (list.every(x => x.props.why)) legend = legend.filter(e => !mine(e) || 'area' in e && e.area === 'layer'); }
  return { ...d, marks, area, legend };
}
