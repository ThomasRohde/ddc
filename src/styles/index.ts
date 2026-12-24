// The built-in styles. Each one is data, so an author can also make one: see docs/STYLES.md.
import { extend, type Style } from '../style.ts';

const GOOGLE = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500;600&display=swap';

/** The look of diagram-design by Cathryn Lavery (MIT). See NOTICE.md. */
export const editorial: Style = {
  name: 'editorial', description: 'The original diagram-design look: quiet paper, thin lines and one orange accent.',
  palette: { paper: '#f5f5f5', surface: '#ffffff', ink: '#2d3142', muted: '#4f5d75', soft: '#5a6580', accent: '#bf4520', link: '#2e5aa8' },
  fonts: { title: "'Instrument Serif', serif", sans: "'Geist', system-ui, sans-serif", mono: "'Geist Mono', ui-monospace, monospace" },
  officeFonts: { title: 'Georgia', sans: 'Arial', mono: 'Consolas' }, em: { title: 0.45, sans: 0.6, mono: 0.62 },
  webFonts: GOOGLE, background: 'plain',
  text: {
    title: { font: 'title', size: 32, tracking: -0.02, color: 'ink' }, eyebrow: { font: 'mono', size: 10.5, weight: 500, tracking: 0.18, upper: true, color: 'muted' },
    name: { font: 'sans', size: 13, weight: 600, color: 'ink' }, sub: { font: 'mono', size: 10, color: 'muted' },
    note: { font: 'sans', size: 11.5, weight: 500, color: 'accent' },
    label: { font: 'mono', size: 9, tracking: 0.06, upper: true, color: 'soft' }, zone: { font: 'mono', size: 8.5, tracking: 0.12, upper: true, color: 'soft' },
    lane: { font: 'mono', size: 9.5, weight: 500, tracking: 0.14, upper: true, color: 'muted' }, guard: { font: 'mono', size: 9.5, tracking: 0.04, color: 'muted' },
    tick: { font: 'mono', size: 9.5, color: 'muted' }, value: { font: 'mono', size: 11, weight: 600, color: 'ink' }, category: { font: 'sans', size: 12, weight: 600, color: 'ink' },
    row: { font: 'sans', size: 12, weight: 600, color: 'ink' }, month: { font: 'sans', size: 11, weight: 600, color: 'ink' },
    legend: { font: 'sans', size: 10.5, color: 'muted' }, legendTitle: { font: 'mono', size: 9, tracking: 0.18, upper: true, color: 'muted' },
    chip: { font: 'mono', size: 7.5, tracking: 0.06, color: 'muted' }, body: { font: 'sans', size: 12, color: 'ink' },
    heading: { font: 'sans', size: 16, weight: 600, color: 'ink' }, pointName: { font: 'sans', size: 11, weight: 500, color: 'ink' }, figure: { font: 'sans', size: 56, weight: 600, tracking: -0.03, color: 'ink' },
  },
  boxes: {
    input: { fill: 'muted@0.10', stroke: 'soft', radius: 20 }, service: { fill: 'surface', stroke: 'ink' }, store: { fill: 'ink@0.14', stroke: 'ink' },
    external: { fill: 'none', stroke: 'muted', width: 1.2, dash: '6,4' }, security: { fill: 'link@0.06', stroke: 'link' },
    managed: { fill: 'ink@0.05', stroke: 'muted' }, endpoint: { fill: 'surface', stroke: 'ink' }, step: { fill: 'surface', stroke: 'ink' },
    zone: { fill: 'ink@0.02', stroke: 'ink@0.10', width: 0.8, radius: 8 }, admin: { fill: 'ink@0.02', stroke: 'ink@0.28', width: 0.8, dash: '4,4', radius: 4 },
    network: { fill: 'ink@0.02', stroke: 'ink@0.22', width: 0.8, radius: 8 }, phase: { fill: 'ink@0.02', stroke: 'ink@0.10', width: 0.8 },
    fragment: { fill: 'ink@0.02', stroke: 'ink@0.22', radius: 4 }, tab: { fill: 'paper', stroke: 'ink@0.22', radius: 2 }, activation: { fill: 'ink@0.06', stroke: 'muted', width: 0.8, radius: 0 },
    total: { fill: 'ink@0.80', stroke: 'ink', radius: 0 }, increase: { fill: 'muted@0.45', stroke: 'muted', radius: 0, focal: { fill: 'accent' } }, decrease: { fill: 'paper', stroke: 'muted', width: 1.6, radius: 0, focal: { fill: 'accent@0.25' } },
    task: { fill: 'muted@0.35', stroke: 'muted', radius: 4, focal: { fill: 'accent' } },
    bar: { fill: 'ink', stroke: 'none', radius: 0 }, table: { fill: 'surface', stroke: 'ink' }, header: { fill: 'ink@0.05', stroke: 'none' }, chip: { fill: 'none', stroke: 'ink@0.35', width: 0.8, radius: 2 },
    molecule: { fill: 'surface', stroke: 'ink', shape: 'pill' }, protein: { fill: 'ink@0.07', stroke: 'ink', radius: 10 }, process: { fill: 'surface', stroke: 'ink', radius: 2 }, sink: { fill: 'none', stroke: 'none' }, compartment: { fill: 'ink@0.02', stroke: 'ink@0.20', width: 0.8, radius: 8 },
    tag: { fill: 'surface', stroke: 'ink@0.12', width: 0.8, radius: 2 },
    heading: { fill: 'ink', stroke: 'ink', name: 'paper', sub: 'paper' }, leaf: { fill: 'ink@0.05', stroke: 'muted' }, level: { fill: 'ink@0.03', stroke: 'ink@0.35', radius: 8 }, focus: { fill: 'accent@0.06', stroke: 'accent', width: 1.4, radius: 8 },
    full: { fill: 'ink', stroke: 'ink', name: 'paper', sub: 'paper', radius: 4 }, write: { fill: 'ink@0.20', stroke: 'ink@0.20', sub: 'ink', radius: 4 }, read: { fill: 'ink@0.07', stroke: 'ink@0.07', radius: 4 }, none: { fill: 'none', stroke: 'ink@0.15', name: 'soft', width: 0.8, radius: 4 },
    bead: { fill: 'surface', stroke: 'ink', shape: 'pill' }, track: { fill: 'ink@0.12', stroke: 'none', radius: 0 }, backdrop: { fill: 'ink@0.04', stroke: 'none', radius: 0 },
    column: { fill: 'ink@0.12', deep: 'ink@0.45', stroke: 'muted', radius: 2 }, cell: { fill: 'ink@0.05', deep: 'ink@0.45', stroke: 'none', radius: 2, focal: { fill: 'accent', name: 'paper', sub: 'paper' } },
    tile: { fill: 'ink@0.04', deep: 'ink@0.16', stroke: 'ink@0.30', radius: 2, focal: { width: 1.5 } }, unit: { fill: 'ink', stroke: 'none', radius: 2, name: 'paper', focal: { fill: 'accent' } }, blank: { fill: 'ink@0.03', stroke: 'ink@0.25', width: 0.8, radius: 2 },
    region: { fill: 'none', stroke: 'none', radius: 0, focal: { fill: 'accent@0.06' } }, card: { fill: 'surface', stroke: 'ink@0.30', radius: 6 },
    terminal: { fill: 'muted@0.10', stroke: 'soft', shape: 'pill' }, decision: { fill: 'surface', stroke: 'ink', shape: 'diamond' }, hub: { fill: 'ink', stroke: 'ink', name: 'paper', sub: 'paper' },
    stage: { fill: 'ink', stroke: 'none', name: 'paper', sub: 'paper', shape: 'chevron' }, band: { fill: 'ink@0.05', stroke: 'ink@0.20', width: 0.8 }, artifact: { fill: 'ink@0.05', stroke: 'ink@0.20', width: 0.8, radius: 4 },
  },
  areas: {
    ribbon: { fill: 'muted@0.18', stroke: 'paper', focal: 'accent@0.28' }, layer: { fill: 'ink@0.6', stroke: 'paper', focal: 'accent' },
    solid: { fill: 'surface', stroke: 'ink', width: 1.2, focalStroke: 'accent' }, left: { fill: 'ink@0.07', focal: 'accent@0.20' }, right: { fill: 'ink@0.15', focal: 'accent@0.32' }, edge: { fill: 'none', stroke: 'ink@0.55', width: 0.8, focalStroke: 'accent@0.70' },
    floor: { fill: 'none', stroke: 'ink@0.22', width: 0.8, focal: 'accent@0.12', focalStroke: 'accent@0.50' }, road: { fill: 'ink@0.07' },
    dot: { fill: 'ink', stroke: 'ink', focal: 'accent', focalStroke: 'accent' }, ring: { fill: 'paper', stroke: 'ink', width: 1.5 }, component: { fill: 'paper', stroke: 'ink', width: 1.5, focal: 'paper', focalStroke: 'accent' },
    lineEnd: { fill: 'paper', stroke: 'muted', width: 1.2, focalStroke: 'accent' }, lineEndFull: { fill: 'muted', stroke: 'muted', focal: 'accent', focalStroke: 'accent' },
    curve: { fill: 'none', stroke: 'ink', width: 1.6, focalStroke: 'accent', focalWidth: 2.4 }, ranks: { fill: 'none', stroke: 'ink@0.68', width: 1.2, focalStroke: 'accent', focalWidth: 2.4 }, wash: { fill: 'ink@0.06', focal: 'accent@0.08' }, ridge: { fill: 'ink@0.12', stroke: 'ink@0.72', width: 1.2, focal: 'accent@0.16', focalStroke: 'accent', focalWidth: 2.4 },
    web: { fill: 'ink@0.08', stroke: 'ink', width: 1.6, focal: 'accent@0.18', focalStroke: 'accent', focalWidth: 2.4 }, orbit: { fill: 'none', stroke: 'ink@0.14', width: 0.8 },
    point: { fill: 'muted@0.20', stroke: 'muted', focal: 'accent', focalStroke: 'accent' }, bubble: { fill: 'ink@0.18', stroke: 'muted', focal: 'accent@0.18', focalStroke: 'accent', focalWidth: 1.5 }, speck: { fill: 'ink@0.55', stroke: 'muted', width: 0.75, focal: 'accent', focalStroke: 'accent' }, clear: { fill: 'paper', stroke: 'none' }, bead: { fill: 'paper', stroke: 'muted', width: 1.2, focalStroke: 'accent' },
    set: { fill: 'ink@0.05', stroke: 'ink', width: 1.2 }, overlap: { fill: 'ink@0.08', focal: 'accent@0.20', stroke: 'none', focalStroke: 'accent', width: 1.6 },
    slab: { fill: 'ink@0.07', stroke: 'ink@0.45', focal: 'accent@0.16', focalStroke: 'accent' }, bridge: { fill: 'ink@0.05', focal: 'accent@0.08' }, stem: { fill: 'ink@0.36', focal: 'accent' }, symbol: { fill: 'surface', stroke: 'ink', width: 1.2, focal: 'accent@0.12', focalStroke: 'accent' },
  },
  tones: ['ink@0.80', 'ink@0.50', 'ink@0.30', 'ink@0.65', 'ink@0.40', 'ink@0.18'],
  series: ['#5e7a9b', '#7c8f6f', '#6e6479', '#b8915a', '#9c6b50'],
  lines: {
    flow: { stroke: 'muted', width: 1.2 }, return: { stroke: 'muted', width: 1.2, dash: '5,4' }, async: { stroke: 'muted', width: 1.2, dash: '2,3', arrow: 'open' },
    private: { stroke: 'link', width: 1, dash: '4,3' }, peering: { stroke: 'muted', width: 1.2, dash: '4,3' }, lifeline: { stroke: 'ink@0.22', dash: '3,3' },
    grid: { stroke: 'ink@0.08', width: 0.8 }, subgrid: { stroke: 'ink@0.05', width: 0.6 }, axis: { stroke: 'ink@0.25' }, divider: { stroke: 'ink@0.20', dash: '4,3' },
    carry: { stroke: 'ink@0.55' }, marker: { stroke: 'muted', dash: '4,3' }, rule: { stroke: 'ink@0.12', width: 0.8 }, branch: { stroke: 'muted', width: 1.2 }, limit: { stroke: 'ink@0.75', width: 1.8 },
    trend: { stroke: 'ink@0.68', width: 1.2, focalWidth: 2.4 }, whisker: { stroke: 'ink@0.60', width: 1.2 }, median: { stroke: 'ink', width: 2 }, spoke: { stroke: 'ink@0.16', width: 0.8 }, ray: { stroke: 'muted', width: 2, focalWidth: 2.4 }, trace: { stroke: 'ink@0.30', width: 0.8, dash: '4,3' },
  },
  focal: { box: { fill: 'accent@0.18', stroke: 'accent', width: 1.8, dash: '' }, line: { stroke: 'accent', width: 1.6 }, text: 'accent' },
  optional: { fill: 'ink@0.02', stroke: 'ink@0.30', dash: '2,3' },
  shape: { radius: 6, bend: 8, head: 8 },
  node: { width: 112, height: 64, pad: 14, maxText: 176, icon: 20, align: 'middle', tags: false },
};

