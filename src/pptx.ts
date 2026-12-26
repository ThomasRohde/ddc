// Makes a PowerPoint file from a scene and a style: one slide, with shapes, connectors and text that a person can edit.
// A node is one shape with its text in it. An arrow is a connector that stays attached when the person moves a node.
// The palette becomes the colour theme of the file, so a different theme in PowerPoint gives the diagram different colours.
import { chevron, corners, hides, lead, tagLook, type Meta } from './paint.ts';
import { arcPath, unshift } from './scene.ts';
import type { Box, BoxMark, CircleMark, LineMark, Mark, Path, Pt, Scene, TextMark, TextRole } from './scene.ts';
import { areaLook, boxLook, color, lineLook, solid, textInk, textMiddle, textWidth, upper, type BoxLook, type Palette, type Style } from './style.ts';
import { zip } from './zip.ts';

const EMU = 9525, PT = 0.75;                                                      // one px in EMU, and in points
const SLIDE = { w: 1280, h: 720 }, TITLE: Box = { x: 48, y: 28, w: 1184, h: 60 }, SPACE: Box = { x: 48, y: 104, w: 1184, h: 584 }, MAX_SCALE = 1.6;

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const emu = (px: number) => Math.round(px * EMU);
const near = (a: number, b: number) => Math.abs(a - b) < 0.5;
const place = (b: Box, turn = '') => `<a:xfrm${turn}><a:off x="${emu(b.x)}" y="${emu(b.y)}"/><a:ext cx="${emu(b.w)}" cy="${emu(b.h)}"/></a:xfrm>`;

// ---------------------------------------------------------------- colours and fonts
/** The palette colours in the theme. `soft` is not there, because the theme of a different file has no colour with the same meaning. */
const THEME: Partial<Record<keyof Palette, string>> = { paper: 'bg1', surface: 'bg2', ink: 'tx1', muted: 'tx2', accent: 'accent1', link: 'accent2' };
const hex = (value: string, alpha = '') => `<a:solidFill><a:srgbClr val="${value.slice(1).toUpperCase()}">${alpha}</a:srgbClr></a:solidFill>`;
function fill(style: Style, ref: string): string {
  if (ref === 'none') return '<a:noFill/>';
  const [name, opacity] = ref.split('@'), alpha = opacity ? `<a:alpha val="${Math.round(Number(opacity) * 100000)}"/>` : '', theme = THEME[name as keyof Palette];
  return theme ? `<a:solidFill><a:schemeClr val="${theme}">${alpha}</a:schemeClr></a:solidFill>` : hex(color(style, name), alpha);
}
/** The look of a text. `tag` is the element that PowerPoint needs at this place. */
function font(style: Style, role: TextRole, scale: number, paint: string, tag: string, caps = !!style.text[role].upper): string {
  const t = style.text[role], face = t.font === 'title' ? '+mj-lt' : t.font === 'sans' ? '+mn-lt' : esc(style.officeFonts.mono), pt = t.size * scale * PT;
  return `<a:${tag} sz="${Math.max(100, Math.round(pt * 10) * 10)}" b="${(t.weight ?? 400) >= 600 ? 1 : 0}"${caps ? ' cap="all"' : ''}${t.tracking ? ` spc="${Math.round(t.tracking * pt * 100)}"` : ''}>${paint}<a:latin typeface="${face}"/><a:cs typeface="${face}"/></a:${tag}>`;
}

// ---------------------------------------------------------------- geometry
const preset = (name: string, adjust: number[] = [], names = adjust.map((_, i) => adjust.length === 1 && name !== 'bentConnector3' ? 'adj' : `adj${i + 1}`)) => `<a:prstGeom prst="${name}"><a:avLst>${adjust.map((v, i) => `<a:gd name="${names[i]}" fmla="val ${Math.round(v)}"/>`).join('')}</a:avLst></a:prstGeom>`;
function outline(b: Box, look: BoxLook, style: Style, upper = false): string {
  const side = Math.min(b.w, b.h), radius = Math.min(look.radius ?? style.shape.radius, b.w / 2, b.h / 4);
  if (look.shape === 'cylinder') return preset('can', [Math.min(6, b.h / 5) / side * 200000]);
  if (look.shape === 'cut') return preset('snip2DiagRect', [Math.min(10, b.h / 4) / side * 100000, 0]);
  if (look.shape === 'diamond') return preset('diamond');
  if (look.shape === 'chevron') return preset('chevron', [chevron(b) / side * 100000]);
  if (look.shape === 'pill') return preset('roundRect', [50000]);
  if (upper && radius) return preset('round2SameRect', [radius / side * 100000, 0]);
  return radius ? preset('roundRect', [radius / side * 100000]) : preset('rect');
}
/** Connection points of a shape, in the sequence that PowerPoint gives them. */
const SITES: Record<string, string[]> = { cylinder: ['', 'top', 'left', 'bottom', 'right'], cut: ['right', 'bottom', 'left', 'top'], rect: ['top', 'left', 'bottom', 'right'], circle: ['top', '', 'left', '', 'bottom', '', 'right', ''] };

