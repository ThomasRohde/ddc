// How the page looks in each style. The colours, the corners and the title font come from the style itself.
import { contrast, type Style } from '../src/style.ts';
import { STYLES } from '../src/styles/index.ts';

/** What a style does not have: the wide field at the top, the text on it, the box for a command, and thin lines. */
const PAGE: Record<string, { label: string; field: string; on: string; code: string; line: string; weight: number }> = {
  signal: { label: 'signal', field: '#c81d4e', on: '#ffffff', code: '#8f1035', line: '#cdd4e4', weight: 700 },
  nordic: { label: 'nordic', field: '#003755', on: '#ffffff', code: '#001927', line: '#c3d2db', weight: 500 },
  editorial: { label: 'editorial', field: '#2d3142', on: '#ffffff', code: '#171a26', line: '#c9ccd4', weight: 400 },
  'editorial-dark': { label: 'editorial dark', field: '#f08a59', on: '#1d202d', code: '#1d202d', line: '#565c74', weight: 400 },
  blueprint: { label: 'blueprint', field: '#0f2a4a', on: '#f2f7fd', code: '#08192e', line: '#54789f', weight: 600 },
};

export const FIRST_STYLE = 'signal', FIRST_EXAMPLE = 'architecture';
export const LOOKS = Object.entries(PAGE).map(([name, page]) => ({ name, ...page, style: STYLES[name] }));
/** One text in many tastes. A click gives the page the same look. */
export const TASTES: [string, string][] = [['#e4572e warm serif outline soft', 'sequence'], ['#0a7d5a tint round sans plain large', 'sequence'], ['#7c5cff dark solid round rounded', 'sequence'], ['#ffb000 dark mono sharp grid thin', 'sequence'], ['#c2185b hand thick paper #fff7e6', 'sequence'], ['#111111 sharp thick capitals mono', 'sequence']];
/** The examples with a small drawing below the editor. */
export const TILES = ['sequence', 'gantt', 'sankey', 'exploded', 'journey', 'fishbone', 'treemap', 'venn'];

type Field = { field: string; on: string; code: string; line: string; weight: number };
const isDark = (hex: string) => contrast(hex, '#ffffff') > contrast(hex, '#000000'), part = (a: string, b: string, n: number) => '#' + [1, 3, 5].map(i => { const x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16); return Math.round(x + (y - x) * n).toString(16).padStart(2, '0'); }).join('');
/** The field for a style that the reader makes: the full colour of the focus. */
export function fieldOf(s: Style): Field {
  const { accent, ink, paper } = s.palette, field = isDark(paper) ? part(paper, accent, 0.28) : accent, on = isDark(field) ? '#ffffff' : '#000000';
  return { field, on, code: part(field, '#000000', isDark(field) ? 0.45 : 0.86), line: part(paper, ink, 0.2), weight: s.fonts.title.includes('Instrument') || s.fonts.title.includes('Hand') ? 400 : 600 };
}
export const varsOf = ({ palette: p, fonts, shape }: Style, l: Field): Record<string, string> => ({ 'color-scheme': isDark(p.paper) ? 'dark' : 'light', '--paper': p.paper, '--surface': p.surface, '--ink': p.ink, '--muted': p.muted, '--accent': p.accent, '--line': l.line, '--field': l.field, '--on-field': l.on, '--code': l.code, '--radius': `${shape.radius}px`, '--title': fonts.title, '--body': fonts.sans, '--title-weight': String(l.weight) });
/** The CSS variables of each look. */
export const looksCss = () => LOOKS.map(l => `[data-style="${l.name}"]{${Object.entries(varsOf(l.style, l)).map(([k, v]) => `${k}:${v}`).join(';')}}`).join('\n');
