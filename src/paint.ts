// Makes SVG and HTML from a scene and a style. pptx.ts makes PowerPoint from the same parts.
import type { AreaMark, Box, BoxMark, CircleMark, Data, LineMark, Mark, Path, Pt, Scene, TextMark } from './scene.ts';
import { icon } from './icons.ts';
import { areaLook, boxLook, color, iconRoom, lineHeight, lineLook, tagSize, textInk, upper, textMiddle, type BoxLook, type Style } from './style.ts';

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => String(Math.round(v * 100) / 100);
const attrs = (o: Record<string, string | number | undefined>) => Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => ` ${k}="${typeof v === 'number' ? n(v) : esc(v!)}"`).join('');
/** The name of a type for people. */
const kind = (type: string) => type.replace(/-/g, ' ').replace(/^./, x => x.toUpperCase()).replace(/^(er|uml|it|dp|db|sbgn|raci)\b/i, x => x.toUpperCase());
const data = (d?: Data) => Object.entries(d ?? {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

/** A box that hides the lines below it, also if its fill is light or empty. */
export const hides = (m: BoxMark) => !!m.name || ['total', 'increase', 'task', 'tab', 'activation', 'tag', 'column', 'cell', 'tile', 'card'].includes(m.role);

/** The look of the tag in a node: a chip with the border colour of its node if the node is focal. */
export const tagLook = (style: Style, m: BoxMark, node: BoxLook): BoxLook => ({ ...style.boxes.chip, ...(style.boxes.chip.fill !== 'none' ? { name: style.text.chip.color } : m.focal ? { stroke: node.stroke, name: style.focal.text } : { name: node.sub ?? style.text.chip.color }) });
/** The small boxes at the top of a node: its kind on the left, and a short value on the right. */
export const corners = (style: Style, m: BoxMark): { text: string; box: Box }[] => [m.tag, m.badge].flatMap((text, i) => { if (!text) return []; const size = tagSize(style, text); return [{ text, box: { x: i ? m.box.x + m.box.w - 8 - size.w : m.box.x + 8, y: m.box.y + 8, ...size } }]; });

/** Where the text of a node starts, and its icon. An icon without a text is in the middle. Text beside an icon is not in the middle, so the icons in a column are below each other. */
export function lead(style: Style, m: BoxMark): { start: boolean; room: number; /** How far the text goes down, because its icon is above it. */ down?: number; icon?: { path: Path; solid: boolean; width: number } } {
  // In a high box the icon is above the name, and both are in the middle. If not, the text looks lost.
  const high = !!m.icon && !!m.name?.join('') && m.box.h - (m.foot ?? 0) >= 1.7 * style.node.height;
  const start = !!m.icon && !high || (m.align ?? style.node.align) === 'start'; if (!m.icon) return { start, room: 0 };
  const { path: p, solid } = icon(m.icon), alone = !m.name?.join(''), size = alone ? style.node.icon * 1.2 : high ? style.node.icon * 1.6 : style.node.icon, k = size / 24, sub = m.sub?.length ?? 0, text = high ? m.name!.length * lineHeight(style, 'name') + (sub ? 5 + sub * lineHeight(style, 'sub') : 0) + 10 : 0, x = high && start ? m.box.x + style.node.pad : !alone && !high ? m.box.x + style.node.pad : m.box.x + (m.box.w - size) / 2, y = textMiddle(style, m.box, m) - (size + text) / 2;
  return { start, room: high ? 0 : iconRoom(style, m), down: high ? (size + 10) / 2 : 0, icon: { solid, width: 1.5 * k, path: p.map(([c, ...v]) => c === 'A' ? [c, v[0] * k, v[1] * k, v[2], v[3], v[4], v[5] * k + x, v[6] * k + y] : [c, ...v.map((q, i) => q * k + (i % 2 ? y : x))]) } };
}

/** The length of the point of a chevron. */
export const chevron = (b: Box) => Math.min(b.h / 3, b.w / 4);

export type Meta = { type: string; title: string; about: string; slug: string };

/** `embed` puts the web fonts in the SVG, for a file that is used alone. */
export function toSvg(scene: Scene, style: Style, meta: Meta, embed = true): string {
  const c = (ref: string) => color(style, ref), out: string[] = [], id = meta.slug, heads = new Map<string, string>(), starts = new Set<string>();

  const text = (role: TextMark['role'], s: string, x: number, y: number, anchor = 'start', col?: string, extra = '') => {
    const t = style.text[role];
    return `<text${attrs({ x, y, fill: c(col ?? t.color), 'font-size': t.size, 'font-weight': t.weight, 'font-family': style.fonts[t.font], 'text-anchor': anchor === 'start' ? undefined : anchor, 'letter-spacing': t.tracking ? `${t.tracking}em` : undefined })}${extra}>${esc(t.upper ? upper(s) : s)}</text>`;
  };
  const head = (stroke: string, kind: 'filled' | 'open' | 'circle', width: number) => {
    const key = `${stroke} ${kind} ${width}`; let name = heads.get(key); if (name) return name;
    heads.set(key, name = `${id}-arrow${heads.size || ''}`); return name;
  };
  const start = (name: string) => { starts.add(name); return `${name}-start`; };
  const shape = (b: Box, look: BoxLook, radius: number, extra: string, covers: boolean, upper = false): string => {
    const paint = attrs({ fill: c(look.fill), stroke: look.stroke === 'none' ? undefined : c(look.stroke), 'stroke-width': look.stroke === 'none' ? undefined : look.width ?? 1, 'stroke-dasharray': look.dash });
    const mask = covers && (look.fill.includes('@') || look.fill === 'none');
    const draw = (p: string) => {
      const kind = look.shape ?? 'rect', { x, y, w, h } = b;
      if (kind === 'cylinder') { const r = Math.min(6, h / 5); return `<path d="M ${n(x)},${n(y + r)} A ${n(w / 2)},${r} 0 0 1 ${n(x + w)},${n(y + r)} V ${n(y + h - r)} A ${n(w / 2)},${r} 0 0 1 ${n(x)},${n(y + h - r)} Z"${p}/>${p === paint ? `<path d="M ${n(x)},${n(y + r)} A ${n(w / 2)},${r} 0 0 0 ${n(x + w)},${n(y + r)}"${attrs({ fill: 'none', stroke: c(look.stroke), 'stroke-width': look.width ?? 1 })}/>` : ''}`; }
      if (kind === 'cut') { const r = Math.min(10, h / 4); return `<path d="M ${n(x + r)},${n(y)} H ${n(x + w)} V ${n(y + h - r)} L ${n(x + w - r)},${n(y + h)} H ${n(x)} V ${n(y + r)} Z"${p}/>`; }
      if (kind === 'diamond') return `<path d="M ${n(x + w / 2)},${n(y)} L ${n(x + w)},${n(y + h / 2)} L ${n(x + w / 2)},${n(y + h)} L ${n(x)},${n(y + h / 2)} Z"${p}/>`;
      if (kind === 'chevron') { const r = chevron(b); return `<path d="M ${n(x)},${n(y)} H ${n(x + w - r)} L ${n(x + w)},${n(y + h / 2)} L ${n(x + w - r)},${n(y + h)} H ${n(x)} L ${n(x + r)},${n(y + h / 2)} Z"${p}/>`; }
      if (upper && radius) { const r = radius; return `<path d="M ${n(x)},${n(y + h)} V ${n(y + r)} A ${r},${r} 0 0 1 ${n(x + r)},${n(y)} H ${n(x + w - r)} A ${r},${r} 0 0 1 ${n(x + w)},${n(y + r)} V ${n(y + h)} Z"${p}/>`; }
      return `<rect${attrs({ x, y, width: w, height: h, rx: kind === 'pill' ? h / 2 : radius || undefined })}${p}/>`;
    };
    return (mask ? draw(` fill="${c('paper')}"`) : '') + draw(paint + extra);
  };

  const box = (m: BoxMark) => {
    const look = m.area ? { ...style.boxes.bar, fill: areaLook(style, { role: m.area.area, focal: m.area.focal, tone: m.area.tone, series: m.area.series }).fill, stroke: 'none' } : boxLook(style, m.role, m.focal, m.optional, m.level), b = m.box;
    const radius = Math.min(look.radius ?? style.shape.radius, b.w / 2, b.h / 4);
    let s = shape(b, look, radius, data(m.data), hides(m), m.upper);
    if (m.name) {
      const sub = m.sub ?? [], nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), total = m.name.length * nh + (sub.length ? 5 + sub.length * sh : 0);
      const { start, room, down = 0, icon: sign } = lead(style, m), x = start ? b.x + style.node.pad + room : b.x + b.w / 2, anchor = start ? 'start' : 'middle';
      let y = textMiddle(style, b, m) + down - total / 2 + (look.shape === 'cylinder' ? 4 : 0);
      if (sign) { const ink = c(look.name ?? style.text.name.color); s += `<path d="${path(sign.path)}"${attrs(sign.solid ? { fill: ink } : { fill: 'none', stroke: ink, 'stroke-width': sign.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })} aria-hidden="true"/>`; }
      for (const l of m.name) { s += text('name', l, x, Math.round(y + nh * 0.78), anchor, look.name); y += nh; } y += 5;
      for (const [i, l] of sub.entries()) { s += text('sub', l, x, Math.round(y + sh * 0.78), anchor, i >= (m.why ?? Infinity) ? look.name ?? style.focal.text : look.sub); y += sh; }
      for (const { text: value, box: t } of corners(style, m)) { const chip = tagLook(style, m, look);
        s += shape(t, chip, Math.min(chip.radius ?? 0, t.h / 4), '', false) + text('chip', value, t.x + t.w / 2, Math.round((t.y + t.h / 2 + style.text.chip.size * 0.35) * 2) / 2, 'middle', chip.name); }
    }
    out.push(m.group ? `<g${data(m.group)}>${s}</g>` : s);
  };

  const line = (m: LineMark) => {
    const look = lineLook(style, m.role, m.focal), w = look.width ?? 1, stroke = c(look.stroke), p = m.points;
    const at = attrs({ class: m.spoke ? 'spoke' : undefined, stroke, 'stroke-width': w, 'stroke-dasharray': look.dash, 'marker-end': m.arrow ? `url(#${head(stroke, m.head === 'circle' ? 'circle' : look.arrow ?? 'filled', w)})` : undefined, 'marker-start': m.head === 'both' ? `url(#${start(head(stroke, look.arrow ?? 'filled', w))})` : undefined }) + data(m.data);
    if (m.arc) { out.push(`<path d="M ${n(p[0].x)},${n(p[0].y)} A ${n(m.arc.rx)},${n(m.arc.ry)} 0 0 ${m.arc.back ? 0 : 1} ${n(p[1].x)},${n(p[1].y)}" fill="none"${at}/>`); return; }
    // The checker of architecture-delta reads the arrows from paths.
    if (p.length === 2 && !m.hops?.length && m.data?.kind !== 'relationship') { out.push(`<line${attrs({ x1: p[0].x, y1: p[0].y, x2: p[1].x, y2: p[1].y })}${at}/>`); return; }
    out.push(`<path d="${route(p, style.shape.bend, m.hops ?? [])}" fill="none"${at}/>`);
  };

  const area = (m: AreaMark) => { const look = areaLook(style, m), stroke = look.stroke && look.stroke !== 'none' ? look.stroke : undefined;
    out.push(`<path d="${path(m.path)}"${attrs({ fill: c(look.fill), stroke: stroke && c(stroke), 'stroke-width': stroke && (look.width ?? 1), 'stroke-linejoin': stroke && m.role !== 'ribbon' ? 'round' : undefined })}${data({ ...m.data, ...(m.base === undefined ? {} : { baseline: n(m.base) }) })}/>`); };
  const circle = (m: CircleMark) => { const look = areaLook(style, m), stroke = look.stroke && look.stroke !== 'none' ? look.stroke : undefined;
    out.push(`<circle${attrs({ cx: m.at.x, cy: m.at.y, r: m.r, fill: c(look.fill), stroke: stroke && c(stroke), 'stroke-width': stroke && (look.width ?? 1) })}${data(m.data)}/>`); };

  const draw = (m: Mark): void => { if (m.t === 'box') box(m); else if (m.t === 'line') line(m); else if (m.t === 'area') area(m); else if (m.t === 'circle') circle(m); else if (m.t === 'group') {
    out.push(`<g${data({ ...m.data, ...(m.origin ? { origin: `${n(m.origin.x)} ${n(m.origin.y)}` } : {}) })}${m.at ? ` transform="translate(${n(m.at.x)} ${n(m.at.y)})"` : ''}>`); m.marks.forEach(draw); out.push('</g>'); } else {
    if (m.mask) out.push(`<rect${attrs({ x: m.mask.x, y: m.mask.y, width: m.mask.w, height: m.mask.h, rx: 2, fill: c('paper') })}/>`);
    if (m.mask) for (const role of m.on ?? []) { const fill = style.boxes[role].fill; if (fill !== 'none') out.push(`<rect${attrs({ x: m.mask.x, y: m.mask.y, width: m.mask.w, height: m.mask.h, rx: 2, fill: c(fill) })}/>`); }
    out.push(text(m.role, m.text, m.at.x, m.at.y, m.anchor, textInk(style, m), data(m.data)));
  } };
  scene.marks.forEach(draw);

  const L = style.shape.head, H = L * 0.75;
  const markers = [...heads].flatMap(([key, name]) => { const [stroke, kind, width] = key.split(' '), open = kind === 'open';
    if (kind === 'circle') return `<marker id="${name}" markerUnits="userSpaceOnUse" markerWidth="${n(L + 2)}" markerHeight="${n(L + 2)}" refX="${n(L + 1)}" refY="${n(L / 2 + 1)}" orient="auto"><circle cx="${n(L / 2 + 1)}" cy="${n(L / 2 + 1)}" r="${n(L / 2)}" fill="${c('paper')}" stroke="${stroke}" stroke-width="${width}"/></marker>`;
    // The head at the start is a mirrored marker: the PNG library does not know "auto-start-reverse".
    const marker = (id: string, tip: number, back: number) => `<marker id="${id}" markerUnits="userSpaceOnUse" markerWidth="${n(L + 2)}" markerHeight="${n(H + 2)}" refX="${n(tip)}" refY="${n(H / 2 + 1)}" orient="auto">${open ? `<polyline points="${n(back)},1 ${n(tip)},${n(H / 2 + 1)} ${n(back)},${n(H + 1)}" fill="none" stroke="${stroke}" stroke-width="${width}"/>` : `<polygon points="${n(back)},1 ${n(tip)},${n(H / 2 + 1)} ${n(back)},${n(H + 1)}" fill="${stroke}"/>`}</marker>`, tail = open ? 1 : 0;
    return [marker(name, L, tail), ...(starts.has(name) ? [marker(`${name}-start`, 2, L + 2 - tail)] : [])]; });
  const paper = c('paper'), ink = style.palette.ink;
  const pattern = style.background === 'grid' ? `<pattern id="${id}-bg" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M 16,0 V 80 M 32,0 V 80 M 48,0 V 80 M 64,0 V 80 M 0,16 H 80 M 0,32 H 80 M 0,48 H 80 M 0,64 H 80" fill="none" stroke="${ink}" stroke-opacity="0.05" stroke-width="1"/><path d="M 0,0 V 80 M 0,0 H 80" fill="none" stroke="${ink}" stroke-opacity="0.12" stroke-width="1"/></pattern>`
    : style.background === 'dots' ? `<pattern id="${id}-bg" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9" fill="${ink}" fill-opacity="0.10"/></pattern>` : '';
  const fonts = embed && style.webFonts ? `<style>@import url('${esc(style.webFonts)}');</style>` : '';
  return [`<svg viewBox="0 0 ${n(scene.width)} ${n(scene.height)}"${embed ? ` width="${n(scene.width)}" height="${n(scene.height)}"` : ''} xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${id}-title ${id}-desc"${data(scene.data)}>`,
    `<title id="${id}-title">${esc(meta.title)}</title>`, `<desc id="${id}-desc">${esc(meta.about)}</desc>`,
    (embed || markers.length > 0) && `<defs>${fonts}${embed ? pattern : ''}${markers.join('')}</defs>`,
    (embed || !pattern) && `<rect${data(scene.background)} width="100%" height="100%" fill="${paper}"/>`, embed && pattern && `<rect width="100%" height="100%" fill="url(#${id}-bg)"/>`,
    ...out, '</svg>'].filter(Boolean).join('\n') + '\n';
}

const path = (p: Path) => p.map(([c, ...v]) => v.length ? `${c} ${v.map(n).join(' ')}` : c).join(' ');

/** A path with round corners, and with a small arc where it goes over a different arrow. */
function route(p: Pt[], bend: number, hops: Pt[]): string {
  let d = `M ${n(p[0].x)},${n(p[0].y)}`;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], z = p[i + 1], len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y), ux = Math.sign(b.x - a.x), uy = Math.sign(b.y - a.y), R = 6;
    const along = hops.filter(h => ux ? h.y === a.y && (h.x - a.x) * ux > 0 && (b.x - h.x) * ux > 0 : h.x === a.x && (h.y - a.y) * uy > 0 && (b.y - h.y) * uy > 0).sort((h, k) => (h.x - k.x) * ux + (h.y - k.y) * uy);
    for (const h of along) d += ` L ${n(h.x - ux * R)},${n(h.y - uy * R)} A ${R},${R} 0 0 ${ux > 0 || uy > 0 ? 1 : 0} ${n(h.x + ux * R)},${n(h.y + uy * R)}`;
    if (!z) { d += ` L ${n(b.x)},${n(b.y)}`; break; }
    const r = Math.min(bend, len / 2, (Math.abs(z.x - b.x) + Math.abs(z.y - b.y)) / 2);
    d += r ? ` L ${n(b.x - ux * r)},${n(b.y - uy * r)} Q ${n(b.x)},${n(b.y)} ${n(b.x + Math.sign(z.x - b.x) * r)},${n(b.y + Math.sign(z.y - b.y) * r)}` : ` L ${n(b.x)},${n(b.y)}`;
  }
  return d;
}