/** A PowerPoint connector for a line with up to four corners. PowerPoint draws each one from the left to the right, so it is turned and mirrored. */
function connector(p: Pt[]): { box: Box; turn: string; shape: string; /** Goes back to where it started, so its box has almost no width. */ loop?: boolean } | null {
  const a = p[0], z = p.at(-1)!, corners = p.length - 2;
  if (!corners) return { box: { x: Math.min(a.x, z.x), y: Math.min(a.y, z.y), w: Math.abs(z.x - a.x), h: Math.abs(z.y - a.y) }, turn: `${z.x < a.x ? ' flipH="1"' : ''}${z.y < a.y ? ' flipV="1"' : ''}`, shape: preset('straightConnector1') };
  const flat = near(a.y, p[1].y); if (corners > 4 || p.some((q, i) => i > 0 && !((i % 2 === 1) === flat ? near(q.y, p[i - 1].y) : near(q.x, p[i - 1].x)))) return null;
  // `u` goes in the direction of the first part of the line, and `v` goes across it. A length of zero is not permitted for `u` and `v`.
  const along = (q: Pt) => flat ? q.x : q.y, across = (q: Pt) => flat ? q.y : q.x, least = 12700 / EMU;
  const du = along(z) - along(a), dv = across(z) - across(a), w = Math.max(Math.abs(du), least), h = Math.max(Math.abs(dv), corners > 2 ? least : 0), su = du < 0 ? -1 : 1, sv = dv < 0 ? -1 : 1;
  const u = (q: Pt) => (along(q) - along(a)) * su / w * 100000, v = (q: Pt) => (across(q) - across(a)) * sv / h * 100000;
  const adjust = p.slice(1, corners).map((q, i) => i % 2 ? v(q) : u(q)), cx = (a.x + z.x) / 2, cy = (a.y + z.y) / 2;
  const turn = flat ? `${su < 0 ? ' flipH="1"' : ''}${sv < 0 ? ' flipV="1"' : ''}` : ` rot="5400000"${su < 0 ? ' flipH="1"' : ''}${sv > 0 ? ' flipV="1"' : ''}`;
  return { box: { x: cx - w / 2, y: cy - h / 2, w, h }, turn, shape: preset(`bentConnector${corners + 1}`, adjust), loop: Math.abs(du) < least };
}
type Step = { cmd: 'moveTo' | 'lnTo' | 'cubicBezTo' | 'close'; to: Pt[] };
/** A path as PowerPoint needs it: only lines and curves, because its arcs have a different form. */
function curves(path: Path): Step[] {
  let at: Pt = { x: 0, y: 0 }, first = at;
  return path.flatMap(([c, ...v]): Step[] => {
    if (c === 'Z') { at = first; return [{ cmd: 'close', to: [] }]; }
    const from = at, to = c === 'A' ? [{ x: v[5], y: v[6] }] : Array.from({ length: v.length / 2 }, (_, i) => ({ x: v[2 * i], y: v[2 * i + 1] })); at = to.at(-1)!; if (c === 'M') first = at;
    if (c !== 'A') return [{ cmd: ({ M: 'moveTo', L: 'lnTo', C: 'cubicBezTo' } as const)[c], to }];
    return arc(from, at, v[0], v[1], v[2] * Math.PI / 180, !!v[3], !!v[4]).map(to => ({ cmd: 'cubicBezTo', to }));
  });
}
/** An SVG arc as curves of a quarter of a circle or less. The formulas are in the SVG standard, appendix B.2.4. */
function arc(a: Pt, z: Pt, rx: number, ry: number, tilt: number, large: boolean, sweep: boolean): Pt[][] {
  if (!rx || !ry || (a.x === z.x && a.y === z.y)) return [[a, z, z]];
  const cos = Math.cos(tilt), sin = Math.sin(tilt), hx = (a.x - z.x) / 2, hy = (a.y - z.y) / 2, px = (cos * hx + sin * hy) / rx, py = (cos * hy - sin * hx) / ry, d = px * px + py * py, grow = Math.max(1, Math.sqrt(d)), X = rx * grow, Y = ry * grow;
  // On a circle with a radius of 1: the two ends are at (px, py) and (-px, -py) from the middle of the line between them.
  const ux = px / grow, uy = py / grow, k = Math.sqrt(Math.max(0, 1 / (ux * ux + uy * uy) - 1)) * (large === sweep ? -1 : 1), cx = k * uy, cy = -k * ux, start = Math.atan2(uy - cy, ux - cx); let turn = Math.atan2(-uy - cy, -ux - cx) - start;
  if (sweep && turn < 0) turn += 2 * Math.PI; if (!sweep && turn > 0) turn -= 2 * Math.PI;
  const n = Math.ceil(Math.abs(turn) / (Math.PI / 2) - 1e-9), step = turn / n, reach = 4 / 3 * Math.tan(step / 4), mx = (a.x + z.x) / 2, my = (a.y + z.y) / 2, back = (u: number, v: number): Pt => ({ x: mx + cos * X * (u + cx) - sin * Y * (v + cy), y: my + sin * X * (u + cx) + cos * Y * (v + cy) });
  return Array.from({ length: n }, (_, i) => { const p = start + i * step, q = p + step; return [back(Math.cos(p) - reach * Math.sin(p), Math.sin(p) + reach * Math.cos(p)), back(Math.cos(q) + reach * Math.sin(q), Math.sin(q) - reach * Math.cos(q)), i === n - 1 ? z : back(Math.cos(q), Math.sin(q))]; });
}
/** A shape with any outline. `at` gives the position on the slide. */
function freeform(path: Path, at: (p: Pt) => Pt, empty = false): string {
  const list = curves(path).map(c => ({ ...c, to: c.to.map(at) })), b = around(list.flatMap(c => c.to)), pt = (q: Pt) => `<a:pt x="${emu(q.x - b.x)}" y="${emu(q.y - b.y)}"/>`;
  return `${place(b)}<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${emu(b.w)}" h="${emu(b.h)}"${empty ? ' fill="none"' : ''}>${list.map(c => c.to.length ? `<a:${c.cmd}>${c.to.map(pt).join('')}</a:${c.cmd}>` : '<a:close/>').join('')}</a:path></a:pathLst></a:custGeom>`;
}
const around = (p: Pt[]): Box => { const x = Math.min(...p.map(q => q.x)), y = Math.min(...p.map(q => q.y)); return { x, y, w: Math.max(...p.map(q => q.x)) - x, h: Math.max(...p.map(q => q.y)) - y }; };