export const editorialDark = extend(editorial, {
  name: 'editorial-dark', description: 'The original look on dark paper.',
  palette: { paper: '#2d3142', surface: '#393e53', ink: '#f5f5f5', muted: '#bfc0c0', soft: '#949eb2', accent: '#f08a59', link: '#739fdf' },
  boxes: { service: { stroke: 'ink@0.70' }, endpoint: { stroke: 'ink@0.70' }, step: { stroke: 'ink@0.70' }, fragment: { fill: 'ink@0.04' }, table: { stroke: 'ink@0.70' }, molecule: { stroke: 'ink@0.70' }, protein: { fill: 'ink@0.14', stroke: 'ink@0.70' }, process: { stroke: 'ink@0.70' }, decision: { stroke: 'ink@0.70' }, stage: { fill: 'soft@0.35', name: 'ink', sub: 'ink' }, column: { deep: 'ink@0.32' }, cell: { deep: 'ink@0.32' } },
  series: ['#82a0c0', '#9caf8f', '#b3a5c4', '#d3ad7a', '#b88670'],
  areas: { left: { fill: 'ink@0.03' }, right: { fill: 'paper@0.45' }, solid: { stroke: 'ink@0.70' } }, focal: { box: { fill: 'accent@0.18' } },
});

export const blueprint = extend(editorial, {
  name: 'blueprint', description: 'A technical drawing: white lines on blue grid paper, square corners and capitals.',
  palette: { paper: '#173a63', surface: '#1f4877', ink: '#f2f7fd', muted: '#c4d8ee', soft: '#a9c4e2', accent: '#ffd166', link: '#8fd3ff' },
  fonts: { title: "'Geist Mono', ui-monospace, monospace", sans: "'Geist Mono', ui-monospace, monospace" }, officeFonts: { title: 'Consolas', sans: 'Consolas' }, em: { title: 0.62, sans: 0.62 }, background: 'grid',
  text: { title: { size: 24, weight: 500, tracking: 0.02 }, name: { size: 12, weight: 500, upper: true, tracking: 0.04 }, category: { size: 11, weight: 500 }, row: { size: 11, weight: 500 }, month: { size: 10 }, legend: { size: 9.5 }, body: { size: 11 } },
  boxes: {
    input: { fill: 'none', stroke: 'ink', shape: 'cut' }, service: { fill: 'surface', stroke: 'ink' }, store: { fill: 'surface', stroke: 'ink', shape: 'cylinder' }, external: { fill: 'none', stroke: 'soft', dash: '6,3' },
    security: { fill: 'none', stroke: 'accent', dash: '2,2' }, managed: { fill: 'surface', stroke: 'ink', shape: 'cylinder' }, endpoint: { fill: 'none', stroke: 'ink' }, step: { fill: 'surface', stroke: 'ink' },
    zone: { fill: 'none', stroke: 'soft', dash: '10,3,2,3', radius: 0 }, admin: { fill: 'none', stroke: 'soft', dash: '4,4', radius: 0 }, network: { fill: 'none', stroke: 'soft', radius: 0 }, phase: { fill: 'none', stroke: 'soft', radius: 0 },
    fragment: { fill: 'none', stroke: 'soft', radius: 0 }, tab: { stroke: 'soft', radius: 0 }, activation: { fill: 'surface', stroke: 'ink' }, total: { fill: 'ink@0.30', stroke: 'ink' }, increase: { fill: 'surface', stroke: 'ink' }, decrease: { fill: 'paper', stroke: 'ink', dash: '3,2' }, task: { fill: 'surface', stroke: 'ink', radius: 0 },
    chip: { stroke: 'soft', radius: 0 }, protein: { fill: 'ink@0.16', radius: 6 }, process: { radius: 0 }, compartment: { fill: 'none', stroke: 'soft', dash: '10,3,2,3', radius: 0 }, tag: { fill: 'paper', stroke: 'ink', radius: 0 },
    leaf: { fill: 'none', stroke: 'soft' }, level: { fill: 'surface@0.45', stroke: 'soft', radius: 0 }, focus: { radius: 0 }, full: { radius: 0 }, write: { fill: 'ink@0.30', radius: 0 }, read: { fill: 'ink@0.10', radius: 0 }, none: { stroke: 'soft', dash: '2,3', radius: 0 }, track: { fill: 'surface', stroke: 'ink' }, backdrop: { fill: 'ink@0.08' },
    column: { fill: 'ink@0.10', deep: 'ink@0.32', stroke: 'ink', radius: 0 }, cell: { fill: 'ink@0.04', deep: 'ink@0.32', stroke: 'ink@0.30', radius: 0 }, tile: { fill: 'ink@0.03', deep: 'ink@0.18', stroke: 'ink', radius: 0 }, unit: { radius: 0 }, blank: { fill: 'none', stroke: 'soft', radius: 0 }, card: { fill: 'surface', stroke: 'soft', radius: 0 },
    terminal: { fill: 'none', stroke: 'ink' }, stage: { fill: 'surface', stroke: 'ink', name: 'ink', sub: 'ink' }, band: { fill: 'surface', stroke: 'soft', radius: 0 }, artifact: { fill: 'paper', stroke: 'soft', radius: 0 },
  },
  series: ['#8fd3ff', '#a9e6c3', '#d9c2ff', '#ffb3a0', '#c4d8ee'],
  areas: { ribbon: { fill: 'ink@0.16', focal: 'accent@0.45' }, solid: { stroke: 'ink', width: 1 }, ridge: { fill: 'ink@0.14', stroke: 'ink' }, ranks: { stroke: 'ink@0.80' }, bubble: { fill: 'ink@0.16', stroke: 'ink' }, point: { fill: 'ink@0.25', stroke: 'ink' }, orbit: { stroke: 'ink@0.28' }, speck: { fill: 'ink@0.70', stroke: 'ink' }, bead: { stroke: 'ink' }, left: { fill: 'paper@0.35' }, right: { fill: 'paper@0.65' }, floor: { stroke: 'soft' }, road: { fill: 'ink@0.14' }, set: { fill: 'ink@0.06' }, slab: { fill: 'surface', stroke: 'ink' }, bridge: { fill: 'ink@0.10' } },
  lines: { flow: { stroke: 'ink', width: 1 }, return: { stroke: 'ink', width: 1 }, async: { stroke: 'ink', width: 1 }, lifeline: { stroke: 'ink@0.45' }, grid: { stroke: 'ink@0.20' }, subgrid: { stroke: 'ink@0.12' }, axis: { stroke: 'ink@0.60' }, trend: { stroke: 'ink@0.80' }, spoke: { stroke: 'ink@0.28' }, ray: { stroke: 'ink' }, trace: { stroke: 'ink@0.55' }, divider: { stroke: 'soft' }, rule: { stroke: 'ink@0.35' }, branch: { stroke: 'ink', width: 1 } },
  focal: { box: { fill: 'accent@0.18', width: 2 }, line: { width: 1.8 } }, optional: { fill: 'none', stroke: 'soft', dash: '2,3' },
  shape: { radius: 0, bend: 0 }, node: { width: 120, tags: false },
});

