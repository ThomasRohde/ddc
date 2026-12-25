import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { test } from 'node:test';
import { FONTS } from '../src/fonts-data.ts';
import { embedFonts, FAMILIES } from '../src/fonts.ts';
import { compile, STYLES } from '../src/index.ts';
import { EXAMPLES } from '../src/package.ts';
import { isOwnPng, toPng } from '../src/png.ts';

type Table = { data: Buffer; sum: number };
const tables = (b: Buffer) => new Map(Array.from({ length: b.readUInt16BE(4) }, (_, i): [string, Table] => { const at = 12 + i * 16, from = b.readUInt32BE(at + 8); return [b.toString('latin1', at, at + 4), { data: b.subarray(from, from + b.readUInt32BE(at + 12)), sum: b.readUInt32BE(at + 4) }]; }));
const sum = (b: Buffer) => { const p = Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]); let s = 0; for (let i = 0; i < p.length; i += 4) s = s + p.readUInt32BE(i) >>> 0; return s; };
/** The width of each letter in a font. */
function widths(b: Buffer): (c: number) => number | undefined {
  const t = tables(b), cmap = t.get('cmap')!.data, starts = Array.from({ length: cmap.readUInt16BE(2) }, (_, i) => cmap.readUInt32BE(8 + i * 8)), m = cmap.subarray(starts.find(s => cmap.readUInt16BE(s) === 4)!), n = m.readUInt16BE(6) / 2, h = t.get('hmtx')!.data, full = t.get('hhea')!.data.readUInt16BE(34);
  return c => { for (let i = 0; i < n; i++) { const start = m.readUInt16BE(16 + n * 2 + i * 2), at = 16 + n * 6 + i * 2, range = m.readUInt16BE(at); if (c > m.readUInt16BE(14 + i * 2)) continue; if (c < start) return; const g = (range ? m.readUInt16BE(at + range + (c - start) * 2) : c) + m.readUInt16BE(16 + n * 4 + i * 2) & 0xffff; return g ? h.readUInt16BE(Math.min(g, full - 1) * 4) : undefined; } };
}
const draw = (text: string, style = 'editorial') => { const r = compile(text, { style }); assert.ok(r.ok, JSON.stringify(r)); return r; };
const faces = (svg: string) => [...svg.matchAll(/font-family:'([^']+)';font-weight:(\d+);src:url\(data:font\/ttf;base64,([^)]+)\)/g)].map(m => ({ family: m[1], weight: +m[2], file: Buffer.from(m[3], 'base64') }));
const TEXT = EXAMPLES.architecture.replace('"Web client"', '"Tøm Žluťoučký Жук"');

test('the styles use only fonts that the program has', () => { for (const s of Object.values(STYLES)) for (const f of Object.values(s.fonts)) assert.ok(FAMILIES.includes(f.split(',')[0].replaceAll("'", '')), f); });
test('a font in a drawing is correct, and has all letters of the drawing with the same width', () => {
  for (const style of Object.keys(STYLES)) for (const kind of ['svg', 'html'] as const) {
    const { text, missing, letters } = embedFonts(draw(TEXT, style)[kind]), list = faces(text); assert.deepEqual([missing, letters], [[], []]); assert.ok(list.length); assert.doesNotMatch(text, /googleapis/);
    for (const { family, weight, file } of list) {
      const t = tables(file); assert.equal(sum(file), 0xb1b0afba, `${family} ${weight}`);
      for (const [name, q] of t) if (name !== 'head') assert.equal(sum(q.data), q.sum, `${family} ${name}`);
      const own = widths(file), full = widths(inflateRawSync(Buffer.from(FONTS.find(f => f.family === family && f.weight === weight)!.data, 'base64')));
      let n = 0; for (let c = 33; c < 0x2600; c++) if (own(c) !== undefined) { n++; assert.equal(own(c), full(c)); } assert.ok(n > 3);
      if (family === 'Geist' && weight === 600) for (const c of 'ømŽťЖ') assert.ok(own(c.codePointAt(0)!), c);
    }
  }
});
test('the same drawing always gets the same fonts, and nothing else in it changes', () => {
  const { svg } = draw(TEXT), one = embedFonts(svg).text; assert.equal(one, embedFonts(svg).text);
  assert.equal(one.replace(/<style>[^]*?<\/style>\n/, ''), svg.replace(/<style>@import[^]*?<\/style>/, ''));
});
test('says which fonts and letters it does not have', () => {
  const r = compile(EXAMPLES.architecture.replace('"Web client"', '"客户"'), { style: { fonts: { sans: 'Papyrus, serif' } } }); assert.ok(r.ok); assert.deepEqual(embedFonts(r.svg).missing, ['Papyrus']); assert.match(embedFonts(r.svg).text, /@import/);
  assert.deepEqual(embedFonts(draw(EXAMPLES.architecture.replace('"Web client"', '"客户"')).svg).letters, ['客', '户'].sort());
});
test('makes a PNG that has two pixels for each unit, and knows it again', async () => {
  const { svg, scene } = draw(EXAMPLES.gantt), png = Buffer.from(await toPng(svg)); assert.equal(png.toString('latin1', 1, 4), 'PNG'); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [scene.width * 2, scene.height * 2]);
  assert.ok(isOwnPng(png)); assert.equal(png.toString('latin1', 37, 53), 'tEXtSoftware\0ddc' /* as in version 1.2, so that both know the pictures of the other */); assert.ok(!isOwnPng(Buffer.concat([png.subarray(0, 33), png.subarray(57)]))); assert.deepEqual(Buffer.from(await toPng(svg)), png);
});
