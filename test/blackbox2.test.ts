// The faults that a second test from the outside found, in version 1.3.2.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { check, compile, fromD2, fromGraphviz, fromMermaid, fromPlantuml, resolveStyle, STYLES } from '../src/index.ts';
import type { Imported } from '../src/mermaid.ts';
import { EXAMPLES } from '../src/package.ts';
import { unshift, type Mark } from '../src/scene.ts';
import { checkStyle, textLength } from '../src/style.ts';

const root = path.join(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw-')), at = (f: string) => path.join(dir, f), put = (f: string, text: string) => { fs.writeFileSync(at(f), text); return f; };
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const saydraw = (...args: string[]) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'src/cli.ts'), ...args], { cwd: dir, encoding: 'utf8' });
const draw = (text: string, style = 'editorial') => { const r = compile(text, { style }); assert.ok(r.ok, JSON.stringify(r.errors)); return r; };
const errors = (text: string) => check(text).errors.map(e => `${e.line}: ${e.msg}`);
/** An import that is correct and that gives a text without errors. */
const imported = (r: Imported) => { assert.ok(r.ok, JSON.stringify(r)); assert.deepEqual(errors(r.text), [], r.text); return { text: r.text, notes: r.notes.map(n => n.msg).join('\n') }; };
const uml = (body: string) => imported(fromPlantuml(`@startuml\n${body}\n@enduml`)), mermaid = (text: string) => imported(fromMermaid(text));
const flat = (marks: Mark[]): Exclude<Mark, { t: 'group' }>[] => marks.map(unshift).flatMap(m => m.t === 'group' ? flat(m.marks) : [m]);
/** The pairs of texts that are on top of each other. */
function touching(text: string, name: string): string[] {
  const style = STYLES[name], all = flat(draw(text, name).scene.marks).flatMap(m => { if (m.t !== 'text') return []; const w = textLength(style, m.role, m.text), h = style.text[m.role].size * 0.75, a = m.anchor ?? 'start'; return [{ text: m.text, x: m.at.x - (a === 'start' ? 0 : a === 'end' ? w : w / 2), y: m.at.y - h, w, h }]; });
  return all.flatMap((p, i) => all.slice(0, i).filter(q => Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 1 && Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > 1).map(q => `${name}: ${q.text} | ${p.text}`));
}