/** The area of a text without a mask: its baseline is `at.y`. */
function textBox(m: TextMark, style: Style): Box {
  const w = textWidth(style, m.role, m.text), h = style.text[m.role].size * 1.3, side = m.anchor ?? 'start';
  return m.mask ?? { x: m.at.x - (side === 'start' ? 0 : side === 'end' ? w : w / 2), y: m.at.y - h * 0.77, w, h };
}

const round = (m: CircleMark): Box => ({ x: m.at.x - m.r, y: m.at.y - m.r, w: 2 * m.r, h: 2 * m.r });
/** The area of a mark. */
const extent = (m: Mark, style: Style): Box => m.t === 'box' ? m.box : m.t === 'line' ? around(m.arc ? curves(arcPath(m.points, m.arc)).flatMap(c => c.to) : m.points) : m.t === 'text' ? textBox(m, style) : m.t === 'circle' ? round(m) : m.t === 'area' ? around(curves(m.path).flatMap(c => c.to)) : union(m.marks.map(q => extent(q, style)));
const union = (list: Box[]) => around(list.flatMap(b => [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }]));

// ---------------------------------------------------------------- units: what a person selects and moves
/** One shape, with the texts that are in it, or a group of units. */
type Unit = { id: number; name: string } & ({ mark: Exclude<Mark, { t: 'group' }>; texts: TextMark[]; /** A look that is not the look of the role. */ look?: BoxLook & { round?: boolean } } | { units: Unit[] });
const TITLE_ID = 2, words = (role: string) => role.replace(/[A-Z]/g, c => ' ' + c.toLowerCase()).replace(/^./, c => c.toUpperCase()), inside = (a: Box, b: Box) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;

