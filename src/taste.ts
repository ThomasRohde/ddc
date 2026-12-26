// Makes a full style from a few choices of taste, such as "#005f73 round dark". The author chooses the look, and this file
// makes sure that all texts and arrows stay clear.
import { near } from './language/check.ts';
import { BOX_ROLES, type BoxRole } from './scene.ts';
import { boxLook, checkStyle, contrast, extend, lineLook, solid, type BoxLook, type Style, type StyleChange } from './style.ts';
import { STYLES } from './styles/index.ts';

/** The words of each choice. The help and the site use this list too. */
export const TASTE = {
  boxes: { outline: 'white boxes with a line', tint: 'boxes with a light colour', solid: 'boxes with a full colour' },
  light: { light: 'dark text on light paper', dark: 'light text on dark paper' },
  paper: { warm: 'paper with a little yellow', cool: 'paper with a little blue' },
  font: { sans: 'Inter', serif: 'Literata', mono: 'Geist Mono', rounded: 'Nunito', hand: 'Patrick Hand' },
  corners: { sharp: 'square corners', soft: 'small round corners', round: 'large round corners' },
  lines: { thin: 'thin lines', medium: 'usual lines', thick: 'thick lines' },
  size: { small: 'small texts', large: 'large texts, for a slide or a README' },
  letters: { capitals: 'small texts in capitals', plain: 'no text in capitals' },
  background: { blank: 'nothing behind the drawing', grid: 'a grid behind the drawing', dots: 'dots behind the drawing' },
  space: { compact: 'small boxes', roomy: 'large boxes' },
} as const;
type Words = { [K in keyof typeof TASTE]?: keyof typeof TASTE[K] };
export type Taste = Words & { /** A built-in style to start from. */ base?: string; /** The colour for the most important things. */ color?: string; /** A second colour, for other boxes. */ second?: string; /** The colour of the paper. */ sheet?: string; /** The colour of the text. */ ink?: string; /** The name of any other font. */ face?: string };

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i, full = (h: string) => (h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h).toLowerCase();
const CHOICE = new Map(Object.entries(TASTE).flatMap(([k, words]) => Object.keys(words).map(w => [w, k as keyof typeof TASTE] as const)));

