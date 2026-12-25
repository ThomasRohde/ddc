import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { check, DRAWN } from '../src/index.ts';
import { EXAMPLES } from '../src/package.ts';
import { page } from '../src/help.ts';
import { TYPES } from '../src/language/grammar.ts';

const root = path.join(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ddc-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const ddc = (args: string[], input?: string) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'src/cli.ts'), ...args], { cwd: root, input, encoding: 'utf8' });
const at = (f: string) => path.join(dir, f);

test('writes SVG, HTML and PowerPoint', () => {
  assert.equal(ddc(['examples/gantt.dd', '-o', at('a.pptx')]).status, 0); assert.equal(fs.readFileSync(at('a.pptx')).toString('latin1', 0, 2), 'PK');
  assert.equal(ddc(['examples/gantt.dd', '-o', at('a.svg')]).status, 0); assert.match(fs.readFileSync(at('a.svg'), 'utf8'), /^<svg|^<\?xml/);
  assert.equal(ddc(['examples/gantt.dd', '-s', 'signal', '-o', at('a.html')]).status, 0); assert.match(fs.readFileSync(at('a.html'), 'utf8'), /^<!doctype html>/i);
});
test('reads the terminal input and writes to the terminal', () => {
  const r = ddc(['-'], fs.readFileSync(path.join(root, 'examples/gantt.dd'), 'utf8')); assert.equal(r.status, 0); assert.match(r.stdout, /<\/svg>\s*$/);
});
test('reads the UTF-16 file that Windows PowerShell 5 writes', () => {
  fs.writeFileSync(at('wide.dd'), '\uFEFF' + fs.readFileSync(path.join(root, 'examples/gantt.dd'), 'utf8').replace(/\n/g, '\r\n'), 'utf16le');
  const r = ddc([at('wide.dd'), '-o', '-']); assert.equal(r.status, 0, r.stderr);
});
test('an error in a diagram gives exit code 1 and no file', () => {
  fs.writeFileSync(at('bad.dd'), 'sequnce "x"\nabout "y"\n');
  const r = ddc([at('bad.dd')]); assert.equal(r.status, 1); assert.match(r.stderr, /bad\.dd:1: .*Did you mean "sequence"/); assert.equal(fs.existsSync(at('bad.svg')), false);
  const j = ddc(['check', at('bad.dd'), '--json']); assert.equal(j.status, 1); assert.equal(JSON.parse(j.stdout).problems[0].line, 1);
});
test('uses a style from a JSON file', () => {
  fs.writeFileSync(at('s.json'), JSON.stringify({ extends: 'signal', palette: { accent: '#005f73' } }));
  assert.equal(ddc(['examples/architecture.dd', '-s', at('s.json'), '-o', at('c.svg')]).status, 0); assert.match(fs.readFileSync(at('c.svg'), 'utf8'), /#005f73/);
});
test('wrong use gives exit code 2', () => {
  for (const args of [['none.dd'], ['examples/gantt.dd', '-s', 'nice'], ['examples/gantt.dd', '-o', at('a.png')], ['--no']]) assert.equal(ddc(args).status, 2, args.join(' '));
});
test('the help goes from the first page to each type', () => {
  const main = ddc([]); assert.equal(main.status, 0); assert.match(main.stdout, /ddc help types/); assert.equal(ddc(['--help']).stdout, main.stdout);
  const types = ddc(['help', 'types']).stdout; for (const t of Object.keys(TYPES)) assert.match(types, new RegExp(`^ +${t} `, 'm'));
  for (const t of Object.keys(TYPES)) { const p = page(t)!; assert.match(p, /\nLimits: /, t); assert.match(p, new RegExp(`Example \\(ddc example .*\n\n${t} "`), t); assert.equal(/cannot draw/.test(p), !DRAWN.includes(t), t); }
  assert.equal(ddc(['gantt', '--help']).stdout, page('gantt'));
  for (const p of ['language', 'styles', 'json', 'all']) assert.equal(ddc(['help', p]).status, 0, p);
});
test('each help page stays short', () => {
  assert.ok(page()!.length < 2000); assert.ok(page('types')!.length < 6000);
  for (const t of Object.keys(TYPES)) assert.ok(page(t)!.length < 3500, `${t}: ${page(t)!.length}`);
});
test('an example is a correct file to start from', () => {
  // compile.test.ts draws all examples. Here it is sufficient that the command gives the same text, and that a pipe between two commands works.
  for (const t of DRAWN) assert.equal(check(EXAMPLES[t]).model.type, t);
  for (const t of ['architecture', 'gantt', 'sankey']) { const text = ddc(['example', t]).stdout, r = ddc(['-'], text); assert.equal(text.trimEnd(), EXAMPLES[t].trimEnd()); assert.equal(r.status, 0, t); assert.match(r.stdout, /<\/svg>\s*$/); }
});
test('JSON tells an agent what to correct, and where to read more', () => {
  fs.writeFileSync(at('loop.dd'), 'architecture "x"\nabout "y"\nservice a "A"\nservice b "B"\nservice c "C"\na -> b "a label that is much too long for an arrow"\nb -> c\nc -> a\n');
  const r = ddc([at('loop.dd'), '--json']), j = JSON.parse(r.stdout); assert.equal(r.status, 1); assert.equal(r.stderr, ''); assert.equal(j.ok, false); assert.equal(j.output, null);
  assert.deepEqual(j.problems.map((p: { line: number }) => p.line), [6, 8], 'one run finds the label and the loop'); assert.equal(j.problems[1].source, 'c -> a'); assert.equal(j.problems[1].help, 'ddc help architecture');
  assert.deepEqual(JSON.parse(ddc(['examples/gantt.dd', '--json', '-o', at('j.svg')]).stdout), { ok: true, output: at('j.svg'), problems: [] });
  const wrong = ddc(['--json', '--stlye', 'x']); assert.equal(wrong.status, 2); assert.match(JSON.parse(wrong.stdout).error, /Did you mean "--style"/);
});
test('a fault in the program is not reported as an error in the text', () => {
  // The first line breaks a part of JavaScript that the layouts need, so the program stops while it draws.
  const broken = (args: string[]) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--import', `data:text/javascript,const sqrt=Math.sqrt;Math.sqrt=x=>{if(new Error().stack.includes('tree'+'map'))throw new TypeError("broken");return sqrt(x)}`, path.join(root, 'src/cli.ts'), ...args], { cwd: root, encoding: 'utf8' });
  const text = broken(['examples/treemap.dd', '-o', at('f.svg')]); assert.equal(text.status, 4); assert.match(text.stderr, /not an error in your text[^]*ddc\/issues[^]*TypeError: broken/); assert.equal(fs.existsSync(at('f.svg')), false);
  const json = broken(['examples/treemap.dd', '--json', '-o', at('f.svg')]), j = JSON.parse(json.stdout); assert.equal(json.status, 4); assert.equal(j.ok, false); assert.equal(j.fault, true); assert.match(j.detail, /TypeError: broken/);
});
test('check tells you if a correct diagram cannot be drawn', () => {
  const type = Object.keys(TYPES).find(t => !DRAWN.includes(t)); if (!type) return;
  const r = ddc(['check', '-', '--json'], ddc(['example', type]).stdout), j = JSON.parse(r.stdout); assert.equal(r.status, 0); assert.equal(j.problems[0].level, 'warning'); assert.match(j.problems[0].message, /cannot draw/);
  assert.equal(ddc(['-'], ddc(['example', type]).stdout).status, 3);
});
test('wrong use tells you what to do next', () => {
  for (const [args, want] of [[['chek', 'a.dd'], /Did you mean "check"/], [['gantt'], /ddc help gantt/], [['help', 'sequnce'], /Did you mean "sequence"/], [['example', 'gant'], /Did you mean "gantt"/], [['examples/gantt.dd', '--json', '-o', '-'], /-o diagram\.svg/], [['check', '-o', 'x.svg', 'a.dd'], /does not use --out/]] as [string[], RegExp][]) {
    const r = ddc(args); assert.equal(r.status, 2, args.join(' ')); assert.match(r.stdout + r.stderr, want);
  }
});
