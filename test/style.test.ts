import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkStyle, resolveStyle, STYLES } from '../src/index.ts';
import { upper } from '../src/style.ts';

for (const [name, style] of Object.entries(STYLES)) test(`the style "${name}" is correct`, () => { assert.equal(style.name, name); assert.deepEqual(checkStyle(style), []); });

test('a style can start from a different style', () => {
  const s = resolveStyle({ extends: 'signal', palette: { accent: '#005f73' } });
  assert.equal(s.palette.accent, '#005f73'); assert.equal(s.palette.ink, STYLES.signal.palette.ink); assert.notEqual(STYLES.signal.palette.accent, '#005f73');
});
test('an unknown style gives the list of styles', () => assert.throws(() => resolveStyle('nice'), /editorial.*blueprint/s));
test('weak text is an error', () => assert.notDeepEqual(checkStyle(resolveStyle({ palette: { ink: '#eeeeee', muted: '#eeeeee' } })), []));
test('a wrong colour is an error', () => assert.match(checkStyle(resolveStyle({ palette: { ink: 'black' } })).join(), /6 digits/));
test('a wrong role is an error', () => assert.match(checkStyle(resolveStyle({ boxes: { servise: { fill: 'none' } } } as never)).join(), /servise is not known/));

test('capitals keep the form of a unit', () => {
  assert.equal(upper('Energy, kWh per m²'), 'ENERGY, kWh PER m²'); assert.equal(upper('p95 latency, ms'), 'P95 LATENCY, ms'); assert.equal(upper('km/h'), 'km/h'); assert.equal(upper('Mm, my IDs'), 'MM, MY IDS');
});
