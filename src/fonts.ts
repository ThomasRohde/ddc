// Puts the fonts of the styles in a drawing, so that it looks the same everywhere, also as an image in a README.
// It writes only the letters that the drawing has. The same drawing always gets the same bytes: the font in the file is not compressed.
import { inflateRawSync } from 'node:zlib';
import { FONTS } from './fonts-data.ts';

type Font = { family: string; weight: number; data: string };
/** The names of the fonts in this program. */
export const FAMILIES = [...new Set(FONTS.map(f => f.family))];
const files = new Map<Font, Buffer>();
const file = (f: Font) => { let b = files.get(f); if (!b) files.set(f, b = inflateRawSync(Buffer.from(f.data, 'base64'))); return b; };
/** The font with this weight, or with the nearest one. */
const choose = (family: string, weight: number) => FONTS.filter(f => f.family === family).reduce<Font | undefined>((a, b) => a && Math.abs(a.weight - weight) <= Math.abs(b.weight - weight) ? a : b, undefined);

const tablesOf = (b: Buffer) => new Map(Array.from({ length: b.readUInt16BE(4) }, (_, i) => { const at = 12 + i * 16; return [b.toString('latin1', at, at + 4), b.subarray(b.readUInt32BE(at + 8), b.readUInt32BE(at + 8) + b.readUInt32BE(at + 12))]; }));
/** The number of a glyph in a `cmap` table with format 4. */
function finder(cmap: Buffer): (char: number) => number {
  const starts = Array.from({ length: cmap.readUInt16BE(2) }, (_, i) => cmap.readUInt32BE(8 + i * 8)), t = cmap.subarray(starts.find(s => cmap.readUInt16BE(s) === 4)!), n = t.readUInt16BE(6) / 2;
  return char => { for (let i = 0; i < n; i++) if (char <= t.readUInt16BE(14 + i * 2)) { const start = t.readUInt16BE(16 + n * 2 + i * 2), delta = t.readUInt16BE(16 + n * 4 + i * 2), at = 16 + n * 6 + i * 2, range = t.readUInt16BE(at); if (char < start) return 0; const g = range ? t.readUInt16BE(at + range + (char - start) * 2) : char; return g && g + delta & 0xffff; } return 0; };
}
const glyphs = (f: Font) => finder(tablesOf(file(f)).get('cmap')!);
/** The space between two glyphs, from the lookups of a `GPOS` table. The fonts have only kerning there. */
function kerning(gpos: Buffer | undefined): (a: number, b: number) => number {
  if (!gpos) return () => 0;
  const u = (at: number) => gpos.readUInt16BE(at), list = u(8), bits = (v: number) => { let n = 0; for (; v; v &= v - 1) n++; return n; };
  const covered = (at: number, g: number) => { const n = u(at + 2); for (let i = 0; i < n; i++) { if (u(at) === 1) { if (u(at + 4 + i * 2) === g) return i; } else { const r = at + 4 + i * 6; if (g >= u(r) && g <= u(r + 2)) return u(r + 4) + g - u(r); } } return -1; };
  const classOf = (at: number, g: number) => { if (u(at) === 1) { const i = g - u(at + 2); return i >= 0 && i < u(at + 4) ? u(at + 6 + i * 2) : 0; } for (let i = 0; i < u(at + 2); i++) { const r = at + 4 + i * 6; if (g >= u(r) && g <= u(r + 2)) return u(r + 4); } return 0; };
  // Only the change of the advance (bit 4) is important in a line that goes to the right.
  const value = (at: number, format: number) => format & 4 ? gpos.readInt16BE(at + bits(format & 3) * 2) : 0;
  const lookups = Array.from({ length: u(list) }, (_, i) => { const l = list + u(list + 2 + i * 2); return Array.from({ length: u(l + 4) }, (_, k) => l + u(l + 6 + k * 2)); });
  return (a, b) => { let sum = 0;
    for (const subs of lookups) for (const t of subs) { const i = covered(t + u(t + 2), a); if (i < 0) continue; const f1 = u(t + 4), f2 = u(t + 6), size = (bits(f1) + bits(f2)) * 2;
      if (u(t) === 1) { const set = t + u(t + 10 + i * 2); let hit = false; for (let k = 0; k < u(set) && !hit; k++) { const r = set + 2 + k * (2 + size); if (u(r) === b) { sum += value(r + 2, f1); hit = true; } } if (hit) break; }
      else { sum += value(t + 16 + (classOf(t + u(t + 8), a) * u(t + 14) + classOf(t + u(t + 10), b)) * size, f1); break; } }
    return sum; };
}

