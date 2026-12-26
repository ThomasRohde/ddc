#!/usr/bin/env node
import { isUtf8 } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { examplesOf, page, pageNames, styleList, suggest } from './help.ts';
import { cannotDraw, check, checkStyle, compile, DRAWN, resolveStyle, STYLES, type Problem, type Style } from './index.ts';
import { embedFonts } from './fonts.ts';
import { byFence, byFile, byText, FOREIGN, type Foreign } from './foreign.ts';
import { TYPES } from './language/grammar.ts';
import { findBlocks, putImages, type Block } from './markdown.ts';
import { EXAMPLES, VERSION } from './package.ts';
import { isOwnPng, NoPngPackage, toPng } from './png.ts';
import { unusedParts } from './style.ts';
import { makeStyle } from './taste.ts';
import { WORDS } from './words.ts';

const OPTIONS = {
  out: { type: 'string', short: 'o' }, format: { type: 'string', short: 'f' }, style: { type: 'string', short: 's' }, watch: { type: 'boolean', short: 'w' }, 'embed-fonts': { type: 'boolean' }, 'no-legend': { type: 'boolean' }, 'no-web-fonts': { type: 'boolean' },
  json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
} as const;
const COMMANDS = ['check', 'import', 'example', 'styles', 'help'];
/** Wrong use of the command. `help` is the command that shows more. */
class Misuse extends Error { help: string; constructor(message: string, help = 'saydraw help') { super(message); this.help = help; } }

