// Writes a ZIP file without compression. The same files always give the same bytes: there is no date and no library version in the result.
const TABLE = Uint32Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(bytes: Uint8Array): number { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** `files` has the path and the text of each file. */
export function zip(files: [path: string, text: string][]): Uint8Array<ArrayBuffer> {
  const utf8 = new TextEncoder(), parts: Uint8Array[] = [], index: Uint8Array[] = []; let at = 0;
  const add = (list: Uint8Array[], ...bytes: Uint8Array[]) => { list.push(...bytes); return bytes.reduce((n, b) => n + b.length, 0); };
  // Each field is a value and its size in bytes.
  const fields = (...list: [number, 2 | 4][]) => { const out = new Uint8Array(list.reduce((n, [, size]) => n + size, 0)), view = new DataView(out.buffer); let i = 0; for (const [v, size] of list) { if (size === 2) view.setUint16(i, v, true); else view.setUint32(i, v, true); i += size; } return out; };
  const DATE = 0x21;          // 1 January 1980, the first date that a ZIP file can have
  for (const [path, text] of files) {
    const name = utf8.encode(path), body = utf8.encode(text), about: [number, 2 | 4][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [DATE, 2], [crc32(body), 4], [body.length, 4], [body.length, 4], [name.length, 2], [0, 2]];
    add(index, fields([0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), name);
    at += add(parts, fields([0x04034b50, 4], ...about), name, body);
  }
  const size = index.reduce((n, b) => n + b.length, 0);
  parts.push(...index, fields([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]));
  const out = new Uint8Array(parts.reduce((n, b) => n + b.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out;
}
