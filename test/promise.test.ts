// These tests protect the promise in docs/PROMISE.md. If one fails, the change breaks a file, a script or a program of a user. Change the code, not the test.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import * as fonts from '../src/fonts.ts';
import * as api from '../src/index.ts';
import * as png from '../src/png.ts';
import { broken, now, type Language } from './promise.ts';

const read = (f: string) => fs.readFileSync(new URL(`promise/${f}`, import.meta.url), 'utf8'), old = () => JSON.parse(read('language.json')) as Language;
const texts = fs.readdirSync(new URL('promise/texts/', import.meta.url)).filter(f => f.endsWith('.dd'));
const ddc = (args: string[], input = '') => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(import.meta.dirname, '../src/cli.ts'), ...args], { input, encoding: 'utf8' });

test('the language only becomes larger', () => assert.deepEqual(broken(old(), now()), []));
test('the test of the language finds a change that breaks a file', () => {
  const change = (f: (l: Language) => void) => { const l = now(); const copy = JSON.parse(JSON.stringify(l)) as Language; f(copy); return broken(old(), copy).join('; '); };
  assert.match(change(l => { delete l.types.gantt; }), /gantt: the type is not there/);
  assert.match(change(l => { l.types.steps.stmts[0].p = 'step text'; }), /"step": value 2/);
  assert.match(change(l => { l.types.steps.stmts[0].p += ' owner:text'; }), /it needs "owner"/);
  assert.match(change(l => { l.types.architecture.link = '[text] {async focal return}'; }), /"peering" is not there/);
  assert.match(change(l => { l.types.swimlane.limits![0].max = 5; }), /limit for lane is smaller/);
  assert.match(change(l => { l.types.kanban.stmts.find(s => s.p.startsWith('card'))!.in = ['']; }), /"card" is not permitted in "column"/);
  assert.equal(change(l => { l.types.steps.stmts[0].p += ' [owner:text]'; l.types.steps.limits![0].max = 99; l.types.steps.stmts.push({ p: 'note text', in: [''] }); l.types.steps.limits!.push({ of: ['note'], max: 1 }); }), '');
  assert.match(change(l => { l.types.steps.stmts.push({ p: 'note text', in: [''] }); l.types.steps.limits!.push({ of: ['note'], min: 1, max: 1 }); }), /needs more note/);
});
test('texts from earlier versions are correct, and each one gives a drawing', () => {
  assert.equal(texts.length >= 74, true);
  for (const f of texts) { const r = api.compile(read(`texts/${f}`)); assert.deepEqual(r.errors, [], f); }
});
test('the options, exit codes and JSON fields of the command stay', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ddc-')), at = (f: string) => path.join(dir, f);
  try {
    fs.writeFileSync(at('a.dd'), read('texts/steps.dd')); fs.writeFileSync(at('bad.dd'), 'steps "x"\n'); fs.writeFileSync(at('s.json'), read('style.json'));
    for (const args of [['-o', at('1.svg')], ['--out', at('2.html')], ['-f', 'pptx'], ['--format', 'html'], ['-s', 'signal'], ['--style', at('s.json')], ['--embed-fonts'], ['--no-legend', '--no-web-fonts'], ['-o', '-']]) { const r = ddc([at('a.dd'), ...args]); assert.equal(r.status, 0, `${args}: ${r.stderr}`); }
    for (const args of [['--version'], ['-v'], ['--help'], ['-h'], ['help'], ['help', 'types'], ['help', 'steps'], ['help', 'language'], ['help', 'icons'], ['help', 'styles'], ['help', 'markdown'], ['help', 'json'], ['help', 'all'], ['example', 'steps'], ['styles'], ['styles', 'signal'], ['styles', 'words'], ['check', at('a.dd')]]) assert.equal(ddc(args).status, 0, `${args}`);
    assert.equal(ddc([at('bad.dd')]).status, 1); assert.equal(ddc([at('none.dd')]).status, 2); assert.equal(ddc([at('a.dd'), '--nothing']).status, 2);
    const one = JSON.parse(ddc([at('a.dd'), '--json']).stdout); assert.equal(one.ok, true); assert.equal(typeof one.output, 'string'); assert.deepEqual(one.problems, []);
    const bad = JSON.parse(ddc(['check', at('bad.dd'), '--json']).stdout), p = bad.problems[0]; assert.equal(bad.ok, false); assert.deepEqual([typeof p.file, typeof p.line, p.level, typeof p.message, typeof p.source, typeof p.help], ['string', 'number', 'error', 'string', 'string', 'string']);
    const many = JSON.parse(ddc([dir, '--json']).stdout); assert.deepEqual([many.ok, many.outputs.length, typeof many.outputs[0].file, typeof many.outputs[0].output], [false, 1, 'string', 'string']);
    const wrong = JSON.parse(ddc(['--nothing', '--json']).stdout); assert.deepEqual([wrong.ok, typeof wrong.error, typeof wrong.help], [false, 'string', 'string']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('the functions of the package stay', async () => {
  const { compile, check, checkStyle, extend, resolveStyle, STYLES, DRAWN } = api, text = read('texts/steps.dd');
  const r = compile(text, { style: 'signal', legend: false, webFonts: false, slug: 'x' }); assert.ok(r.ok); assert.match(r.svg, /^<svg/); assert.match(r.html, /<!doctype html>/i); assert.ok(r.pptx() instanceof Uint8Array); assert.deepEqual([r.errors, Array.isArray(r.warnings)], [[], true]);
  const bad = compile('steps "x"\n'); assert.ok(!bad.ok); assert.equal(typeof bad.errors[0].line, 'number'); assert.equal(typeof bad.errors[0].msg, 'string'); assert.equal(check(text).errors.length, 0);
  assert.deepEqual(checkStyle(extend(STYLES.editorial, { palette: { accent: '#005f73' } })), []); assert.equal(resolveStyle({ extends: 'signal' }).name, 'signal'); for (const s of ['editorial', 'signal', 'blueprint']) assert.ok(s in STYLES, s); assert.ok(DRAWN.length >= 74);
  assert.match(fonts.embedFonts(r.svg).text, /@font-face/); assert.ok(Array.isArray(fonts.fontFiles())); assert.equal(typeof png.toPng, 'function'); assert.equal(typeof png.NoPngPackage, 'function');
});
test('a style file from an earlier version is correct', () => {
  const { extends: base, ...full } = JSON.parse(read('style.json')); assert.deepEqual(api.checkStyle(api.resolveStyle({ extends: base, ...full })), []);
  // A program can also give the full style. It has no value for a role that is new.
  const less = structuredClone(full); delete less.boxes.store; const text = read('texts/architecture.dd');
  for (const style of [{ extends: base, ...full }, full, less]) assert.ok(api.compile(text, { style }).ok);
});
