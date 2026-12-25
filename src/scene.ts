// A scene is the result of a layout: marks with a position and a role, but no colours and no fonts.
// A style (style.ts) gives each role its look, and paint.ts makes the SVG.

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

export const BOX_ROLES = ['input', 'service', 'store', 'external', 'security', 'managed', 'endpoint', 'step',
  'zone', 'admin', 'network', 'phase', 'fragment', 'tab', 'activation', 'total', 'increase', 'decrease', 'task', 'bar', 'table', 'header', 'chip', 'molecule', 'protein', 'process', 'sink', 'compartment', 'tag',
  'terminal', 'note', 'decision', 'hub', 'stage', 'band', 'artifact',
  'column', 'cell', 'tile', 'unit', 'blank', 'region', 'card', 'heading', 'leaf', 'level', 'focus', 'full', 'write', 'read', 'none', 'bead', 'track', 'backdrop', 'problem', 'gone', 'outline'] as const;
export const LINE_ROLES = ['flow', 'return', 'async', 'private', 'peering', 'lifeline', 'grid', 'subgrid', 'axis', 'divider', 'carry', 'marker', 'rule', 'trend', 'whisker', 'median', 'spoke', 'ray', 'trace', 'branch', 'limit', 'strong', 'manual'] as const;
export const TEXT_ROLES = ['title', 'eyebrow', 'name', 'sub', 'note', 'label', 'zone', 'lane', 'guard', 'tick', 'value', 'category', 'row', 'month', 'legend', 'legendTitle', 'chip', 'heading', 'figure', 'pointName', 'body'] as const;
/** Shapes that are not boxes: bands, layers, the faces of a solid, dots, and the curves and areas of a chart. */
export const AREA_ROLES = ['ribbon', 'layer', 'solid', 'left', 'right', 'edge', 'floor', 'road', 'dot', 'ring',
  'curve', 'ranks', 'wash', 'ridge', 'web', 'orbit', 'point', 'bubble', 'speck', 'clear', 'bead', 'set', 'overlap', 'slab', 'bridge', 'stem', 'symbol', 'lineEnd', 'lineEndFull', 'component'] as const;
export type BoxRole = typeof BOX_ROLES[number];
export type AreaRole = typeof AREA_ROLES[number];
export type LineRole = typeof LINE_ROLES[number];
export type TextRole = typeof TEXT_ROLES[number];

/** Values that the drawing repeats as `data-` attributes, so that a checker can read them. */
export type Data = Record<string, string>;

export type BoxMark = { t: 'box'; role: BoxRole; box: Box; focal?: boolean; optional?: boolean; name?: string[]; sub?: string[]; /** The lines of `sub` that start a new part of the text. */ parts?: number[]; /** The line of `sub` where the reason of the focus starts. */ why?: number; /** The side of the text, if it is not the usual side of the style. */ align?: 'start' | 'middle'; /** The kind of the node, in its corner. */ tag?: string; /** A short value in the top right corner, such as x3. */ badge?: string; /** The name of an icon, on the left of the text. */ icon?: string; /** The box is the upper part of a larger box, so only its upper corners are round. */ upper?: boolean; /** Height at the bottom that the layout uses for other marks, so the name stays above it. */ foot?: number; /** From 0 to 1: how strong the fill is, between `fill` and `deep` of the style. */ level?: number; group?: Data; data?: Data; /** Takes the colour of an area, for the legend. */ area?: { area: AreaRole; focal?: boolean; tone?: number; series?: number } };
export type Arc = { rx: number; ry: number; back?: boolean };
export type LineMark = { t: 'line'; role: LineRole; points: Pt[]; focal?: boolean; arrow?: boolean; /** The mark at the end is a circle, or there is an arrowhead at each end. */ head?: 'circle' | 'both'; hops?: Pt[]; /** A curve between two points: a part of an ellipse, clockwise. `back`: the other direction. */ arc?: Arc; /** A straight line to the centre of a loop. It can slope. */ spoke?: boolean; data?: Data };
export type TextMark = { t: 'text'; role: TextRole; text: string; at: Pt; anchor?: 'start' | 'middle' | 'end'; focal?: boolean; 
  /** An area below the text that hides the lines, and the boxes that this area is in. */ mask?: Box; on?: BoxRole[]; data?: Data; /** The text is in this box, so it takes the text colour of the box. */ in?: { role: BoxRole; focal?: boolean; level?: number }; /** The text is on this area, so it is dark or light. */ over?: { role: AreaRole; focal?: boolean; tone?: number } };
/** A path with absolute commands, for example ['M', 0, 0], ['L', 10, 0], ['Z']. */
export type Path = [cmd: 'M' | 'L' | 'C' | 'A' | 'Z', ...numbers: number[]][];
/** `tone`: the place of a layer in the `tones` of the style, for layers that need different colours. `series`: the place of a line in the `series` colours. */
export type AreaMark = { t: 'area'; role: AreaRole; path: Path; focal?: boolean; tone?: number; series?: number; /** Height of the line that the shape stands on, for a checker. It moves with the shape. */ base?: number; data?: Data };
export type CircleMark = { t: 'circle'; role: AreaRole; at: Pt; r: number; focal?: boolean; series?: number; data?: Data };
/** Marks that belong together. `origin` is a point that a checker needs. It moves with the marks. `at`: the marks have their own coordinates, and this is their zero point. */
export type GroupMark = { t: 'group'; data: Data; origin?: Pt; at?: Pt; marks: Mark[] };
export type Mark = BoxMark | LineMark | TextMark | AreaMark | CircleMark | GroupMark;
export type Scene = { width: number; height: number; marks: Mark[]; data?: Data; background?: Data };

export const snap = (v: number, step = 4) => Math.ceil(v / step - 1e-9) * step;
export const near = (v: number, step = 4) => Math.round(v / step) * step;
export const overlaps = (a: Box, b: Box, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
/** Moves a mark. */
export function move(m: Mark, dx: number, dy: number): Mark {
  const b = (x: Box): Box => ({ ...x, x: x.x + dx, y: x.y + dy }), p = (q: { x: number; y: number }) => ({ x: q.x + dx, y: q.y + dy });
  if (m.t === 'group') return m.at ? { ...m, at: p(m.at) } : { ...m, origin: m.origin && p(m.origin), marks: m.marks.map(q => move(q, dx, dy)) };
  if (m.t === 'circle') return { ...m, at: p(m.at) };
  if (m.t === 'area') return { ...m, base: m.base === undefined ? undefined : m.base + dy, path: m.path.map(([c, ...v]) => c === 'A' ? [c, ...v.slice(0, 5), v[5] + dx, v[6] + dy] : [c, ...v.map((n, i) => n + (i % 2 ? dy : dx))]) };
  return m.t === 'box' ? { ...m, box: b(m.box) } : m.t === 'line' ? { ...m, points: m.points.map(p), hops: m.hops?.map(p) } : { ...m, at: p(m.at), mask: m.mask && b(m.mask) };
}
/** The marks of a group with its own coordinates, in the coordinates of the drawing. */
export const unshift = (m: Mark): Mark => m.t !== 'group' ? m : { ...m, at: undefined, marks: m.marks.map(q => unshift(m.at ? move(q, m.at.x, m.at.y) : q)) };
/** The path of a curved line. */
export const arcPath = (p: Pt[], arc: Arc): Path => [['M', p[0].x, p[0].y], ['A', arc.rx, arc.ry, 0, 0, arc.back ? 0 : 1, p[1].x, p[1].y]];