export const signal = extend(editorial, {
  name: 'signal', description: 'A bold look for slides: solid colours, thick lines, round corners and large text.',
  palette: { paper: '#ffffff', surface: '#e9edf6', ink: '#14213d', muted: '#3f4d6b', soft: '#55617d', accent: '#c81d4e', link: '#0b6e8f' },
  fonts: { title: "'Geist', system-ui, sans-serif", mono: "'Geist', system-ui, sans-serif" }, officeFonts: { title: 'Arial', mono: 'Arial' }, em: { title: 0.6, mono: 0.58 },
  text: {
    title: { size: 34, weight: 600 }, eyebrow: { size: 13, weight: 600, tracking: 0, upper: false, color: 'accent' }, name: { size: 15 }, note: { size: 13 }, sub: { size: 11.5 }, label: { size: 11, weight: 500, tracking: 0, upper: false, color: 'muted' },
    zone: { size: 11.5, weight: 600, tracking: 0, upper: false, color: 'muted' }, lane: { size: 14, weight: 600, tracking: 0, upper: false, color: 'ink' }, guard: { size: 11.5, tracking: 0 }, tick: { size: 11 }, value: { size: 14 },
    category: { size: 13 }, row: { size: 13 }, month: { size: 12 }, legend: { size: 11.5 }, body: { size: 13 }, legendTitle: { size: 11.5, weight: 600, tracking: 0, upper: false }, heading: { size: 18 }, pointName: { size: 12, weight: 600 }, figure: { size: 64 }, chip: { size: 9.5, weight: 600, tracking: 0 },
  },
  boxes: {
    input: { fill: 'surface', stroke: 'surface', shape: 'pill' }, service: { fill: 'ink', stroke: 'ink', name: '#ffffff', sub: '#d5dbe8' }, store: { fill: 'link', stroke: 'link', name: '#ffffff', sub: '#e3f3f8' },
    external: { fill: 'paper', stroke: 'soft', width: 2 }, security: { fill: 'paper', stroke: 'accent', width: 2, dash: '6,4' }, managed: { fill: 'link', stroke: 'link', name: '#ffffff', sub: '#e3f3f8' }, endpoint: { fill: 'paper', stroke: 'link', width: 2 }, step: { fill: 'surface', stroke: 'surface' },
    zone: { fill: 'surface@0.50', stroke: 'none', radius: 16 }, admin: { fill: 'none', stroke: 'soft', width: 1.5, dash: '6,5', radius: 16 }, network: { fill: 'surface@0.55', stroke: 'soft@0.40', width: 1.5, radius: 16 }, phase: { fill: 'surface@0.50', stroke: 'none', radius: 12 },
    fragment: { fill: 'surface@0.45', stroke: 'soft@0.50', width: 1.5, radius: 12 }, tab: { fill: 'surface', stroke: 'none', radius: 8 }, activation: { fill: 'ink', stroke: 'ink', radius: 4 },
    total: { fill: 'ink', stroke: 'ink', radius: 4 }, increase: { fill: 'link', stroke: 'link', radius: 4 }, decrease: { fill: 'paper', stroke: 'link', width: 2, radius: 4 }, task: { fill: 'link', stroke: 'link', radius: 12 },
    bar: { radius: 3 }, table: { fill: 'paper', stroke: 'ink', width: 2, radius: 8 }, header: { fill: 'surface' }, chip: { fill: 'surface', stroke: 'none', radius: 4 },
    molecule: { fill: 'link', stroke: 'link', name: '#ffffff', sub: '#e3f3f8' }, protein: { fill: 'ink', stroke: 'ink', radius: 12, name: '#ffffff', sub: '#d5dbe8' }, process: { fill: 'paper', stroke: 'ink', width: 2, radius: 6 }, compartment: { fill: 'surface@0.45', stroke: 'soft@0.40', width: 1.5, radius: 16 }, tag: { fill: 'paper', stroke: 'soft@0.50', width: 1.5, radius: 8 },
    leaf: { fill: 'paper', stroke: 'soft@0.60', width: 1.5 }, level: { fill: 'link@0.07', stroke: 'link@0.40', width: 1.5, radius: 16 }, focus: { width: 2.5, radius: 16 }, full: { radius: 8 }, write: { fill: 'link', stroke: 'link', name: '#ffffff', sub: '#e3f3f8', radius: 8 }, read: { fill: 'link@0.18', stroke: 'link@0.18', radius: 8 }, none: { stroke: 'soft@0.40', width: 1.5, radius: 8 }, bead: { fill: 'link', stroke: 'link', name: '#ffffff', sub: '#e3f3f8' }, track: { fill: 'link@0.30' }, backdrop: { fill: 'surface@0.55', radius: 12 },
    column: { fill: 'link@0.30', deep: 'link', stroke: 'none', radius: 4 }, cell: { fill: 'link@0.08', deep: 'link@0.50', radius: 6 }, tile: { fill: 'link@0.08', deep: 'link@0.24', stroke: 'paper', width: 2, radius: 8 }, unit: { fill: 'link', radius: 5 }, blank: { fill: 'surface', stroke: 'none', radius: 5 }, card: { fill: 'surface', stroke: 'none', radius: 14 },
    terminal: { fill: 'ink', stroke: 'ink', name: '#ffffff', sub: '#d5dbe8' }, decision: { fill: 'paper', stroke: 'link', width: 2 }, stage: { fill: 'ink', name: '#ffffff', sub: '#ffffff' }, band: { fill: 'surface', stroke: 'none', radius: 10 }, artifact: { fill: 'paper', stroke: 'soft@0.40', width: 1, radius: 6 },
  },
  series: ['link', '#5b4a9e', '#8a5a00', '#3d7a3f', 'soft'],
  areas: { ribbon: { fill: 'link@0.28', focal: 'accent@0.55' }, layer: { width: 2 }, solid: { stroke: 'ink', width: 1.5 }, curve: { width: 3, focalWidth: 4 }, ranks: { stroke: 'link', width: 2.5, focalWidth: 5 }, web: { width: 2.5, focalWidth: 3.5 }, ridge: { fill: 'link@0.30', stroke: 'link', width: 2, focal: 'accent@0.30', focalWidth: 3 }, point: { fill: 'link', stroke: 'paper' }, bubble: { fill: 'link@0.30', stroke: 'link', width: 1.5, focal: 'accent@0.30' }, speck: { fill: 'link', stroke: 'paper' }, bead: { fill: 'link', stroke: 'link', width: 2, focal: 'accent' }, dot: { fill: 'link', stroke: 'link' }, ring: { stroke: 'link', width: 2.5 }, component: { stroke: 'link', width: 2.5 }, left: { fill: 'link@0.18' }, right: { fill: 'link@0.36' }, floor: { width: 1.5 }, set: { fill: 'link@0.14', stroke: 'link', width: 2 }, overlap: { focal: 'accent@0.24', width: 3 }, slab: { fill: 'link@0.20', stroke: 'link', width: 2, focalStroke: 'accent' }, bridge: { fill: 'link@0.10' }, stem: { fill: 'link@0.55' }, symbol: { fill: 'paper', stroke: 'link', width: 2, focal: 'accent', focalStroke: 'accent' } },
  tones: ['ink', 'link', 'link@0.72', 'soft@0.60', 'link@0.38', 'soft@0.30'],
  lines: { flow: { width: 2 }, return: { width: 2, dash: '7,5' }, async: { width: 2, dash: '2,5' }, private: { width: 2, dash: '7,5' }, peering: { width: 2 }, lifeline: { stroke: 'soft@0.50', width: 1.5, dash: '' }, grid: { stroke: 'ink@0.10', width: 1 }, axis: { stroke: 'ink@0.50', width: 1.5 }, carry: { width: 1.5 }, divider: { width: 1.5 }, marker: { stroke: 'accent', width: 2 }, trend: { stroke: 'link', width: 2, focalWidth: 4 }, whisker: { stroke: 'soft', width: 2 }, median: { width: 3 }, ray: { stroke: 'link', width: 6, focalWidth: 8 }, trace: { stroke: 'soft', width: 1.5 }, branch: { width: 2 }, limit: { width: 3 } },
  focal: { box: { fill: 'accent', stroke: 'accent', name: '#ffffff', sub: '#ffe3eb' }, line: { width: 3 } }, optional: { fill: 'paper', stroke: 'soft', width: 2, dash: '6,5', name: 'ink', sub: 'muted' },
  shape: { radius: 12, bend: 12, head: 11 }, node: { width: 136, height: 72, pad: 16, maxText: 200, icon: 24, align: 'middle', tags: false },
});

export const STYLES: Record<string, Style> = Object.fromEntries([editorial, editorialDark, blueprint, signal].map(s => [s.name, s]));
