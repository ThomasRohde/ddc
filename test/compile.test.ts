import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { cases, examples } from '../scripts/drawable.ts';
import { check, compile, DRAWN, STYLES } from '../src/index.ts';
import type { Item } from '../src/language/check.ts';
import { TYPES } from '../src/language/grammar.ts';
import { times } from '../src/layout/schedule-network.ts';
import type { Mark } from '../src/scene.ts';
import { causalLoop, loopKind } from '../src/layout/causal-loop.ts';
import { expected } from '../src/layout/decision-tree.ts';
import { driverValue } from '../src/layout/driver-tree.ts';
import { critical } from '../src/layout/trace.ts';
import { growthText } from '../src/layout/chart.ts';
import { choose } from '../src/layout/cost-curve.ts';
import { reaches } from '../src/layout/forecast.ts';
import { answer } from '../src/layout/issue-tree.ts';
import { largest } from '../src/layout/pareto.ts';
import { reached } from '../src/layout/scorecard.ts';
import { balance } from '../src/layout/survey.ts';
import { LATEST, NEW, NEWER, randomDiagrams } from './random.ts';

const fresh = (text: string, options = {}) => { const r = compile(text, options); assert.ok(r.ok, JSON.stringify(r.errors)); return r; };
// Many tests examine the same drawing, so each one is made one time.
const drawn = new Map<string, ReturnType<typeof fresh>>();
const draw = (text: string, options = {}) => { const key = JSON.stringify([text, options]), old = drawn.get(key); if (old) return old; const r = fresh(text, options); drawn.set(key, r); return r; };

test('each type that can be drawn is in the language', () => { for (const t of DRAWN) assert.ok(Object.hasOwn(TYPES, t), t); });

for (const d of examples) test(`${d.name} is the same as in the gallery`, () => {
  for (const style of Object.keys(STYLES)) {
    const saved = fs.readFileSync(new URL(`../docs/gallery/${style}/${d.name}.svg`, import.meta.url), 'utf8');
    assert.ok(draw(d.text, { style, slug: d.name }).svg === saved, `${style}: the drawing changed. Look at it. If the change is correct, run "npm run gallery".`);
  }
});

test('the same text gives the same drawing', () => {
  for (const { name: slug, text } of [...cases, ...[...randomDiagrams(5, 6), ...randomDiagrams(6, 6, NEW), ...randomDiagrams(7, 13, NEWER), ...randomDiagrams(8, LATEST.length, LATEST)].map(text => ({ name: 'random', text }))]) assert.equal(draw(text, { style: 'editorial', slug }).html, fresh(text, { style: 'editorial', slug }).html);
});

test('special characters are safe in the SVG', () => {
  const { svg } = draw('architecture "<script>&"\nabout "A < B"\n\nservice a "<b>x</b>"\nservice b "Q & \\"A\\""\n\na -> b "<i>"\n');
  assert.doesNotMatch(svg, /<script|<b>|<i>|& /);
});

// This test stops when each type has a layout.
const missing = Object.keys(TYPES).find(t => !DRAWN.includes(t) && fs.existsSync(new URL(`../examples/${t}.dd`, import.meta.url)));
if (missing) test('a type without a layout gives an error', () => {
  const text = fs.readFileSync(new URL(`../examples/${missing}.dd`, import.meta.url), 'utf8');
  assert.deepEqual(check(text).errors, []);
  const r = compile(text); assert.equal(r.ok, false); assert.match(r.errors[0].msg, new RegExp(`cannot draw "${missing}"`));
});

test('many nodes give a warning, and too many nodes give an error with a line number', () => {
  const chain = (n: number) => { const nodes = Array.from({ length: n }, (_, i) => `service n${i} "Service ${i}"`); return compile(['architecture "Big"', 'about "A chain."', ...nodes, ...nodes.slice(1).map((_, i) => `n${i} -> n${i + 1}`)].join('\n')); };
  const nine = chain(9), ten = chain(10), most = chain(16), many = chain(17);
  assert.ok(nine.ok && ten.ok && most.ok); assert.deepEqual(nine.warnings, []);
  assert.equal(ten.warnings.length, 1); assert.match(ten.warnings[0].msg, /^10 nodes\. 9 or fewer are easier to read/); assert.equal(ten.warnings[0].line, 12);
  assert.equal(many.ok, false); assert.ok(many.errors.some(e => /16/.test(e.msg) && e.line > 0), JSON.stringify(many.errors));
});