const say = (text: string) => { process.stdout.write(text.endsWith('\n') ? text : text + '\n'); };
const reason = (e: unknown) => (e as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : (e as Error).message;
/** The text of a file. Windows PowerShell 5 writes UTF-16 for `saydraw example sequence > sequence.dd`. */
const decode = (b: Buffer) => (b[0] === 0xfe && b[1] === 0xff ? Buffer.from(b.subarray(0, b.length & ~1)).swap16().toString('utf16le') : b.toString(b[0] === 0xff && b[1] === 0xfe ? 'utf16le' : 'utf8')).replace(/^\uFEFF/, '');
/** The lines that are not correct UTF-8, for each file that has them. Their letters are lost, so a drawing would be wrong. */
const damaged = new Map<string, number[]>();
function damage(b: Buffer): number[] {
  if (b[0] === 0xff && b[1] === 0xfe || b[0] === 0xfe && b[1] === 0xff || isUtf8(b)) return [];
  const out: number[] = []; for (let at = 0, line = 1; at <= b.length; line++) { const end = b.indexOf(10, at), next = end < 0 ? b.length : end; if (!isUtf8(b.subarray(at, next))) out.push(line); at = next + 1; } return out;
}
function read(file: string): string {
  let bytes: Buffer; try { bytes = fs.readFileSync(file === '-' ? 0 : file); } catch (e) {
    if (Object.hasOwn(TYPES, file)) throw new Misuse(`"${file}" is a diagram type, not a file.`, `saydraw help ${file}`);
    const command = /[./\\]/.test(file) ? '' : suggest(file, COMMANDS); throw new Misuse(`cannot read ${file}: ${reason(e)}.${command}`);
  }
  const text = decode(bytes); if (text.includes('\0')) throw new Misuse(`${file} is not a text file, or its text is not UTF-8. Save it as UTF-8 text.`);
  const bad = damage(bytes); if (bad.length) damaged.set(file, bad); else damaged.delete(file);
  return !MARKDOWN.test(file) && !text.includes('\n') ? text.replace(/\r/g, '\n') : text;                      // old Mac files have only \r
}
/** The errors for the lines with lost letters. A comment in a .dd file is not in the drawing, so it can have them. */
const lostLetters = (file: string, text: string): Report[] => { const lines = text.split(/\r?\n/); return (damaged.get(file) ?? []).filter(n => !/\.dd$/i.test(file) && file !== '-' || !/^\s*#/.test(lines[n - 1])).slice(0, 5).map(line => ({ file, line, level: 'error', message: `this line has letters that are not UTF-8, so saydraw cannot read them. Save the file as UTF-8.`, source: (lines[line - 1] ?? '').trim(), help: 'saydraw help language' })); };

type Report = { file: string; line: number; level: 'error' | 'warning'; message: string; source: string; help?: string };
function reports(file: string, text: string, type: string, level: Report['level'], list: Problem[]): Report[] {
  const lines = text.split(/\r?\n/), help = Object.hasOwn(TYPES, type) && DRAWN.includes(type) ? `saydraw help ${type}` : 'saydraw help types';
  return list.map(p => ({ file, line: p.line, level, message: p.msg, source: (lines[p.line - 1] ?? '').trim(), ...(level === 'error' ? { help } : {}) }));
}
function show(list: Report[]) {
  for (const r of list) console.error(`${r.file}:${r.line}: ${r.level === 'warning' ? 'warning: ' : ''}${r.message}`);
  const help = [...new Set(list.flatMap(r => r.help ?? []))]; if (help.length) console.error(`More help: ${help.join(', ')}`);
}

const MARKDOWN = /\.(md|markdown)$/i, FORMATS = ['svg', 'html', 'pptx', 'png'];
type Input = { file: string; /** The place in the output folder. */ rel: string; markdown: boolean };
const isFolder = (f: string) => fs.statSync(f, { throwIfNoEntry: false })?.isDirectory() ?? false;
/** The files that the names stand for. In a folder these are all .dd files, and the Markdown files that have a diagram. */
function inputs(names: string[]): Input[] {
  const out = new Map<string, Input>(), add = (file: string, rel: string) => out.set(path.resolve(file), { file, rel, markdown: MARKDOWN.test(file) });
  const walk = (dir: string, rel: string) => { for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const file = path.join(dir, e.name), r = path.join(rel, e.name);
    if (e.isDirectory()) { if (!e.name.startsWith('.') && e.name !== 'node_modules') walk(file, r); }
    else if (/\.dd$/i.test(e.name)) add(file, r); else if (MARKDOWN.test(e.name)) { const b = findBlocks(read(file)); if (b.blocks.length || b.errors.length) add(file, r); } } };
  for (const f of names) { if (f === '-') { out.set('-', { file: f, rel: 'diagram', markdown: false }); continue; } if (!isFolder(f)) { add(f, path.basename(f)); continue; }
    const before = out.size; walk(f, ''); if (out.size === before) throw new Misuse(`the folder ${f} has no .dd file, and no Markdown file with a diagram.`, 'saydraw help markdown'); }
  return [...out.values()];
}

/** The name of a file as a title: order-flow.mmd becomes "Order flow". */
const titleOf = (file: string) => { const t = path.basename(file).replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim(); return t && t !== '' ? t[0].toUpperCase() + t.slice(1) : 'Diagram'; };
const foreignErrors = (file: string, text: string, list: Problem[], first = 0): Report[] => list.map(p => ({ file, line: p.line + first, level: 'error', message: p.msg, source: (text.split(/\r?\n/)[p.line - 1] ?? '').trim(), help: 'saydraw help import' }));
type Diagram = { text: string; /** The first line of the diagram in its file. */ line: number; block?: Block; /** The author wrote a different language, such as Mermaid, so the lines of this text are not in the file. */ foreign?: boolean };
/** The diagrams in a file: one in a .dd file, any number in a Markdown file. */
function diagrams(i: Input): { text: string; list: Diagram[]; errors: Report[] } {
  const text = read(i.file);
  const lost = lostLetters(i.file, text); if (lost.length) return { text, list: [], errors: lost };
  const other = i.file === '-' ? byText(text) : byFile(i.file);
  if (other) { const r = other.read(text, titleOf(i.file === '-' ? '' : i.file)); return r.ok ? { text, list: [{ text: r.text, line: 1, foreign: true }], errors: [] } : { text, list: [], errors: foreignErrors(i.file, text, r.errors) }; }
  if (!i.markdown) return { text, list: [{ text, line: 1 }], errors: [] };
  const { blocks, errors } = findBlocks(text); if (!blocks.length && !errors.length) { const other = foreignBlocks(text); throw other.length ? new Misuse(`${i.file} has ${counted(other)}, but no diagram of saydraw. To change ${other.length === 1 ? 'it' : 'them'} into Saydraw text: saydraw import ${i.file} -o diagrams`, 'saydraw help import') : new Misuse(`${i.file} has no diagram. Write one in a block that starts with ${'```'}saydraw.`, 'saydraw help markdown'); }
  return { text, list: blocks.map(b => ({ text: b.source, line: b.line + 1, block: b })), errors: errors.map(e => ({ file: i.file, line: e.line, level: 'error', message: e.msg, source: (text.split(/\r?\n/)[e.line - 1] ?? '').trim(), help: 'saydraw help markdown' })) };
}
/** A problem of a full diagram is on its first line. */
const placed = (d: Diagram, list: Problem[]) => list.map(p => d.foreign ? { line: 1, msg: `${p.msg} This is line ${p.line} of the text from "saydraw import". Save that text, and correct it there.` } : { ...p, line: Math.max(p.line, d.line) });

function runCheck(names: string[], json?: boolean): number {
  if (!names.length) throw new Misuse('write the name of a file or a folder. For example: saydraw check diagram.dd');
  let undrawn = 0, count = 0; const files = inputs(names), list = files.flatMap(i => { const { list, errors } = diagrams(i); return [...errors, ...list.flatMap(d => {
    count++; const { model, errors, warnings } = check(d.text); if (errors.length) return reports(i.file, d.text, model.type, 'error', placed(d, errors)).map(r => Object.hasOwn(TYPES, model.type) ? { ...r, help: `saydraw help ${model.type}` } : r);
    return DRAWN.includes(model.type) ? reports(i.file, d.text, model.type, 'warning', placed(d, warnings)) : (undrawn++, reports(i.file, d.text, model.type, 'warning', [{ line: d.line, msg: cannotDraw(model.type) }]));
  })]; });
  const ok = !list.some(r => r.level === 'error'), some = files.some(i => i.markdown) ? 'diagram' : 'file';
  if (json) say(JSON.stringify({ ok, problems: list }, null, 2));
  else { show(list); if (ok) say(`${count} ${some}${count === 1 ? ' is' : 's are'} correct.${undrawn ? ` This version cannot draw ${undrawn} of ${count}.` : ''}`); }
  return ok ? 0 : 1;
}

/** The blocks of the other languages in a Markdown file. `first` is the number of lines before the text. */
function foreignBlocks(text: string): { text: string; first: number; from: Foreign }[] {
  const lines = text.split(/\r?\n/), found: { text: string; first: number; from: Foreign }[] = []; let from = -1, end = '', kind: Foreign | undefined;
  lines.forEach((l, i) => { const m = /^\s*(`{3,}|~{3,})\s*(\S*)/.exec(l); if (from < 0 && m && m[2]) { from = i + 1; end = m[1]; kind = byFence(m[2]); } else if (from >= 0 && m && !m[2] && m[1].startsWith(end)) { if (kind) found.push({ text: lines.slice(from, i).join('\n'), first: from, from: kind }); from = -1; } });
  return found;
}

/** Such as "2 Mermaid diagrams and 1 D2 diagram". */
function counted(list: { from: Foreign }[]): string {
  const all = [...new Set(list.map(d => d.from))].map(f => { const n = list.filter(d => d.from === f).length; return `${n} ${f.name} ${n === 1 ? 'diagram' : 'diagrams'}`; }); return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0];
}
/** Keeps the text of a file that is not the same as the new one. A person can have work in it. Gives the name of the copy. */
function keepOld(out: string, text: string): string {
  if (!fs.existsSync(out)) return ''; const old = fs.readFileSync(out); if (old.equals(Buffer.from(text))) return '';
  for (let n = 1; ; n++) { const copy = `${out}.old${n > 1 ? n : ''}`; if (!fs.existsSync(copy)) { write(copy, old, false); return copy; } if (fs.readFileSync(copy).equals(old)) return copy; }
}

/** Writes the text of a diagram from Mermaid, PlantUML, Graphviz or D2. The author can then change it. */
function runImport(names: string[], v: Values): number {
  if (names.length !== 1) throw new Misuse('write the name of one file. For example: saydraw import diagram.mmd -o diagram.dd', 'saydraw help import');
  const [file] = names, text = read(file); if (/\.dd$/i.test(file) || !MARKDOWN.test(file) && !byFile(file) && Object.hasOwn(TYPES, /^(?:\s*#.*\n|\s*\n)*\s*([\w-]+) +"[^"\n]*"\s*(?:\n|$)/.exec(text)?.[1] ?? '')) throw new Misuse(`${file === '-' ? 'the input' : file} is Saydraw text already, so there is nothing to import. To draw it: saydraw ${file}`, 'saydraw help import');
  const found = MARKDOWN.test(file) ? foreignBlocks(text) : [{ text, first: 0, from: byFile(file) ?? byText(text) ?? FOREIGN[0] }], lost = lostLetters(file, text);
  if (lost.length) { show(lost); return 1; }
  if (!found.length) throw new Misuse(`${file} has no diagram to import. saydraw looks for blocks that start with ${'```'} and one of these words: ${FOREIGN.flatMap(f => f.fences).join(', ')}.`, 'saydraw help import');
  // Without the end .dd, the name is a folder. Then the file in it has the name of the source.
  const many = found.length > 1, folder = v.out !== undefined && v.out !== '-' && (many || isFolder(v.out) || !path.extname(v.out)), base = nameOf(file === '-' ? 'diagram' : path.basename(file).replace(/\.[^.]+$/, '')); if (many && (v.out === undefined || v.out === '-' || /\.\w+$/.test(v.out) && !isFolder(v.out))) throw new Misuse(`${file} has ${found.length} diagrams to import. Give a folder for the files, such as -o diagrams.`, 'saydraw help import');
  if (v.out !== undefined && v.out !== '-' && !folder && !/\.dd$/i.test(v.out)) throw new Misuse('the output file must end with .dd. For a folder, make the folder first or use a name without a point.', 'saydraw help import');
  let bad = false;
  found.forEach((d, i) => { const r = d.from.read(d.text, titleOf(file === '-' ? '' : file) + (many ? ` ${i + 1}` : '')); if (!r.ok) { bad = true; show(foreignErrors(file, d.text, r.errors, d.first)); return; }
    for (const n of r.notes) console.error(`${file}:${n.line + d.first}: note: ${n.msg}`);
    const { model, errors } = check(r.text), out = folder ? path.join(v.out!, `${base}${many ? `-${i + 1}` : ''}.dd`) : v.out;
    if (out === undefined || out === '-') say(r.text); else { const copy = keepOld(out, r.text); if (copy) console.error(`${out}: note: this file was there with a different text. The old text is now in ${copy}.`); write(out, r.text, folder); say(out); }
    if (errors.length) { bad = true; if (out && out !== '-') show(reports(out, r.text, model.type, 'error', errors)); else { const lines = r.text.split('\n'); console.error('The new text has errors. Correct them in it:'); show(reports('line', r.text, model.type, 'error', errors.map(e => ({ ...e, msg: `${e.msg}${e.line > 1 ? ` The line is: ${lines[e.line - 1].trim()}` : ''}` })))); } } });
  return bad ? 1 : 0;
}

type Values = { out?: string; format?: string; style?: string; watch?: boolean; json?: boolean; 'embed-fonts'?: boolean; 'no-legend'?: boolean; 'no-web-fonts'?: boolean };
/** The line of a part of a style file: the first line that has its last name. */
const lineOf = (text: string, message: string) => { const key = message.split(' ')[0].split('.').at(-1)!; return Math.max(0, text.split(/\r?\n/).findIndex(l => l.includes(`"${key}"`))) + 1; };
/** Finds the style. `notes` gets the parts of a style file that change nothing. */
function styleOf(name: string, notes?: Report[]): Style {
  let style; try { if (/\.json$/i.test(name)) { const text = read(name); if (damaged.has(name)) throw new Error(`${name} is not UTF-8 text. Save the file as UTF-8.`); const change = JSON.parse(text); style = resolveStyle(change); if (typeof change === 'object') notes?.push(...unusedParts(change).map((message): Report => ({ file: name, line: lineOf(text, message), level: 'warning', message, source: (text.split(/\r?\n/)[lineOf(text, message) - 1] ?? '').trim() }))); } else style = resolveStyle(name); } catch (e) {
    const like = /^[\w-]+$/.test(name) ? suggest(name, Object.keys(STYLES)) : ''; if (like) throw new Misuse(`the style "${name}" is not known.${like} "saydraw styles" shows all names.`, 'saydraw help styles');
    throw new Misuse(e instanceof SyntaxError ? `${name} is not correct JSON: ${e.message}` : (e as Error).message, 'saydraw help styles'); }
  if (!Object.hasOwn(STYLES, name) && !/\.json$/i.test(name)) for (const n of makeStyle(name).notes) console.error(`note: ${n}`);
  const weak = checkStyle(style); if (weak.length) throw new Misuse(`the style "${name}" is not correct:\n${weak.map(p => '  ' + p).join('\n')}`, 'saydraw help styles');
  return style;
}
/** Writes a file, and its folder if it is in the output folder. A file that has the same bytes already is not written again. */
function write(out: string, data: string | Uint8Array, make: boolean) {
  try { const bytes = Buffer.from(data as string); if (make) fs.mkdirSync(path.dirname(out), { recursive: true }); if (!(fs.existsSync(out) && fs.readFileSync(out).equals(bytes))) fs.writeFileSync(out, bytes); }
  catch (e) { throw new Misuse(`cannot write ${out}: ${(e as NodeJS.ErrnoException).code === 'ENOENT' ? 'the folder does not exist' : (e as Error).message}.`); }
}
const nameOf = (title: string) => title.normalize('NFD').replace(/\p{Mn}/gu, '').replace(/[æÆ]/g, 'ae').replace(/[øØ]/g, 'o').replace(/ß/g, 'ss').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'diagram';
const address = (s: string) => { try { return decodeURI(s); } catch { return s; } };
/** A file that this program made, or no file. */
const isOwn = (file: string) => { const old = fs.existsSync(file) ? fs.readFileSync(file) : null; return !old || isOwnPng(old) || /^<svg [^>]*aria-labelledby="([^" ]*)-title \1-desc"/.test(old.toString()); };

type Run = { drawn: { file: string; line: number; output: string }[]; list: Report[]; undrawn: boolean; svg?: string };
const twice = (a: string, b: string, out: string) => `${a} and ${b} both make ${out}. Change one name, or draw them in two commands.`;
const baseOf = (file: string) => path.basename(file).replace(/\.[^.]+$/, ''), folderOf = (i: Input, v: Values) => v.out === undefined ? path.dirname(i.file) : path.join(v.out, path.dirname(i.rel));
/** The drawing of a .dd file, if the command does not name it. */
const target = (i: Input, v: Values, format: string) => path.join(folderOf(i, v), `${baseOf(i.file)}.${format}`);
/** Draws all diagrams of the files. */
async function draw(files: Input[], v: Values, single: boolean): Promise<Run> {
  const run: Run = { drawn: [], list: [], undrawn: false }, style = styleOf(v.style ?? 'editorial', run.list), taken = new Map<string, string>();
  // With more than one file, a missing file or a name for two drawings stops the command before it writes the first one.
  if (files.length > 1) { const first = new Map<string, string>(); for (const i of files) { diagrams(i); if (i.markdown) continue; const out = target(i, v, v.format ?? 'svg'), other = first.get(path.resolve(out)); if (other) throw new Misuse(twice(other, i.file, out)); first.set(path.resolve(out), i.file); } }
  const claim = (out: string, from: string) => { const key = path.resolve(out), other = taken.get(key); if (other) throw new Misuse(twice(other, from, out)); taken.set(key, from); return out; };
  for (const i of files) for (let again = true; again;) {
    again = false; const kept = run.list.length, before = run.drawn.length, { text, list, errors } = diagrams(i), images: Parameters<typeof putImages>[1] = [], base = baseOf(i.file), used = new Set<string>(); run.list.push(...errors);
    const folder = single ? path.dirname(i.file) : folderOf(i, v);
    if (i.markdown && list.length && !v.json && !v.watch) { const other = foreignBlocks(text); if (other.length) console.error(`${i.file}: note: ${counted(other)} ${other.length === 1 ? 'is' : 'are'} not drawn. To change ${other.length === 1 ? 'it' : 'them'} into Saydraw text: saydraw import ${i.file} -o diagrams`); }
    for (const d of list) {
      if (!v.json) { const { model: { items, links } } = check(d.text), boxes = items.filter(x => x.id).length; if (boxes >= 40 && links.length >= 60) console.error(`${i.file}: ${boxes} items and ${links.length} arrows. This can take up to 30 seconds.`); }
      const result = compile(d.text, { style, legend: !v['no-legend'], webFonts: !v['no-web-fonts'], ...(i.markdown ? {} : { slug: i.file === '-' ? 'diagram' : base }) }), { model } = check(d.text), problem = (level: Report['level'], p: Problem[]) => reports(i.file, d.text, model.type, level, placed(d, p));
      run.list.push(...problem('error', result.errors), ...problem('warning', result.warnings)); if (!result.ok) { if (!check(d.text).errors.length) run.undrawn = true; continue; }
      let out: string, format = v.format ?? 'svg';
      if (i.markdown) {
        // The image that is there keeps its name. If it is not from this program, it stays and a new one comes before it.
        const now = d.block!.image && address(d.block!.image.file), at = now && path.join(path.dirname(i.file), now), keep = at && (v.format ? new RegExp(`\\.${format}$`, 'i') : /\.(svg|png)$/i).test(at) && (v.out === undefined || path.resolve(path.dirname(at)) === path.resolve(folder)) && isOwn(at);
        if (keep) { out = at; format = /\.png$/i.test(at) ? 'png' : 'svg'; } else { const name = `${nameOf(base)}-${nameOf(model.title)}`; let n = 1; do out = path.join(folder, `${name}${n > 1 ? `-${n}` : ''}.${format}`); while (++n && (used.has(out) || !isOwn(out))); }
        used.add(out); const file = keep ? d.block!.image!.file : encodeURI(path.relative(path.dirname(i.file), out).split(path.sep).join('/')); images.push({ block: d.block!, file, about: model.about });
        // A block with a different format gets a new image, and the old one goes away.
        if (!keep && at && isOwn(at) && d.block!.image) d.block!.image = { ...d.block!.image, file };
      } else out = single && v.out !== undefined ? v.out : target(i, v, format);
      if (single && out !== '-') format = path.extname(out).slice(1).toLowerCase(); claim(out, i.file);
      const embed = v['embed-fonts'] || i.markdown, own = (drawing: string) => { if (!embed) return drawing; const e = embedFonts(drawing); if (e.missing.length) run.list.push(...problem('warning', [{ line: d.line, msg: `saydraw does not have the font ${e.missing.join(' or ')}, so it is not in the drawing. A reader sees it only if their computer has it.` }])); return e.text; };
      if (out === '-') { run.svg = own(result.svg); continue; }
      write(out, format === 'pptx' ? result.pptx() : format === 'png' ? await toPng(result.svg) : own(format === 'html' ? result.html : result.svg), !single && (v.out !== undefined || i.markdown)); run.drawn.push({ file: i.file, line: d.line, output: out });
    }
    // The file on the disk can be newer than the text that this program read. Then the next run changes it.
    if (images.length) { const next = putImages(text, images); if (next !== text && read(i.file) === text) { write(i.file, next, false);
      // The new images move the lines, so the problems must have the new line numbers.
      if (run.list.length > kept) { again = true; run.list.length = kept; run.drawn.length = before; for (const [k, from] of taken) if (from === i.file) taken.delete(k); } } }
  }
  const order = files.map(i => i.file); run.list.sort((a, b) => order.indexOf(a.file) - order.indexOf(b.file) || a.line - b.line);
  return run;
}

async function runDraw(names: string[], v: Values): Promise<number> {
  const file = v.out === '-' || !!v.out && FORMATS.includes(path.extname(v.out).slice(1).toLowerCase()) && !isFolder(v.out), one = names.length === 1 && !isFolder(names[0]) && !MARKDOWN.test(names[0]), list = FORMATS.map(f => '.' + f).join(', ').replace(/, (\S+)$/, ' or $1');
  if (v.format && !FORMATS.includes(v.format)) throw new Misuse(`--format must be ${FORMATS.join(', ').replace(/, (\w+)$/, ' or $1')}.`);
  if (v.out !== undefined && !file && (one ? path.extname(v.out) : /\.\w+$/.test(v.out)) && !isFolder(v.out)) throw new Misuse(`the output file must end with ${list}. For a folder, make the folder first or use a name without a point.`);
  if (file && !one) throw new Misuse(`-o ${v.out} is one file, but this command can make more than one. Give a folder, such as -o drawings, and --format if you do not want SVG.`);
  if (v.format && file && (v.out === '-' ? v.format !== 'svg' : path.extname(v.out!).slice(1).toLowerCase() !== v.format)) throw new Misuse(`-o ${v.out} and --format ${v.format} are not the same format. The end of the name in -o gives the format of one file, so remove --format.`);
  if (names.includes('-') && names.length > 1) throw new Misuse('- must be the only file name.');
  if (v.format && ['html', 'pptx'].includes(v.format) && names.some(n => MARKDOWN.test(n))) throw new Misuse(`Markdown cannot show a .${v.format} file. Use --format svg or png.`, 'saydraw help markdown');
  const out = v.out ?? (names[0] === '-' ? v.format ? `diagram.${v.format}` : '-' : undefined), values = { ...v, out }, single = one && out !== undefined && (file || out === '-' || names[0] === '-' && v.out === undefined);
  if (out === '-' && v.json) throw new Misuse('--json and the SVG cannot both go to the terminal. Add an output file, such as -o diagram.svg.', 'saydraw help json');
  if (v.watch && (names.includes('-') || out === '-' || v.json)) throw new Misuse('--watch needs files, and cannot be used with - or --json.');

  const round = async (files: Input[]): Promise<number> => {
    const { drawn, list, undrawn, svg } = await draw(v.format && ['html', 'pptx'].includes(v.format) ? files.filter(i => !i.markdown) : files, values, single), ok = !list.some(r => r.level === 'error');
    if (v.json) say(JSON.stringify(one ? { ok, output: drawn[0]?.output ?? null, problems: list } : { ok, outputs: drawn, problems: list }, null, 2));
    else { show(list); if (svg) say(svg); else if (drawn.length) say(drawn.map(d => d.output).join('\n')); }
    return ok ? 0 : undrawn && !list.some(r => r.level === 'error' && !r.message.startsWith('the text is correct')) ? 3 : 1;
  };
  if (!v.watch) return round(inputs(names));

  // Looks at the times of the files again and again. This works in the same way on each system and on a network disk.
  const times = () => { const files = inputs(names), own = [...files.map(i => i.file), ...v.style && /\.json$/i.test(v.style) ? [v.style] : []]; return { files, seen: new Map(own.map(f => [f, fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0])) }; };
  let old = new Map<string, number>(), first = true;
  for (;;) {
    try { const { files, seen } = times(), all = first || !!v.style && seen.get(v.style) !== old.get(v.style), changed = files.filter(i => all || seen.get(i.file) !== old.get(i.file)); old = seen;
      if (changed.length) { await round(changed); for (const i of changed) if (i.markdown) old.set(i.file, fs.statSync(i.file).mtimeMs); if (first) say('Waiting for changes. Stop with Ctrl+C.'); }
      first = false;
    } catch (e) { if (first || !(e instanceof Misuse)) throw e; console.error(`saydraw: ${e.message}`); }
    await new Promise(r => setTimeout(r, 300));
  }
}

function runExample(name?: string): number {
  if (!name) { say(`${Object.keys(TYPES).flatMap(t => examplesOf(t).map(n => `${n}${n === t ? '' : ` (${t})`}${DRAWN.includes(t) ? '' : ' - cannot be drawn'}`)).join('\n')}\n\nNext: saydraw example <name>, or saydraw example <name> > diagram.dd`); return 0; }
  const found = Object.hasOwn(EXAMPLES, name) ? name : examplesOf(name)[0];
  if (!found) throw new Misuse(`there is no example "${name}".${suggest(name, Object.keys(EXAMPLES))}`, 'saydraw example');
  say(EXAMPLES[found]); return 0;
}
function runStyles(name?: string): number {
  if (!name) { say(`${styleList()}\n\nNext: saydraw styles <name> (all parts as JSON), or saydraw help styles (how to make a style)`); return 0; }
  if (name === 'words') { say(JSON.stringify({ words: Object.fromEntries(WORDS.map(w => [w, w])) }, null, 2)); return 0; }
  if (/^[\w-]+$/.test(name) && !Object.hasOwn(STYLES, name)) try { resolveStyle(name); } catch { throw new Misuse(`there is no style "${name}".${suggest(name, Object.keys(STYLES)) || ` The styles are: ${Object.keys(STYLES).join(', ')}.`}`, 'saydraw styles'); }
  say(JSON.stringify(styleOf(name), null, 2)); return 0;
}
function runHelp(name?: string): number {
  const text = page(name); if (text === null) throw new Misuse(`there is no help page "${name}".${suggest(name!, pageNames())}`);
  say(text); return 0;
}

/** The words of Node about an option, in the words of this program. */
function optionFault(e: NodeJS.ErrnoException): string {
  const name = /--([\w-]+)/.exec(e.message)?.[1] ?? '', example: Record<string, string> = { out: 'drawing.svg', format: 'pptx', style: 'signal' };
  if (e.code !== 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE' || !Object.hasOwn(OPTIONS, name)) return e.message;
  return Object.hasOwn(example, name) ? `the option --${name} needs a value. For example: --${name} ${example[name]}` : `the option --${name} has no value. Write only --${name}.`;
}

async function main(argv: string[]): Promise<number> {
  let parsed; try { parsed = parseArgs({ args: argv, allowPositionals: true, options: OPTIONS }); } catch (e) {
    const bad = (e as NodeJS.ErrnoException).code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' && argv.find(a => /^-./.test(a) && (e as Error).message.includes(`'${a.split('=')[0]}'`));
    throw new Misuse(bad ? `the option "${bad}" is not known.${suggest(bad.replace(/^-+/, ''), Object.keys(OPTIONS)).replace('"', '"--')}` : optionFault(e as NodeJS.ErrnoException));
  }
  const { values: v, positionals: [first, ...rest] } = parsed;
  if (v.version) { say(VERSION); return 0; }
  if (v.help) { const name = first === 'help' ? rest[0] : first; return runHelp(name && page(name) !== null ? name : undefined); }
  if (!first) { if (argv.length) throw new Misuse('write the name of a file. For example: saydraw diagram.dd'); return runHelp(); }

  const command = COMMANDS.includes(first) ? first : '';
  const extra = Object.keys(v).filter(k => command && !(command === 'check' && k === 'json') && !(command === 'import' && k === 'out')); if (extra.length) throw new Misuse(`"saydraw ${command}" does not use --${extra[0]}. Remove it.`);
  if (command === 'check') return runCheck(rest, v.json);
  if (command === 'import') return runImport(rest, v);
  if (command && rest.length > 1) throw new Misuse(`write one name after "saydraw ${command}".`);
  if (!command && rest.length && !/[./\\]/.test(first) && !fs.existsSync(first)) throw new Misuse(`"${first}" is not a command.${suggest(first, COMMANDS)}`);
  const late = command ? undefined : rest.find(a => ['check', 'import'].includes(a) && !fs.existsSync(a)); if (late) throw new Misuse(`the command comes before the file. Write: saydraw ${late} ${[first, ...rest].filter(a => a !== late).join(' ')}`);
  return command === 'example' ? runExample(rest[0]) : command === 'styles' ? runStyles(rest[0]) : command === 'help' ? runHelp(rest[0]) : runDraw([first, ...rest], v);
}

// A reader such as `head` can close the output early. That is not an error.
process.stdout.on('error', e => { if ((e as NodeJS.ErrnoException).code !== 'EPIPE') throw e; process.exit(); });
const argv = process.argv.slice(2);
// The exit code is set, and the program is not stopped, so that all of a long output gets to a pipe.
try { process.exitCode = await main(argv); } catch (e) {
  const json = argv.includes('--json');
  if (e instanceof NoPngPackage) e = new Misuse(e.message, 'saydraw help output');
  if (e instanceof Misuse) { if (json) say(JSON.stringify({ ok: false, error: e.message, help: e.help }, null, 2)); else console.error(`saydraw: ${e.message}\nMore help: ${e.help}`); process.exitCode = 2; }
  else { // A fault in this program. An author must not look for it in the text.
    const lines = (e instanceof Error && e.stack || String(e)).split('\n'), detail = [lines[0], ...lines.filter(l => /^\s+at /.test(l)).slice(0, 3).map(l => l.trim().replace(/\(?file:.*\//, '('))].join(' ');
    const error = 'the program has a fault. It is not an error in your text. To continue now, try a different order of the lines, or a smaller diagram.', help = 'https://github.com/ThomasRohde/saydraw/issues';
    if (json) say(JSON.stringify({ ok: false, fault: true, error, detail, help }, null, 2)); else console.error(`saydraw: ${error}\nReport it, with your text and these words: ${help}\n  saydraw ${VERSION}, ${detail}`);
    process.exitCode = 4;
  }
}
