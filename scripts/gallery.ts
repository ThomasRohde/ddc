// Draws each example in each style, and writes docs/gallery. The tests compare the drawings with these files.
import fs from 'node:fs';
import path from 'node:path';
import { compile, STYLES } from '../src/index.ts';
import { examples } from './drawable.ts';

const out = path.join(import.meta.dirname, '../docs/gallery'), page = ['# Gallery', '', 'Each drawing comes from a file in [`examples`](../../examples). `npm run gallery` makes this page.'];
fs.rmSync(out, { recursive: true, force: true });
for (const style of Object.keys(STYLES)) fs.mkdirSync(path.join(out, style), { recursive: true });
for (const d of examples) {
  page.push('', `## ${d.name}`, '', `Source: [\`${d.name}.dd\`](../../examples/${d.name}.dd)`);
  for (const style of Object.keys(STYLES)) {
    const r = compile(d.text, { style, slug: d.name }); if (!r.ok) throw new Error(`${d.name}: ${r.errors[0].msg}`);
    fs.writeFileSync(path.join(out, style, `${d.name}.svg`), r.svg);
    page.push('', `**${style}**`, '', `![${d.name} in the ${style} style](${style}/${d.name}.svg)`);
  }
}
fs.writeFileSync(path.join(out, 'README.md'), page.join('\n') + '\n');