test('a large drawing with areas, lanes or participants is not wider than a page', () => {
  for (const name of ['architecture-zones', 'architecture-zone-chain', 'swimlane-long', 'sequence-eight', 'sankey-five', 'arc-many', 'dependency-shop', 'flowchart-ticket']) for (const style of Object.keys(STYLES)) {
    const r = draw(cases.find(c => c.name === name)!.text, { style, slug: name });
    assert.ok(+r.svg.match(/viewBox="0 0 ([\d.]+)/)![1] <= (name === 'swimlane-long' ? 1420 : 1200), `${name} in ${style}: ${r.svg.match(/viewBox="0 0 ([\d.]+)/)![1]}`);
  }
});

test('options change only their part', () => {
  const text = examples.find(e => e.name === 'architecture')!.text;
  assert.match(draw(text).html, /https:\/\//); assert.doesNotMatch(draw(text, { webFonts: false }).html, /(href|src|url)[="(]+https?:/);
  assert.ok(draw(text, { legend: false }).scene.height < draw(text).scene.height);
});

test('a long chain is not wider than a page', () => {
  for (const name of ['state-long', 'state-order', 'state-turns', 'architecture-chain', 'sbgn-cycle']) for (const style of Object.keys(STYLES)) {
    const r = draw(cases.find(c => c.name === name)!.text, { style, slug: name });
    assert.ok(+r.svg.match(/viewBox="0 0 ([\d.]+)/)![1] <= 1140, `${name} in ${style}`); assert.deepEqual(r.warnings, [], `${name} in ${style}`);
  }
});

test('no layer of a streamgraph goes below zero', () => {
  const { svg, warnings } = draw(cases.find(c => c.name === 'streamgraph-peaks')!.text), layers = [...svg.matchAll(/<path[^>]*data-layer="[^"]*"[^>]*>/g)].map(([t]) => (t.match(/ d="([^"]*)"/)![1].match(/-?[\d.]+/g)!).map(Number));
  assert.deepEqual(warnings.filter(w => /zero/.test(w.msg)), []); assert.equal(layers.length, 6);
  for (const d of layers) { const n = 24, half = 2 + (n - 1) * 6, top = d.slice(0, half), low = d.slice(half); assert.equal(d.length, half * 2);
    const y = (p: number[], i: number, t: number) => [p[i * 6 + 1], p[i * 6 + 3], p[i * 6 + 5], p[i * 6 + 7]].reduce((a, v, k) => a + v * [1, 3, 3, 1][k] * (1 - t) ** (3 - k) * t ** k, 0);
    for (let i = 0; i < n - 1; i++) for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) assert.ok(y(low, n - 2 - i, 1 - t) - y(top, i, t) > -0.1, `period ${i + 1}`); }
});

test('a plan turns if a high building hides a room', () => {
  const r = compile(cases.find(c => c.name === 'axonometric-turn')!.text); assert.ok(r.ok); assert.match(r.warnings[0].msg, /turned by 180 degrees/);
});
test('the legend explains the kinds of the nodes', () => {
  const { text } = examples.find(d => d.name === 'architecture')!;
  for (const style of Object.keys(STYLES)) { const { svg } = draw(text, { style }); assert.match(svg, />External system</); assert.doesNotMatch(svg, />EXTERNAL</); }
});
test('the most important node is as high as its neighbours, so the arrows are straight', () => {
  const { scene } = draw('architecture "A"\nabout "B."\ninput a "One"\ninput b "Two"\nservice g "Gate" focal\nservice c "Three"\nservice d "Four"\na -> g "HTTPS"\nb -> g "HTTPS"\ng -> c\ng -> d\n');
  assert.ok(scene.marks.every(m => m.t !== 'line' || m.points.length === 2));
});
test('no grid line goes through a value of a waterfall', () => {
  const { scene } = draw('waterfall "W"\nabout "A."\nunit "EUR"\ntotal "A" 120\nchange "B" +14\ntotal "C" 134\n'), values = scene.marks.filter(m => m.t === 'text' && m.role === 'value');
  assert.equal(values.length, 3); for (const m of values) assert.ok(m.t === 'text' && m.mask);
});

test('the reason for the focus is near its item or in the legend', () => {
  const plan = 'gantt "A"\nabout "B."\nphase "C"\n  task "D" 2027-01-04 to 2027-01-15 focal "Decides the date"\n  task "E" 2027-01-11 to 2027-01-22';
  const near = draw(plan); assert.ok(near.svg.includes('Decides the date')); assert.ok(!near.svg.includes('Legend'), 'the text is clear without a legend');
  assert.ok(draw(plan.replace(' "Decides the date"', '')).svg.includes('Most important task'));
  for (const { name, text } of examples) { const why = text.match(/focal "([^"]+)"/)?.[1]; if (!why) continue; for (const style of Object.keys(STYLES)) for (const word of why.split(' ')) assert.ok(draw(text, { style, slug: name }).svg.split('</desc>')[1].includes(word), `${name} in ${style} does not show "${why}"`); }
  assert.match(check(plan.replace('Decides the date', 'x'.repeat(41))).errors[0].msg, /41 characters/);
});
test('the corrected faults of the drawing inspections stay corrected', () => {
  const texts = (d: string) => { const out: string[] = [], walk = (l: Mark[]) => { for (const m of l) if (m.t === 'text') out.push(m.text); else if (m.t === 'group') walk(m.marks); }; walk(draw(d).scene.marks); return out; }, example = (name: string) => examples.find(e => e.name === name)!.text;
  // The week of 29 March belongs to March, and a marker has its date.
  const calendar = draw(example('calendar')).scene.marks, at = (t: string) => { const m = calendar.find(q => q.t === 'text' && q.text === t); assert.ok(m?.t === 'text', t); return m.at.x; };
  assert.ok(at('Apr') > at('29 Mar: New pipeline')); const outline = calendar.filter(q => q.t === 'box' && q.role === 'outline'); assert.equal(outline.length, 2);
  // The rule after the focal one repeats the values that are the same.
  assert.equal(texts(example('decision-table')).filter(t => t === 'Business').length, 2);
  // In a sequence, an item that answered in both cases is not active until its next message.
  const pay = draw(example('sequence')).scene.marks, frame = pay.find(q => q.t === 'box' && q.role === 'fragment'); assert.ok(frame?.t === 'box');
  for (const b of pay) if (b.t === 'box' && b.role === 'activation') assert.ok(b.box.y + b.box.h <= frame.box.y + frame.box.h || b.box.y >= frame.box.y + frame.box.h, 'a bar goes out of the block');
  // The reason of the focus has a different colour from the description in the same box.
  const colour = (t: string) => draw(example('tree')).svg.match(new RegExp(`<text[^>]*fill="([^"]+)"[^>]*>${t}`))![1]; assert.notEqual(colour('books all money'), colour('The only part'));
});
test('a drawing shows each text that the author gives', () => {
  const flat = (t: string) => t.replace(/\s+/g, '').toLowerCase();
  for (const d of [...examples, ...cases]) { const out: string[] = [], walk = (marks: Mark[]) => { for (const m of marks) { if (m.t === 'text') out.push(m.text); if (m.t === 'group') walk(m.marks); if (m.t === 'box') out.push(...m.name ?? [], ...m.sub ?? [], m.tag ?? '', m.badge ?? ''); } }; walk(draw(d.text).scene.marks);
    // The title and the text after "about" are outside the drawing. "n/a" in a service blueprint is a dash. A decision table has the signs of mathematics.
    const sign = (t: string) => d.type === 'decision-table' ? t.replace(/^-$/, '\u2013').replace(/^>=/, '\u2265').replace(/^<=/, '\u2264').replace(/^(\S+) to (?=\d)/, '$1 to < ') : t;
    // A scorecard shows the first and the last column: the small lines have no space for more names.
    const all = flat(out.join(' ')); for (const line of d.text.split('\n').slice(1)) if (!/^about /.test(line) && !(d.type === 'scorecard' && /^columns /.test(line))) for (const [, t] of line.matchAll(/"((?:\\.|[^"\\])+)"/g)) assert.ok(t === 'n/a' && all.includes('\u2014') || all.includes(flat(sign(t.replace(/\\n/g, ' ').replace(/\\(.)/g, '$1')))), `${d.name}: "${t}" is not in the drawing`); }
});
test('an arrow with two heads has a marker for each end that a PNG can show', () => {
  // The PNG library ignores "auto-start-reverse", and then the other arrows also have wrong heads.
  const r = compile('graph "Two heads"\nabout "A test."\nbox a "A"\nbox b "B"\na -> b both\n'); assert.ok(r.ok); const svg = r.svg;
  const start = svg.match(/marker-start="url\(#([^)]+)\)"/)![1], end = svg.match(/marker-end="url\(#([^)]+)\)"/)![1];
  assert.notEqual(start, end); for (const id of [start, end]) assert.match(svg, new RegExp(`<marker id="${id}"[^>]* orient="auto">`));
});
test('a schedule network has the correct times', () => {
  // Calculated by hand: A(2) goes to B(5) and C(2.1), and both go to D(3). C can wait 2.9 days.
  const [a, b, c, d] = times([{ id: 'a', days: 2 }, { id: 'b', days: 5 }, { id: 'c', days: 2.1 }, { id: 'd', days: 3 }], [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }, { from: 'b', to: 'd' }, { from: 'c', to: 'd' }]);
  assert.deepEqual(a, { start: 0, end: 2, lateStart: 0, lateEnd: 2, free: 0 }); assert.deepEqual(b, { start: 2, end: 7, lateStart: 2, lateEnd: 7, free: 0 });
  assert.deepEqual(c, { start: 2, end: 4.1, lateStart: 4.9, lateEnd: 7, free: 2.9 }); assert.deepEqual(d, { start: 7, end: 10, lateStart: 7, lateEnd: 10, free: 0 });
});

