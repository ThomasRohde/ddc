#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { examplesOf, page, pageNames, styleList, suggest } from './help.ts';
import { cannotDraw, check, checkStyle, compile, DRAWN, resolveStyle, STYLES, type Problem } from './index.ts';
import { TYPES } from './language/grammar.ts';
import { EXAMPLES, VERSION } from './package.ts';

const OPTIONS = {
  out: { type: 'string', short: 'o' }, style: { type: 'string', short: 's' }, 'no-legend': { type: 'boolean' }, 'no-web-fonts': { type: 'boolean' },
  json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
} as const;
const COMMANDS = ['check', 'example', 'styles', 'help'];
/** Wrong use of the command. `help` is the command that shows more. */
class Misuse extends Error { help: string; constructor(message: string, help = 'ddc help') { super(message); this.help = help; } }

const say = (text: string) => { process.stdout.write(text.endsWith('\n') ? text : text + '\n'); };
const reason = (e: unknown) => (e as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (e as Error).message;
/** The text of a file. Windows PowerShell 5 writes UTF-16 for `ddc example sequence > sequence.dd`. */
const decode = (b: Buffer) => b.toString(b[0] === 0xff && b[1] === 0xfe ? 'utf16le' : 'utf8').replace(/^\uFEFF/, '');
function read(file: string): string {
  try { return decode(fs.readFileSync(file === '-' ? 0 : file)); } catch (e) {
    if (Object.hasOwn(TYPES, file)) throw new Misuse(`"${file}" is a diagram type, not a file.`, `ddc help ${file}`);
    const command = /[./\\]/.test(file) ? '' : suggest(file, COMMANDS); throw new Misuse(`cannot read ${file}: ${reason(e)}.${command}`);
  }
}

type Report = { file: string; line: number; level: 'error' | 'warning'; message: string; source: string; help?: string };
function reports(file: string, text: string, type: string, level: Report['level'], list: Problem[]): Report[] {
  const lines = text.split(/\r?\n/), help = Object.hasOwn(TYPES, type) && DRAWN.includes(type) ? `ddc help ${type}` : 'ddc help types';
  return list.map(p => ({ file, line: p.line, level, message: p.msg, source: (lines[p.line - 1] ?? '').trim(), ...(level === 'error' ? { help } : {}) }));
}
function show(list: Report[]) {
  for (const r of list) console.error(`${r.file}:${r.line}: ${r.level === 'warning' ? 'warning: ' : ''}${r.message}`);
  const help = [...new Set(list.flatMap(r => r.help ?? []))]; if (help.length) console.error(`More help: ${help.join(', ')}`);
}

function runCheck(files: string[], json?: boolean): number {
  if (!files.length) throw new Misuse('write the name of a file. For example: ddc check diagram.dd');
  let undrawn = 0; const list = files.flatMap(file => {
    const text = read(file), { model, errors, warnings } = check(text); if (errors.length) return reports(file, text, model.type, 'error', errors).map(r => Object.hasOwn(TYPES, model.type) ? { ...r, help: `ddc help ${model.type}` } : r);
    return DRAWN.includes(model.type) ? reports(file, text, model.type, 'warning', warnings) : (undrawn++, reports(file, text, model.type, 'warning', [{ line: 1, msg: cannotDraw(model.type) }]));
  });
  const bad = new Set(list.filter(r => r.level === 'error').map(r => r.file));
  if (json) say(JSON.stringify({ ok: !bad.size, problems: list }, null, 2));
  else { show(list); if (!bad.size) say(`${files.length} ${files.length === 1 ? 'file is' : 'files are'} correct.${undrawn ? ` This version cannot draw ${undrawn} of ${files.length}.` : ''}`); }
  return bad.size ? 1 : 0;
}

type Values = { out?: string; style?: string; json?: boolean; 'no-legend'?: boolean; 'no-web-fonts'?: boolean };
function runDraw(file: string, v: Values): number {
  const base = file === '-' ? 'diagram' : path.basename(file).replace(/\.[^.]+$/, ''), out = v.out ?? (file === '-' ? '-' : path.join(path.dirname(file), base + '.svg'));
  if (out !== '-' && !/\.(svg|html|pptx)$/i.test(out)) throw new Misuse('the output file must end with .svg, .html or .pptx.');
  if (out === '-' && v.json) throw new Misuse('--json and the SVG cannot both go to the terminal. Add an output file, such as -o diagram.svg.', 'ddc help json');
  const text = read(file), name = v.style ?? 'editorial'; let style;
  try { style = /\.json$/i.test(name) ? resolveStyle(JSON.parse(read(name))) : resolveStyle(name); } catch (e) { throw new Misuse(e instanceof SyntaxError ? `${name} is not correct JSON: ${e.message}` : (e as Error).message, 'ddc help styles'); }
  const weak = checkStyle(style); if (weak.length) throw new Misuse(`the style "${name}" is not correct:\n${weak.map(p => '  ' + p).join('\n')}`, 'ddc help styles');

  const result = compile(text, { style, legend: !v['no-legend'], webFonts: !v['no-web-fonts'], slug: base }), type = result.ok ? '' : check(text).model.type;
  const list = [...reports(file, text, type, 'error', result.errors), ...reports(file, text, type, 'warning', result.warnings)];
  if (result.ok && out !== '-') { try { fs.writeFileSync(out, /\.pptx$/i.test(out) ? result.pptx() : /\.html$/i.test(out) ? result.html : result.svg); } catch (e) { throw new Misuse(`cannot write ${out}: ${(e as NodeJS.ErrnoException).code === 'ENOENT' ? 'the folder does not exist' : (e as Error).message}.`); } }
  if (v.json) say(JSON.stringify({ ok: result.ok, output: result.ok ? out : null, problems: list }, null, 2));
  else { show(list); if (result.ok) say(out === '-' ? result.svg : out); }
  return result.ok ? 0 : check(text).errors.length ? 1 : 3;
}

function runExample(name?: string): number {
  if (!name) { say(`${Object.keys(TYPES).flatMap(t => examplesOf(t).map(n => `${n}${n === t ? '' : ` (${t})`}${DRAWN.includes(t) ? '' : ' - cannot be drawn'}`)).join('\n')}\n\nNext: ddc example <name>, or ddc example <name> > diagram.dd`); return 0; }
  const found = Object.hasOwn(EXAMPLES, name) ? name : examplesOf(name)[0];
  if (!found) throw new Misuse(`there is no example "${name}".${suggest(name, Object.keys(EXAMPLES))}`, 'ddc example');
  say(EXAMPLES[found]); return 0;
}
function runStyles(name?: string): number {
  if (!name) { say(`${styleList()}\n\nNext: ddc styles <name> (all parts as JSON), or ddc help styles (how to make a style)`); return 0; }
  if (!Object.hasOwn(STYLES, name)) throw new Misuse(`there is no style "${name}".${suggest(name, Object.keys(STYLES))}`, 'ddc styles');
  say(JSON.stringify(STYLES[name], null, 2)); return 0;
}
function runHelp(name?: string): number {
  const text = page(name); if (text === null) throw new Misuse(`there is no help page "${name}".${suggest(name!, pageNames())}`);
  say(text); return 0;
}

function main(argv: string[]): number {
  let parsed; try { parsed = parseArgs({ args: argv, allowPositionals: true, options: OPTIONS }); } catch (e) {
    const bad = (e as NodeJS.ErrnoException).code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' && argv.find(a => /^-./.test(a) && (e as Error).message.includes(`'${a.split('=')[0]}'`));
    throw new Misuse(bad ? `the option "${bad}" is not known.${suggest(bad.replace(/^-+/, ''), Object.keys(OPTIONS)).replace('"', '"--')}` : (e as Error).message);
  }
  const { values: v, positionals: [first, ...rest] } = parsed;
  if (v.version) { say(VERSION); return 0; }
  if (v.help) { const name = first === 'help' ? rest[0] : first; return runHelp(name && page(name) !== null ? name : undefined); }
  if (!first) { if (argv.length) throw new Misuse('write the name of a file. For example: ddc diagram.dd'); return runHelp(); }

  const command = COMMANDS.includes(first) ? first : '';
  const extra = Object.keys(v).filter(k => command && !(command === 'check' && k === 'json')); if (extra.length) throw new Misuse(`"ddc ${command}" does not use --${extra[0]}. Remove it.`);
  if (command === 'check') return runCheck(rest, v.json);
  if (command && rest.length > 1) throw new Misuse(`write one name after "ddc ${command}".`);
  if (!command && rest.length) throw new Misuse(/[./\\]/.test(first) ? 'write one file name. To check many files, use: ddc check a.dd b.dd' : `"${first}" is not a command.${suggest(first, COMMANDS)}`);
  return command === 'example' ? runExample(rest[0]) : command === 'styles' ? runStyles(rest[0]) : command === 'help' ? runHelp(rest[0]) : runDraw(first, v);
}

// A reader such as `head` can close the output early. That is not an error.
process.stdout.on('error', e => { if ((e as NodeJS.ErrnoException).code !== 'EPIPE') throw e; process.exit(); });
const argv = process.argv.slice(2);
// The exit code is set, and the program is not stopped, so that all of a long output gets to a pipe.
try { process.exitCode = main(argv); } catch (e) {
  const json = argv.includes('--json');
  if (e instanceof Misuse) { if (json) say(JSON.stringify({ ok: false, error: e.message, help: e.help }, null, 2)); else console.error(`ddc: ${e.message}\nMore help: ${e.help}`); process.exitCode = 2; }
  else { // A fault in this program. An author must not look for it in the text.
    const lines = (e instanceof Error && e.stack || String(e)).split('\n'), detail = [lines[0], ...lines.filter(l => /^\s+at /.test(l)).slice(0, 3).map(l => l.trim().replace(/\(?file:.*\//, '('))].join(' ');
    const error = 'the program has a fault. It is not an error in your text. To continue now, try a different order of the lines, or a smaller diagram.', help = 'https://github.com/ThomasRohde/ddc/issues';
    if (json) say(JSON.stringify({ ok: false, fault: true, error, detail, help }, null, 2)); else console.error(`ddc: ${error}\nReport it, with your text and these words: ${help}\n  ddc ${VERSION}, ${detail}`);
    process.exitCode = 4;
  }
}
