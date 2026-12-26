// A style is plain data: it gives each role in a scene its look. It can be a JSON file.
//
// Colours are the name of a palette colour ("ink"), a palette colour with an opacity ("ink@0.05"),
// a hex value ("#1b4f9c") or "none".
import { AREA_ROLES, BOX_ROLES, LINE_ROLES, TEXT_ROLES, snap, type AreaRole, type BoxRole, type LineRole, type TextMark, type TextRole } from './scene.ts';
import { near } from './language/check.ts';
import { places, WORDS, type Word } from './words.ts';

export const PALETTE = ['paper', 'surface', 'ink', 'muted', 'soft', 'accent', 'link'] as const;
export type Palette = Record<typeof PALETTE[number], string>;
export type FontRole = 'title' | 'sans' | 'mono';
export type TextLook = { font: FontRole; size: number; weight?: number; tracking?: number; upper?: boolean; color: string };
export type BoxLook = { fill: string; stroke: string; width?: number; dash?: string; radius?: number; shape?: 'rect' | 'pill' | 'cylinder' | 'cut' | 'diamond' | 'chevron'; name?: string; sub?: string; /** The strongest fill of a box that shows a quantity. `fill` is then the weakest one. Both have the same colour, with a different opacity. */ deep?: string; /** What changes if the box is focal, after the general changes. */ focal?: Omit<BoxLook, 'focal'> | Partial<BoxLook> };
export type LineLook = { stroke: string; width?: number; dash?: string; arrow?: 'filled' | 'open'; /** Width if the line is focal. */ focalWidth?: number };
export type AreaLook = { fill: string; stroke?: string; width?: number; /** Fill and stroke of a focal shape. */ focal?: string; focalStroke?: string; focalWidth?: number };
export type Style = {
  name: string; description: string;
  palette: Palette;
  fonts: Record<FontRole, string>;
  /** One font for each role in a PowerPoint file. PowerPoint cannot load web fonts, so use fonts that the readers have. */
  officeFonts: Record<FontRole, string>;
  /** Average width of one character, in em. A layout uses it to give each text sufficient space. */
  em: Record<FontRole, number>;
  /** Address of the web fonts. Leave it empty to use only the fonts on the computer of the reader. */
  webFonts: string;
  background: 'plain' | 'grid' | 'dots';
  text: Record<TextRole, TextLook>;
  boxes: Record<BoxRole, BoxLook>;
  lines: Record<LineRole, LineLook>;
  areas: Record<AreaRole, AreaLook>;
  /** Fills for layers that touch, from the largest layer to the smallest one. A layer that is `focal` does not use them. */
  tones: string[];
  /** Line colours for the series of a chart that are not `focal`. */
  series: string[];
  /** What changes on an item that is `focal`, and on a node that is `optional`. */
  focal: { box: Partial<BoxLook>; line: Partial<LineLook>; text: string };
  optional: Partial<BoxLook>;
  /** `radius`: corners of a box. `bend`: corners of an arrow. `head`: length of an arrowhead. */
  shape: { radius: number; bend: number; head: number };
  /** Smallest node, and the space between its border and its text. */
  node: { width: number; height: number; pad: number; maxText: number; /** Size of an icon. */ icon: number; align: 'middle' | 'start'; /** Write the kind of a node, such as STORE, in its corner. Then the legend does not have the kinds. */ tags: boolean };
  /** Your own words in place of the English words that the program writes, such as those of the legend. */
  words: Partial<Record<Word, string>>;
};

