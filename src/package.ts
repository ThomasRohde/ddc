// The files of the package that the command needs. scripts/build.ts replaces this module with its data,
// so the finished command is one file and needs no other files.
import fs from 'node:fs';

const root = new URL('../', import.meta.url), read = (f: string) => fs.readFileSync(new URL(f, root), 'utf8');
export const VERSION: string = JSON.parse(read('package.json')).version;
/** The text of each example, by its name. */
export const EXAMPLES: Record<string, string> = Object.fromEntries(fs.readdirSync(new URL('examples/', root)).filter(f => f.endsWith('.dd')).sort().map(f => [f.slice(0, -3), read('examples/' + f).replace(/\r\n/g, '\n')]));