/** Reads a taste, such as `#005f73 round dark font "Avenir Next"`. */
export function readTaste(text: string): Taste {
  const out: Record<string, string> = {}, parts = text.match(/"[^"]*"|[^\s,"]+/g) ?? [], stop = (msg: string): never => { throw new Error(`the taste "${text}" is not correct: ${msg}`); };
  const set = (k: string, v: string, what: string) => { if (out[k] !== undefined) stop(`there are two choices for ${what}. Remove one.`); out[k] = v; };
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].toLowerCase(), next = parts[i + 1] ?? '';
    if (p === 'paper' || p === 'ink') { if (!HEX.test(next)) stop(`write a colour after "${p}", such as ${p} ${p === 'ink' ? '#1b2a41' : '#fffaf0'}.`); set(p === 'ink' ? 'ink' : 'sheet', full(next), `the ${p}`); i++; }
    else if (p === 'font') { if (!/^"?[\p{L}\d][\p{L}\d _-]*"?$/u.test(next)) stop('write the name of a font after "font", such as font "Avenir Next".'); set('face', next.replace(/"/g, ''), 'the font'); i++; }
    else if (p.startsWith('#')) { if (!HEX.test(p)) stop(`${parts[i]} is not a colour. Write # and 6 digits, such as #005f73.`); if (out.color && out.second) stop('it has more than two colours. For the paper and the text, write "paper #fffaf0" and "ink #1b2a41".'); set(out.color ? 'second' : 'color', full(p), 'the colour'); }
    else if (Object.hasOwn(STYLES, p)) set('base', p, 'the style');
    else if (CHOICE.has(p)) { const k = CHOICE.get(p)!; set(k, p, `${k === 'light' ? 'light or dark' : k} (${Object.keys(TASTE[k]).join(', ')})`); }
    else stop(`"${parts[i]}" is not known.${near(p, [...CHOICE.keys(), ...Object.keys(STYLES), 'paper', 'ink', 'font'])} Use a colour such as #005f73, and these words: ${[...CHOICE.keys()].join(', ')}.`);
  }
  if (!parts.length) stop('it is empty. Write a colour and some words, such as "#005f73 round".');
  if (out.face && out.font) stop('there are two choices for the font. Remove one.');
  return out as Taste;
}

// ---------------------------------------------------------------- colours
const parse = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), write = (c: number[]) => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
/** `part` of `b` in `a`. */
const mix = (a: string, b: string, part: number) => { const x = parse(a), y = parse(b); return write(x.map((v, i) => v + (y[i] - v) * part)); };
type Hsl = [hue: number, saturation: number, lightness: number];
function hsl(h: string): Hsl {
  const [r, g, b] = parse(h).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  return [d ? 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
}
function hex([h, s, l]: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = (n: number) => { const k = (n + h / 30) % 12; return 255 * (l - c / 2 * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return write([x(0), x(8), x(4)]);
}
/** The same colour, but as much darker or lighter as is necessary to see it on `under`. */
function clear(color: string, under: string, least: number): string {
  if (contrast(color, under) >= least) return color;
  const to = contrast('#000000', under) > contrast('#ffffff', under) ? '#000000' : '#ffffff';
  for (let part = 0.04; part < 1; part += 0.04) { const c = mix(color, to, part); if (contrast(c, under) >= least) return c; } return to;
}
/** The text on a colour: one of these, or black or white. */
const textOn = (under: string, list: string[]) => list.find(c => contrast(c, under) >= 4.6) ?? (contrast('#000000', under) > contrast('#ffffff', under) ? '#000000' : '#ffffff');
const far = (a: string, b: string) => Math.hypot(...parse(a).map((v, i) => v - parse(b)[i]));

// ---------------------------------------------------------------- the style
type Role = keyof Style['boxes'];
const each = <T extends object>(o: Record<string, T>, f: (v: T, k: string) => Partial<T>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v, ...f(v, k) }]));
const FONT: Record<string, { css: string; office: string; em: number; web: string }> = {
  sans: { css: "'Inter', system-ui, sans-serif", office: 'Arial', em: 0.6, web: 'Inter:wght@400;500;600;700' }, serif: { css: "'Literata', Georgia, serif", office: 'Georgia', em: 0.59, web: 'Literata:wght@400;600' },
  mono: { css: "'Geist Mono', ui-monospace, monospace", office: 'Consolas', em: 0.62, web: 'Geist+Mono:wght@400;500;600' }, rounded: { css: "'Nunito', system-ui, sans-serif", office: 'Trebuchet MS', em: 0.57, web: 'Nunito:wght@400;600;700' },
  hand: { css: "'Patrick Hand', 'Comic Sans MS', cursive", office: 'Comic Sans MS', em: 0.5, web: 'Patrick+Hand' },
};