/** The names in each part of a style. TypeScript finds a name that is missing here. */
const names = <T>(o: Record<keyof T, true>) => Object.keys(o), FONTS = names<Record<FontRole, 0>>({ title: true, sans: true, mono: true });
const BOX = names<BoxLook>({ fill: true, stroke: true, width: true, dash: true, radius: true, shape: true, name: true, sub: true, deep: true, focal: true });
const LINE = names<LineLook>({ stroke: true, width: true, dash: true, arrow: true, focalWidth: true });
const PARTS: Record<string, string[]> = {
  '': names<Style>({ name: true, description: true, palette: true, fonts: true, officeFonts: true, em: true, webFonts: true, background: true, text: true, boxes: true, lines: true, areas: true, tones: true, series: true, focal: true, optional: true, shape: true, node: true, words: true }),
  fonts: FONTS, officeFonts: FONTS, em: FONTS, 'text.*': names<TextLook>({ font: true, size: true, weight: true, tracking: true, upper: true, color: true }), 'boxes.*': BOX, 'boxes.*.focal': BOX, 'lines.*': LINE,
  'areas.*': names<AreaLook>({ fill: true, stroke: true, width: true, focal: true, focalStroke: true, focalWidth: true }), focal: names<Style['focal']>({ box: true, line: true, text: true }), 'focal.box': BOX, 'focal.line': LINE, optional: BOX,
  shape: names<Style['shape']>({ radius: true, bend: true, head: true }), node: names<Style['node']>({ width: true, height: true, pad: true, maxText: true, icon: true, align: true, tags: true }),
};
const SHAPES: Record<NonNullable<BoxLook['shape']>, true> = { rect: true, pill: true, cylinder: true, cut: true, diamond: true, chevron: true }, GROUNDS: Record<Style['background'], true> = { plain: true, grid: true, dots: true };
/** The parts of a style file that change nothing, because the program does not know their name or their value. A file with such a part still draws, so these are not errors. The names of colours, roles and words are in `checkStyle`. */
export function unusedParts(change: object): string[] {
  const out: string[] = [];
  const walk = (o: Record<string, unknown>, path: string) => { const form = path.replace(/^(boxes|lines|text|areas)\.[^.]+/, '$1.*'), known = PARTS[form] && [...PARTS[form], ...path ? [] : ['extends', 'taste']];
    for (const [k, v] of Object.entries(o)) { const p = path ? `${path}.${k}` : k;
      if (known && !known.includes(k)) { if (path || !k.startsWith('$')) out.push(`${p} is not a part of a style, so it changes nothing.${near(k, known) || ` Use: ${known.join(', ')}.`}`); continue; }
      const values = k === 'shape' && path ? SHAPES : p === 'background' ? GROUNDS : null; if (values && !(typeof v === 'string' && Object.hasOwn(values, v))) out.push(`${p} is ${JSON.stringify(v)}, so it changes nothing. Use: ${Object.keys(values).join(', ')}.`);
      if (isObject(v) && p !== 'taste') walk(v, p); } };
  walk(change as Record<string, unknown>, ''); return out;
}
/** Stops if a style file or one of its parts is not an object. */
export function objects(change: unknown): void {
  if (!isObject(change)) throw new Error('a style file must have a JSON object, such as { "extends": "signal", "palette": { "accent": "#005f73" } }.');
  for (const k of ['palette', 'fonts', 'officeFonts', 'em', 'text', 'boxes', 'lines', 'areas', 'focal', 'optional', 'shape', 'node', 'words']) { const v = change[k]; if (v === undefined) continue; if (!isObject(v)) throw new Error(`${k} must be an object, such as "${k}": { ... }.`);
    if (['text', 'boxes', 'lines', 'areas'].includes(k)) for (const [r, look] of Object.entries(v)) if (look !== undefined && !isObject(look)) throw new Error(`${k}.${r} must be an object, such as "${r}": { ... }.`); }
}

type Deep<T> = { [K in keyof T]?: T[K] extends object ? Deep<T[K]> : T[K] };
export type StyleChange = Deep<Style>;

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
export function extend(base: Style, change: StyleChange): Style {
  const merge = (a: any, b: any): any => { const out = { ...a }; for (const k of Object.keys(b)) if (b[k] !== undefined) out[k] = isObject(a?.[k]) && isObject(b[k]) ? merge(a[k], b[k]) : b[k]; return out; };
  return merge(base, change);
}

