import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { check, DRAWN } from '../src/index.ts';
import { EXAMPLES } from '../src/package.ts';
import { page } from '../src/help.ts';
import { TYPES } from '../src/language/grammar.ts';

const root = path.join(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const saydraw = (args: string[], input?: string) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'src/cli.ts'), ...args], { cwd: root, input, encoding: 'utf8' });
const at = (f: string) => path.join(dir, f);

test('writes SVG, HTML and PowerPoint', () => {
  assert.equal(saydraw(['examples/gantt.dd', '-o', at('a.pptx')]).status, 0); assert.equal(fs.readFileSync(at('a.pptx')).toString('latin1', 0, 2), 'PK');
  assert.equal(saydraw(['examples/gantt.dd', '-o', at('a.svg')]).status, 0); assert.match(fs.readFileSync(at('a.svg'), 'utf8'), /^<svg|^<\?xml/);
  assert.equal(saydraw(['examples/gantt.dd', '-s', 'signal', '-o', at('a.html')]).status, 0); assert.match(fs.readFileSync(at('a.html'), 'utf8'), /^<!doctype html>/i);
});
test('reads the terminal input and writes to the terminal', () => {
  const r = saydraw(['-'], fs.readFileSync(path.join(root, 'examples/gantt.dd'), 'utf8')); assert.equal(r.status, 0); assert.match(r.stdout, /<\/svg>\s*$/);
});
test('reads the UTF-16 file that Windows PowerShell 5 writes', () => {
  fs.writeFileSync(at('wide.dd'), '\uFEFF' + fs.readFileSync(path.join(root, 'examples/gantt.dd'), 'utf8').replace(/\n/g, '\r\n'), 'utf16le');
  const r = saydraw([at('wide.dd'), '-o', '-']); assert.equal(r.status, 0, r.stderr);
});
test('an error in a diagram gives exit code 1 and no file', () => {
  fs.writeFileSync(at('bad.dd'), 'sequnce "x"\nabout "y"\n');
  const r = saydraw([at('bad.dd')]); assert.equal(r.status, 1); assert.match(r.stderr, /bad\.dd:1: .*Did you mean "sequence"/); assert.equal(fs.existsSync(at('bad.svg')), false);
  const j = saydraw(['check', at('bad.dd'), '--json']); assert.equal(j.status, 1); assert.equal(JSON.parse(j.stdout).problems[0].line, 1);
});
test('uses a style from a JSON file', () => {
  fs.writeFileSync(at('s.json'), JSON.stringify({ extends: 'signal', palette: { accent: '#005f73' } }));
  assert.equal(saydraw(['examples/architecture.dd', '-s', at('s.json'), '-o', at('c.svg')]).status, 0); assert.match(fs.readFileSync(at('c.svg'), 'utf8'), /#005f73/);
});
test('wrong use gives exit code 2', () => {
  for (const args of [['none.dd'], ['examples/gantt.dd', '-s', 'nice'], ['examples/gantt.dd', '-o', at('a.txt')], ['examples/gantt.dd', 'examples/tree.dd', '-o', at('two.svg')], ['examples/gantt.dd', '-f', 'gif'], ['-', '--watch'], ['README.md', '-f', 'pptx'], ['--no']]) assert.equal(saydraw(args).status, 2, args.join(' '));
});
test('the help goes from the first page to each type', () => {
  const main = saydraw([]); assert.equal(main.status, 0); assert.match(main.stdout, /saydraw help types/); assert.equal(saydraw(['--help']).stdout, main.stdout);
  const types = saydraw(['help', 'types']).stdout; for (const t of Object.keys(TYPES)) assert.match(types, new RegExp(`^ +${t} `, 'm'));
  for (const t of Object.keys(TYPES)) { const p = page(t)!; assert.match(p, /\nLimits: /, t); assert.match(p, new RegExp(`Example \\(saydraw example .*\n\n${t} "`), t); assert.equal(/cannot draw/.test(p), !DRAWN.includes(t), t); }
  assert.equal(saydraw(['gantt', '--help']).stdout, page('gantt'));
  for (const p of ['language', 'styles', 'json', 'all']) assert.equal(saydraw(['help', p]).status, 0, p);
});
test('each help page stays short', () => {
  assert.ok(page()!.length < 2600); assert.ok(page('types')!.length < 75 * Object.keys(TYPES).length);
  for (const t of Object.keys(TYPES)) assert.ok(page(t)!.length < 3500, `${t}: ${page(t)!.length}`);
});
test('an example is a correct file to start from', () => {
  // compile.test.ts draws all examples. Here it is sufficient that the command gives the same text, and that a pipe between two commands works.
  for (const t of DRAWN) assert.equal(check(EXAMPLES[t]).model.type, t);
  for (const t of ['architecture', 'gantt', 'sankey']) { const text = saydraw(['example', t]).stdout, r = saydraw(['-'], text); assert.equal(text.trimEnd(), EXAMPLES[t].trimEnd()); assert.equal(r.status, 0, t); assert.match(r.stdout, /<\/svg>\s*$/); }
});
test('JSON tells an agent what to correct, and where to read more', () => {
  fs.writeFileSync(at('loop.dd'), 'architecture "x"\nabout "y"\nservice a "A"\nservice b "B"\nservice c "C"\na -> b "a label that is much too long for an arrow"\nb -> c\nc -> a\n');
  const r = saydraw([at('loop.dd'), '--json']), j = JSON.parse(r.stdout); assert.equal(r.status, 1); assert.equal(r.stderr, ''); assert.equal(j.ok, false); assert.equal(j.output, null);
  assert.deepEqual(j.problems.map((p: { line: number }) => p.line), [6, 8], 'one run finds the label and the loop'); assert.equal(j.problems[1].source, 'c -> a'); assert.equal(j.problems[1].help, 'saydraw help architecture');
  assert.deepEqual(JSON.parse(saydraw(['examples/gantt.dd', '--json', '-o', at('j.svg')]).stdout), { ok: true, output: at('j.svg'), problems: [] });
  const wrong = saydraw(['--json', '--stlye', 'x']); assert.equal(wrong.status, 2); assert.match(JSON.parse(wrong.stdout).error, /Did you mean "--style"/);
});
test('a fault in the program is not reported as an error in the text', () => {
  // The first line breaks a part of JavaScript that the layouts need, so the program stops while it draws.
  const broken = (args: string[]) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--import', `data:text/javascript,const sqrt=Math.sqrt;Math.sqrt=x=>{if(new Error().stack.includes('tree'+'map'))throw new TypeError("broken");return sqrt(x)}`, path.join(root, 'src/cli.ts'), ...args], { cwd: root, encoding: 'utf8' });
  const text = broken(['examples/treemap.dd', '-o', at('f.svg')]); assert.equal(text.status, 4); assert.match(text.stderr, /not an error in your text[^]*saydraw\/issues[^]*TypeError: broken/); assert.equal(fs.existsSync(at('f.svg')), false);
  const json = broken(['examples/treemap.dd', '--json', '-o', at('f.svg')]), j = JSON.parse(json.stdout); assert.equal(json.status, 4); assert.equal(j.ok, false); assert.equal(j.fault, true); assert.match(j.detail, /TypeError: broken/);
});
test('check tells you if a correct diagram cannot be drawn', () => {
  const type = Object.keys(TYPES).find(t => !DRAWN.includes(t)); if (!type) return;
  const r = saydraw(['check', '-', '--json'], saydraw(['example', type]).stdout), j = JSON.parse(r.stdout); assert.equal(r.status, 0); assert.equal(j.problems[0].level, 'warning'); assert.match(j.problems[0].message, /cannot draw/);
  assert.equal(saydraw(['-'], saydraw(['example', type]).stdout).status, 3);
});
test('wrong use tells you what to do next', () => {
  for (const [args, want] of [[['chek', 'a.dd'], /Did you mean "check"/], [['gantt'], /saydraw help gantt/], [['help', 'sequnce'], /Did you mean "sequence"/], [['example', 'gant'], /Did you mean "gantt"/], [['examples/gantt.dd', '--json', '-o', '-'], /-o diagram\.svg/], [['check', '-o', 'x.svg', 'a.dd'], /does not use --out/]] as [string[], RegExp][]) {
    const r = saydraw(args); assert.equal(r.status, 2, args.join(' ')); assert.match(r.stdout + r.stderr, want);
  }
});

test('draws a folder and many files, also into a different folder', () => {
  const dir = at('many'); fs.mkdirSync(path.join(dir, 'in/node_modules'), { recursive: true }); const put = (f: string, text: string) => fs.writeFileSync(path.join(dir, f), text), has = (f: string) => fs.existsSync(path.join(dir, f));
  put('a.dd', EXAMPLES.gantt); put('in/b.dd', EXAMPLES.tree); put('in/node_modules/c.dd', 'x'); put('in/plain.md', '# No diagram\n');
  const r = saydraw([dir, '--json']), j = JSON.parse(r.stdout); assert.equal(r.status, 0, r.stderr); assert.equal(j.outputs.length, 2); assert.ok(has('a.svg') && has('in/b.svg'));
  assert.equal(saydraw([dir, '-o', path.join(dir, 'out'), '-f', 'pptx']).status, 0); assert.ok(has('out/a.pptx') && has('out/in/b.pptx'));
  put('in/a.dd', EXAMPLES.gantt); const two = saydraw([path.join(dir, 'a.dd'), path.join(dir, 'in/a.dd'), '-o', path.join(dir, 'out')]); assert.equal(two.status, 2); assert.match(two.stderr, /both make/);
  put('in/bad.dd', 'x'); const bad = saydraw([dir, '--json']); assert.equal(bad.status, 1); assert.equal(JSON.parse(bad.stdout).outputs.length, 3, 'the correct files are drawn'); assert.equal(saydraw(['check', dir]).status, 1);
  assert.equal(saydraw([path.join(dir, 'a.dd'), '-o', path.join(dir, 'a.png')]).status, 0); assert.equal(fs.readFileSync(path.join(dir, 'a.png')).toString('latin1', 1, 4), 'PNG');
});
test('draws the diagrams of a Markdown file, and keeps the files of the author', () => {
  const dir = at('md'), file = path.join(dir, 'Notes.md'), read = () => fs.readFileSync(file, 'utf8'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'photo.svg'), '<svg>my own</svg>'); fs.writeFileSync(path.join(dir, 'notes-the-plan.svg'), '<svg>my own</svg>');
  fs.writeFileSync(file, `<!-- saydraw\n${EXAMPLES.gantt.replace(/^gantt ".*"/, 'gantt "The plan"')}-->\n![mine](photo.svg)\n\n\`\`\`saydraw\ntree "x"\nnod\n\`\`\`\n`);
  const r = saydraw([file]); assert.equal(r.status, 1); assert.match(r.stderr, new RegExp(`Notes\\.md:${read().split('\n').indexOf('nod') + 1}: `)); assert.match(read(), /-->\n\n!\[[^\]]+\]\(notes-the-plan-2\.svg\)\n\n!\[mine\]\(photo\.svg\)/);
  for (const f of ['photo.svg', 'notes-the-plan.svg']) assert.equal(fs.readFileSync(path.join(dir, f), 'utf8'), '<svg>my own</svg>');
  assert.match(fs.readFileSync(path.join(dir, 'notes-the-plan-2.svg'), 'utf8'), /@font-face/); const once = read(); saydraw([file]); assert.equal(read(), once);
  // The author can give the image a different name, and can change the title.
  fs.renameSync(path.join(dir, 'notes-the-plan-2.svg'), path.join(dir, 'p.svg')); fs.writeFileSync(file, once.replace('notes-the-plan-2.svg', 'p.svg').replace('"The plan"', '"A new plan"')); const next = read(); saydraw([file]); assert.equal(read(), next); assert.match(fs.readFileSync(path.join(dir, 'p.svg'), 'utf8'), /A new plan/);
  assert.equal(saydraw(['README.md', '--json', 'none.md']).status, 2); assert.match(saydraw([path.join(root, 'CHANGELOG.md')]).stderr, /has no diagram/);
});
test('--watch draws again after a change, and continues after an error', async () => {
  const file = at('watch.dd'), svg = at('watch.svg'); fs.writeFileSync(file, EXAMPLES.gantt); const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'src/cli.ts'), file, '--watch'], { cwd: root }); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  const until = async (ok: () => boolean) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise(r => setTimeout(r, 50)); assert.ok(ok(), out); };
  try { await until(() => out.includes('Waiting')); fs.writeFileSync(file, 'broken text\n'); await until(() => /watch\.dd:1: /.test(out)); fs.writeFileSync(file, EXAMPLES.tree); await until(() => fs.readFileSync(svg, 'utf8').includes(EXAMPLES.tree.match(/"(.*?)"/)![1])); } finally { p.kill(); }
});