/** What the program changed to keep the drawing clear, in words for the author. */
export type Made = { style: Style; notes: string[] };
export function makeStyle(choice: Taste | string): Made {
  const t = typeof choice === 'string' ? readTaste(choice) : choice, notes: string[] = [], base = STYLES[t.base ?? (t.boxes === 'solid' ? 'signal' : 'editorial')], old = base.palette;
  let s = extend(base, { name: 'taste', description: 'Made from a few choices of taste.' });

  // 1. The palette. All other colours come from it.
  const wasDark = contrast('#ffffff', old.paper) > contrast('#000000', old.paper), sheetDark = t.sheet && contrast('#ffffff', t.sheet) > contrast('#000000', t.sheet), dark = t.sheet ? !!sheetDark : t.light ? t.light === 'dark' : wasDark, turned = dark !== wasDark;
  const recolour = !!(t.color || t.second || t.sheet || t.ink || turned || t.paper || !t.base);
  let brand = t.color ?? old.accent, exact = brand;
  if (recolour) {
    const warm = (c: string) => { const [h, sat] = hsl(c); return sat > 0.15 && (h < 75 || h > 330); };
    // A dark form of a warm colour is brown, so a warm colour gets a blue grey beside it.
    const partner = t.boxes !== 'tint' && t.color && warm(brand) ? '#3d5a80' : brand, hue = t.second ?? (t.color ? partner : old.link), keep = !!t.base && !turned && !t.sheet && !t.paper, tint = t.paper === 'warm' ? '#e8b04a' : t.paper === 'cool' ? '#3a7bd5' : hue;
    const paper = t.sheet ?? (keep ? old.paper : dark ? mix('#15171c', tint, t.paper ? 0.1 : 0.07) : t.paper ? mix('#ffffff', tint, 0.09) : s.boxes.step.fill === 'surface' && t.boxes !== 'solid' && t.boxes !== 'tint' ? mix('#f6f6f6', hue, 0.02) : '#ffffff');
    const ink = clear(t.ink ?? (t.base && !turned ? old.ink : dark ? mix('#f4f5f7', hue, 0.04) : mix('#15171c', hue, 0.14)), paper, 8); if (t.ink && ink !== t.ink) notes.push(`${t.ink} is not clear for text on this paper, so the text is ${ink}.`);
    // With one colour, the other boxes get a quiet form of it, so that the focus stays different.
    const quiet = (c: string) => { const [h, sat] = hsl(c); return hex([h, Math.min(sat, 0.42), dark ? 0.68 : 0.33]); };
    let link = t.second ?? (t.color ? quiet(partner) : turned ? hex([hsl(old.link)[0], 0.6, dark ? 0.7 : 0.38]) : old.link); if (!t.second && t.boxes !== 'tint' && far(link, brand) < 70) link = dark ? '#a3abb8' : '#6b7280';
    link = clear(link, paper, 4.6); brand = clear(brand, paper, 4.6);
    if (t.color && brand !== exact) notes.push(`${exact} is not clear for text and arrows on this paper, so they are ${brand}. The full boxes keep ${exact}.`);
    if (t.second && link !== t.second) notes.push(`${t.second} is not clear for lines on this paper, so they are ${link}.`);
    const solidLook = (t.boxes ?? (t.base === 'signal' ? 'solid' : '')) === 'solid';
    s.palette = { paper, surface: keep ? old.surface : solidLook ? mix(paper, link, dark ? 0.2 : 0.11) : dark ? mix(paper, '#ffffff', 0.08) : mix(paper, '#ffffff', 0.8), ink, muted: clear(mix(ink, paper, 0.26), paper, 7), soft: clear(mix(ink, paper, 0.36), paper, 5.4), accent: brand, link };

    // Colours that the style has as numbers follow the new palette.
    const [linkHue] = hsl(link), follow = (ref: unknown, role: string): any => { if (typeof ref !== 'string' || !/^#[0-9a-f]{6}/i.test(ref) || role === 'problem') return ref; const [h, a] = ref.split('@'), [x, sat, l] = hsl(h);
      return hex([sat > 0.08 && (t.color || t.second) ? linkHue : x, sat, turned ? 1 - l * 0.85 : l]) + (a ? '@' + a : ''); };
    const looks = (o: any, role: string): any => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === 'object' ? looks(v, role) : ['fill', 'stroke', 'color', 'focal', 'focalStroke', 'deep'].includes(k) ? follow(v, role) : k === 'name' || k === 'sub' ? typeof v === 'string' && v.startsWith('#') ? undefined : v : v]));
    for (const part of ['boxes', 'areas', 'lines', 'text'] as const) s[part] = Object.fromEntries(Object.entries(s[part]).map(([k, v]) => [k, looks(v, k)])) as any;
    s.focal = looks(s.focal, ''); s.optional = looks(s.optional, ''); s.tones = s.tones.map(c => follow(c, ''));
    // The lines of a chart must be different from the focus and from each other.
    const [h0] = hsl(brand), hues = [0, 45, 100, 160, 215, 270, 320].map(d => (linkHue + d) % 360).filter(h => Math.abs((h - h0 + 540) % 360 - 180) > 28).slice(0, 4);
    if (!keep || t.color) s.series = [link, ...hues.slice(1), ...hues.slice(0, 1)].map(c => typeof c === 'string' ? c : clear(hex([c, dark ? 0.42 : 0.36, dark ? 0.68 : 0.42]), paper, 3.2)).slice(0, 4).concat(s.palette.soft);
    while (s.series.length < 5) s.series.push(s.palette.muted);
  }
  const p = s.palette;

  // 2. The boxes.
  if (t.boxes === 'tint' || t.boxes === 'outline') {
    const outline = t.boxes === 'outline', fill = (a: number): BoxLook => ({ fill: outline ? 'surface' : `link@${a}`, stroke: outline ? 'ink' : 'link', width: 1.2, name: undefined, sub: undefined });
    s.boxes = { ...s.boxes, ...each(Object.fromEntries((['service', 'step', 'table', 'process', 'decision', 'molecule', 'bead'] as Role[]).map(r => [r, s.boxes[r]])), () => fill(dark ? 0.2 : 0.1)), ...each({ store: s.boxes.store, protein: s.boxes.protein, managed: s.boxes.managed }, () => outline ? { fill: 'ink@0.12', stroke: 'ink', name: undefined, sub: undefined } : fill(dark ? 0.36 : 0.24)) } as Style['boxes'];
    if (!outline) s = extend(s, { focal: { box: { fill: 'accent', stroke: 'accent' } }, boxes: { header: { fill: 'link@0.14' }, input: { fill: 'surface', stroke: 'link' }, terminal: { fill: 'surface', stroke: 'link' }, card: { fill: 'link@0.07', stroke: 'link@0.35' }, zone: { fill: 'link@0.05', stroke: 'link@0.25' }, column: { fill: 'link@0.20', deep: 'link@0.62', stroke: 'link' }, cell: { fill: 'link@0.07', deep: 'link@0.60' }, tile: { fill: 'link@0.06', deep: 'link@0.30', stroke: 'link@0.45' }, task: { fill: 'link@0.42', stroke: 'link' }, increase: { fill: 'link@0.42', stroke: 'link' }, decrease: { stroke: 'link' } }, areas: { ribbon: { fill: 'link@0.24' }, set: { fill: 'link@0.12', stroke: 'link' }, point: { fill: 'link@0.35', stroke: 'link' }, bubble: { fill: 'link@0.25', stroke: 'link' }, curve: { stroke: 'link' }, web: { fill: 'link@0.12', stroke: 'link' } } });
  }
  if (t.boxes === 'solid' && dark) s = extend(s, { boxes: Object.fromEntries((['service', 'protein', 'terminal', 'hub', 'stage', 'heading'] as Role[]).map(r => [r, { fill: 'ink@0.16', stroke: 'ink@0.55', width: 1.2, name: 'ink', sub: 'ink' }])) as StyleChange['boxes'] });

  // A black or grey focus is different only if its box is full.
  if (s.focal.box.fill !== 'accent' && far(brand, p.ink) < 90) s = extend(s, { focal: { box: { fill: 'accent', stroke: 'accent' } } });

  // 3. Corners, lines, letters and space.
  if (t.corners) {
    const r = { sharp: 0, soft: 6, round: 16 }[t.corners], size = (own: number | undefined) => own === undefined ? undefined : t.corners === 'sharp' ? 0 : t.corners === 'soft' ? Math.min(own, 8) : own < 3 ? own * 3 : Math.max(own, 10);
    s.shape = { ...s.shape, radius: r, bend: t.corners === 'sharp' ? 0 : t.corners === 'soft' ? 8 : 16 };
    s.boxes = each(s.boxes, b => ({ ...(b.radius === undefined ? {} : { radius: size(b.radius) }), ...(b.shape === 'pill' && t.corners === 'sharp' ? { shape: 'rect' as const, radius: 0 } : {}) })) as Style['boxes'];
    // The bars of a chart stand on a line, so they stay square there.
    for (const k of ['total', 'increase', 'decrease', 'bar', 'track', 'activation'] as Role[]) if (t.corners === 'round') s.boxes[k] = { ...s.boxes[k], radius: 3 };
  }
  if (t.lines && t.lines !== 'medium' || t.lines && s.lines.flow.width! > 1.6) {
    const now = s.lines.flow.width ?? 1.2, want = { thin: 0.9, medium: 1.3, thick: 2.2 }[t.lines!], k = want / now, w = (v: number | undefined) => Math.round((v ?? 1) * k * 100) / 100;
    s.lines = each(s.lines, l => ({ width: w(l.width), ...(l.focalWidth ? { focalWidth: w(l.focalWidth) } : {}) })) as Style['lines']; s.boxes = each(s.boxes, b => b.stroke === 'none' ? {} : { width: w(b.width) }) as Style['boxes'];
    s.focal = { ...s.focal, box: { ...s.focal.box, width: Math.max(want + 0.6, 1.5) }, line: { ...s.focal.line, width: want + 0.7 } }; s.optional = { ...s.optional, width: want }; s.shape = { ...s.shape, head: { thin: 7, medium: 8, thick: 11 }[t.lines!] };
  }
  const face = t.face ? { css: `'${t.face}', system-ui, sans-serif`, office: t.face, em: 0.62, web: '' } : t.font && FONT[t.font];
  if (face) {
    s.fonts = { title: face.css, sans: face.css, mono: face.css }; s.officeFonts = { title: face.office, sans: face.office, mono: face.office }; s.em = { title: face.em, sans: face.em, mono: face.em };
    s.webFonts = face.web && `https://fonts.googleapis.com/css2?family=${face.web}&display=swap`; if (t.face) notes.push(`saydraw does not have the font ${t.face}. A reader sees it only if it is on their computer.`);
    // Small texts in a usual font can be a little larger than in a font for code. A written font has small letters, so all its texts are larger.
    const grow = t.font === 'hand' ? 1.22 : t.font === 'mono' ? 1 : 1.06; s.text = each(s.text, (x, k) => ({ size: Math.round((k === 'title' && base.fonts.title.includes('Instrument') ? 27 : x.size) * (k === 'title' ? 1 : grow) * 2) / 2, tracking: k === 'title' || k === 'figure' ? x.tracking : 0 })) as Style['text'];
  }
  const letters = t.letters ?? (t.font && t.font !== 'mono' || t.face ? 'plain' : undefined);
  if (letters) s.text = each(s.text, (x, k) => letters === 'plain' ? { upper: false, tracking: x.upper ? 0.01 : x.tracking } : ['eyebrow', 'label', 'zone', 'lane', 'legendTitle'].includes(k) ? { upper: true, tracking: 0.08 } : {}) as Style['text'];
  // The large titles stay as they are. The boxes get room for the larger texts.
  if (t.size) { const k = t.size === 'large' ? 1.3 : 0.9; s.text = each(s.text, (x, n) => n === 'title' || n === 'figure' ? {} : { size: Math.round(x.size * k * 2) / 2 }) as Style['text']; if (t.size === 'large') s.node = { ...s.node, maxText: Math.round(s.node.maxText * 1.2) }; }
  if (t.background) s.background = t.background === 'blank' ? 'plain' : t.background;
  if (t.space) s.node = { ...s.node, ...(t.space === 'compact' ? { width: 96, height: 48, pad: 10 } : { width: 148, height: 84, pad: 22, maxText: Math.max(210, s.node.maxText) }) };

  // 4. The last step looks at each text on its box, and corrects the ones that are not clear.
  const bg = (b: BoxLook) => solid(s, b.fill, p.paper), quietOf = (under: string, name: string) => contrast(p.muted, under) >= 4.6 && name === p.ink ? 'muted' : name === p.ink ? 'ink' : name === p.paper ? 'paper' : name, ref = (c: string) => c === p.ink ? 'ink' : c === p.paper ? 'paper' : c;
  // A full box has the exact colour of the author.
  if (exact !== brand) { const own = (v: unknown) => v === 'accent' ? exact : v; const on = ref(textOn(exact, [p.ink, p.paper]));
    if (s.focal.box.fill === 'accent') s.focal = { ...s.focal, box: { ...s.focal.box, fill: exact, name: on, sub: on } }; s.boxes = each(s.boxes, b => b.focal?.fill === 'accent' ? { focal: { ...b.focal, fill: exact, name: on, sub: on } } : {}) as Style['boxes']; s.areas = each(s.areas, a => ({ focal: own(a.focal) as string })) as Style['areas']; }
  const weak = (b: BoxLook, k: 'name' | 'sub') => contrast(solid(s, b[k] ?? s.text[k].color, bg(b)), bg(b)) < 4.6;
  const f = boxLook(s, 'service', true); if (weak(f, 'name') || weak(f, 'sub')) { const n = textOn(bg(f), [p.ink, p.paper]); s.focal = { ...s.focal, box: { ...s.focal.box, name: ref(n), sub: quietOf(bg(f), n) } }; }
  for (const role of BOX_ROLES as readonly BoxRole[]) {
    let b = s.boxes[role];
    if (b.deep) { // The fill of a box for a quantity goes from light to full. Each step must have a clear text.
      const [name, first = '1'] = b.fill.split('@'); let from = Number(first), to = Number(b.deep.split('@')[1] ?? 1);
      const bad = (deep: number) => Array.from({ length: 21 }, (_, i) => from + (deep - from) * i / 20).some(a => { const under = solid(s, `${name}@${a}`, p.paper); return Math.max(contrast(p.ink, under), contrast(p.paper, under)) < 4.5; });
      while (to > 0.02 && bad(to)) { to = Math.round((to - 0.02) * 100) / 100; from = Math.min(from, to); } b = { ...b, fill: `${name}@${from}`, deep: `${name}@${to}`, name: undefined, sub: undefined };
    } else { const under = bg(b), n = textOn(under, [p.ink, p.paper]); if (weak(b, 'name')) b = { ...b, name: ref(n) }; if (weak(b, 'sub') || b.name && b.name !== 'ink' && b.sub === 'muted') b = { ...b, sub: b.name === 'soft' ? 'soft' : quietOf(under, n) }; }
    s.boxes = { ...s.boxes, [role]: b }; const g = boxLook(s, role, true); if (b.focal && (weak(g, 'name') || weak(g, 'sub'))) { const n = textOn(bg(g), [p.ink, p.paper]); s.boxes[role] = { ...b, focal: { ...b.focal, name: ref(n), sub: quietOf(bg(g), n) } }; }
  }
  for (const [k, l] of Object.entries(s.lines)) if (['flow', 'return', 'async', 'private', 'peering'].includes(k) && contrast(solid(s, lineLook(s, k as 'flow').stroke, p.paper), p.paper) < 3) s.lines = { ...s.lines, [k]: { ...l, stroke: 'ink' } };
  for (const [k, x] of Object.entries(s.text)) if (contrast(solid(s, x.color, p.paper), p.paper) < 4.5) s.text = { ...s.text, [k]: { ...x, color: 'ink' } };
  s = JSON.parse(JSON.stringify(s)) as Style; const left = checkStyle(s); if (left.length) throw new Error(`these choices do not make a clear style:\n${left.join('\n')}`);
  return { style: s, notes };
}
