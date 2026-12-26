// The help pages. Each page is short and names the next one, so a reader gets only what the task needs.
// The language pages come from grammar.ts. docs/REFERENCE.md uses the same parts.
import { iconGroups } from './icons.ts';
import { near, usage } from './language/check.ts';
import { soft, TYPES, type Type } from './language/grammar.ts';
import { DRAWN, STYLES } from './index.ts';
import { FOREIGN } from './foreign.ts';
import { READS } from './mermaid.ts';
import { TASTE } from './taste.ts';
import { EXAMPLES } from './package.ts';
import { BOX_ROLES, LINE_ROLES, TEXT_ROLES } from './scene.ts';
import { PALETTE } from './style.ts';

// ---------------------------------------------------------------- parts of the language, also for docs/REFERENCE.md
export const RULES = `- The first line is the diagram type and the title: \`architecture "Payments"\`.
- The second line is \`about "One sentence that describes the diagram."\`. It is necessary in all types. The drawing does not show it: it is a hidden description for a screen reader. The title of the first line shows on an HTML page. In an SVG it is hidden too, so that you can write your own title above the drawing.
- Write one statement on each line. All texts have double quotes. Use \`\\"\` for a quote in a text.
- An id has no quotes. It has letters, digits, \`_\` and \`-\`, and starts with a letter. Each id is unique in the file.
- A line in a block has an indent of 2 spaces more than the block. Do not use tabs. Nothing closes a block.
- There is one arrow: \`a -> b\`. It points where the data or the work goes: \`queue -> worker "jobs"\`. If its text is an action, it starts at the item that acts: \`worker -> queue "reads jobs"\`. Arrows have no indent, except in \`alt\`, \`else\`, \`opt\` and \`loop\` blocks. Arrow labels are short, but complete: 1 to 4 words, such as "sends the invoice".
- \`async\` (a dotted line) marks an event or a job: the sender does not wait. \`return\` (a dashed line) marks an arrow that goes back, such as an answer or a retry. \`focal\` (the accent colour) marks the most important item. If you know why, write the reason after it, in 40 characters or fewer: \`focal "Decides the date"\`. The reader sees this text. Write a fact that the drawing does not show, such as a cause, a number or a risk. If you have no such fact, write only \`focal\`: do not invent a reason, and do not repeat what an arrow or a name shows.
- A loop of arrows must have \`return\` on the arrow that goes back.
- If the facts have a source, add \`source "Annual report 2026"\`. It is optional in all types, and the drawing shows it at the bottom.
- \`#\` starts a comment.
- There are no colours, fonts or page positions. A separate style sets them.`;
export const NOTATION = 'In the forms below, `[ ]` means optional and `a|b` means one of these words. Do not write the brackets. `branch-id` means the id of a branch. Values with a name, such as `at 10 10`, and words such as `focal` can be in any order at the end of the line.';
export const HINTS = 'can also have `main a -> b -> c` (put these in one straight line, which turns only if it is too long for a page) and `rank a b c` (put these at the same distance from the start).';
export const SAMPLE = `architecture "Payments"
about "A web client pays through one service."

input web "Web client"
zone "Core"
  service pay "Payments" "java:8080" focal
  store db "Ledger DB"

web -> pay "HTTPS"
pay -> db "WRITE"
main web -> pay -> db`;

/** The lines that a type can have. Lines that are different only in the first word become one line: `input|store id "text"`.
 *  A line that is necessary stays alone, because `x|y` looks like a choice. */
