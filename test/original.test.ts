// Examines the drawings with the scripts from diagram-design. They need Python 3. The random diagrams are in random.test.ts, so that the two parts run at the same time.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { cases, examples } from '../scripts/drawable.ts';
import { dir, run, skill, styles, write } from './vendor.ts';

const files = [...examples, ...cases].flatMap(d => styles.map(style => ({ ...d, style, ...write(d.name, d.text, style) })));

test('all arrow labels have a clear place', () => { for (const f of files) assert.deepEqual(f.warnings.filter(w => /clear space/.test(w.msg)), [], `${f.name}, ${f.style}`); });
// In `quadrant-nine`, names go over the sides of the squares, because the squares are only the background.
for (const script of ['self_check', 'verify_geometry']) test(`${script}: examples and cases`, () => run(`${skill}/${script}.py`, files.filter(f => f.name !== 'quadrant-nine').map(f => f.file)));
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