test('the drawing shows the facts that the text has', () => {
  const svg = (text: string) => draw(text).svg.split('</desc>')[1], has = (text: string, ...facts: string[]) => { for (const f of facts) assert.ok(svg(text).includes(`>${f}<`), f); };
  has('gantt "A"\nabout "B."\nphase "C"\n  task "D" 2027-01-04 to 2027-01-15\nmarker "E" 2027-01-18', '4 Jan \u2013 15 Jan', 'E · 18 JAN');
  has('sankey "A"\nabout "B."\nunit "GWh"\nstage "S"\n  node a "A1"\nstage "T"\n  node b "B1"\n  node c "C1"\nstage "U"\n  node d "D1"\na -> b 7\na -> c 5\nb -> d 7\nc -> d 5', '7', '5', '12 GWh');
  has('streamgraph "A"\nabout "B."\nunit "u"\ncolumns "1" "2" "3"\nseries "X" 3 4 26\nseries "Y" 20 15 10', '3', '26', '20', '10', 'Total 23', 'Total 36');
  has('axonometric-plan "A"\nabout "B."\nunit "cm"\nplate 600 400\nroom "R" at 0 0 size 600 400\n  box "Table" at 100 100 size 200 160', '600 × 400 cm', 'Table 200 × 160', '600 cm');
});

test('one process has its inputs on the left, its outputs on the right and its enzyme above', () => {
  const r = compile('sbgn "T"\nabout "A."\nmolecule a "Lactose"\nmolecule b "Water"\nmolecule e "Lactase"\nprocess p "Hydrolysis"\nmolecule c "Glucose"\nmolecule d "Galactose"\na -> p\nb -> p\np -> c\np -> d\ne -> p modulates\n'); assert.ok(r.ok);
  const flat = (l: Mark[]): Mark[] => l.flatMap(m => m.t === 'group' ? flat(m.marks) : [m]), at = (n: string) => flat(r.scene.marks).flatMap(m => m.t === 'box' && m.name?.join(' ') === n ? [m] : [])[0];
  assert.equal(at('Lactase').role, 'protein'); assert.equal(at('Water').role, 'molecule');
  assert.ok(at('Lactose').box.x < at('Lactase').box.x && at('Lactase').box.x < at('Glucose').box.x && at('Lactose').box.y === at('Glucose').box.y && at('Lactase').box.y < at('Lactose').box.y);
});

// The original has a script for this type, but it needs fixed words ("64 complete") and one file format. This is its geometry check.
test('a unit grid has 100 equal cells, in reading order', () => {
  for (const [n, focal] of [[0, ''], [64, ' focal 12'], [100, '']] as const) {
    const { svg } = draw(`unit-grid "A"\nabout "B."\nunit "tests"\nfilled ${n} "Passed"${focal}`), cells = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="28" height="28"[^>]*data-unit-cell="(\w+)" data-unit-index="(\d+)"/g)];
    assert.equal(cells.length, 100); assert.equal(cells.filter(c => c[3] === 'filled').length, n);
    cells.forEach((c, i) => { assert.equal(+c[4], i); assert.equal(c[3], i < n ? 'filled' : 'empty'); assert.equal(+c[1] - +cells[0][1], i % 10 * 32); assert.equal(+c[2] - +cells[0][2], Math.floor(i / 10) * 32); });
    assert.ok(svg.includes(`>${n}%<`) && svg.includes(`>${n} of 100 tests<`));
  }
});

test('a cell in a table can have a reason for the focus', () => {
  const text = 'heatmap "A"\nabout "B."\nunit "calls"\ncolumns "08" "09" "10"\nrow "Mon" 1 9 2 focal "09" "The batch runs"\nrow "Tue" 1 2 3\nrow "Wed" 3 2 1';
  assert.match(draw(text).svg, /The batch runs/); assert.match(check(text.replace('The batch runs', 'x'.repeat(41))).errors[0].msg, /41 characters/);
});