export function forms(name: string): string[] {
  const t = TYPES[name], out = [`${name} "Title"`], seen = new Set<string>(), word = (p: string) => p.split(' ')[0];
  const isAlone = (w: string) => t.stmts.some(s => s.in!.includes(w)) || (t.limits ?? []).some(l => l.min && l.of.length === 1 && l.of[0] === w);
  const walk = (parent: string, depth: number) => {
    let last: { words: string; rest: string } | null = null;
    for (const s of t.stmts) if (s.in!.includes(parent)) {
      const w = word(s.p), rest = usage(s.p).slice(w.length);
      if (last && !isAlone(w) && last.rest === rest) { last.words += '|' + w; out[out.length - 1] = '  '.repeat(depth) + last.words + rest; continue; }
      out.push('  '.repeat(depth) + w + rest); last = isAlone(w) ? null : { words: w, rest };
      if (!seen.has(w)) { seen.add(w); walk(w, depth + 1); }
    }
  };
  walk('', 0); if (t.link !== undefined) out.push(usage(t.link, true)); return out;
}
export function necessary(name: string): string {
  const need = (TYPES[name].limits ?? []).filter(l => l.min).map(l => `${l.min === l.max ? l.min : `at least ${l.min}`} ${l.of.length > 1 ? 'of ' : ''}${l.of.map(k => '`' + k + '`').join(', ')}`);
  return need.length ? `Necessary: ${need.join('; ')}.` : '';
}
const NO_ARROW: Record<string, string> = { architecture: ', but a `managed` or an `endpoint` item can be without one', deployment: ', but an `artifact` can be without one' };
export function limits(name: string): string {
  const t = TYPES[name], more = (x: { good?: number; max?: number }) => x.good !== undefined && x.good !== x.max ? ` (more than ${x.good} gives a warning)` : '';
  const out = (t.limits ?? []).filter(l => l.max !== 1 || l.min !== 1).map(l => `${l.noun ?? l.of[0]}: ${l.min && l.max ? (l.min === l.max ? l.max : `${l.min} to ${l.max}`) : l.max ? `up to ${l.max}` : `${l.min} or more`}${more(l)}`);
  if (t.columns) out.splice(1, 0, `names in \`columns\`: ${t.columns[0] === t.columns[1] ? t.columns[0] : t.columns.join(' to ')}`);
  const each = new Map<string, string[]>(); for (const [k, l] of Object.entries(t.each ?? {})) { const [parent, kind] = k.split(' '), x = soft(l); each.set(parent, [...each.get(parent) ?? [], `${x.max === 1 ? '1' : `up to ${x.max}`} \`${kind}\`${more(x)}`]); }
  for (const text of new Set([...each.values()].map(l => l.join(', ')))) out.push(`in one ${[...each].filter(([, l]) => l.join(', ') === text).map(([k]) => `\`${k}\``).join(' or ')}: ${text}`);
  if (t.depth) out.push(`levels: up to ${t.depth}`); if (t.children) out.push(`items below one item: up to ${t.children}`);
  if (t.links) { const x = soft(t.links); out.push(`arrows: up to ${x.max}${more(x)}`); } if (t.label && t.link?.includes('text')) { const x = soft(t.label); out.push(`arrow label: ${x.max} characters${more(x)}`); } if (t.focal !== 0) out.push(`focal: up to ${t.focal ?? 2}`);
  return `Limits: ${out.join('; ') || 'none'}.${t.columns && t.stmts.some(s => /nums/.test(s.p)) && !['forecast', 'scorecard', 'combo'].includes(name) ? ` Each line has one number for each name in \`columns\`, in the same order.` : ''}${t.link !== undefined && name !== 'it-state' ? ` Each item with an id has an arrow${NO_ARROW[name] ?? ''}.` : ''}${t.rules ? ` ${t.rules}` : ''}`;
}
/** One line about icons, for a type that can have them. */
export const icons = (name: string) => TYPES[name].stmts.some(s => s.p.includes('icon:')) ? 'An icon is optional, such as `icon database`. Use icons for all nodes of a diagram, or for none. `saydraw help icons` shows the names.' : '';
const typeOf = (text: string) => text.slice(0, text.indexOf(' '));
/** The names of the examples of a type. The example with the name of the type is first. */
export const examplesOf = (type: string) => Object.keys(EXAMPLES).filter(n => typeOf(EXAMPLES[n]) === type).sort((a, b) => +(b === type) - +(a === type));

// ---------------------------------------------------------------- pages
export const MAIN = `saydraw: makes a diagram from a short text file. The text says what the diagram means, and the program draws it.
${DRAWN.length === Object.keys(TYPES).length ? '' : `
This version draws ${DRAWN.length} of the ${Object.keys(TYPES).length} types. It only checks the other types. saydraw help types shows which.
`}
To make a diagram:
  1. saydraw help types         choose a diagram type
  2. saydraw help <type>        see its lines, its limits and an example. saydraw help language has the rules for all types
  3. Write the text in a file, such as orders.dd. Use only facts that you know: the program cannot find an invented one.
  4. saydraw orders.dd          writes orders.svg, or gives a line number and a correction for each error
     A warning does not stop the drawing. Follow it if you can do so without a loss of facts.
  5. Look at the drawing. A correct text can still make a drawing that is not clear.

Commands:
  saydraw <file> ...            draws the diagrams of .dd files, Markdown files and folders
  saydraw check <file> ...      finds errors, and writes no file
  saydraw import <file>         makes the text of a diagram from Mermaid, PlantUML, Graphviz or D2
  saydraw example <name>        shows an example to start from. With no name, shows all names
  saydraw styles [name]         shows the styles, or one style as JSON. A name can also be a taste
  saydraw help [page]           shows a page of help

