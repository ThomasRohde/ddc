import { check, type Model, type Problem } from './language/check.ts';
import { finish } from './layout/common.ts';
import { explain } from './layout/note.ts';
import { LAYOUTS } from './layout/index.ts';
import { toHtml, toSvg, type Meta } from './paint.ts';
import { toPptx } from './pptx.ts';
import type { Scene } from './scene.ts';
import { checkStyle, extend, type Style, type StyleChange } from './style.ts';
import { STYLES } from './styles/index.ts';

export { check, extend, checkStyle, STYLES };
export type { Model, Problem, Scene, Style, StyleChange };
/** The diagram types that the program can draw. `check` knows all types of the language. */
export const DRAWN: string[] = Object.keys(LAYOUTS);

/** A change of a built-in style, as in a JSON file. */
export type StyleFile = StyleChange & { /** The style that it starts from. The usual one is "editorial". */ extends?: string };
export type Options = {
  /** The name of a built-in style, a full style, or a change of a style, such as `{ extends: 'signal', palette: { accent: '#005f73' } }`. The usual style is "editorial". */ style?: string | Style | StyleFile;
  /** Leave out the legend. */ legend?: boolean;
  /** Leave out the address of the web fonts, so that the file makes no network request. */ webFonts?: boolean;
  /** A name for the ids in the SVG. Two diagrams on one page must have different names. */ slug?: string;
};
export type Result = { ok: true; errors: []; warnings: Problem[]; svg: string; html: string; /** Makes a PowerPoint file, with shapes that a person can edit. */ pptx: () => Uint8Array<ArrayBuffer>; scene: Scene } | { ok: false; errors: Problem[]; warnings: Problem[] };

/** The message for a correct text of a type that has no layout. */
export const cannotDraw = (type: string) => `the text is correct, but this version cannot draw "${type}". It can draw: ${DRAWN.join(', ')}. Use one of these only if it has the same meaning. If not, tell the person that ddc cannot draw this diagram.`;

/** Finds a style. `extends` in a change gives the style that it starts from. */
export function resolveStyle(style: string | StyleFile = 'editorial'): Style {
  const named = (name: string) => { if (!Object.hasOwn(STYLES, name)) throw new Error(`the style "${name}" is not known. Use one of: ${Object.keys(STYLES).join(', ')}, or the path of a JSON file.`); return STYLES[name]; };
  if (typeof style === 'string') return named(style);
  const { extends: base, ...change } = style; return extend(named(base ?? 'editorial'), change);
}

/** The style of `compile`. A change must be a correct style, as in a JSON file. */
function styleOf(style: Options['style']): Style {
  // A full style of an older version can have no value for a new role. Then it is a change of the editorial style.
  const same = (k: string, v: unknown) => k === 'words' || k in (style as Style) && (typeof v !== 'object' || Object.keys(v!).every(r => r in (style as any)[k]));
  if (typeof style === 'object' && !('extends' in style) && Object.entries(STYLES.editorial).every(([k, v]) => same(k, v))) return { words: {}, ...style } as Style;
  const full = resolveStyle(style as string | StyleFile), wrong = typeof style === 'object' ? checkStyle(full) : []; if (wrong.length) throw new Error(`the style is not correct:\n${wrong.join('\n')}`); return full;
}

const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'diagram';

/** Makes SVG and HTML from the text of a diagram. The same text and options always give the same result. */
export function compile(source: string, options: Options = {}): Result {
  const { model, errors, warnings } = check(source);
  if (errors.length) return { ok: false, errors, warnings };
  const layout = Object.hasOwn(LAYOUTS, model.type) ? LAYOUTS[model.type] : undefined;
  if (!layout) return { ok: false, errors: [{ line: 1, msg: cannotDraw(model.type) }], warnings };
  let style = styleOf(options.style); if (options.webFonts === false) style = { ...style, webFonts: '' };
  const drawing = layout(model, style); if (drawing.crowded) warnings.push({ line: 1, msg: `there is no clear space for ${drawing.crowded} arrow ${drawing.crowded === 1 ? 'label' : 'labels'}. Use shorter labels or fewer arrows.` });
  for (const msg of drawing.warnings ?? []) warnings.push({ line: 1, msg });
  const scene = finish(explain(drawing, model, style), style, options.legend !== false, model.source);
  const meta: Meta = { type: model.type, title: model.title, about: model.about, slug: slugOf(options.slug ?? model.title) };
  return { ok: true, errors: [], warnings, scene, svg: toSvg(scene, style, meta), html: toHtml(scene, style, meta), pptx: () => toPptx(scene, style, meta) };
}