test('a capability map has straight outer edges, and all capabilities have the same size', () => {
  for (const text of [examples.find(e => e.name === 'capability-map')!.text, ...randomDiagrams(41, 20, [NEW[0]])]) {
    const model = check(text).model, boxes = draw(text).scene.marks.flatMap(m => m.t === 'box' && ['zone', 'phase', 'tag', 'focus'].includes(m.role) && m.box.h > 12 ? [m] : []), leaves = boxes.filter(m => m.role === 'tag').map(m => m.box);
    assert.equal(new Set(leaves.map(b => `${b.w} ${b.h}`)).size, 1); assert.equal(boxes.length, model.items.filter(x => x.kind !== 'scale').length);
    // A row of groups fills the full width. Only a row with no group is in the middle.
    const right = Math.max(...boxes.map(m => m.box.x + m.box.w)), left = Math.min(...boxes.map(m => m.box.x));
    for (const g of boxes.filter(m => m.role === 'zone')) { const row = boxes.filter(m => m.box.y === g.box.y).map(m => m.box); assert.equal(Math.min(...row.map(b => b.x)), left); assert.equal(Math.max(...row.map(b => b.x + b.w)), right); }
  }
});
test('the program calculates the best option and the kind of each loop', () => {
  const tree = check(examples.find(e => e.name === 'decision-tree')!.text).model; assert.deepEqual(tree.items.filter(x => x.kind === 'option').map(expected), [450, 470, 40]);
  const debt = check(cases.find(c => c.name === 'causal-shared')!.text).model; assert.deepEqual(debt.items.filter(x => x.kind === 'loop').map(l => loopKind(debt, l)), ['B', 'R', 'R']);
});
test('the factors, signs and names of a causal loop have a clear place', () => { for (const text of randomDiagrams(52, 24, [NEW[5]])) for (const style of ['editorial', 'signal']) assert.equal(causalLoop(check(text).model, STYLES[style]).crowded, 0, text); });
test('side states are in one row, and each has its end ring near it', () => {
  for (const style of Object.keys(STYLES)) { const { scene } = draw('state "Loan"\nabout "A loan."\nstate new "New" initial\nstate chk "In review"\nstate wait "Papers missing" focal\nstate ok "Approved"\nstate paid "Paid out" final\nstate no "Refused" final\nmain new -> chk -> ok -> paid\nnew -> chk "open"\nchk -> wait "ask"\nwait -> chk "papers arrive" return\nchk -> ok "accept"\nok -> paid "send"\nnew -> no "too young"\n', { style });
    const rows = new Set(scene.marks.flatMap(m => m.t === 'box' && m.role === 'step' && m.name?.length ? [m.box.y] : [])); assert.equal(rows.size, 2, style); assert.equal(scene.marks.filter(m => m.t === 'circle' && m.role === 'ring').length, 2); }
});
test('each item of a plan has its name', () => {
  for (const style of Object.keys(STYLES)) { const { svg, warnings } = draw('axonometric-plan "Shop"\nabout "A shop."\nunit "cm"\nplate 700 450\nroom "Front" at 0 0 size 440 450\n  box "Till" at 40 300 size 30 30\nroom "Parts" at 450 0 size 250 450 focal "Only staff"\n  rack "Parts rack" at 480 40 size 50 180\n  rack "Tyre rack" at 640 200 size 50 180\n  box "Safe" at 660 10 size 30 30\nwall at 440 0 to 450 450\n', { style });
    assert.deepEqual(warnings, []); for (const name of ['Till', 'Parts rack', 'Tyre rack', 'Safe']) assert.match(svg, new RegExp(`>${name}`), `${name} in ${style}`); }
});
test('a side state that two states go to is below them, and the usual path is one row', () => {
  for (const style of Object.keys(STYLES)) { const { scene } = draw('state "Book"\nabout "A book."\nstate a "Shelf" initial\nstate b "Loan"\nstate c "Returned" final\nstate d "On hold"\nstate e "Lost" final\na -> b "taken"\nb -> c "back"\nb -> d "somebody waits"\nd -> b "next reader" return\na -> e "not found"\nd -> e "never collected"\n', { style });
    const box = (name: string) => scene.marks.flatMap(m => m.t === 'box' && m.role === 'step' && m.name?.[0] === name ? [m.box] : [])[0]; assert.ok(['Loan', 'Returned'].every(n => box(n).y === box('Shelf').y), style); assert.ok(box('Lost').y > box('Shelf').y && box('Lost').x <= box('On hold').x, style); }
});
test('a tool that reads a store and writes back to it is above or below the store', () => {
  const { scene } = draw('high-level "Data"\nabout "Data."\nsource s "Shop"\nphase "Load"\n  component l "Loader"\nphase "Store"\n  component w "Warehouse"\n  component d "Builder"\nconsumer u "Analysts"\ns -> l\nl -> w\nw -> d "raw"\nd -> w "tables"\nw -> u\n');
  const box = (name: string) => scene.marks.flatMap(m => m.t === 'box' && m.name?.[0] === name ? [m.box] : [])[0], mid = (n: string) => box(n).x + box(n).w / 2;
  assert.ok(Math.abs(mid('Warehouse') - mid('Builder')) < 2); assert.ok(box('Analysts').x > box('Warehouse').x + box('Warehouse').w);
});
test('a value of a sankey is not on the band of a different flow', () => {
  const { scene } = draw('sankey "Parcels"\nabout "Parcels."\nunit "parcels"\nstage "Carrier"\n  node ex "Express"\n  node no "Normal"\nstage "Result"\n  node r "Returned"\n  node d "Delivered"\nex -> r 250\nex -> d 350\nno -> r 180\nno -> d 1020\n');
  assert.equal(scene.marks.filter(m => m.t === 'text' && ['250', '350', '180', '1,020'].includes(m.text)).length, 4);
});
test('a mood word, a step without a cell and a requirement without a source are correct', () => {
  assert.match(draw('journey "Car"\nabout "A car."\npersona "Traveller"\nstage "Reserve" feeling good mood "Pleased"\n  action "Reserves"\nstage "Queue" feeling low mood "Angry"\n  action "Waits"\nstage "Drive" feeling high mood "Relaxed"\n  action "Drives"\n').svg, />Angry</);
  assert.doesNotMatch(draw('requirement-traceability "Machine"\nabout "A machine."\nrequirement "N1" "Takes cards"\n  satisfied "C1" "Card reader"\n').svg, /Source/i);
});
test('a zone can be in a zone', () => {
  const { scene } = draw('deployment "Shop"\nabout "A shop."\nzone "Region"\n  zone "Cluster"\n    host a "Web" "POD"\n  host b "Data" "DB"\na -> b "SQL"\n');
  const zones = scene.marks.flatMap(m => m.t === 'box' && m.role === 'zone' ? [m.box] : []).sort((p, q) => q.w - p.w); assert.equal(zones.length, 2); const [o, i] = zones; assert.ok(o.x < i.x && o.y < i.y && o.x + o.w > i.x + i.w && o.y + o.h > i.y + i.h);
});
test('a flow of a sankey can go past a stage, and does not go behind a node there', () => {
  const { scene, svg } = draw('sankey "Glass"\nabout "Glass."\nunit "tonnes"\nstage "A"\n  node home "Homes"\nstage "B"\n  node wash "Wash plant"\nstage "C"\n  node new "Bottles"\n  node road "Road"\nhome -> wash 60\nhome -> road 15\nwash -> new 60\n');
  assert.match(svg, />15</); const bars = scene.marks.flatMap(m => m.t === 'box' && m.role === 'bar' && m.box.w === 12 ? [m.box] : []); assert.equal(bars.length, 4);
  const wash = [...bars].sort((a, b) => a.x - b.x)[1], past = scene.marks.flatMap(m => m.t === 'area' && m.role === 'ribbon' && m.path.length > 5 ? [m.path] : []); assert.equal(past.length, 1);
  const [, , y1] = past[0].filter(([c]) => c === 'L')[0] as [string, number, number]; assert.ok(y1 >= wash.y + wash.h || y1 + 15 * wash.h / 60 <= wash.y);
});
test('a stage of a sankey can have many nodes, and all of them are in the drawing', () => {
  const ids = [...'abcdefghijklm'], text = (n: number, middle: boolean) => { const l = ids.slice(0, n); return `sankey "Many"\nabout "Many."\nunit "u"\nstage "A"\n  node src "Source"\nstage "B"\n${l.map(c => `  node ${c} "Node ${c}"`).join('\n')}\n${middle ? 'stage "C"\n  node end "End"\n' : ''}${l.map((c, i) => `src -> ${c} ${i + 15}${middle ? `\n${c} -> end ${i + 15}` : ''}`).join('\n')}\n`; };
  for (const [n, middle] of [[13, false], [10, true]] as const) {
    const { scene, svg, warnings } = draw(text(n, middle)), bars = scene.marks.flatMap(m => m.t === 'box' && m.role === 'bar' && m.box.w === 12 ? [m.box] : []), height = +svg.match(/viewBox="0 0 \S+ (\S+)"/)![1];
    assert.equal(bars.length, n + (middle ? 2 : 1)); assert.ok(Math.max(...bars.map(b => b.y + b.h)) < height - 40); assert.ok(Math.min(...bars.map(b => b.h)) > 4); assert.ok(!warnings.some(w => w.msg.includes('too thin')));
  }
});
test('an end state on the main path goes below its source if the drawing is wide', () => {
  const { scene } = draw('state "Permit"\nabout "A permit."\nstate a "Asked" initial\nstate b "In review"\nstate c "Granted" focal "Work must start in 2 years"\nstate d "Expired" final\nstate e "Refused" final\nmain a -> b -> c -> d\na -> b "city reads it"\nb -> a "drawing missing" return\nb -> c "city agrees"\nc -> d "no work in 2 years"\nb -> e "breaks a rule"\nc -> b "plan changes" return\n');
  const box = (n: string) => scene.marks.flatMap(m => m.t === 'box' && m.name?.[0] === n ? [m.box] : [])[0]; assert.ok(box('Expired').y > box('Granted').y); assert.equal(box('Expired').x, box('Granted').x);
});
test('two branches from one commit go to different sides of the first branch', () => {
  const { scene } = draw('git-graph "Two"\nabout "Two."\nbranch main "main"\ncommit a "Start" on main\nbranch f "reports" from a\nbranch h "patch" from a\ncommit c "Report" on f\ncommit e "Close hole" on h focal\nmerge g "One" on main from e\nmerge i "Two" on main from c\n');
  const y = (t: string) => scene.marks.flatMap(m => m.t === 'text' && m.text === t ? [m.at.y] : [])[0]; assert.ok(y('patch') < y('main') && y('main') < y('reports'));
});
test('a flow of a sankey can end in a middle stage, but a node cannot lose a part without a word', () => {
  const text = (last: string) => `sankey "Parcels"\nabout "Parcels."\nunit "parcels"\nstage "Arrive"\n  node a "Truck"\nstage "Sort"\n  node s "Machine"\n  node r "Refused"\nstage "Leave"\n  node v "Vans"\na -> s 90\na -> r 10\ns -> v ${last}\n`;
  assert.match(draw(text('90')).svg, />Refused</); assert.match(check(text('80')).errors[0].msg, /receives 90, but sends 80.*the 10 that stay/);
});
test('an arrow and the focus can be on the software of a host', () => {
  const text = 'deployment "Sensors"\nabout "Sensors."\nzone "House"\n  host g "Gateway"\n    artifact c "Collector" focal "Loses data"\n    artifact b "Buffer" "SQLite"\nzone "Cloud"\n  host d "Database"\nc -> d "writes"\n';
  const { scene, svg } = draw(text), row = scene.marks.flatMap(m => m.t === 'box' && m.role === 'artifact' && m.focal ? [m.box] : []), line = scene.marks.flatMap(m => m.t === 'line' && m.role === 'flow' ? [m.points] : [])[0];
  assert.equal(row.length, 1); assert.ok(line[0].y >= row[0].y && line[0].y <= row[0].y + row[0].h); assert.equal(line[0].x, row[0].x + row[0].w); assert.match(svg, />Loses data</);
  // Two programs of one host can have an arrow, if they are next to each other. A host and its own program cannot.
  assert.deepEqual(check(text + 'c -> b "keeps"\n').errors, []); assert.match(draw(text + 'c -> b "keeps"\n').svg, />KEEPS</i);
  assert.match(check(text + 'g -> b "keeps"\n').errors[0].msg, /same host/); assert.match(check(text.replace('zone "Cloud"', '    artifact e "Exporter"\nzone "Cloud"') + 'c -> e "sends"\n').errors[0].msg, /one after the other/); assert.deepEqual(check(text.replace('artifact b ', 'artifact ')).errors, []);
});
test('the last state of a loop is below the state before it', () => {
  const { scene } = draw('state "Lift"\nabout "A lift."\nstate a "Closed" initial\nstate b "Moves"\nstate c "Open"\nstate d "Shuts"\nmain a -> b -> c -> d\na -> b "button"\nb -> c "at the floor"\nc -> d "10 seconds"\nd -> a "shut" return\nd -> c "somebody enters" return\n');
  const box = (n: string) => scene.marks.flatMap(m => m.t === 'box' && m.name?.[0] === n ? [m.box] : [])[0]; assert.ok(box('Shuts').y > box('Open').y); assert.ok(Math.abs(box('Shuts').x + box('Shuts').w / 2 - box('Open').x - box('Open').w / 2) < 2);
});
test('two branches with lines that cross go to different sides of the first branch', () => {
  const { scene } = draw('git-graph "Two"\nabout "Two."\nbranch main "main"\ncommit a "Start" on main\nbranch t "tests" from a\ncommit c "Unit" on t\ncommit d "Search" on main\nbranch k "dark" from d\ncommit e "Colours" on k focal\nmerge g "One" on main from c\nmerge h "Two" on main from e\n');
  const y = (t: string) => scene.marks.flatMap(m => m.t === 'text' && m.text === t ? [m.at.y] : [])[0]; assert.ok(y('dark') < y('main') && y('main') < y('tests'));
});
test('a timeline shows a date as exactly as the text gives it', () => {
  const years = draw('timeline "Bakery"\nabout "A bakery."\nevent "Opens" 2015\nevent "Fire" 2019 focal\nevent "Award" 2024\n').svg; assert.match(years, />2019</); assert.doesNotMatch(years, /2,019|Jan/);
  const months = draw('timeline "Move"\nabout "A move."\nevent "Plan" 2026-01\nevent "Permit" 2026-04-17\nspan "Work" 2026-05 to 2026-08\n').svg; assert.match(months, />17 Apr 2026</); assert.match(months, />Jan 2026</); assert.match(months, />May \u2013 Aug 2026</);
  assert.match(check('timeline "Pipe"\nabout "A pipe."\nevent "A" 1\nevent "B" 5\n').errors[0].msg, /must have a unit/); assert.match(check('gantt "G"\nabout "G."\nphase "P"\n  task "T" 2026-05 to 2026-06-01\n').errors[0].msg, /has no day/); assert.match(check('timeline "T"\nabout "T."\nevent "A" 2026-13\nevent "B" 2027\n').errors[0].msg, /not a real date/);
});
test('a text that the author does not know can stay away', () => {
  assert.doesNotMatch(draw('packet-structure "Message"\nabout "A message."\nbits 16\nfield "Type" 4\nfield "Length" 12\n').svg, /Source/);
  assert.doesNotMatch(draw('route-strip "Pipe"\nabout "A pipe."\nunit "m"\nsite "Pump" at 0 as terminal\nsite "Farm" at 900 as terminal\nspan 0 to 900 as buried\n').svg, /undefined|null/);
  assert.doesNotMatch(draw('er "Library"\nabout "A library."\nentity r "Reader"\nentity l "Loan"\nr -> l "makes"\n').svg, /undefined|null/);
  assert.doesNotMatch(draw('scenarios "Farms"\nabout "Farms."\nx "Dry" "Wet"\ny "Closed" "Open"\nscenario top-left "A"\nscenario top-right "B" focal\nscenario bottom-left "C" "Food is expensive."\nscenario bottom-right "D"\n').svg, /undefined|null/);
});
test('a journey with one place of use has no row for it, and shows the need', () => {
  const { svg } = draw('journey "Bicycle"\nabout "A bicycle."\npersona "Nadia"\nstage "Search" feeling good\n  action "Looks"\n  touchpoint "Phone"\nstage "Pay" feeling low\n  action "Sees the cost"\n  pain "80 euro more"\n  need "Show the full price"\nstage "Receive" feeling high\n  action "Rides"\n');
  assert.match(svg, />Phone</); assert.doesNotMatch(svg, />Uses</i); assert.match(svg, />Need</i); assert.match(svg, />Show the full price</);
});
test('one cause of a fishbone can have the focus', () => { assert.match(draw('fishbone "Bread"\nabout "Bread."\neffect "Flat"\ncategory "Dough"\n  cause "Old yeast" focal "In 6 of 10 cases"\ncategory "Oven"\n  cause "Too cold"\n').svg, />In 6 of/); });