test('a description of a PlantUML state is below its name', () => {
  assert.match(uml('[*] --> Idle\nIdle : waits here\nIdle : and listens\nIdle --> Run : go').text, /state Idle "Idle" "waits here, and listens" initial/);
  assert.match(uml('[*] --> Idle\nstate "Very idle" as Idle\nIdle : waits here\nIdle --> Run').text, /state Idle "Very idle" "waits here"/);
  assert.match(uml('state "Night work" as N {\n[*] --> A\nA --> B\n}\nN : from 22').text, /group N "Night work from 22"/);
  assert.match(mermaid('stateDiagram-v2\n[*] --> Idle\nIdle : waits here\nIdle --> Run').text, /state Idle "waits here"/);
});
test('the half circle of a PlantUML interface is not a part of a name', () => {
  for (const sign of ['--(', '-(', '..(', '--(0', '-(0-', '--0', '-0)-']) { const { text, notes } = uml(`[Web] ${sign} HTTP\n[API] -- HTTP`); assert.equal(text.match(/"HTTP"/g)?.length, 1, `${sign}\n${text}`); assert.doesNotMatch(text, /[()]/, sign); assert.match(text, /Web -> HTTP/); assert.match(notes, /special signs/, sign); }
  assert.match(uml('HTTP )-- [Web]\n[API] -- HTTP').text, /HTTP -> Web/); assert.match(uml('[Web] --(Use case)\n[API] --> [Web]').text, /"Use case"/);
});
test('import gives a note for each fact that it leaves out', () => {
  const cases: [Imported, RegExp[]][] = [
    [fromMermaid('erDiagram\nUSER {\nint id PK\nstring mail UK "login name"\n}\nUSER ||..o{ POST : writes'), [/types of the columns/, /unique/, /comments/, /dashed/]],
    [fromMermaid('sequenceDiagram\ncreate participant A\nA->>B: x\nlink A: Home @ https://example.com\ndestroy B\nB-->>A: y'), [/starts or ends/, /links and the details/]],
    [fromMermaid('sequenceDiagram\ncritical Connect\nA->>B: open\noption Timeout\nA->>A: log\nend\nbreak it fails\nB->>A: error\nend'), [/"critical"/, /"break"/]],
    [fromMermaid('stateDiagram-v2\nstate f <<fork>>\n[*] --> f\nf --> A\nf --> B\nstate C {\nX --> Y\n--\nP --> Q\n}\nclassDef red fill:#f00\nclass A red'), [/bar of a fork/, /same time/, /colours/]],
    [fromMermaid('classDiagram\nclass A\nA --> B\nclick A href "https://example.com"\nstyle A fill:#fff'), [/links/, /colours/]],
    [fromMermaid('flowchart TD\nA[fa:fa-user Person] --> B'), [/icons/]],
    [fromMermaid('quadrantChart\nA: [0.1, 0.2] radius: 12\nB: [0.5, 0.6]'), [/sizes of the points/]],
    [fromMermaid('gitGraph\ncommit id: "a"\nbranch x\ncommit id: "b" type: REVERSE\ncheckout main\ncherry-pick id: "b"\ncommit'), [/REVERSE/, /cherry-pick/]],
    [fromPlantuml('@startuml\nclass A {\n{static} count : int\n{abstract} run()\n-- secret --\nx : int\n}\ninterface B <<remote>>\nA --> B\nA::x --> B\n@enduml'), [/\{static\} and \{abstract\}/, /names of the parts/, /types in << >>/, /member of a class/]],
    [fromPlantuml('@startuml\nentity A {\n* id : int <<PK>>\n--\n* name : text <<UNIQUE>>\n}\n@enduml'), [/types of the columns/, /marks in << >>/, /must have a value/]],
    [fromPlantuml('@startuml\nparticipant A <<service>> #red\ncreate B\nA -> B : x\n@enduml'), [/types in << >>/, /colours/, /starts or ends/]],
    [fromPlantuml('@startuml\ncomponent A <<service>>\n[B] <<store>> as b\nA --> b\nrectangle "<$cloud> X" as x\nx --> b\n@enduml'), [/types in << >>/, /icons/]],
    [fromPlantuml('@startuml\nstate f <<fork>>\nstate h <<history>>\n[*] --> f\nf --> h\n@enduml'), [/bar of a fork/, /types in << >>/]],
    [fromD2('a: {\nshape: sql_table\nid: int {constraint: primary_key}\nmail: text {constraint: unique}\n}'), [/types of the columns/, /unique/]],
    [fromGraphviz('digraph { a [tooltip="t" xlabel="x"]; a -> b [color=red URL="https://example.com"] }'), [/tooltips/, /xlabel/, /colours/, /links/]],
  ];
  for (const [r, want] of cases) { const { notes, text } = imported(r); for (const w of want) assert.match(notes, w, text); }
  // No note says something that is not true.
  assert.equal(uml('entity A {\nid\n}\nentity B\nA ||--o{ B').notes, ''); assert.equal(uml('participant A\nparticipant B\ngroup My group\nA -> B : hi\nend').notes, 'the frame of a group is not in the result.');
});
test('D2 keeps the keys of a table in a list, and beside a class', () => {
  assert.match(imported(fromD2('u: {\nshape: sql_table\nid: int {constraint: [primary_key; unique]}\n}')).text, /field "id" key/);
  assert.match(imported(fromD2('u: {\nshape: sql_table\nid: int {constraint: primary_key}\n}\nc: {\nshape: class\nrun(): void\n}\nu -> c')).text, /id: int \(PK\)/);
});
test('parallel work after a decision does not look like a choice', () => {
  const { text, notes } = uml('start\nif (ok?) then (yes)\nfork\n:A;\nfork again\n:B;\nend fork\nelse (no)\n:C;\nendif\nstop'); assert.equal(text.match(/"yes"/g)?.length, 1); assert.match(text, /box (\w+) "In parallel"/); assert.match(notes, /bar of a fork/);
  assert.doesNotMatch(uml('start\n:x;\nfork\n:A;\nfork again\n:B;\nend fork\nstop').text, /In parallel/);
});
test('a small source gives a correct text', () => { mermaid('gitGraph\ncommit\ncommit'); mermaid('erDiagram\nA {\nint id PK\n}'); });