// ---------------------------------------------------------------- colours
const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export function color(style: Style, ref: string): string {
  if (ref === 'none' || HEX.test(ref)) return ref;
  const [name, alpha] = ref.split('@'), hex = HEX.test(name) ? name : style.palette[name as keyof Palette];
  if (!hex) throw new Error(`the colour "${ref}" is not known. Use one of: ${PALETTE.join(', ')}, or a hex value such as "#1b4f9c".`);
  return alpha ? `rgba(${rgb(hex).join(',')},${alpha})` : hex;
}
/** The colour that the reader sees when `ref` is on top of `under`. */
export function solid(style: Style, ref: string, under: string): string {
  const c = color(style, ref); if (c === 'none') return under; if (HEX.test(c)) return c;
  const [r, g, b, a] = c.slice(5, -1).split(',').map(Number), u = rgb(under);
  return '#' + [r, g, b].map((v, i) => Math.round(v * a + u[i] * (1 - a)).toString(16).padStart(2, '0')).join('');
}
export function contrast(a: string, b: string): number {
  const lum = (h: string) => { const [r, g, b] = rgb(h).map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
}

// ---------------------------------------------------------------- looks after `focal` and `optional`
export function boxLook(s: Style, role: BoxRole, focal?: boolean, optional?: boolean, level?: number): BoxLook {
  const own = s.boxes[role], look: BoxLook = { ...own, ...(optional ? { name: undefined, sub: undefined, ...s.optional } : {}), ...(focal ? { name: undefined, sub: undefined, ...s.focal.box, ...(optional ? { dash: '5,4' } : {}) } : {}), ...(focal && own.stroke === 'none' ? { stroke: 'none' } : {}), ...(focal ? own.focal : {}) };
  if (!own.deep || focal) return look;
  // The text in a box that shows a quantity is dark or light: the one that is easier to read on this fill.
  const opacity = (ref: string) => Number(ref.split('@')[1] ?? 1), a = opacity(own.fill), fill = level === undefined ? own.fill : `${own.fill.split('@')[0]}@${Math.round((a + (opacity(own.deep) - a) * level) * 1000) / 1000}`;
  const under = solid(s, fill, s.palette.paper), name = contrast(s.palette.ink, under) >= contrast(s.palette.paper, under) ? 'ink' : 'paper';
  return { ...look, fill, name: own.name ?? name, sub: own.sub ?? (name === 'ink' && contrast(s.palette.muted, under) >= 4.5 ? 'muted' : name) };
}
export const lineLook = (s: Style, role: LineRole, focal?: boolean): LineLook => ({ ...s.lines[role], ...(focal ? s.focal.line : {}), ...(focal && s.lines[role].focalWidth ? { width: s.lines[role].focalWidth } : {}) });
/** The colours of a shape that is not a box. */
export function areaLook(s: Style, m: { role: AreaRole; focal?: boolean; tone?: number; series?: number }): AreaLook {
  const a = s.areas[m.role], focal = m.focal && !!a.focal, line = m.series !== undefined && !m.focal ? s.series[m.series % s.series.length] : undefined;
  return { ...a, fill: focal ? a.focal! : m.tone !== undefined ? s.tones[m.tone % s.tones.length] : line && a.fill !== 'none' ? `${line}@${a.fill.split('@')[1] ?? 1}` : a.fill, stroke: m.focal && a.focalStroke || line || a.stroke, width: m.focal && a.focalWidth || a.width };
}
/** The colour of a text, if it is not the usual colour of its role. */
export function textInk(s: Style, m: TextMark): string | undefined {
  if (m.over) { const under = solid(s, areaLook(s, m.over).fill, s.palette.paper); return contrast(s.palette.ink, under) >= contrast(s.palette.paper, under) ? 'ink' : 'paper'; }
  return (m.in && boxLook(s, m.in.role, m.in.focal, false, m.in.level)[m.role === 'sub' ? 'sub' : 'name']) ?? (m.focal ? s.focal.text : undefined);
}
const NODE_ROLES: BoxRole[] = ['input', 'service', 'store', 'external', 'security', 'managed', 'endpoint', 'step', 'table', 'header', 'molecule', 'protein', 'process', 'tag', 'terminal', 'note', 'decision', 'hub', 'stage', 'band', 'artifact', 'heading', 'leaf', 'level', 'focus', 'full', 'write', 'read', 'none', 'bead', 'problem', 'gone'];

/** Finds errors in a style: unknown names, bad colours, and text or arrows that are too weak to read. */
export function checkStyle(style: Style): string[] {
  const out: string[] = [];
  const TEXT = /[<>"&{}\\]/;
  for (const [k, v] of Object.entries(style.palette)) { if (!(PALETTE as readonly string[]).includes(k)) out.push(`palette.${k} is not a palette colour. Use: ${PALETTE.join(', ')}.`); if (!HEX.test(v)) out.push(`palette.${k} is "${v}". Write a hex value with 6 digits, such as "#1b4f9c".`); }
  if (out.length) return out;
  const groups = [['boxes', BOX_ROLES], ['lines', LINE_ROLES], ['text', TEXT_ROLES], ['areas', AREA_ROLES]] as const;
  for (const [group, roles] of groups) for (const k of Object.keys(style[group])) if (!(roles as readonly string[]).includes(k)) out.push(`${group}.${k} is not known. Use: ${roles.join(', ')}.`);
  const seen = (path: string, ref: unknown) => { try { color(style, String(ref)); return true; } catch (e) { out.push(`${path}: ${(e as Error).message}`); return false; } };
  const walk = (o: unknown, path: string): void => { if (isObject(o)) for (const [k, v] of Object.entries(o)) { const p = path ? `${path}.${k}` : k;
    if (typeof v === 'number' && !(Number.isFinite(v) && (v >= 0 || k === 'tracking'))) out.push(`${p} is not a correct number.`);
    if (typeof v === 'string' && k !== 'description' && k !== 'webFonts' && path !== 'words' && TEXT.test(v)) out.push(`${p} has a character that is not permitted.`);
    if (['fill', 'stroke', 'color', 'focalStroke', 'deep'].includes(k) || path.startsWith('areas') && k === 'focal' || (path.startsWith('boxes') || path === 'focal.box' || path === 'optional') && ['name', 'sub'].includes(k) || p === 'focal.text') seen(p, v);
    walk(v, p); } };
  walk(style, '');
  if (!Array.isArray(style.tones) || style.tones.length < 6) out.push('tones must have 6 colours or more.'); else style.tones.forEach((t, i) => seen(`tones[${i}]`, t));
  if (!Array.isArray(style.series) || style.series.length < 5) out.push('series must have 5 colours or more.'); else for (const [i, c] of style.series.entries()) if (!HEX.test(c) && !Object.hasOwn(style.palette, c)) out.push(`series[${i}] is "${c}". Write a palette colour or a hex value with 6 digits.`);
  for (const [k, b] of Object.entries(style.boxes)) if (b.deep && b.deep.split('@')[0] !== b.fill.split('@')[0]) out.push(`boxes.${k}.deep must have the same colour as its fill, with a different opacity.`);
  if (style.webFonts && !/^https:\/\/[^\s"'<>]+$/.test(style.webFonts)) out.push('webFonts must be an https address.');
  for (const [k, v] of Object.entries(style.words)) { const same = (a: string, b: string) => places(a).sort().join() === places(b).sort().join();
    if (!(WORDS as readonly string[]).includes(k)) out.push(`words: the program does not write "${k}".${near(k, WORDS)} "saydraw styles words" shows all words.`);
    else if (typeof v !== 'string' || !v.trim()) out.push(`words: "${k}" has no text.`); else if (!same(k, v)) out.push(`words: "${k}" and "${v}" must have the same names in braces.`); }
  if (out.length) return out;

  // One weak colour is in many parts, so there is one message for each colour.
  const found = new Map<string, { paths: string[]; c: number; min: number }>();
  const paper = style.palette.paper, weak = (path: string, fg: string, bg: string, min: number) => { const c = contrast(fg, bg); if (c >= min) return; const x = found.get(fg); if (!x) found.set(fg, { paths: [path], c, min }); else { if (!x.paths.includes(path)) x.paths.push(path); if (c / min < x.c / x.min) { x.c = c; x.min = min; } } };
  for (const [k, t] of Object.entries(style.text)) weak(`text.${k}`, solid(style, t.color, paper), paper, 4.5);
  weak('focal.text', solid(style, style.focal.text, paper), paper, 4.5);
  for (const role of NODE_ROLES) for (const focal of role === 'hub' || role === 'stage' ? [false] : [false, true]) { const b = boxLook(style, role, focal), bg = solid(style, b.fill, paper), p = `boxes.${role}${focal ? ' (focal)' : ''}`;
    weak(`${p} name`, solid(style, b.name ?? style.text.name.color, bg), bg, 4.5); weak(`${p} sub`, solid(style, b.sub ?? style.text.sub.color, bg), bg, 4.5); }
  style.series.slice(0, 5).forEach((c, i) => weak(`series[${i}]`, solid(style, c, paper), paper, 2.6));
  for (const role of ['column', 'cell', 'tile', 'unit', 'card'] as const) for (const [focal, level] of [[false, 0], [false, 1], [true, 0]] as const) { const b = boxLook(style, role, focal, false, level), bg = solid(style, b.fill, paper); if (b.name) weak(`boxes.${role} name`, solid(style, b.name, bg), bg, 4.2); }
  for (const role of ['flow', 'return', 'async', 'private', 'peering'] as const) for (const focal of [false, true]) weak(`lines.${role}${focal ? ' (focal)' : ''}`, solid(style, lineLook(style, role, focal).stroke, paper), paper, 3);
  for (const [colour, { paths: p, c, min }] of found) out.push(`${p.length > 4 ? `${p.slice(0, 3).join(', ')} and ${p.length - 3} more` : p.join(', ')} ${p.length > 1 ? 'are' : 'is'} too weak${p.length > 1 ? ` with the colour ${colour}` : ''}: contrast ${c.toFixed(1)}, and the minimum is ${min}. Make it darker or lighter.`);
  return out;
}

// ---------------------------------------------------------------- text size
const WIDE = /[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}|[\u{20000}-\u{3fffd}]/u;
const ZERO = /\p{Mn}|\p{Me}|\u200d|\ufe0f/u;
const MONO = /mono|consol|courier|menlo|monaco/i;
/** Width of a letter, compared with a usual small letter. The values fit Geist, Arial and similar fonts. */
const letter = (c: string) => /[ijlI.,:;'|!\u00b7 ]/.test(c) ? 0.55 : /[frt()[\]\-1/"]/.test(c) ? 0.76 : /[mwMW@%\u00e6\u00c6]/.test(c) ? 1.5 : /\p{Lu}/u.test(c) ? 1.2 : 1;
/** Capitals, but a unit keeps its form: kWh, dB or km does not become KWH, DB or KM. */
const UNIT = /^\W*(?:[a-z]{1,2}[A-Z][a-z]{0,2}|[MGT](?:Wh|Hz)|k[mg]|[cm]m|m[gls]|[kc]?m[\u00b2\u00b3]|(?:km|m)\/[hs])\W*$/;
/** A name from a program, such as getUser(), user_id, /login or config.json. Its small letters have a meaning. */
const CODE = /[a-z][A-Z]|[(){}=<>$]|\w_\w|\w\.[a-z]|^\W*[/.@]\w|\w\/\w*[/{:]/;
const isCode = (w: string) => CODE.test(w) && !/^\([a-z]+\)?[,.:]?$|^[a-z]+\)[,.:]?$/i.test(w);
/** A text with a name from a program stays as it is, because half a text in capitals reads badly. */
export const upper = (text: string): string => { const words = text.split(/(\s+)/); return words.some(w => !UNIT.test(w) && isCode(w)) ? text : words.map(w => UNIT.test(w) ? w : w.toUpperCase()).join(''); };
function width(style: Style, role: TextRole, text: string, scale: (c: string) => number): number {
  const t = style.text[role], em = style.em[t.font], bold = (t.weight ?? 400) >= 700 ? 1.04 : 1, mono = MONO.test(style.fonts[t.font]); let w = 0;
  for (const c of t.upper ? upper(text) : text) w += ZERO.test(c) ? 0 : (WIDE.test(c) ? 1 : em * bold * (mono ? 1 : scale(c))) + (t.tracking ?? 0);
  return w * t.size;
}
/** The nearest estimate of the width of a text in px, for the space between texts. */
export const textLength = (style: Style, role: TextRole, text: string) => width(style, role, text, letter);
/** Width of a text in px. It is a budget, not a measurement, so it is the same on each computer. A narrow letter gets the space of a usual one, because the font of the reader can be different. */
export const textWidth = (style: Style, role: TextRole, text: string) => Math.max(width(style, role, text, () => 1), textLength(style, role, text));
/** Divides a text into lines that are not wider than `max`, at the spaces. */
/** A line break in the text stays a line break. */
export function wrap(style: Style, role: TextRole, text: string, max: number): string[] {
  if (text.includes('\n')) return text.split('\n').flatMap(t => wrap(style, role, t, max));
  const lines: string[] = []; let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) { const next = line ? `${line} ${word}` : word; if (line && textWidth(style, role, next) > max) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line); return lines.length ? lines : [''];
}
export const lineHeight = (style: Style, role: TextRole) => style.text[role].size * 1.25;

/** The small box with the kind of a node. It is 8 px from the top left corner. */
export const tagSize = (style: Style, tag: string) => ({ w: snap(textWidth(style, 'chip', tag) + 8), h: snap(style.text.chip.size + 4) });
/** What a node has in addition to its name: a tag and a badge at the top, and space for other marks at the bottom. */
export type Extra = { tag?: string; badge?: string; icon?: string; foot?: number };
/** The width that an icon takes from the text beside it. */
export const iconRoom = (style: Style, x: Extra) => x.icon ? style.node.icon + 10 : 0;
/** The middle of the text in a node. The text goes down a little if there is a tag above it, and up if there is something below it. */
export const textMiddle = (style: Style, b: { y: number; h: number }, x: Extra) => b.y + (b.h - (x.foot ?? 0)) / 2 + (x.tag || x.badge ? (tagSize(style, 'X').h + 4) / 2 : 0);

export type NodeText = { name: string[]; sub: string[]; /** The lines of `sub` that start a new part of the text. PowerPoint breaks the other lines itself. */ parts?: number[] };
/** The second text of a box, in lines. */
export function subText(style: Style, sub: string | null | undefined, max: number): { sub: string[]; parts?: number[] } {
  if (!sub?.includes('\n')) return { sub: sub ? wrap(style, 'sub', sub, max) : [] };
  const lines: string[] = [], parts: number[] = []; for (const t of sub.split('\n')) { if (lines.length) parts.push(lines.length); lines.push(...wrap(style, 'sub', t, max)); } return { sub: lines, parts };
}
/** The size that a node needs for its text. */
export function nodeSize(style: Style, name: string, sub?: string | null, x: Extra = {}): NodeText & { w: number; h: number } {
  const n = style.node, lines = { name: wrap(style, 'name', name, n.maxText), ...subText(style, sub, n.maxText) };
  const text = Math.max(x.tag || x.badge ? (x.tag ? tagSize(style, x.tag).w : 0) + (x.badge ? tagSize(style, x.badge).w : 0) + (x.tag && x.badge ? 8 : 0) - 2 * n.pad + 16 : 0, ...lines.name.map(l => textWidth(style, 'name', l)), ...lines.sub.map(l => textWidth(style, 'sub', l)));
  const height = lines.name.length * lineHeight(style, 'name') + (lines.sub.length ? 5 + lines.sub.length * lineHeight(style, 'sub') : 0);
  return { ...lines, w: Math.max(n.width, snap(Math.max(text + iconRoom(style, x), 0) + 2 * n.pad, 8)), h: Math.max(n.height, snap(height + 2 * n.pad + (x.tag || x.badge ? tagSize(style, 'X').h - 4 : 0), 8)) + (x.foot ?? 0) };
}
