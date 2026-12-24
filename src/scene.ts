// A scene is the result of a layout: marks with a position and a role, but no colours and no fonts.
// A style (style.ts) gives each role its look, and paint.ts makes the SVG.

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

export const BOX_ROLES = ['input', 'service', 'store', 'external', 'security', 'managed', 'endpoint', 'step',
  'zone', 'admin', 'network', 'phase', 'fragment', 'tab', 'activation', 'total', 'increase', 'decrease', 'task', 'bar', 'table', 'header', 'chip', 'molecule', 'process', 'sink', 'compartment', 'tag',
  'heading', 'leaf', 'level', 'focus', 'full', 'write', 'read', 'none'] as const;
export const LINE_ROLES = ['flow', 'return', 'async', 'private', 'peering', 'lifeline', 'grid', 'subgrid', 'axis', 'divider', 'carry', 'marker', 'rule', 'branch', 'limit'] as const;
export const TEXT_ROLES = ['title', 'eyebrow', 'name', 'sub', 'label', 'zone', 'lane', 'guard', 'tick', 'value', 'category', 'row', 'month', 'legend', 'legendTitle', 'chip', 'body'] as const;
/** Shapes that are not boxes: bands, layers, the faces of a solid, and dots. */
export const AREA_ROLES = ['ribbon', 'layer', 'solid', 'left', 'right', 'edge', 'floor', 'road', 'dot', 'ring', 'set', 'overlap', 'slab', 'bridge', 'curve'] as const;
export type BoxRole = typeof BOX_ROLES[number];
export type AreaRole = typeof AREA_ROLES[number];
export type LineRole = typeof LINE_ROLES[number];
export type TextRole = typeof TEXT_ROLES[number];

/** Values that the drawing repeats as `data-` attributes, so that a checker can read them. */
export type Data = Record<string, string>;

export type BoxMark = { t: 'box'; role: BoxRole; box: Box; focal?: boolean; optional?: boolean; name?: string[]; sub?: string[]; /** The side of the text, if it is not the usual side of the style. */ align?: 'start' | 'middle'; /** The kind of the node, in its corner. */ tag?: string; group?: Data; data?: Data; /** Takes the colour of an area, for the legend. */ area?: { area: AreaRole; focal?: boolean; tone?: number } };
export type LineMark = { t: 'line'; role: LineRole; points: Pt[]; focal?: boolean; arrow?: boolean; /** The mark at the end is a circle, or there is an arrowhead at each end. */ head?: 'circle' | 'both'; hops?: Pt[]; data?: Data };
export type TextMark = { t: 'text'; role: TextRole; text: string; at: Pt; anchor?: 'start' | 'middle' | 'end'; focal?: boolean; 
  /** An area below the text that hides the lines, and the boxes that this area is in. */ mask?: Box; on?: BoxRole[]; data?: Data; /** The text is in this box, so it takes the text colour of the box. */ in?: { role: BoxRole; focal?: boolean } };
/** A path with absolute commands, for example ['M', 0, 0], ['L', 10, 0], ['Z']. */
export type Path = [cmd: 'M' | 'L' | 'C' | 'A' | 'Z', ...numbers: number[]][];
/** `tone`: the place of a layer in the `tones` of the style, for layers that need different colours. */
export type AreaMark = { t: 'area'; role: AreaRole; path: Path; focal?: boolean; tone?: number; data?: Data };
export type CircleMark = { t: 'circle'; role: AreaRole; at: Pt; r: number; focal?: boolean };
/** Marks that belong together. `origin` is a point that a checker needs. It moves with the marks. */
export type GroupMark = { t: 'group'; data: Data; origin?: Pt; marks: Mark[] };
export type Mark = BoxMark | LineMark | TextMark | AreaMark | CircleMark | GroupMark;
export type Scene = { width: number; height: number; marks: Mark[]; data?: Data };

export const snap = (v: number, step = 4) => Math.ceil(v / step - 1e-9) * step;
export const near = (v: number, step = 4) => Math.round(v / step) * step;
export const overlaps = (a: Box, b: Box, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