/** Puts together what must move together: a box and its text, the rows of a table, and circles with the same middle. */
function arrange(marks: Mark[], style: Style): Unit[] {
  let id = TITLE_ID; const area = (m: Mark) => extent(m, style);
  /** The icon of a node, and the small boxes at its top: its kind and a short value. */
  const extras = (m: BoxMark): Unit[] => { const sign = lead(style, m).icon, node = boxLook(style, m.role, m.focal, m.optional), ink = node.name ?? style.text.name.color, look = tagLook(style, m, node);
    return [...(sign ? [{ id: ++id, name: `Icon ${m.icon}`, mark: { t: 'area' as const, role: 'dot' as const, path: sign.path }, texts: [], look: sign.solid ? { fill: ink, stroke: 'none' } : { fill: 'none', stroke: ink, width: sign.width, round: true } }] : []), ...corners(style, m).map(({ text, box }): Unit => ({ id: ++id, name: text === m.tag ? 'Kind' : 'Value', mark: { t: 'box', role: 'chip', box }, look,
      texts: [{ t: 'text', role: 'chip', text, at: { x: box.x + box.w / 2, y: box.y + box.h / 2 + style.text.chip.size * 0.35 }, anchor: 'middle' }] }))]; };
  const walk = (list: Mark[]): Unit[] => {
    const out: Unit[] = [];
    const group = (name: string, members: Mark[]) => { const own = ++id, units = walk(members); out.push(units.length === 1 ? units[0] : { id: own, name, units }); };
    for (let i = 0; i < list.length;) {
      const m = list[i++], rest = list.slice(i);
      // This circle only hides the grid in an SVG. On a slide it would be a separate shape that people move by accident.
      if (m.t === 'circle' && m.role === 'clear') continue;
      if (m.t === 'group') { if (m.marks.some(q => q.t === 'group')) out.push(...walk(m.marks)); else group(words(m.data.name || m.data.kind || m.data.role || 'group'), m.marks); continue; }
      // The rows come immediately after the table. The box alone is the first unit of the group.
      if (m.t === 'box' && m.role === 'table') { const n = rest.findIndex(q => !inside(area(q), m.box)), rows = n < 0 ? rest : rest.slice(0, n), title = rows.find(q => q.t === 'text'); i += rows.length; const own = ++id, table: Unit = { id: ++id, name: 'Table', mark: m, texts: [] }; out.push({ id: own, name: m.name?.join(' ') || (title?.text ?? 'Table'), units: [table, ...extras(m), ...walk(rows)] }); continue; }
      if (m.t === 'circle' && rest[0]?.t === 'circle' && near(m.at.x, rest[0].at.x) && near(m.at.y, rest[0].at.y)) { i++; out.push({ id: ++id, name: 'End', units: [m, rest[0]].map((mark, k) => ({ id: ++id, name: k ? 'Dot' : 'Ring', mark, texts: [] })) }); continue; }
      if (m.t === 'box' && m.name && (m.tag || m.badge || m.icon)) { const name = m.name.join(' '), own = ++id; out.push({ id: own, name, units: [{ id: ++id, name, mark: m, texts: [] }, ...extras(m)] }); continue; }
      let texts: TextMark[] = [];
      if (m.t === 'box' && !m.name) {
        const n = rest.findIndex(q => q.t !== 'text' || q.anchor !== 'middle' || q.mask || Math.abs(q.at.x - m.box.x - m.box.w / 2) > 1 || !inside(area(q), m.box)), found = (n < 0 ? rest : rest.slice(0, n)) as TextMark[], b = found.length ? union(found.map(area)) : null;
        if (b && Math.abs(b.y + b.h / 2 - m.box.y - m.box.h / 2) < 3) { texts = found; i += found.length; }
      }
      out.push({ id: ++id, name: m.t === 'text' ? m.text : m.t === 'box' && m.name ? m.name.join(' ') : texts.map(t => t.text).join(' ') || words(m.role), mark: m, texts });
    }
    return out;
  };
  return walk(marks);
}

// ---------------------------------------------------------------- slide
const GROUP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

