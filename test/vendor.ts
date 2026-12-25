// Writes drawings to a folder and examines them with the scripts from diagram-design.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { compile, STYLES } from '../src/index.ts';

const vendor = path.join(import.meta.dirname, 'vendor/diagram-design');
export const styles = Object.keys(STYLES);
export const skill = 'skills/diagram-design/scripts', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
for (const style of styles) fs.mkdirSync(path.join(dir, style));
export const run = (script: string, files: string[]) => {
  assert.ok(files.length); const r = spawnSync('python3', ['-B', path.join(vendor, script), ...files], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.error?.message ?? `${r.stdout}\n${r.stderr}`.split('\n').filter(l => !/^OK/.test(l)).join('\n'));
};
export const write = (name: string, text: string, style: string) => { const r = compile(text, { style, slug: name }); assert.ok(r.ok, JSON.stringify(r.errors)); const f = path.join(dir, style, `${name}.html`); fs.writeFileSync(f, r.html); return { file: f, warnings: r.warnings }; };