test('a new item takes the place of the removed item', () => {
  const { svg } = draw('architecture-delta "A"\nabout "B."\nbefore "1"\nafter "2"\nservice a "Api"\nstore old "Old store" removed\nstore new "New store" added\na -> old "write" removed\na -> new "write" added\n'), at = (id: string) => svg.match(new RegExp(`data-object-id="${id}"[^>]*>\\s*<rect[^>]* x="([\\d.]+)" y="([\\d.]+)"`))?.slice(1);
  assert.ok(at('old')); assert.deepEqual(at('old'), at('new'));
});
test('the events of a full timeline are above and below the axis', () => {
  const near = draw('timeline "A"\nabout "B."\nevent "The first long name" 2000\nevent "The second long name" 2001\nevent "The third long name" 2002 focal\nevent "The last name" 2020\n').scene.marks, y = (t: string) => near.flatMap(m => m.t === 'text' && t.startsWith(m.text) && m.role === 'name' ? [m.at.y] : [])[0], axis = near.flatMap(m => m.t === 'circle' ? [m.at.y] : [])[0];
  assert.ok(y('The third long name') < axis && y('The second long name') > axis && y('The first long name') < axis);
});
test('a timeline can have hours, also over midnight', () => {
  const clock = 'timeline "Alarm"\nabout "Alarm."\nevent "Call" 6:10\nevent "Boat leaves" 06:25 focal\nevent "Home" 07:40\n', { svg } = draw(clock);
  for (const t of ['06:10', '06:25', '07:40', '06:30']) assert.match(svg, new RegExp(`>${t}<`));
  assert.match(check(clock + 'event "Sleep" 25:10\n').errors[0].msg, /not a real time/); assert.match(check(clock + 'event "Sleep" 2027-01-15\n').errors[0].msg, /Write all as/); assert.match(check(clock + 'span "Night" 23:00 to 02:00\n').errors[0].msg, /after midnight/);
  assert.match(check('gantt "G"\nabout "G."\nphase "P"\n  task "T" 06:10 to 07:10\n').errors[0].msg, /Write only the day/);
});
test('layers with a size are to scale', () => {
  const { scene } = draw('layers "Road"\nabout "Road."\nunit "cm"\nlayer "Asphalt" size 4\nlayer "Gravel" size 30\nlayer "Soil"\n'), box = scene.marks.flatMap(m => m.t === 'group' ? m.marks.flatMap(q => q.t === 'box' ? [q.box] : []) : []);
  assert.ok(Math.abs(box[1].h / box[0].h - 7.5) < 0.3); assert.ok(scene.marks.some(m => m.t === 'text' && /but not Soil/.test(m.text)));
});
test('a trend line has the distance of the focal point', () => {
  const { svg } = draw('scatter "S"\nabout "S."\nx "A"\ny "B"\ntrend\npoint "a" x 1 y 2\npoint "b" x 2 y 4\npoint "c" x 3 y 6\npoint "d" x 2 y 9 focal\n'); assert.match(svg, />5 above the trend</);
});
test('a store in a sequence looks different from a service, and the legend explains it', () => {
  const { scene, svg } = draw('sequence "Read"\nabout "Read."\ninput u "User"\nservice a "Api"\nstore d "Data store"\nu -> a "asks"\na -> d "reads"\nd -> a "rows" return\na -> u "page" return\n'), role = (n: string) => scene.marks.flatMap(m => m.t === 'box' && m.name?.join(' ') === n ? [m.role] : [])[0];
  assert.equal(role('Data store'), 'store'); assert.equal(role('Api'), 'service'); assert.match(svg, />Data</);
});
test('the answer to a question is near its question, also on a long line back', () => {
  const text = 'flowchart "Ticket"\nabout "A ticket."\nstart new "New ticket"\nstep read "Read the ticket"\nstep look "Examine the logs"\nstep fix "Correct the code"\ndecision ok "Satisfied?"\nend closed "Closed"\nnew -> read\nread -> look\nlook -> fix\nfix -> ok\nok -> closed "Yes"\nok -> read "Again" return\n';
  for (const style of Object.keys(STYLES)) { const { scene } = draw(text, { style }), box = scene.marks.flatMap(m => m.t === 'box' && m.role === 'decision' ? [m.box] : [])[0], label = scene.marks.flatMap(m => m.t === 'text' && /^again$/i.test(m.text) ? [m.at] : [])[0]; assert.ok(box.y - label.y < 60, `${style}: ${box.y - label.y}`); }
});
test('no number of a chart disappears silently: it is in the drawing or in a warning', () => {
  // The other charts show a value as a position on an axis, or have too many values for numbers.
  const types = ['bar', 'dumbbell', 'waterfall', 'box-plot', 'polar', 'radar', 'treemap', 'marimekko', 'stacked-bar', 'streamgraph', 'heatmap', 'sankey', 'slopegraph', 'funnel', 'unit-grid', 'driver-tree', 'value-stream', 'tornado', 'recipe', 'combo', 'cost-curve', 'range', 'maturity', 'survey', 'pareto'], read = (t: string) => new Set((t.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(\.\d+)?/g) ?? []).map(Number));
  // With `share`, a stacked bar shows percentages and totals.
  for (const d of [...examples, ...cases].filter(d => types.includes(d.type) && !/^share$/m.test(d.text))) for (const style of ['editorial', 'signal']) { const { svg, warnings } = draw(d.text, { style }), seen = read([...svg.matchAll(/<text[^>]*>([^<]*)/g)].map(q => q[1]).join(' '));
    const lost = d.text.split('\n').slice(1).flatMap(l => /^\s*(#|about|scale)/.test(l) ? [] : [...l.replace(/"[^"]*"/g, '').matchAll(/(?<![\w.])\d+(\.\d+)?(?!\w)/g)].map(q => Number(q[0])).filter(v => v && !seen.has(v)));
    if (lost.length) assert.ok(warnings.some(w => /too small for a number/.test(w.msg)), `${d.name}, ${style}: ${lost.join(', ')}`); }
});
test('only a station that writes has a line to the centre', () => {
  const { scene } = draw(cases.find(c => c.name === 'loop-three')!.text), arcs = scene.marks.flatMap(m => m.t === 'line' && m.arc ? [m] : []), rule = scene.marks.flatMap(m => m.t === 'line' && m.role === 'rule' ? [m.points[0].y] : [])[0], hub = scene.marks.flatMap(m => m.t === 'box' && m.role === 'hub' ? [m.box] : [])[0];
  assert.equal(scene.marks.filter(m => m.t === 'line' && m.spoke).length, 1); assert.ok(hub.y + hub.h / 2 + arcs[0].arc!.ry < rule);
});
test('the reason of a focus starts on a new line, also in PowerPoint', () => {
  const r = draw('tree "T"\nabout "T."\nnode "A"\n  node "B" "books all money" focal "The only part"\n  node "C"\n'), box = r.scene.marks.flatMap(m => m.t === 'box' && m.name?.[0] === 'B' ? [m] : [])[0];
  assert.deepEqual(box.sub, ['books all money', 'The only part']); assert.deepEqual(box.parts, [1]);
  assert.deepEqual(draw(examples.find(e => e.name === 'org-chart')!.text).scene.marks.flatMap(m => m.t === 'box' && m.name?.[0] === 'Front desk' ? [m.sub] : [])[0], ['#support \u00b7 All new cases', 'Each case starts here']);
});
test('a driver tree calculates sums, products, percentages and parts that go away', () => {
  const { model } = check(examples.find(e => e.name === 'driver-tree')!.text), at = (name: string) => model.items.find(x => x.args[0] === name)!;
  assert.equal(driverValue(at('Orders'), 'now'), 1500); assert.equal(driverValue(at('Revenue'), 'before'), 90000);
  const { model: profit } = check(cases.find(c => c.name === 'driver-tree-profit')!.text); assert.equal(driverValue(profit.items.find(x => x.args[0] === 'Profit')!, 'now'), 1740 - 1585);
});
test('the critical path of a trace has each moment one time, and no operation that nobody waits for', () => {
  for (const text of [examples.find(e => e.name === 'trace')!.text, cases.find(c => c.name === 'trace-async')!.text, ...randomDiagrams(61, 20, [NEWER[6]])]) {
    const { model } = check(text), root = model.items.find(x => x.kind === 'span')!, path = critical(root), parts = [...path.values()].flat().sort((a, b) => a[0] - b[0]);
    assert.equal(parts[0][0], root.props.from); assert.equal(parts.at(-1)![1], root.props.to); parts.slice(1).forEach((p, i) => assert.equal(p[0], parts[i][1])); for (const [x, p] of path) if (x.flags.has('async')) assert.equal(p.length, 0);
  }
  const { model } = check(examples.find(e => e.name === 'trace')!.text), path = critical(model.items.find(x => x.kind === 'span')!); assert.ok(![...path].some(([x, p]) => x.args[0] === 'Get stock' && p.length));
});
test('a decision table finds each case with no rule, also at the edge of a range', () => {
  const table = (...rules: string[]) => check(['decision-table "T"', 'about "T."', 'range "Age"', 'input "Member" "Yes" "No"', 'output "Price"', ...rules].join('\n') + '\n').errors.map(e => e.msg).join();
  assert.equal(table('rule "< 18" "-" gives "1"', 'rule ">= 18" "Yes" gives "2"', 'rule ">= 18" "No" gives "3"'), '');
  assert.match(table('rule "< 18" "-" gives "1"', 'rule "> 18" "-" gives "2"'), /no rule for .*18/); assert.match(table('rule "<= 18" "-" gives "1"', 'rule ">= 18" "No" gives "2"', 'otherwise "3"'), /both true for .*18/);
  assert.match(table('rule "0 to 18" "-" gives "1"', 'rule ">= 18" "-" gives "2"'), /no rule/); assert.equal(table('rule "18" "Yes" gives "1"', 'rule "18" "No" gives "2"', 'otherwise "3"'), '');
});
test('a recipe has the shortest time, and the rows of a step are together', () => {
  const { svg } = draw(examples.find(e => e.name === 'recipe')!.text); assert.match(svg, />1 h 34 min</); assert.match(svg, />1 h 44 min</);
  // Each step is as high as the parts that go into it, so no boxes overlap.
  for (const text of [...cases.filter(c => c.type === 'recipe').map(c => c.text), ...randomDiagrams(62, 20, [NEWER[12]])]) { const box = draw(text).scene.marks.flatMap(m => m.t === 'box' ? [m.box] : []); box.forEach((a, i) => box.slice(0, i).forEach(b => assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h))); }
});
test('the lines of a transit map only go to the right', () => {
  for (const text of [...[...examples, ...cases].filter(c => c.type === 'transit-map').map(c => c.text), ...randomDiagrams(63, 12, [NEWER[10]])]) for (const m of draw(text).scene.marks) if (m.t === 'area' && m.role === 'layer') { const x = m.path.flatMap(([, ...v]) => v.length ? [v[0]] : []), half = x.slice(0, x.length / 2); half.slice(1).forEach((v, i) => assert.ok(v >= half[i] - 8, `${v} after ${half[i]}`)); }
});
test('a calendar shows all numbers or none', () => {
  const week = (n: number) => `calendar "C"\nabout "C."\nunit "visits"\nweek 2027-01-04 1 2 3 4 5 6 ${n}\nweek 2027-01-11 1 0 2\n`, small = draw(week(7)), large = draw(week(1234567));
  assert.match(small.svg, />7</); assert.equal(small.warnings.length, 0); assert.doesNotMatch(large.svg, />6</); assert.match(large.warnings[0].msg, /only the colours/); assert.match(large.svg, /1,234,591 visits/);
});

