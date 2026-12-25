// The program must never stop because of a text. Set DDC_CHANGES to try more texts, for example DDC_CHANGES=10000 node --test test/changes.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, compile, STYLES } from '../src/index.ts';
import { changed } from './changes.ts';

const count = Number(process.env.DDC_CHANGES ?? 1200), styles = Object.keys(STYLES);

test(`${count} changed texts give a drawing, or an error with a line number`, () => {
  let drawings = 0;
  changed(20261225, count).forEach(({ name, text }, i) => {
    try {
      const r = compile(text, { style: styles[i % styles.length] });
      if (!r.ok) { for (const e of r.errors) assert.ok(e.line > 0 && e.msg, JSON.stringify(e)); return; }
      drawings++; assert.doesNotMatch(r.svg, /NaN|undefined|Infinity/); if (i % 4 === 0) r.pptx();
    } catch (e) { assert.fail(`a change of ${name}: ${(e as Error).stack}\n\n${text}`); }
  });
  assert.ok(drawings > count / 5, `only ${drawings} of the texts were correct`);
});

// Each of these correct-looking texts stopped version 0.2.0.
const start = 'about "B."\n', network = `architecture "A"\n${start}network one "One"\n  service a "A"\nnetwork two "Two"\n  service b "B"\na -> b\n`, stages = `process "A"\n${start}stage s "S"\nstage t "T"\nlane "L"\n  task a "A" at s\n  task b "B" at t\na -> b\n`;
const office = `procedure-chart "A"\n${start}office o "O"\ndocument d "D"\ndocument e "E"\nstep "One" by "Clerk"\n  create d at o\nstep "Two" by "Clerk"\n`;
for (const [what, text, want] of [
  ['an arrow between networks', network + 'one -> two', /Add "peering"/], ['an arrow to a network', network + 'a -> two', /"two" is a network\. An arrow connects nodes/], ['peering of a node', network + 'a -> two peering', /"a" is not a network/],
  ['peering with an inner network', network.replace('  service b', '  network in "In"\n    service b') + 'two -> in peering', /in the other/], ['a rank with a network', network + 'rank a one', /"one" is a network\. "rank" needs/],
  ['an arrow between stages', stages + 's -> t', /"s" is a stage\. An arrow connects tasks/], ['a copy to a document that does not exist', office + '  copy d to e', /"e" does not exist yet/], ['a copy to itself', office + '  copy d to d', /cannot be copied to itself/],
  ['an empty name', network.replace('"A"\n  ', '""\n  ').replace('service a "A"', 'service a ""'), /the text is empty/], ['a tile that is too small to see', `treemap "A"\n${start}unit "u"\npart "a" 90000000\npart "b" 5\npart "c" 5`, /too small to see/],
] as [string, string, RegExp][]) test(`${what} is an error`, () => { const { errors } = check(text); assert.ok(errors.some(e => want.test(e.msg) && e.line > 0), JSON.stringify(errors)); });

test('two networks can have a peering line', () => { const r = compile(network + 'one -> two "PEERING" peering'); assert.ok(r.ok, JSON.stringify(r.errors)); assert.match(r.svg, /data-peering="one-two"/); });

// The largest drawing that the limits permit took 17 seconds in version 0.2.0. The limit here is large, because a computer can be busy.
test('the largest diagrams are drawn quickly', () => {
  const nodes = [0, 1, 2, 3].flatMap(z => [`zone "Zone ${z}"`, ...[0, 1, 2, 3].map(i => `  service n${z * 4 + i} "Service ${z * 4 + i}" "one line"`)]), links = Array.from({ length: 24 }, (_, i) => i < 15 ? `n${i >> 1} -> n${i + 1} "CALL ${i}"` : `n${i - 15} -> n${i - 15 + 4 + i % 3} "READ ${i}"`);
  const text = ['architecture "Large"', 'about "The largest one."', ...nodes, ...new Map(links.map(l => [l.split(' "')[0], l])).values()].join('\n'), t = performance.now(), r = compile(text); assert.ok(r.ok, JSON.stringify(r.errors));
  const took = (performance.now() - t) / 1000; assert.ok(took < 5, `${took} seconds`);
});