/** A TrueType font with only the glyphs of `chars`. */
function subset(font: Font, chars: number[]): Buffer {
  const t = tablesOf(file(font)), glyphOf = finder(t.get('cmap')!), long = t.get('head')!.readInt16BE(50) === 1, loca = t.get('loca')!, glyf = t.get('glyf')!, at = (g: number) => long ? loca.readUInt32BE(g * 4) : loca.readUInt16BE(g * 2) * 2;
  const known = chars.map(c => [c, glyphOf(c)] as const).filter(([, g]) => g), keep = [0, ...new Set(known.map(([, g]) => g))], outline = (g: number) => Buffer.from(glyf.subarray(at(g), at(g + 1)));
  // An accented letter has the numbers of its parts. The parts get new numbers too.
  const parts = (b: Buffer): number[] => { if (b.length < 10 || b.readInt16BE(0) >= 0) return []; const out: number[] = []; let p = 10, flags; do { flags = b.readUInt16BE(p); out.push(p + 2); p += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0); } while (flags & 0x20); return out; };
  for (let i = 0; i < keep.length; i++) { const b = outline(keep[i]); for (const p of parts(b)) if (!keep.includes(b.readUInt16BE(p))) keep.push(b.readUInt16BE(p)); }
  const shapes = keep.map(g => { const b = outline(g); for (const p of parts(b)) b.writeUInt16BE(keep.indexOf(b.readUInt16BE(p)), p); return Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]); });
  const places = Buffer.alloc((keep.length + 1) * 4); shapes.reduce((sum, b, i) => { places.writeUInt32BE(sum + b.length, (i + 1) * 4); return sum + b.length; }, 0);
  const full = t.get('hhea')!.readUInt16BE(34), hmtx = t.get('hmtx')!, metrics = Buffer.concat(keep.map(g => { const m = Buffer.alloc(4); m.writeUInt16BE(hmtx.readUInt16BE(Math.min(g, full - 1) * 4), 0); m.writeInt16BE(g < full ? hmtx.readInt16BE(g * 4 + 2) : hmtx.readInt16BE(full * 4 + (g - full) * 2), 2); return m; }));
  const head = Buffer.from(t.get('head')!); head.writeUInt32BE(0, 8); head.writeInt16BE(1, 50); const hhea = Buffer.from(t.get('hhea')!); hhea.writeUInt16BE(keep.length, 34); const maxp = Buffer.from(t.get('maxp')!); maxp.writeUInt16BE(keep.length, 4);

  // Each letter is one segment of the table. That is a little larger, but simple.
  const map = [...known.map(([c, g]) => [c, keep.indexOf(g)]), [0xffff, 0]], n = map.length, power = 2 ** Math.floor(Math.log2(n)), words = [4, 16 + n * 8, 0, n * 2, power * 2, Math.log2(power), (n - power) * 2, ...map.map(([c]) => c), 0, ...map.map(([c]) => c), ...map.map(([c, g]) => c === 0xffff ? 1 : g - c & 0xffff), ...map.map(() => 0)];
  const cmap = Buffer.alloc(12 + words.length * 2); [0, 1, 3, 1, 0, 12].forEach((v, i) => cmap.writeUInt16BE(v, i * 2)); words.forEach((v, i) => cmap.writeUInt16BE(v, 12 + i * 2));
  const kern = kerning(t.get('GPOS')), pairs = keep.flatMap((a, i) => keep.flatMap((b, j) => { const v = kern(a, b); return v ? [[i, j, v]] : []; })), top = 2 ** Math.floor(Math.log2(pairs.length || 1)), kerns = Buffer.alloc(18 + pairs.length * 6);
  [0, 1, 0, 14 + pairs.length * 6, 1, pairs.length, top * 6, Math.log2(top), (pairs.length - top) * 6].forEach((v, i) => kerns.writeUInt16BE(v & 0xffff, i * 2)); pairs.forEach(([a, b, v], i) => { kerns.writeUInt16BE(a, 18 + i * 6); kerns.writeUInt16BE(b, 20 + i * 6); kerns.writeInt16BE(v, 22 + i * 6); });

  const all = ([['OS/2', t.get('OS/2')!], ['cmap', cmap], ['glyf', Buffer.concat(shapes)], ['head', head], ['hhea', hhea], ['hmtx', metrics], ...(pairs.length ? [['kern', kerns]] : []), ['loca', places], ['maxp', maxp], ['name', t.get('name')!], ['post', t.get('post')!]] as [string, Buffer][]);
  const count = all.length, step = 2 ** Math.floor(Math.log2(count)), front = Buffer.alloc(12 + count * 16); front.writeUInt32BE(0x00010000, 0); [count, step * 16, Math.log2(step), (count - step) * 16].forEach((v, i) => front.writeUInt16BE(v, 4 + i * 2));
  const check = (b: Buffer) => { let sum = 0; for (let i = 0; i < b.length; i += 4) sum = sum + b.readUInt32BE(i) >>> 0; return sum; }, body: Buffer[] = []; let place = front.length, start = 0;
  all.forEach(([tag, b], i) => { const p = Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]), o = 12 + i * 16; front.write(tag.padEnd(4), o, 'latin1'); front.writeUInt32BE(check(p), o + 4); front.writeUInt32BE(place, o + 8); front.writeUInt32BE(b.length, o + 12); if (tag === 'head') start = place; place += p.length; body.push(p); });
  const out = Buffer.concat([front, ...body]); out.writeUInt32BE(0xb1b0afba - check(out) >>> 0, start + 8); return out;
}