function shapes(scene: Scene, style: Style): string {
  const marks = scene.marks.map(unshift), area = union(marks.map(m => extent(m, style))), s = Math.min(SPACE.w / area.w, SPACE.h / area.h, MAX_SCALE), paper = style.palette.paper;
  const at = (p: Pt): Pt => ({ x: (p.x - area.x) * s + SPACE.x + (SPACE.w - area.w * s) / 2, y: (p.y - area.y) * s + SPACE.y + (SPACE.h - area.h * s) / 2 }), onSlide = (b: Box): Box => ({ ...at(b), w: b.w * s, h: b.h * s });

  const stroke = (look: { stroke?: string; width?: number; dash?: string; round?: boolean }, ends = '') => {
    if (!look.stroke || look.stroke === 'none') return '<a:ln><a:noFill/></a:ln>';
    const w = look.width ?? 1, once = (look.dash ?? '').split(/[\s,]+/).filter(Boolean).map(Number), list = once.length % 2 ? [...once, ...once] : once, part = (v: number) => Math.round(v / w * 100000); let dash = '';
    for (let i = 0; i < list.length; i += 2) dash += `<a:ds d="${part(list[i])}" sp="${part(list[i + 1])}"/>`;
    return `<a:ln w="${emu(w * s)}"${look.round ? ' cap="rnd"' : ''}>${fill(style, look.stroke)}${dash && `<a:custDash>${dash}</a:custDash>`}<a:round/>${ends}</a:ln>`;
  };
  const shape = (u: Unit, look: string, body = '', isText = false) => `<p:sp><p:nvSpPr><p:cNvPr id="${u.id}" name="${esc(u.name)}"/><p:cNvSpPr${isText ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr><p:spPr>${look}</p:spPr>${body}</p:sp>`;
  const paragraph = (role: TextRole, text: string, align: string, paint: string, before = 0) => {
    // PowerPoint writes the capitals, but not if the text has a unit such as kWh.
    const unit = !!style.text[role].upper && upper(text) !== text.toUpperCase();
    return `<a:p><a:pPr algn="${align}">${before ? `<a:spcBef><a:spcPts val="${Math.round(before * s * PT * 100)}"/></a:spcBef>` : ''}</a:pPr><a:r>${font(style, role, s, paint, 'rPr', !unit && !!style.text[role].upper)}<a:t>${esc(unit ? upper(text) : text)}</a:t></a:r></a:p>`;
  };
  const body = (wrap: string, left: number, right: number, text: string, top = 0) => `<p:txBody><a:bodyPr wrap="${wrap}" lIns="${emu(left * s)}" tIns="${emu(Math.max(0, top) * s)}" rIns="${emu(right * s)}" bIns="${emu(Math.max(0, -top) * s)}" anchor="ctr"/><a:lstStyle/>${text}</p:txBody>`;
  const textColor = (m: TextMark) => textInk(style, m) ?? style.text[m.role].color;

  const box = (u: Unit, m: BoxMark, texts: TextMark[], special?: BoxLook) => {
    const look = special ?? (m.area ? { ...style.boxes.bar, fill: areaLook(style, { ...m.area, role: m.area.area }).fill, stroke: 'none' } : boxLook(style, m.role, m.focal, m.optional, m.level)), covers = hides(m) && (look.fill === 'none' || look.fill.includes('@'));
    // Nothing must show through a node. Thus a light tint becomes one solid colour, and the text on it keeps its own colour in all themes.
    const tint = covers && look.fill !== 'none' ? solid(style, look.fill, paper) : null, ink = (ref: string) => tint ? hex(solid(style, ref, tint)) : fill(style, ref);
    const { pad } = style.node, { start, room, down = 0 } = lead(style, m), side = start ? 'l' : 'ctr', paint = place(onSlide(m.box)) + outline(m.box, look, style, m.upper) + (tint ? hex(tint) : fill(style, covers ? 'paper' : look.fill)) + stroke(look);
    if (m.name) return shape(u, paint, body('square', look.shape === 'diamond' ? 0 : start ? pad + room : pad / 2, look.shape === 'diamond' || room ? 0 : pad / 2, (m.name.join('') || !m.sub?.length ? paragraph('name', m.name.join(' '), side, ink(look.name ?? style.text.name.color)) : '') + (m.sub?.length ? [0, ...m.parts ?? []].map((from, k, all) => paragraph('sub', m.sub!.slice(from, all[k + 1]).join(' '), side, ink((from >= (m.why ?? Infinity) ? look.name ?? style.focal.text : look.sub) ?? style.text.sub.color), k || !m.name!.join('') ? 0 : 5)).join('') : ''), 2 * (textMiddle(style, m.box, m) + down - m.box.y - m.box.h / 2)));
    // Lines of the same role are one text that was too long for one line.
    const joined = texts.reduce<{ mark: TextMark; text: string }[]>((a, t) => { const last = a.at(-1); if (last?.mark.role === t.role) last.text += ' ' + t.text; else a.push({ mark: t, text: t.text }); return a; }, []);
    return shape(u, paint, joined.length ? body(texts.length > joined.length ? 'square' : 'none', 0, 0, joined.map(t => paragraph(t.mark.role, t.text, 'ctr', ink(special?.name ?? textColor(t.mark)))).join('')) : '');
  };

  const units = arrange(marks, style), flat = (list: Unit[]): Unit[] => list.flatMap(u => 'units' in u ? flat(u.units) : [u]);
  const nodes = flat(units).flatMap(u => {
    if ('units' in u) return []; const m = u.mark; if (m.t === 'circle') return [{ ...u, box: round(m), kind: 'circle' }];
    return m.t === 'box' && (m.name || ['table', 'process', 'sink'].includes(m.role)) ? [{ ...u, box: m.box, kind: boxLook(style, m.role, m.focal, m.optional).shape ?? 'rect' }] : [];
  });
  /** The node that the end of an arrow touches, and the connection point on that side. */
  const attached = (p: Pt, next: Pt) => {
    for (const n of nodes) {
      const { x, y, w, h } = n.box; if (p.x < x - 0.5 || p.x > x + w + 0.5 || p.y < y - 0.5 || p.y > y + h + 0.5) continue;
      const side = near(p.y, next.y) ? near(p.x, x) ? 'left' : near(p.x, x + w) ? 'right' : '' : near(p.y, y) ? 'top' : near(p.y, y + h) ? 'bottom' : ''; if (!side) continue;
      return { ...n, site: (SITES[n.kind] ?? SITES.rect).indexOf(side) };
    }
    return null;
  };
  const line = (u: Unit, m: LineMark) => {
    const look = lineLook(style, m.role, m.focal), c = m.arc ? null : connector(m.points.map(at));
    // PowerPoint has only three sizes of arrowhead: 2, 3 and 5 times the width of the line, and a thin line counts as 2 points.
    const length = style.shape.head * s * PT / Math.max(2, (look.width ?? 1) * s * PT), [w, len] = length < 2.5 ? ['sm', 'sm'] : length < 4 ? ['med', 'med'] : ['med', 'lg'];
    const head = (tag: string, kind = look.arrow === 'open' ? 'arrow' : 'triangle') => `<a:${tag} type="${kind}" w="${kind === 'oval' ? len : w}" len="${len}"/>`, pen = stroke(look, (m.head === 'both' ? head('headEnd') : '') + (m.arrow ? head('tailEnd', m.head === 'circle' ? 'oval' : undefined) : ''));
    const joins = m.arrow || m.role === 'branch', from = joins ? attached(m.points[0], m.points[1]) : null, to = joins ? attached(m.points.at(-1)!, m.points.at(-2)!) : null;
    // An arrow with no node to follow, and with a form that is difficult for a connector, is a drawn line.
    if (!c || c.loop && !from && !to) return shape(u, freeform(m.arc ? arcPath(m.points, m.arc) : m.points.map((p, i) => [i ? 'L' : 'M', p.x, p.y]), at, true) + '<a:noFill/>' + pen);
    // The two ends of an arrow from a node to itself need different connection points. If not, the arrow has no length after a move.
    if (from && to && from.id === to.id && from.site === to.site) { const list = SITES[from.kind] ?? SITES.rect, sides = ['top', 'right', 'bottom', 'left']; to.site = list.indexOf(sides[(sides.indexOf(list[to.site]) + 1) % 4]); }
    const name = u.name + (from && to ? `: ${from.name} to ${to.name}` : ''), glue = (tag: string, n: typeof from) => n ? `<a:${tag} id="${n.id}" idx="${n.site}"/>` : '';
    return `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${u.id}" name="${esc(name)}"/><p:cNvCxnSpPr>${glue('stCxn', from)}${glue('endCxn', to)}</p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr><p:spPr>${place(c.box, c.turn)}${c.shape}${pen}</p:spPr></p:cxnSp>`;
  };

  const text = (u: Unit, m: TextMark) => {
    // The area behind a label has the colour of the paper and of the boxes that it is in.
    const b = textBox(m, style), side = m.anchor ?? 'start', ref = textColor(m), under = m.mask ? (m.on ?? []).reduce((c, role) => solid(style, style.boxes[role].fill, c), paper) : paper, own = under !== paper;
    return shape(u, place(onSlide(b)) + preset('rect') + (!m.mask ? '<a:noFill/>' : own ? hex(under) : fill(style, 'paper')),
      body('none', m.mask && side === 'start' ? m.at.x - b.x : 0, 0, paragraph(m.role, m.text, { start: 'l', middle: 'ctr', end: 'r' }[side], own ? hex(solid(style, ref, under)) : fill(style, ref))), true);
  };

  const draw = (u: Unit): string => {
    if ('units' in u) {
      const b = onSlide(union(flat(u.units).flatMap(q => 'units' in q ? [] : [extent(q.mark, style)]))), size = (name: string, end: string) => `<a:${name} x="${emu(b.x)}" y="${emu(b.y)}"/><a:${end} cx="${emu(b.w)}" cy="${emu(b.h)}"/>`;
      return `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${u.id}" name="${esc(u.name)}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm>${size('off', 'ext')}${size('chOff', 'chExt')}</a:xfrm></p:grpSpPr>${u.units.map(draw).join('')}</p:grpSp>`;
    }
    const m = u.mark; if (m.t === 'box') return box(u, m, u.texts, u.look); if (m.t === 'line') return line(u, m); if (m.t === 'text') return text(u, m);
    const look = u.look ?? areaLook(style, m); return shape(u, (m.t === 'circle' ? place(onSlide(round(m))) + preset('ellipse') : freeform(m.path, at, !!u.look && look.fill === 'none')) + fill(style, look.fill) + stroke(look));
  };
  return units.map(draw).join('');
}