/** A page with a title above the diagram. */
export function toHtml(scene: Scene, style: Style, meta: Meta): string {
  const c = (ref: string) => color(style, ref), W = scene.width;
  const ink = (a: number) => c(`ink@${a}`), grid = (step: number, a: number) => [`linear-gradient(${ink(a)} 1px, transparent 1px) 0 0 / ${step}px ${step}px`, `linear-gradient(90deg, ${ink(a)} 1px, transparent 1px) 0 0 / ${step}px ${step}px`];
  const layers = style.background === 'grid' ? [...grid(80, 0.07), ...grid(16, 0.05)] : style.background === 'dots' ? [`radial-gradient(${ink(0.1)} 1px, transparent 1px) 0 0 / 22px 22px`] : [];
  const css = (role: 'title' | 'eyebrow') => { const t = style.text[role]; return `font-family: ${style.fonts[t.font]}; font-size: ${t.size}px; font-weight: ${t.weight ?? 400}; letter-spacing: ${t.tracking ?? 0}em; color: ${c(t.color)};${t.upper ? ' text-transform: uppercase;' : ''}`; };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(meta.title)}</title>
${style.webFonts ? `<link href="${esc(style.webFonts)}" rel="stylesheet">\n` : ''}<style>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { background: ${[...layers, c('paper')].join(', ')}; color: ${c('ink')}; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 48px 32px; }
.frame { width: 100%; max-width: ${n(Math.max(W * 1.25, 480))}px; }
.eyebrow { ${css('eyebrow')} margin-bottom: 8px; }
h1 { ${css('title')} line-height: 1.15; margin-bottom: 24px; }
.diagram-container { width: 100%; overflow-x: auto; }
svg { width: 100%; min-width: ${n(W)}px; display: block; }
@media print { .diagram-container { overflow-x: visible; } svg { min-width: 0; } }
</style>
</head>
<body>
<div class="frame">
<p class="eyebrow">${esc(kind(meta.type))}</p>
<h1>${esc(meta.title)}</h1>
<div class="diagram-container">
${toSvg(scene, style, meta, false)}</div>
</div>
</body>
</html>
`;
}