test('long words below bars do not touch', () => {
  const words = ['Medarbejdertilfredshed', 'Infrastrukturudvikling', 'Kundeserviceafdelingen', 'Informationssikkerhed', 'Dokumentationspligten', 'Vedligeholdelsesplan', 'Produktionsplanlægning', 'Kvalitetsstyringssystem', 'Omkostningsreduktioner', 'Arbejdsmiljøforbedring'];
  for (const n of [8, 10]) for (const style of Object.keys(STYLES)) for (const text of [`bar "T"\nabout "x"\nunit "u"\n${words.slice(0, n).map((w, i) => `bar "${w}" ${i + 3}`).join('\n')}`, `stacked-bar "T"\nabout "x"\nunit "u"\ncolumns "A" "B"\n${words.slice(0, n).map((w, i) => `bar "${w}" ${i + 3} 4`).join('\n')}`, `waterfall "T"\nabout "x"\nunit "u"\ntotal "Start" 20\n${words.slice(0, n - 2).map(w => `change "${w}" +4`).join('\n')}\ntotal "End" ${20 + 4 * (n - 2)}`]) assert.deepEqual(touching(text, style), []);
});
test('a long word in place of each name does not cover a different text, in all types', () => {
  const words = ['Medarbejdertilfredshed', 'Infrastrukturudvikling', 'Kundeserviceafdelingen', 'Informationssikkerhed', 'Dokumentationspligten', 'Vedligeholdelsesplan', 'Produktionsplanlægning', 'Kvalitetsstyringssystem']; let tried = 0;
  for (const text of Object.values(EXAMPLES)) { const body = text.split('\n').slice(2).join('\n'), names = [...new Set([...body.matchAll(/"([\p{L} &.'-]{3,})"/gu)].map(m => m[1]))], long = names.reduce((t, s, i) => t.split(`"${s}"`).join(`"${words[i % 8]}${i > 7 ? String.fromCharCode(97 + (i >> 3) % 26) : ''}"`), text); if (check(long).errors.length) continue; tried++; assert.deepEqual(touching(long, 'editorial'), []); }
  assert.ok(tried > 80, String(tried));
});
test('a loop stays small if a station at the side writes to the centre', () => {
  for (const n of [3, 4, 5, 6, 7, 8]) for (let k = -1; k < n; k++) { const { scene } = draw(`loop "T"\nabout "x"\nhub "H"\n${Array.from({ length: n }, (_, i) => `station "S${i}"${k < 0 || k === i ? ' writes "NOTES"' : ''}`).join('\n')}`); assert.ok(scene.width < 720 && scene.height < 620, `${n} stations, ${k}: ${scene.width} x ${scene.height}`); }
});
test('a treemap in percent shows each number one time', () => {
  const text = 'treemap "T"\nabout "a"\nunit "%"\npart "A" 50\npart "B" 35\npart "C" 15\n'; assert.doesNotMatch(draw(text).svg, /·/); assert.match(draw(text.replace('"%"', '"kr"')).svg, /50 kr · 50%/);
});

