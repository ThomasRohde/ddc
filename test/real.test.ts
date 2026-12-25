import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { partsOf, readReal } from '../scripts/real.ts';
import { check, compile, fromMermaid } from '../src/index.ts';

const real = readReal(), open = real.flatMap((x, i) => x.src ? [{ ...x, src: x.src, i }] : []);

test('each real diagram has a license that permits a copy, or no text', () => {
  for (const x of open) assert.match(x.license, /^\(?(MIT|Apache-2\.0|ISC|BSD-[23]-Clause|Unlicense|0BSD|CC0-1\.0)\b/, x.name);
});

test('saydraw reads the real diagrams as the list says, with the same boxes and arrows as Mermaid', () => {
  let same = 0, all = 0;
  for (const x of open) {
    const r = fromMermaid(x.src), c = r.ok ? check(r.text) : undefined, good = !!c && !c.errors.length;
    if (x.saydraw.drawn) assert.ok(good, `${x.i} ${x.name}: ${JSON.stringify(r.ok ? c!.errors : r.errors)}`);
    if (!good || !x.parts) continue; all++; if (partsOf(c.model).join() === x.parts.join()) same++; else if (!OTHER.includes(x.i)) assert.fail(`${x.i} ${x.name}: Mermaid has ${x.parts} boxes and arrows, and saydraw has ${partsOf(c.model)}`);
  }
  assert.ok(all > 100 && same >= all - OTHER.length);
});
/** A relation that is there two times, a note in a class diagram, and two groups with nothing in them. See test/real/README.md. */
const OTHER = [249, 330, 348, 363];

test('draws a part of the real diagrams', () => {
  for (const x of open.filter(x => x.saydraw.drawn && x.i % 5 === 0)) { const r = fromMermaid(x.src); assert.ok(r.ok && compile(r.text).ok, `${x.i} ${x.name}`); }
});

test('the drawings of Mermaid are there for its measured faults', () => {
  for (const x of open) if (x.mermaid.drawn && x.mermaid.faults.length) assert.ok(fs.existsSync(`test/real/mermaid/${x.i}.svg`));
});