Options to draw:
  -o, --out <file>          .svg, .html (a page that also shows the title), .pptx (PowerPoint shapes
                            that a person can edit) or .png (needs one more package: see
                            saydraw help output). - writes SVG to the terminal
  -f, --format <name>       svg, html, pptx or png, if you do not give an output file
  -s, --style <name>        a style name, a taste such as "#005f73 round dark" (saydraw help styles),
                            or a JSON file with a style
  -w, --watch               draws again each time that a file changes
      --embed-fonts         puts the fonts in the SVG or HTML, so that it looks the same everywhere
      --no-legend           leaves out the legend
      --no-web-fonts        uses only the fonts on the computer of the reader

Other options:
      --json                gives the result as JSON, for saydraw <file> and saydraw check
  -v, --version
  -h, --help

Use - as the file name to read from the terminal input.
Exit codes: 0 correct, 1 errors in a diagram, 2 wrong use, 3 a correct text that this version cannot draw,
4 a fault in the program, not in the text.

Pages of help: types, <type>, language, icons, styles, output, import, markdown, check, json, all
`;

const rows = (list: [string, string][], pad = '  ') => { const w = Math.max(...list.map(([a]) => a.length)) + 2; return list.map(([a, b]) => pad + a.padEnd(w) + b).join('\n'); };
const uses = (names: string[]) => names.map((n): [string, string] => [n, TYPES[n].use]);

function types(): string {
  const rest = Object.keys(TYPES).filter(n => !DRAWN.includes(n));
  const list = (names: string[]) => [...new Set(names.map(n => TYPES[n].family))].map(f => `  ${f}\n${rows(uses(names.filter(n => TYPES[n].family === f)), '    ')}`).join('\n');
  return `Types that this version draws:
${list(Object.keys(TYPES).filter(n => DRAWN.includes(n)))}
${rest.length ? `
Types that this version only checks. It finds their errors, but it cannot draw them:
${list(rest)}
` : ''}
Next: saydraw help <type>
`;
}

const DETAIL = (t: Type) => t.stmts.some(s => /text text\?/.test(s.p)) ? 'The second text is optional: a detail, in smaller letters below the first one.' : '';
function type(name: string): string {
  const t = TYPES[name], [first, ...others] = examplesOf(name);
  return [
    `${name}: ${t.use}${DRAWN.includes(name) ? '' : '\nThis version checks this type, but it cannot draw it. If no type that it draws fits, tell the person.'}`,
    `Lines:\n${forms(name).map((l, i) => '  ' + l + (i ? '' : '\n  about "One sentence that describes the diagram."')).join('\n')}`,
    '`[ ]` means optional, and `a|b` means one of these words. Do not write the brackets.\nPut texts in double quotes. Indent with 2 spaces for each level. Nothing closes a block.',
    DETAIL(t), t.hints ? `This type ${HINTS}` : '', necessary(name), limits(name), t.note ?? '', icons(name),
    first ? `Example (saydraw example ${first}):\n\n${EXAMPLES[first].trimEnd()}` : '',
    others.length ? `More examples: ${others.map(n => `saydraw example ${n}`).join(', ')}` : '',
    'Rules for all types: saydraw help language',
  ].filter(Boolean).join('\n\n') + '\n';
}

const language = () => `Rules for all types:

${RULES}

${NOTATION.replace('In the forms below', 'In the help for a type')}

Some types ${HINTS} The help for a type tells you if it has them.

Example:

${SAMPLE}

Next: saydraw help types, or saydraw help <type>
`;

export const styleList = () => rows(Object.values(STYLES).map((s): [string, string] => [s.name, s.description]), '');
/** The words of a taste. docs/STYLES.md uses the same table. */
const taste = () => `To make your own style, write your taste: a colour and some words. saydraw makes the full style from it:

  saydraw orders.dd --style "#005f73 round"
  saydraw orders.dd --style "#e4572e solid dark rounded"
  saydraw orders.dd --style "nordic #7b2cbf"

The first colour is for the most important things. All of these are optional, in any order:
${rows([['#7b2cbf #1b4965', 'the main colour, and a second colour'], ['paper #fffaf0', 'the colour of the paper. "ink #1b2a41" is the colour of the text'], ['font "Avenir Next"', 'a different font, if it is on the computer of each reader'], [Object.keys(STYLES).slice(0, 3).join(', ') + ', ...', 'the built-in style to start from'], ...Object.values(TASTE).map((w): [string, string] => [Object.keys(w).join(', '), Object.values(w).join('; ')])])}

