// A scene is the result of a layout: marks with a position and a role, but no colours and no fonts.
// A style (style.ts) gives each role its look, and paint.ts makes the SVG.

export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

export const BOX_ROLES = ['input', 'service', 'store', 'external', 'security', 'managed', 'endpoint', 'step',
  'zone', 'admin', 'network', 'phase', 'fragment', 'tab', 'activation', 'total', 'increase', 'decrease', 'task'] as const;
export const LINE_ROLES = ['flow', 'return', 'async', 'private', 'peering', 'lifeline', 'grid', 'subgrid', 'axis', 'divider', 'carry', 'marker', 'rule'] as const;
export const TEXT_ROLES = ['title', 'eyebrow', 'name', 'sub', 'label', 'zone', 'lane', 'guard', 'tick', 'value', 'category', 'row', 'month', 'legend', 'legendTitle'] as const;
export type BoxRole = typeof BOX_ROLES[number];
export type LineRole = typeof LINE_ROLES[number];
export type TextRole = typeof TEXT_ROLES[number];

/** Values that the drawing repeats as `data-` attributes, so that a checker can read them. */
export type Data = Record<string, string>;

export type BoxMark = { t: 'box'; role: BoxRole; box: Box; focal?: boolean; optional?: boolean; name?: string[]; sub?: string[]; group?: Data; data?: Data };
export type LineMark = { t: 'line'; role: LineRole; points: Pt[]; focal?: boolean; arrow?: boolean; hops?: Pt[]; data?: Data };
export type TextMark = { t: 'text'; role: TextRole; text: string; at: Pt; anchor?: 'start' | 'middle' | 'end'; focal?: boolean; 
  /** An area below the text that hides the lines, and the boxes that this area is in. */ mask?: Box; on?: BoxRole[] };
export type Mark = BoxMark | LineMark | TextMark;
export type Scene = { width: number; height: number; marks: Mark[]; data?: Data };

export const snap = (v: number, step = 4) => Math.ceil(v / step - 1e-9) * step;
export const near = (v: number, step = 4) => Math.round(v / step) * step;
export const overlaps = (a: Box, b: Box, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
