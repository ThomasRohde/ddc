import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { cases, examples } from '../scripts/drawable.ts';
import { checkStyle, compile, resolveStyle, type Scene } from '../src/index.ts';
import { TYPES } from '../src/language/grammar.ts';
import { WORDS } from '../src/words.ts';

const danish = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../docs/danish.json'), 'utf8'));
/** All texts of a drawing. The lines of one box are one text. */
const texts = (marks: Scene['marks']): string[] => marks.flatMap(m => m.t === 'group' ? texts(m.marks) : m.t === 'text' ? [m.text] : m.t === 'box' ? [m.name?.join(' ') ?? '', m.sub?.join(' ') ?? '', m.tag ?? '', m.badge ?? ''] : []);

test('a style can change each word that the program writes', () => {
  // Each word gets a sign. A text without the sign that is also not in the file is a word that the style cannot change.
  const words = Object.fromEntries(WORDS.map(w => [w, '§' + w.replace(/ (?![^{]*\})/g, ' §')])), style = resolveStyle({ extends: 'signal', words }), flat = (s: string) => s.replace(/[\s\\]/g, '').toLowerCase(), used = new Set<string>();
  for (const d of [...examples, ...cases]) { const r = compile(d.text, { style }); assert.ok(r.ok, d.name); const source = flat(d.text);
    for (const t of texts(r.scene.marks)) { for (const w of t.match(/§[^\s§]+/g) ?? []) used.add(w); if (t.includes('§')) continue;
      // The parts of a composed text, such as a name and a unit, come from the file.
      for (const part of t.split(/[\s.,:()[\]·×→–/%]+/)) if (/\p{L}{2}/u.test(part) && !source.includes(flat(part)) && !['ON', 'DELETE', 'CASCADE', 'PK', 'FK', 'NN', 'UQ', '«abstract»', '«interface»', 'ALT', 'OPT', 'LOOP'].includes(part)) assert.fail(`${d.name}: "${part}" in "${t}"`); } }
  assert.ok(used.size > 200, `${used.size}`);
});
test('the Danish file has all words, and no error', () => { assert.deepEqual(Object.keys(danish.words).sort(), [...WORDS].sort()); assert.deepEqual(checkStyle(resolveStyle(danish)), []); });
test('all types can be drawn with Danish words', () => { for (const d of examples) { const r = compile(d.text, { style: danish }); assert.ok(r.ok); } assert.ok(Object.keys(TYPES).length); });
test('a wrong word is an error with a correction', () => {
  const find = (words: object) => checkStyle(resolveStyle({ words })).join(); assert.match(find({ 'Most importent': 'x' }), /Did you mean "Most important"/); assert.match(find({ Legend: '' }), /no text/); assert.match(find({ 'Total: {amount}': 'I alt' }), /same names in braces/); assert.equal(find({ Legend: 'A < B & "C"' }), '');
});
test('compile accepts a small change of a style, and refuses a wrong one', () => {
  const text = examples[0].text, r = compile(text, { style: { extends: 'signal', palette: { accent: '#005f73' } } }); assert.ok(r.ok); assert.deepEqual(r, { ...compile(text, { style: resolveStyle({ extends: 'signal', palette: { accent: '#005f73' } }) }), pptx: r.pptx });
  assert.throws(() => compile(text, { style: { palette: { acent: '#005f73' } } as never }), /acent/); assert.throws(() => compile(text, { style: { extends: 'sgnal' } }), /not known/);
  const { words, ...old } = resolveStyle('signal'); assert.ok(compile(text, { style: old as never }).ok, 'a full style from an older version has no words');
});
