import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { embedFonts } from '../src/fonts.ts';
import { compile } from '../src/index.ts';
import { findBlocks, putImages } from '../src/markdown.ts';

const root = path.join(import.meta.dirname, '..'), one = 'tree "A"\nnode a "A"', put = (text: string, file = 'x.svg', about = 'About [it]') => putImages(text, findBlocks(text).blocks.map(block => ({ block, file, about })));

test('finds a fence and a comment, with the line numbers of the file', () => {
  const { blocks, errors } = findBlocks(`# T\n\n\`\`\`saydraw\n${one}\n\`\`\`\n\n<!-- saydraw\n${one}\n-->\n`); assert.deepEqual(errors, []); assert.deepEqual(blocks.map(b => [b.line, b.end]), [[3, 6], [8, 11]]);
  assert.equal(blocks[0].source.split('\n')[3], 'tree "A"'); assert.equal(blocks[1].source.split('\n')[8], 'tree "A"');
});
test('a block with the first name of the program, ddc, works in the same way', () => {
  for (const t of [`\`\`\`saydraw\n${one}\n\`\`\`\n`, `~~~ saydraw title\n${one}\n~~~\n`, `<!-- saydraw\n${one}\n-->\n`, '```saydraw\nx', '<!-- saydraw\nx']) { const old = t.replace('saydraw', 'ddc'); assert.deepEqual(findBlocks(old), findBlocks(t)); if (!findBlocks(t).errors.length) { assert.equal(findBlocks(old).blocks.length, 1); assert.equal(put(old), put(t).replace('saydraw', 'ddc')); } }
});
test('leaves other blocks alone', () => {
  for (const t of ['```js\nddc\n```', '````markdown\n```saydraw\nx\n```\n````', '~~~\n```saydraw\nx\n```\n~~~', '<!--\n```saydraw\nx\n```\n-->', '<!-- saydraw is a tool -->', '`saydraw`', '```ddcx\n```', '```saydrawing\n```']) assert.deepEqual(findBlocks(t), { blocks: [], errors: [] }, t);
});
test('a block without an end is an error', () => {
  assert.match(findBlocks('```saydraw\nx').errors[0].msg, /no end/); assert.match(findBlocks('<!-- saydraw\nx').errors[0].msg, /no end/);
  assert.deepEqual(findBlocks('<!-- saydraw\na --> b\n-->').errors.map(e => e.line), [2]);
});
test('puts the image below the block, and a second time changes nothing', () => {
  const text = `<!-- saydraw\n${one}\n-->\nNext\n`, out = put(text); assert.equal(out, `<!-- saydraw\n${one}\n-->\n\n![About \\[it\\]](x.svg)\n\nNext\n`); assert.equal(put(out), out);
  assert.equal(findBlocks(out).blocks[0].image!.file, 'x.svg'); assert.equal(put(out, 'x.svg', 'New'), out.replace('About \\[it\\]', 'New'));
});
test('keeps the spaces of a list, the line ends of the file, and an <img> of the author', () => {
  assert.equal(put('- a\n\n  ```saydraw\n  tree "A"\n  ```\n'), '- a\n\n  ```saydraw\n  tree "A"\n  ```\n\n  ![About \\[it\\]](x.svg)\n'); assert.equal(findBlocks('- a\n\n  ```saydraw\n  tree "A"\n    b\n  ```\n').blocks[0].source, '\n\n\ntree "A"\n  b\n');
  assert.equal(put('```saydraw\r\nx\r\n```\r\n'), '```saydraw\r\nx\r\n```\r\n\r\n![About \\[it\\]](x.svg)\r\n');
  const img = '```saydraw\nx\n```\n<img src="x.svg" width="400">\n'; assert.equal(put(img), img);
});
test('does not use an image from the web', () => { for (const src of ['https://a.b/c.svg', '/c.svg']) assert.equal(findBlocks(`\`\`\`saydraw\nx\n\`\`\`\n![a](${src})\n`).blocks[0].image, undefined); });

test('the drawing in the README is current, and the other diagrams in the README are correct', () => {
  const text = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/\r\n/g, '\n'), [block] = findBlocks(text).blocks, r = compile(block.source); assert.ok(r.ok); assert.equal(fs.readFileSync(path.join(root, block.image!.file), 'utf8').replace(/\r\n/g, '\n'), embedFonts(r.svg).text, 'run: node src/cli.ts README.md');
  const [inner] = findBlocks(text.match(/```markdown\n([^]*?)```/)![1]).blocks; assert.deepEqual(compile(inner.source).errors, []);
});
