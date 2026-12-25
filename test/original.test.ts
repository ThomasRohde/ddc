// Examines the drawings with the scripts from diagram-design. They need Python 3.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { cases, examples } from '../scripts/drawable.ts';
import { compile, STYLES } from '../src/index.ts';
import { BOARDS, CHARTS, NEW, ORDERS, OTHERS, SETS, randomDiagrams } from './random.ts';

const vendor = path.join(import.meta.dirname, 'vendor/diagram-design'), skill = 'skills/diagram-design/scripts', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ddc-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const run = (script: string, files: string[]) => {
  assert.ok(files.length); const r = spawnSync('python3', ['-B', path.join(vendor, script), ...files], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.error?.message ?? `${r.stdout}\n${r.stderr}`.split('\n').filter(l => !/^OK/.test(l)).join('\n'));
};
const write = (name: string, text: string, style: string) => { const r = compile(text, { style, slug: name }); assert.ok(r.ok, JSON.stringify(r.errors)); const f = path.join(dir, style, `${name}.html`); fs.writeFileSync(f, r.html); return f; };

const known = [...examples, ...cases], styles = Object.keys(STYLES);
for (const style of styles) fs.mkdirSync(path.join(dir, style));
const files = known.flatMap(d => styles.map(style => ({ ...d, style, file: write(d.name, d.text, style) })));
const random = [...randomDiagrams(2512, 48, NEW), ...randomDiagrams(20261224, 60), ...randomDiagrams(1868, OTHERS.length * 8, OTHERS), ...randomDiagrams(1843, CHARTS.length * 6, CHARTS), ...randomDiagrams(1943, 90, SETS), ...randomDiagrams(1984, 120, BOARDS), ...randomDiagrams(1969, 90, ORDERS)].map((text, i) => write(`random-${i}`, text, styles[i % styles.length]));

for (const [what, list] of [['examples and cases', files.map(f => f.file)], ['random diagrams', random]] as const) {
  test(`self_check: ${what}`, () => run(`${skill}/self_check.py`, list));
  test(`verify_geometry: ${what}`, () => run(`${skill}/verify_geometry.py`, list));
}
// The scripts below examine the original look itself, for example its corner radius and its colours. Thus they do not apply to the other styles.
const original = files.filter(f => f.style === 'editorial');
// The original does not permit a total below zero. This language does, so that case is not in the list. `waterfall-fourteen` has more bars than the original permits.
test('verify-waterfall', () => run('scripts/verify-waterfall.py', original.filter(f => f.type === 'waterfall' && !['waterfall-numbers', 'waterfall-fourteen'].includes(f.name)).map(f => f.file)));
test('verify-architecture-containment', () => run('scripts/verify-architecture-containment.py', original.filter(f => /^(containment|two-networks)$/.test(f.name)).map(f => f.file)));
// The original needs a compartment in SBGN. This language does not, so one case is not in the list.
// The original has no line for inhibition. It also makes all gaps in an exploded drawing larger for one high part, such as the pole in `exploded-pole`.
// `arc-many` has more items than the original permits. Here that is only a warning.
// The original draws the same curve for all streamgraphs, also if a layer goes below zero. `streamgraph-peaks` has a curve that does not, and its own test.
for (const type of ['arc-diagram', 'architecture-delta', 'sankey', 'streamgraph', 'axonometric-plan', 'sbgn', 'exploded']) test(`verify-${type}`, () => run(`scripts/verify-${type}.py`, original.filter(f => f.type === type && !['sbgn-feedback', 'sbgn-inhibition', 'arc-many', 'streamgraph-peaks', 'exploded-pole'].includes(f.name)).map(f => f.file)));
// This script reads the colour of the paper from the page, and this program writes the colour itself in each place.
test('verify-service-blueprint', () => run('scripts/verify-service-blueprint.py', original.filter(f => f.type === 'service-blueprint').map(f => { const copy = f.file.replace(/\.html$/, '-named.html'); fs.writeFileSync(copy, fs.readFileSync(f.file, 'utf8').replace('<style>', '<style>\n:root { --color-paper: #f5f5f5; --color-accent: #bf4520; }')); return copy; })));
// The names of near points in "slope-near" move away from their points and get a thin line to them. The original needs a gap between the points. A ridge in the original starts and ends at zero, but this language has no such rule. The names of narrow columns in "mekko-eight" move apart too.
for (const type of ['slopegraph', 'ridgeline', 'bump', 'bubble', 'beeswarm', 'box-plot', 'heatmap', 'treemap', 'marimekko']) test(`verify-${type}`, () => run(`scripts/verify-${type}.py`, original.filter(f => f.type === type && !['slope-near', 'ridgeline', 'mekko-eight'].includes(f.name)).map(f => f.file)));
// This script also examines the CSS of the page, and it permits only the page of the original. Thus it gets the drawing without our page. With more files, it expects the same data in each one.
test('verify-polar', () => { for (const f of original.filter(f => f.type === 'polar')) { const copy = path.join(dir, `alone-${f.name}.html`); fs.writeFileSync(copy, `<!DOCTYPE html><html><body>${fs.readFileSync(f.file, 'utf8').match(/<svg[^]*<\/svg>/)![0]}</body></html>`); run('scripts/verify-polar.py', [copy]); } });
test('lint-skin', () => run('scripts/lint-skin.py', original.map(f => f.file)));