If a colour is too weak for a text, saydraw makes it darker or lighter for that text and tells you.
`;
const styles = () => `A style controls the look. The text of the diagram does not name it. Select it when you draw:

  saydraw orders.dd --style blueprint
  saydraw orders.dd --style our-brand.json

${rows(Object.values(STYLES).map((s): [string, string] => [s.name, s.description]))}

${taste()}
For more control, write a JSON file. "taste" or "extends" gives the style that you start from. Write only the parts that change:

  {
    "extends": "signal",
    "name": "our-brand",
    "palette": { "accent": "#005f73" },
    "fonts": { "title": "Georgia, serif" },
    "boxes": { "store": { "shape": "cylinder" } }
  }

A colour is a palette name ("ink"), a palette name with an opacity ("ink@0.05"), a hex value with 6 digits, or "none".
A palette colour must be a hex value.
PowerPoint cannot load web fonts, so "officeFonts" gives one font name for "title", "sans" and "mono".
A box shape is rect, pill, cylinder or cut. A background is plain, grid or dots.
Palette: ${PALETTE.join(', ')}
Boxes: ${BOX_ROLES.join(', ')}
Lines: ${LINE_ROLES.join(', ')}
Texts: ${TEXT_ROLES.join(', ')}

saydraw finds unknown names, wrong colours and text that is too weak to read. A part with an unknown name or value that
changes nothing gives a warning.

The drawing also has words from saydraw, such as "Most important" in the legend. "words" changes them, for example to Danish:

  { "extends": "signal", "words": { "Legend": "Forklaring", "Most important": "Vigtigst" } }

saydraw styles words shows all of them. docs/danish.json in the package has the Danish words.

Next: saydraw styles editorial (shows all parts of a style as JSON)
`;

const markdown = `saydraw README.md draws the diagrams in a Markdown file, and puts each drawing below its text.

The text of a diagram is in a comment, if the reader must see only the drawing:

  <!-- saydraw
  sequence "Login"
  about "A user signs in."
  ...
  -->

It is in a fence, if the reader must see the text too:

  \`\`\`saydraw
  sequence "Login"
  ...
  \`\`\`

Run saydraw README.md again after a change. It writes the SVG again, and the image keeps its place and its name.
- The drawing is an SVG file with the fonts in it, in the same folder. -o drawings puts the files in a folder.
- --format png makes pictures. It needs one more package: see saydraw help output.
- Blocks with the word ddc, the first name of this program, work too.
- You can write <img src="..." width="600"> in place of the image line. saydraw keeps your line.
- saydraw check README.md finds errors. The line numbers are those of the Markdown file.
- saydraw . draws all .dd files and Markdown files in this folder and its folders.
`;

const output = `saydraw orders.dd writes orders.svg in the same folder. A drawing with the same name is replaced.

  -o orders.html            the end of the name gives the format: .svg, .html, .pptx or .png
  -o drawings               a folder, for one file or for more files
  -f pptx                   the format, if you do not name the file
  -o -                      writes SVG to the terminal

saydraw - reads the terminal input and writes SVG to the terminal. With -f it writes a file in this folder, such as
diagram.pptx for -f pptx. To give the file a different name, use -o orders.pptx.

PNG needs the package @resvg/resvg-js, because npm does not install it with saydraw. Install it in the same way as saydraw:

  npm install -g @resvg/resvg-js      if saydraw is installed with -g
  npm install @resvg/resvg-js         in a project
  npx -p saydraw -p @resvg/resvg-js saydraw orders.dd -f png      with npx

SVG, HTML and PowerPoint do not need it.

If there is no space for a text, saydraw gives a warning when it draws. saydraw check does not draw, so it does not find this.
`;

const foreign = `saydraw reads four other languages. The name of the file, or the word at the start of a Markdown block, tells which one:

${FOREIGN.map(f => `  ${f.name.padEnd(9)} ${f.files.map(e => '.' + e).join(' ')}`).join('\n')}

Mermaid: ${READS.join(', ')}.
PlantUML: sequence, class, entity, state, activity, component, deployment and use case diagrams, mindmaps, WBS and C4.
Graphviz: graph and digraph, with clusters and records. D2: boxes, containers, sequence diagrams, tables and classes.

  saydraw orders.mmd                     draws the file as it is
  saydraw import orders.mmd              shows the same diagram as Saydraw text
  saydraw import orders.mmd -o orders.dd   writes it to a file
  saydraw import README.md -o diagrams   does this for each block of these languages in a Markdown file. diagrams is a folder

In a pipe there is no name of a file. saydraw then knows Mermaid, PlantUML (from its @start line) and Graphviz, but not D2.

Use "saydraw import" if you want to change the diagram. In the Saydraw text you can mark the most important item with "focal",
give a second text to a box, and select a type that says more, such as swimlane or deployment.
- A flowchart, a digraph or a component diagram becomes "graph", a type for any boxes and arrows. A pie becomes a bar chart.
- Colours, classes and links of the text are left out, because a style gives the look. saydraw tells you what it leaves out.
- If the .dd file is there with a different text, saydraw keeps the old text in a second file, such as orders.dd.old.
- The names, the arrows, their texts and the groups are the same.

Next: saydraw help graph, or saydraw help types
`;

