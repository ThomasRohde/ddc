// How the page looks in each style. The colours, the corners and the title font come from the style itself.
import { STYLES } from '../src/styles/index.ts';

/** What a style does not have: the wide field at the top, the text on it, the box for a command, and thin lines. */
const PAGE: Record<string, { label: string; field: string; on: string; code: string; line: string; weight: number }> = {
  signal: { label: 'signal', field: '#c81d4e', on: '#ffffff', code: '#8f1035', line: '#cdd4e4', weight: 700 },
  editorial: { label: 'editorial', field: '#2d3142', on: '#ffffff', code: '#171a26', line: '#c9ccd4', weight: 400 },
  'editorial-dark': { label: 'editorial dark', field: '#f08a59', on: '#1d202d', code: '#1d202d', line: '#565c74', weight: 400 },
  blueprint: { label: 'blueprint', field: '#0f2a4a', on: '#f2f7fd', code: '#08192e', line: '#54789f', weight: 600 },
};

export const FIRST_STYLE = 'signal', FIRST_EXAMPLE = 'architecture';
export const LOOKS = Object.entries(PAGE).map(([name, page]) => ({ name, ...page, style: STYLES[name] }));
/** The examples in the list of the editor. The first eight also have a small drawing below it. */
export const TILES = ['sequence', 'gantt', 'sankey', 'exploded', 'journey', 'fishbone', 'treemap', 'venn'];
export const SHOWN = [FIRST_EXAMPLE, ...TILES, 'decision-tree', 'unit-grid', 'waterfall'];

/** The CSS variables of each look. */
export const looksCss = () => LOOKS.map(l => {
  const { palette: p, fonts, shape } = l.style;
  return `[data-style="${l.name}"]{color-scheme:${l.name === 'editorial-dark' || l.name === 'blueprint' ? 'dark' : 'light'};--paper:${p.paper};--surface:${p.surface};--ink:${p.ink};--muted:${p.muted};--accent:${p.accent};--line:${l.line};--field:${l.field};--on-field:${l.on};--code:${l.code};--radius:${shape.radius}px;--title:${fonts.title};--body:${fonts.sans};--title-weight:${l.weight}}`;
}).join('\n');
