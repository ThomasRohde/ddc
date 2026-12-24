import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

const root = path.join(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ddc-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const ddc = (args: string[], input?: string) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'src/cli.ts'), ...args], { cwd: root, input, encoding: 'utf8' });
const at = (f: string) => path.join(dir, f);

test('writes SVG and HTML', () => {
  assert.equal(ddc(['examples/gantt.dd', '-o', at('a.svg')]).status, 0); assert.match(fs.readFileSync(at('a.svg'), 'utf8'), /^<svg|^<\?xml/);
  assert.equal(ddc(['examples/gantt.dd', '-s', 'signal', '-o', at('a.html')]).status, 0); assert.match(fs.readFileSync(at('a.html'), 'utf8'), /^<!doctype html>/i);
});
test('reads the terminal input and writes to the terminal', () => {
  const r = ddc(['-'], fs.readFileSync(path.join(root, 'examples/gantt.dd'), 'utf8')); assert.equal(r.status, 0); assert.match(r.stdout, /<\/svg>\s*$/);
});
test('an error in a diagram gives exit code 1 and no file', () => {
  fs.writeFileSync(at('bad.dd'), 'sequnce "x"\nabout "y"\n');
  const r = ddc([at('bad.dd')]); assert.equal(r.status, 1); assert.match(r.stderr, /bad\.dd:1: .*Did you mean "sequence"/); assert.equal(fs.existsSync(at('bad.svg')), false);
  const j = ddc(['check', at('bad.dd'), '--json']); assert.equal(j.status, 1); assert.equal(JSON.parse(j.stdout)[0].line, 1);
});
test('uses a style from a JSON file', () => {
  fs.writeFileSync(at('s.json'), JSON.stringify({ extends: 'signal', palette: { accent: '#005f73' } }));
  assert.equal(ddc(['examples/architecture.dd', '-s', at('s.json'), '-o', at('c.svg')]).status, 0); assert.match(fs.readFileSync(at('c.svg'), 'utf8'), /#005f73/);
});
test('wrong use gives exit code 2', () => {
  for (const args of [[], ['none.dd'], ['examples/gantt.dd', '-s', 'nice'], ['examples/gantt.dd', '-o', at('a.png')], ['--no']]) assert.equal(ddc(args).status, 2, args.join(' '));
});
