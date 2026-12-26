// Makes a PNG picture from an SVG of this program. This needs a different package, @resvg/resvg-js, that a user installs only for this.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { embedFonts, fontFiles } from './fonts.ts';

const NAME = '@resvg/resvg-js';
type Resvg = { Resvg: new (svg: string, options: object) => { render(): { asPng(): Uint8Array } } };
export class NoPngPackage extends Error { constructor() { super(`a PNG file needs the package ${NAME}. Install it: npm install ${NAME} (or npm install -g ${NAME}, if saydraw is installed with -g, and npx -p saydraw -p ${NAME} saydraw ... with npx). SVG, HTML and PowerPoint do not need it.`); } }

/** The package can be near this program, or in the project of the user. */
async function load(): Promise<Resvg> {
  for (const from of [import.meta.url, pathToFileURL(path.join(process.cwd(), 'x.js')).href]) {
    let file; try { file = createRequire(from).resolve(NAME); } catch { continue; }
    const m = await import(pathToFileURL(file).href); return m.default ?? m;
  }
  throw new NoPngPackage();
}

/** Names this program in the file, so that it later knows its own pictures. It is the first name of the program: older pictures have it too. The bytes at the end are the check value of the block. */
const MARK = Buffer.from('tEXtSoftware\0ddc'), crc = MARK.reduce((c, b) => { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; return c; }, -1) ^ -1;
/** True if this program made the picture. */
export const isOwnPng = (b: Buffer) => b.subarray(37, 37 + MARK.length).equals(MARK);
const sign = (png: Uint8Array) => { const block = Buffer.alloc(8 + MARK.length); block.writeUInt32BE(MARK.length - 4, 0); MARK.copy(block, 4); block.writeInt32BE(crc, 4 + MARK.length); return Buffer.concat([png.subarray(0, 33), block, png.subarray(33)]); };

/** The bytes of a PNG file. `scale` is the number of pixels for each unit of the drawing. */
export async function toPng(svg: string, scale = 2): Promise<Uint8Array> {
  const { Resvg } = await load(), { missing, letters } = embedFonts(svg), dir = mkdtempSync(path.join(tmpdir(), 'saydraw-fonts-'));
  // The fonts of the computer are used only if the drawing needs them, because they are different on each computer.
  try { const fonts = fontFiles().map((b, i) => { const f = path.join(dir, `${i}.ttf`); writeFileSync(f, b); return f; });
    return sign(new Resvg(svg, { fitTo: { mode: 'zoom', value: scale }, font: { fontFiles: fonts, loadSystemFonts: missing.length + letters.length > 0, defaultFontFamily: 'Geist' } }).render().asPng());
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
