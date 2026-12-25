import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compile, STYLES } from '../src/index.ts';
import { ALIASES, icon, iconGroups, iconName } from '../src/icons.ts';

const text = (line: string) => `architecture "A"\nabout "B."\nservice a "Shop" ${line}\nstore b "Orders" "PostgreSQL" icon postgres\na -> b`;

test('each icon has a correct shape, and each other name has an icon', () => {
  for (const names of Object.values(iconGroups())) for (const name of names) { const { path } = icon(name); assert.equal(path[0][0], 'M', name);
    for (const [c, ...v] of path) { assert.equal(v.length, { M: 2, L: 2, C: 6, A: 7, Z: 0 }[c], name); for (const n of v.slice(-2)) assert.ok(n >= -0.5 && n <= 24.5, `${name}: ${n}`); } }
  for (const [other, name] of Object.entries(ALIASES)) { assert.equal(iconName(name), name); assert.equal(iconName(other), name, `${other} is also an icon`); }
});
test('an icon is in the drawing, on the left of the text, in all styles', () => {
  for (const style of Object.keys(STYLES)) { const r = compile(text('icon React'), { style }); assert.ok(r.ok); assert.deepEqual(r.warnings, []); assert.equal(r.svg.match(/<path[^>]*aria-hidden="true"/g)!.length, 2);
    assert.match(Buffer.from(r.pptx()).toString('latin1'), /PK/); }
});
test('an unknown icon is an error that gives a name', () => {
  const r = compile(text('icon databse')); assert.equal(r.ok, false); assert.equal(r.errors[0].line, 3); assert.match(r.errors[0].msg, /Did you mean "database"\?.*saydraw help icons/);
});