const plain = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const first = (list: string) => list.split(',')[0].trim().replace(/^(&quot;|["'])|(&quot;|["'])$/g, '');

/** Puts the fonts in an SVG or HTML drawing of this program, in place of the address of the web fonts. `missing` has the fonts that this program does not have, and `letters` has the letters that are not in its fonts. */
export function embedFonts(drawing: string): { text: string; missing: string[]; letters: string[] } {
  const used = new Map<string, Set<number>>(), missing = new Set<string>();
  const use = (list: string, weight: number, text: string) => { const family = first(list), font = choose(family, weight); if (!font) { missing.add(family); return; } const key = `${family} ${font.weight}`, set = used.get(key) ?? new Set(); used.set(key, set); for (const c of text) set.add(c.codePointAt(0)!); };
  for (const [, attributes, text] of drawing.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)) use(attributes.match(/font-family="([^"]*)"/)![1], Number(attributes.match(/font-weight="(\d+)"/)?.[1] ?? 400), plain(text));
  // The title of an HTML page, and the name of the type above it.
  for (const [, name, css] of drawing.matchAll(/^(\.eyebrow|h1) \{ ([^}]*)\}/gm)) { const text = plain(drawing.match(name === 'h1' ? /<h1>(.*?)<\/h1>/ : /<p class="eyebrow">(.*?)<\/p>/)?.[1] ?? ''); use(css.match(/font-family: ([^;]*);/)![1], Number(css.match(/font-weight: (\d+)/)?.[1] ?? 400), text + text.toUpperCase()); }
  const faces = FONTS.flatMap(f => { const set = used.get(`${f.family} ${f.weight}`); return set ? [`@font-face{font-family:'${f.family}';font-weight:${f.weight};src:url(data:font/ttf;base64,${subset(f, [...set].filter(c => c < 0xffff).sort((a, b) => a - b)).toString('base64')})}`] : []; }).join('\n');
  const letters = [...new Set(FONTS.flatMap(f => { const set = used.get(`${f.family} ${f.weight}`); return set ? [...set].filter(c => c > 32 && !glyphs(f)(c)) : []; }))].sort((a, b) => a - b).map(c => String.fromCodePoint(c));
  if (!faces) return { text: drawing, missing: [...missing], letters };
  // A font that is not in this program can still come from its address.
  const html = /^<!DOCTYPE/i.test(drawing), rest = missing.size ? drawing : drawing.replace(/<style>@import url\([^)]*\);<\/style>/, '').replace(/<link href="[^"]*" rel="stylesheet">\n/, '');
  return { text: html ? rest.replace('<style>\n', () => `<style>\n${faces}\n`) : rest.replace('</desc>\n', () => `</desc>\n<style>${faces}</style>\n`), missing: [...missing], letters };
}
/** The full fonts, for a program that makes a picture. */
export const fontFiles = (): Buffer[] => FONTS.map(file);
