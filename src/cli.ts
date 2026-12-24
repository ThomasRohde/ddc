#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { check, checkStyle, compile, resolveStyle, STYLES, type Style } from './index.ts';

const HELP = `ddc: makes a diagram from a text file.

  ddc diagram.dd                      writes diagram.svg
  ddc diagram.dd -o page.html         writes an HTML page
  ddc diagram.dd --style blueprint    uses a different style
  ddc check diagram.dd ...            finds errors, and writes no file
  ddc styles                          shows the styles

  -o, --out <file>     .svg or .html. Use - to write SVG to the terminal
  -s, --style <name>   a style name, or a JSON file with a style
      --no-legend      leaves out the legend
      --no-web-fonts   uses only the fonts on the computer of the reader
      --json           writes the errors as JSON
  -h, --help

Use - as the file name to read from the terminal input.
Exit codes: 0 correct, 1 errors in a diagram, 2 wrong use.
`;
function stop(msg: string): never { console.error(`ddc: ${msg}`); process.exit(2); }
const read = (f: string) => { try { return fs.readFileSync(f === '-' ? 0 : f, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return stop(`cannot read ${f}: ${(e as Error).message}`); } };

let args; try { args = parseArgs({ allowPositionals: true, options: { out: { type: 'string', short: 'o' }, style: { type: 'string', short: 's', default: 'editorial' }, 'no-legend': { type: 'boolean' }, 'no-web-fonts': { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } }); } catch (e) { stop((e as Error).message); }
const { values: v, positionals } = args!;
if (v.help || !positionals.length) { console.log(HELP); process.exit(v.help ? 0 : 2); }

type Report = { file: string; line: number; level: 'error' | 'warning'; message: string };
const report = (list: Report[]) => { if (v.json) console.log(JSON.stringify(list, null, 2)); else for (const r of list) console.error(`${r.file}:${r.line}: ${r.level === 'warning' ? 'warning: ' : ''}${r.message}`); };

if (positionals[0] === 'styles' && positionals.length === 1) { for (const s of Object.values(STYLES)) console.log(`${s.name.padEnd(16)}${s.description}`); process.exit(0); }
if (positionals[0] === 'check') {
  const files = positionals.slice(1); if (!files.length) stop('write the name of a file. For example: ddc check diagram.dd');
  const list = files.flatMap(file => check(read(file)).errors.map((e): Report => ({ file, line: e.line, level: 'error', message: e.msg })));
  report(list); if (!v.json && !list.length) console.log(`${files.length} ${files.length === 1 ? 'file is' : 'files are'} correct.`); process.exit(list.length ? 1 : 0);
}
if (positionals.length > 1) stop('write one file name. To check many files, use: ddc check a.dd b.dd');

let style: Style;
try { style = /\.json$/i.test(v.style!) ? resolveStyle(JSON.parse(read(v.style!))) : resolveStyle(v.style); } catch (e) { stop((e as Error).message); }
const problems = checkStyle(style!); if (problems.length) stop(`the style "${v.style}" is not correct:\n${problems.map(p => '  ' + p).join('\n')}`);

const file = positionals[0], base = file === '-' ? 'diagram' : path.basename(file).replace(/\.[^.]+$/, ''), out = v.out ?? (file === '-' ? '-' : path.join(path.dirname(file), base + '.svg'));
if (out !== '-' && !/\.(svg|html)$/i.test(out)) stop('the output file must end with .svg or .html.');
const result = compile(read(file), { style: style!, legend: !v['no-legend'], webFonts: !v['no-web-fonts'], slug: base });
const list: Report[] = [...result.errors.map(e => ({ file, line: e.line, level: 'error' as const, message: e.msg })), ...result.warnings.map(e => ({ file, line: e.line, level: 'warning' as const, message: e.msg }))];
if (list.length || v.json && out !== '-') report(list);
if (!result.ok) process.exit(1);
if (out === '-') process.stdout.write(result.svg);
else { try { fs.writeFileSync(out, /\.html$/i.test(out) ? result.html : result.svg); } catch (e) { stop(`cannot write ${out}: ${(e as Error).message}`); } if (!v.json) console.log(out); }
