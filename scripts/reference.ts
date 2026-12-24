// Writes the reference from grammar.ts, so the two cannot be different.
import fs from 'node:fs';
import { TYPES } from '../src/language/grammar.ts';
import { usage } from '../src/language/check.ts';
const o: string[] = `# Language reference

This file is made from \`src/language/grammar.ts\`.

## Rules

- The first line is the diagram type and the title: \`architecture "Payments"\`.
- The second line is \`about "One sentence that describes the diagram."\`. It is necessary in all types.
- Write one statement on each line. All texts have double quotes. Use \`\\"\` for a quote in a text.
- An id has no quotes. It has letters, digits, \`_\` and \`-\`, and starts with a letter. Each id is unique in the file.
- A line in a block has an indent of 2 spaces more than the block. Do not use tabs. Nothing closes a block.
- There is one arrow: \`a -> b\`. It points where the data or the work goes: a queue points to its reader. Arrows have no indent, except in \`alt\`, \`else\`, \`opt\` and \`loop\` blocks.
- \`async\` marks an event. \`return\` marks an arrow that goes back. \`focal\` marks the most important item. Say why it is important in \`about\`.
- A loop of arrows must have \`return\` on the arrow that goes back.
- \`#\` starts a comment.
- There are no colours, fonts or page positions. A separate style sets them.

In the forms below, \`[ ]\` means optional and \`a|b\` means one of these words. Do not write the brackets. \`branch-id\` means the id of a branch. Values with a name, such as \`at 10 10\`, and words such as \`focal\` can be in any order at the end of the line.

Types with **hints** can also have \`main a -> b -> c\` (put these in one straight line) and \`rank a b c\` (put these at the same distance from the start).

\`\`\`
architecture "Payments"
about "A web client pays through one service."

input web "Web client"
zone "Core"
  service pay "Payments" "java:8080" focal
  store db "Ledger DB"

web -> pay "HTTPS"
pay -> db "WRITE"
main web -> pay -> db
\`\`\`
`.split('\n');
let fam = '';
for (const [name, t] of Object.entries(TYPES)) {
  if (t.family !== fam) o.push(`## ${fam = t.family}`, '');
  o.push(`### ${name}`, '', t.use, '', '```'); o.push(`${name} "Title"`);
  const seen = new Set<string>(); const walk = (parent: string, d: number) => { for (const s of t.stmts) if (s.in!.includes(parent)) { const w = s.p.split(' ')[0]; o.push('  '.repeat(d) + usage(s.p)); if (!seen.has(w)) { seen.add(w); walk(w, d + 1); } } }; walk('', 0);
  if (t.link !== undefined) o.push(usage(t.link, true)); o.push('```', '');
  const L = (t.limits ?? []).filter(l => l.max !== 1 || l.min !== 1).map(l => `${l.noun ?? l.of[0]}: ${l.min && l.max ? (l.min === l.max ? l.max : `${l.min} to ${l.max}`) : l.max ? `up to ${l.max}` : `${l.min} or more`}`);
  if (t.links) L.push(`arrows: up to ${t.links}`); if (t.label && t.link?.includes('text')) L.push(`arrow label: ${t.label} characters`); if (t.focal !== 0) L.push(`focal: up to ${t.focal ?? 2}`);
  const need = (t.limits ?? []).filter(l => l.min).map(l => l.of.map(k => '`' + k + '`').join(' or ')); if (need.length) o.push(`Necessary: ${need.join(', ')}.`, '');
  if (t.note) o.push(t.note, '');
  o.push(`Limits: ${L.join('; ') || 'none'}.${t.hints ? ' This type has **hints**.' : ''}`, '');
  const ex = fs.readdirSync(new URL('../examples/', import.meta.url)).filter(f => fs.readFileSync(new URL('../examples/' + f, import.meta.url), 'utf8').startsWith(name + ' '));
  o.push(`Examples: ${ex.map(f => `[${f}](../examples/${f})`).join(', ')}`, '');
}
console.log(o.join('\n'));