const checking = `saydraw check orders.dd finds the errors in a text. It writes no file.

  saydraw check orders.dd          one file
  saydraw check README.md          the diagrams in a Markdown file
  saydraw check .                  all .dd files and Markdown files in this folder and its folders
  saydraw check orders.dd --json   the result as JSON: see saydraw help json

Each message has the file, the line, what is wrong and what to write. A warning does not stop the drawing.
saydraw orders.dd finds the same errors. It also gives a warning if there is no space for a text, because it draws.
Exit codes: 0 correct, 1 errors in a diagram, 2 wrong use.

Next: saydraw help language, or saydraw help <type>
`;

const json = `With --json, saydraw <file> and saydraw check write one JSON object to the terminal output:

  {
    "ok": false,                    true if there are no errors
    "output": null,                 the file that saydraw wrote. saydraw check does not have this field
    "problems": [
      {
        "file": "orders.dd",
        "line": 10,
        "level": "error",           or "warning". A warning does not stop the drawing
        "message": "...",           what is wrong, and a correction
        "source": "worker -> queue",  the text of that line
        "help": "saydraw help architecture"
      }
    ]
  }

For a folder, a Markdown file or more than one file, "output" is not there. "outputs" has each drawing:
  [{ "file": "README.md", "line": 5, "output": "readme-login.svg" }]
A file with an error is not drawn, but the others are.

Wrong use, such as an unknown option, gives { "ok": false, "error": "...", "help": "saydraw help" }.
A fault in the program also has "fault": true. Then the text is not the cause. "help" is the address for a report.
Exit codes: 0 correct, 1 errors in a diagram, 2 wrong use, 3 a correct text that this version cannot draw,
4 a fault in the program, not in the text.
saydraw check gives 0 and a warning for such a text.

--json needs an output file if you read from the terminal input: saydraw - --json -o orders.svg
`;

const list = () => `An icon goes on the line of a node, as one word without quotes:

  store db "Orders" "PostgreSQL 16" icon postgres

${Object.entries(iconGroups()).map(([group, names]) => `${group}: ${names.join(', ')}`).join('\n')}

Use icons for all nodes of a diagram, or for none. If there is no logo for a product, use a general icon, such as database, server or api.
The help for a type shows \`[icon name]\` on the lines that can have an icon. A style sets the colour and the size.

Next: saydraw help types
`;

const all = () => [language(), types(), ...Object.keys(TYPES).map(type), list(), styles(), output, foreign, markdown, checking, json].map(p => p.trimEnd()).join(`\n\n${'='.repeat(60)}\n\n`) + '\n';

const PAGES: Record<string, () => string> = { types, language, icons: list, styles, output: () => output, import: () => foreign, markdown: () => markdown, check: () => checking, json: () => json, all };
const ALIAS: Record<string, string> = { mermaid: 'import', mmd: 'import', plantuml: 'import', puml: 'import', graphviz: 'import', dot: 'import', d2: 'import', taste: 'styles', md: 'markdown', readme: 'markdown', png: 'output', svg: 'output', html: 'output', pptx: 'output', powerpoint: 'output', words: 'styles', fonts: 'styles', icon: 'icons', type: 'types', style: 'styles', syntax: 'language', rules: 'language', errors: 'check', example: 'types', examples: 'types' };
/** A page of help, or null if there is no such page. */
export function page(name?: string): string | null {
  if (!name || name === 'help') return MAIN;
  if (Object.hasOwn(TYPES, name)) return type(name);
  const n = Object.hasOwn(ALIAS, name) ? ALIAS[name] : name; return Object.hasOwn(PAGES, n) ? PAGES[n]() : null;
}
export const suggest = (word: string, list: string[]) => near(word, list);
export const pageNames = () => [...Object.keys(PAGES), ...Object.keys(TYPES)];
