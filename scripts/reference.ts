// Writes the reference. Its parts come from grammar.ts and the help pages, so they cannot be different.
import { examplesOf, forms, HINTS, icons, limits, necessary, NOTATION, RULES, SAMPLE } from '../src/help.ts';
import { TYPES } from '../src/language/grammar.ts';

const o: string[] = ['# Language reference', '', 'This file is made from `src/language/grammar.ts`. The command shows the same information in small parts: start with `ddc help`.', '',
  '## Rules', '', RULES, '', NOTATION, '', `Types with **hints** ${HINTS}`, '', '```', SAMPLE, '```', ''];
let family = '';
for (const [name, t] of Object.entries(TYPES)) {
  if (t.family !== family) o.push(`## ${family = t.family}`, '');
  o.push(`### ${name}`, '', t.use, '', '```', ...forms(name), '```', '');
  if (necessary(name)) o.push(necessary(name), '');
  if (t.note) o.push(t.note, '');
  if (icons(name)) o.push(icons(name), '');
  o.push(limits(name) + (t.hints ? ' This type has **hints**.' : ''), '');
  o.push(`Examples: ${examplesOf(name).map(n => `[${n}.dd](../examples/${n}.dd)`).join(', ')}`, '');
}
console.log(o.join('\n'));