test('an error names the correction that works', () => {
  const bar = (v: string) => errors(`bar "T"\nabout "x"\nunit "u"\nbar "A" ${v}\nbar "B" 3`)[0];
  assert.match(bar('50%'), /"50%" is not a number here\. Write 50 /); assert.match(bar('.5'), /Write 0\.5\./); assert.match(bar('01/02/2027'), /such as 2027-01-15/); assert.match(bar('1,250'), /Write 1250\./);
  const graph = (line: string) => errors(`graph "T"\nabout "x"\nbox a "A"\nbox b "B"\na -> b\n${line}`)[0];
  assert.match(graph('b <- a'), /Write "->", and turn the two names: a -> b/); for (const sign of ['--', '→', '—>']) assert.match(graph(`a ${sign} b`), /is not an arrow in this language\. Write "->"\./, sign);
  assert.ok(graph('box c "C:\\temp"').endsWith('Write: "C:\\\\temp"')); assert.ok(graph('box c "a\\d+"').endsWith('Write: "a\\\\d+"')); assert.deepEqual(errors('graph "T"\nabout "x"\nbox a "C:\\\\temp"\nbox b "B"\na -> b'), []); assert.match(graph('box c "C'), /no closing quote/);
});
test('one mistake gives one message', () => {
  assert.equal(errors('graph "T"\nabout "x"\ngroup g "A"\n    box a "a"\nbox b "b"\na -> b').length, 1); assert.equal(errors('graph "T"\nabout "x"\ngroup g "A"\n   box a "a"\nbox b "b"\na -> b').length, 1);
  assert.match(errors('graph "T"\nabout "x"\ngroup g "A"\nbox a "a"\nbox b "b"\na -> b').join(), /block is empty/);
  const weak = checkStyle(resolveStyle({ extends: 'editorial', palette: { muted: '#dddddd' } })); assert.equal(weak.length, 1, weak.join('\n')); assert.match(weak[0], /and \d+ more are too weak with the colour #dddddd/);
});
test('a warning about a text is on the line of that text', () => {
  const long = EXAMPLES.bump.replace(/^columns "[^"]*"/m, 'columns "The first quarter of the year for the northern region of the country"'), w = draw(long).warnings.find(q => /cuts it/.test(q.msg))!; assert.equal(w.line, long.split('\n').findIndex(l => l.startsWith('columns')) + 1);
});

test('import keeps a text that a person changed', () => {
  put('a.mmd', 'graph TD\nA-->B\n'); assert.equal(saydraw('import', 'a.mmd', '-o', 'a.dd').status, 0); assert.doesNotMatch(saydraw('import', 'a.mmd', '-o', 'a.dd').stderr, /old text/); assert.ok(!fs.existsSync(at('a.dd.old')));
  for (const [text, copy] of [['my work', 'a.dd.old'], ['more work', 'a.dd.old2']]) { put('a.dd', text); const r = saydraw('import', 'a.mmd', '-o', 'a.dd'); assert.equal(r.status, 0); assert.ok(r.stderr.includes(`The old text is now in ${copy}.`), r.stderr); assert.equal(fs.readFileSync(at(copy), 'utf8'), text); assert.match(fs.readFileSync(at('a.dd'), 'utf8'), /^graph/); }
  put('b.dd', EXAMPLES.graph); assert.match(saydraw('import', 'b.dd').stderr, /is Saydraw text already/); put('c.mmd', 'pie\n"a": 1'); assert.match(saydraw('import', 'c.mmd').stderr, /The new text has errors/);
});
test('the command names the other languages in a Markdown file', () => {
  const block = (word: string, text: string) => `\`\`\`${word}\n${text}\n\`\`\`\n\n`, other = block('mermaid', 'graph TD\nA-->B') + block('mermaid', 'graph TD\nA-->B') + block('d2', 'a -> b'); put('x.md', other); put('y.md', other + block('saydraw', EXAMPLES.graph));
  assert.match(saydraw('x.md').stderr, /has 2 Mermaid diagrams and 1 D2 diagram, but/); const r = saydraw('y.md'); assert.equal(r.status, 0); assert.match(r.stderr, /note: 2 Mermaid diagrams and 1 D2 diagram are not drawn/);
});
test('wrong use gets the correct command', () => {
  put('ok.dd', EXAMPLES.graph); const says = (...args: string[]) => { const r = saydraw(...args); assert.equal(r.status, 2, args.join(' ')); return r.stderr; };
  assert.match(says('ok.dd', 'check'), /Write: saydraw check ok\.dd/); assert.match(says('ok.dd', '-s', 'nordc'), /Did you mean "nordic"/); assert.match(says('styles', 'nope'), /The styles are: editorial/); assert.match(says('ok.dd', '-f'), /--format needs a value/); assert.match(says('ok.dd', '--json=3'), /--json has no value/);
  assert.match(saydraw('check', '--help').stdout, /^saydraw check orders\.dd finds/); assert.match(saydraw('help', 'high-level').stdout, /`bar` is one wide item above all phases/);
});