/** The grid or the dots on the paper. They are in the slide layout, so a person does not select them by accident. */
function background(style: Style): string {
  if (style.background === 'plain') return '';
  const { w, h } = SLIDE, one = (id: number, path: string, paint: string) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Background ${id - 2}"/><p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr><p:spPr>${place({ x: 0, y: 0, w, h })}<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${w * 10}" h="${h * 10}">${path}</a:path></a:pathLst></a:custGeom>${paint}</p:spPr></p:sp>`;
  const pt = (x: number, y: number) => `<a:pt x="${Math.round(x * 10)}" y="${Math.round(y * 10)}"/>`, stroke = (x1: number, y1: number, x2: number, y2: number) => `<a:moveTo>${pt(x1, y1)}</a:moveTo><a:lnTo>${pt(x2, y2)}</a:lnTo>`; let thin = '', thick = '', dots = '';
  if (style.background === 'grid') {
    for (let x = 0; x <= w; x += 16) if (x % 80) thin += stroke(x, 0, x, h); else thick += stroke(x, 0, x, h);
    for (let y = 0; y <= h; y += 16) if (y % 80) thin += stroke(0, y, w, y); else thick += stroke(0, y, w, y);
    const pen = (alpha: number) => `<a:noFill/><a:ln w="${EMU}">${fill(style, `ink@${alpha}`)}</a:ln>`; return one(3, thin, pen(0.05)) + one(4, thick, pen(0.12));
  }
  for (let x = 1; x < w; x += 22) for (let y = 1; y < h; y += 22) dots += `<a:moveTo>${pt(x - 0.9, y)}</a:moveTo>${[[x, y - 0.9], [x + 0.9, y], [x, y + 0.9]].map(([u, v]) => `<a:lnTo>${pt(u, v)}</a:lnTo>`).join('')}<a:close/>`;
  return one(3, dots, fill(style, 'ink@0.10') + '<a:ln><a:noFill/></a:ln>');
}

// ---------------------------------------------------------------- package
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006', PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const NS = `xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OFFICE}/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`;
const TYPE = 'application/vnd.openxmlformats-officedocument', PARTS = { presentation: `${TYPE}.presentationml.presentation.main+xml`, slide: `${TYPE}.presentationml.slide+xml`, slideLayout: `${TYPE}.presentationml.slideLayout+xml`, slideMaster: `${TYPE}.presentationml.slideMaster+xml`, theme: `${TYPE}.theme+xml` };
const relations = (...list: [type: string, target: string][]) => `${XML}<Relationships xmlns="${PACKAGE}/relationships">${list.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${type.startsWith('http') ? type : `${OFFICE}/relationships/${type}`}" Target="${target}"/>`).join('')}</Relationships>`;
const titleShape = (inner: string, properties = '') => `<p:sp><p:nvSpPr><p:cNvPr id="${TITLE_ID}" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${properties}</p:spPr><p:txBody>${inner}</p:txBody></p:sp>`;

function theme(style: Style): string {
  const c = (tag: string, value: string) => `<a:${tag}><a:srgbClr val="${value.slice(1).toUpperCase()}"/></a:${tag}>`, p = style.palette, f = (tag: string, face: string) => `<a:${tag}><a:latin typeface="${esc(face)}"/><a:ea typeface=""/><a:cs typeface=""/></a:${tag}>`, three = (x: string) => x.repeat(3), base = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  return `${XML}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${esc(style.name)}"><a:themeElements><a:clrScheme name="${esc(style.name)}">${c('dk1', p.ink)}${c('lt1', p.paper)}${c('dk2', p.muted)}${c('lt2', p.surface)}${c('accent1', p.accent)}${c('accent2', p.link)}${c('accent3', p.soft)}${c('accent4', p.muted)}${c('accent5', p.ink)}${c('accent6', p.surface)}${c('hlink', p.link)}${c('folHlink', p.soft)}</a:clrScheme>`
    + `<a:fontScheme name="${esc(style.name)}">${f('majorFont', style.officeFonts.title)}${f('minorFont', style.officeFonts.sans)}</a:fontScheme><a:fmtScheme name="${esc(style.name)}"><a:fillStyleLst>${three(base)}</a:fillStyleLst><a:lnStyleLst>${three(`<a:ln w="9525">${base}</a:ln>`)}</a:lnStyleLst><a:effectStyleLst>${three('<a:effectStyle><a:effectLst/></a:effectStyle>')}</a:effectStyleLst><a:bgFillStyleLst>${three(base)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
}

/** The bytes of a .pptx file. The same scene and style always give the same bytes. */
export function toPptx(scene: Scene, style: Style, meta: Meta): Uint8Array<ArrayBuffer> {
  const titleSize = 0.9 / PT, titleStyle = `<a:lvl1pPr algn="l"><a:lnSpc><a:spcPct val="90000"/></a:lnSpc>${font(style, 'title', titleSize, fill(style, style.text.title.color), 'defRPr')}</a:lvl1pPr>`;
  const master = `${XML}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr>${fill(style, 'paper')}<a:effectLst/></p:bgPr></p:bg><p:spTree>${GROUP}${titleShape('<a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr/><a:t>Title</a:t></a:r></a:p>', place(TITLE) + preset('rect'))}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${titleStyle}</p:titleStyle><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`;
  const map = '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>', titleText = (t: string) => titleShape(`<a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr/><a:t>${esc(t)}</a:t></a:r></a:p>`);
  const parts: [keyof typeof PARTS, string][] = [['presentation', 'ppt/presentation.xml'], ['slideMaster', 'ppt/slideMasters/slideMaster1.xml'], ['slideLayout', 'ppt/slideLayouts/slideLayout1.xml'], ['theme', 'ppt/theme/theme1.xml'], ['slide', 'ppt/slides/slide1.xml']];
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${parts.map(([type, path]) => `<Override PartName="/${path}" ContentType="${PARTS[type]}"/>`).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', relations(['officeDocument', 'ppt/presentation.xml'], [`${PACKAGE}/relationships/metadata/core-properties`, 'docProps/core.xml'])],
    ['docProps/core.xml', `${XML}<cp:coreProperties xmlns:cp="${PACKAGE}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(meta.title)}</dc:title><dc:description>${esc(meta.about)}</dc:description></cp:coreProperties>`],
    ['ppt/presentation.xml', `${XML}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="${emu(SLIDE.w)}" cy="${emu(SLIDE.h)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ['ppt/_rels/presentation.xml.rels', relations(['slideMaster', 'slideMasters/slideMaster1.xml'], ['slide', 'slides/slide1.xml'], ['theme', 'theme/theme1.xml'])],
    ['ppt/slideMasters/slideMaster1.xml', master],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels', relations(['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml'])],
    ['ppt/slideLayouts/slideLayout1.xml', `${XML}<p:sldLayout ${NS} type="titleOnly" preserve="1"><p:cSld name="Diagram"><p:spTree>${GROUP}${background(style)}${titleText('Title')}</p:spTree></p:cSld>${map}</p:sldLayout>`],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', relations(['slideMaster', '../slideMasters/slideMaster1.xml'])],
    ['ppt/theme/theme1.xml', theme(style)],
    ['ppt/slides/slide1.xml', `${XML}<p:sld ${NS}><p:cSld><p:spTree>${GROUP}${titleText(meta.title)}${shapes(scene, style)}</p:spTree></p:cSld>${map}</p:sld>`],
    ['ppt/slides/_rels/slide1.xml.rels', relations(['slideLayout', '../slideLayouts/slideLayout1.xml'])],
  ]);
}
