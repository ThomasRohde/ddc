import assert from 'node:assert/strict';
import { test } from 'node:test';
import { examples } from '../scripts/drawable.ts';
import { checkStyle, compile, makeStyle, resolveStyle, STYLES, TASTE } from '../src/index.ts';
import { contrast } from '../src/style.ts';

/** Random tastes: any colour, and any choices. The same seed gives the same tastes. */
function tastes(seed: number, count: number): string[] {
  const below = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; }, one = (list: string[]) => list[below(list.length)], colour = () => '#' + [0, 0, 0].map(() => below(256).toString(16).padStart(2, '0')).join('');
  return Array.from({ length: count }, () => [...below(3) ? [] : [one(Object.keys(STYLES))], colour(), ...below(3) ? [] : [colour()], ...below(5) ? [] : [`paper ${colour()}`], ...below(9) ? [] : [`ink ${colour()}`], ...Object.values(TASTE).flatMap(w => below(2) ? [one(Object.keys(w))] : [])].join(' '));
}

test('each taste makes a correct style, with clear texts', () => { for (const t of tastes(1, 1500)) assert.deepEqual(checkStyle(makeStyle(t).style), [], t); });
test('each example can be drawn in a random taste', () => { const list = tastes(2, examples.length); examples.forEach((e, i) => { const r = compile(e.text, { style: list[i] }); assert.ok(r.ok, `${e.name}: ${list[i]}`); assert.ok(r.pptx().length > 1000); }); });
test('the same taste always makes the same style', () => assert.deepEqual(makeStyle('#005f73 round dark'), makeStyle('dark,round #005F73')));
test('a taste does what it says', () => {
  const s = resolveStyle('#005f73 sharp serif thick grid roomy'); assert.equal(s.palette.accent, '#005f73'); assert.equal(s.shape.radius, 0); assert.match(s.fonts.sans, /Literata/); assert.ok(s.lines.flow.width! > 2); assert.equal(s.background, 'grid'); assert.ok(s.node.width > 140);
  assert.ok(contrast(resolveStyle('dark').palette.paper, '#000000') < 1.6); assert.equal(resolveStyle('blueprint #a3e635').background, 'grid'); assert.equal(resolveStyle('font "Avenir Next"').officeFonts.sans, 'Avenir Next');
});
test('a weak colour stays in the full boxes, and the author reads why the texts are different', () => {
  const { style, notes } = makeStyle('#ffcc00 solid'); assert.equal(style.focal.box.fill, '#ffcc00'); assert.notEqual(style.palette.accent, '#ffcc00'); assert.match(notes.join(), /#ffcc00 is not clear/);
});
test('a style file can start from a taste', () => {
  const s = resolveStyle({ taste: '#005f73 round', name: 'ours', boxes: { store: { shape: 'cylinder' } } }); assert.equal(s.name, 'ours'); assert.equal(s.boxes.store.shape, 'cylinder'); assert.equal(s.palette.accent, '#005f73');
  assert.throws(() => resolveStyle({ taste: 'round', extends: 'signal' }), /not both/);
});
test('a wrong taste says what is wrong', () => {
  assert.throws(() => makeStyle('#005f73 rond'), /"rond" is not known. Did you mean "round"\?/); assert.throws(() => makeStyle('round sharp'), /two choices for corners/); assert.throws(() => makeStyle('#12 round'), /not a colour/); assert.throws(() => makeStyle('#111111 #222222 #333333'), /more than two colours/); assert.throws(() => makeStyle(' '), /empty/);
});