test('growth is for each year if the names are years, and in total if they are not', () => {
  const style = STYLES.editorial; assert.equal(growthText(style, 100, 121, '2024', '2026'), '+10% a year'); assert.equal(growthText(style, 100, 121, 'Mar', 'Sep'), '+21%'); assert.equal(growthText(style, 100, 90, '2025', '2026'), '\u221210%'); assert.equal(growthText(style, 88, 97, '2020', '2026', '% of orders'), '+9 percentage points');
});
test('the types for plans and decisions calculate their answers', () => {
  const items = (name: string, kind: string) => { const { model } = check(examples.find(e => e.name === name)!.text), all = (l: Item[]): Item[] => l.flatMap(x => [x, ...all(x.children)]); return all(model.items).filter(x => x.kind === kind); };
  assert.equal(reaches(76, [84, 93, 103], 100), 2); assert.equal(reaches(76, [80], 100), -1); assert.equal(reaches(90, [80, 60], 60), 1);
  assert.equal(reached(items('scorecard', 'measure')[0]), true); assert.equal(reached(items('scorecard', 'measure')[1]), false);
  assert.equal(answer(items('issue-tree', 'issue')[0]), 'yes');
  const options = choose(items('cost-curve', 'option'), 60); assert.deepEqual(options.map(o => o.used), [12, 9, 6, 18, 15, 0, 0]);
  const p = largest(check(examples.find(e => e.name === 'pareto')!.text).model); assert.equal(p.few, 4); assert.equal(p.total, 580); assert.equal(p.bars.at(-1)!.kind, 'other');
  assert.equal(balance([28, 34, 18, 14, 6]).net, -42);
});

test('a long graph turns, so that it fits in a README', () => {
  const names = Array.from({ length: 9 }, (_, i) => `box n${i} "Step number ${i}"`), arrows = names.slice(1).map((_, i) => `n${i} -> n${i + 1} "NEXT"`), r = compile(['graph "Long"', 'about "A long chain."', ...names, ...arrows].join('\n'));
  assert.ok(r.ok, JSON.stringify(r.errors)); assert.ok(r.scene.width <= 880, `${r.scene.width} px`);
});
