import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { byFence, byFile, byText } from '../src/foreign.ts';
import { check, compile, fromD2, fromGraphviz, fromPlantuml } from '../src/index.ts';
import { examplesOf } from '../src/help.ts';
import { TYPES } from '../src/language/grammar.ts';
import { EXAMPLES } from '../src/package.ts';

type Read = ReturnType<typeof fromPlantuml>;
/** The type, the items and the arrows of the result, in short form. The text must be correct, and saydraw must draw it. */
function parts(r: Read) {
  assert.ok(r.ok, JSON.stringify(r)); const c = compile(r.text); assert.ok(c.ok, `${JSON.stringify(c.errors)}\n${r.text}`); const { model } = check(r.text), name = (id: string) => model.items.find(x => x.id === id)?.args[0] ?? id;
  return { type: model.type, title: model.title, items: model.items.map(x => `${x.kind} ${String(x.args[0]).replace(/\n/g, ' / ')}`), links: model.links.map(l => `${name(l.from)} > ${name(l.to)}${l.args[0] ? ': ' + l.args[0] : ''}`), notes: r.notes.map(n => `${n.line} ${n.msg}`) };
}
const fails = (r: Read, line: number, msg: RegExp) => { assert.equal(r.ok, false); if (!r.ok) { assert.equal(r.errors[0].line, line); assert.match(r.errors[0].msg, msg); } };

test('Graphviz: chains, blocks of names, clusters, records and defaults', () => {
  const p = parts(fromGraphviz('digraph G {\n  // a comment\n  label="Order flow"; node [shape=box]\n  subgraph cluster_0 { label="Shop"; web -> {api; "old api"} [label=calls] }\n  api -> db -> log; db [shape=cylinder, label="Orders\\nPostgreSQL"];\n  api:out -> web [style=dashed]\n}'));
  assert.equal(p.type, 'graph'); assert.equal(p.title, 'Order flow');
  assert.deepEqual(p.items, ['group Shop', 'box web', 'box api', 'box old api', 'store Orders', 'box log']);
  assert.deepEqual(p.links, ['web > api: calls', 'web > old api: calls', 'api > Orders', 'Orders > log', 'api > web']);
  assert.deepEqual(parts(fromGraphviz('strict graph { a -- b -- c; d }')).items, ['box a', 'box b', 'box c', 'box d']);
});

test('Graphviz: a hidden box and its arrows are out, and a note says it', () => {
  const p = parts(fromGraphviz('digraph { a -> b; x [style=invis]; b -> x; b -> c [style=invis]; c }')); assert.deepEqual(p.links, ['a > b']); assert.deepEqual(p.items, ['box a', 'box b', 'box c']); assert.match(p.notes.join('\n'), /invisible/);
  fails(fromGraphviz('digraph {\n  a -> \n'), 2, /./); fails(fromGraphviz('digraph {\n  a -> "b\n}'), 2, /no end/);
});

test('D2: boxes in boxes, chains, tables, classes and a sequence', () => {
  const p = parts(fromD2('direction: right\nshop: Web shop {\n  api -> db: writes\n  db: Orders {shape: cylinder}\n}\nuser: {shape: person}\nuser -> shop.api -> mail\n# a comment\nmail <- user: opens'));
  assert.equal(p.type, 'graph'); assert.deepEqual(p.links, ['api > Orders: writes', 'user > api', 'api > mail', 'user > mail: opens']); assert.ok(p.items.includes('group Web shop') && p.items.includes('store Orders'));
  for (const form of ['sql_table', 'sql-table']) { const t = parts(fromD2(`users: {\n  shape: ${form}\n  id: int {constraint: primary_key}\n}\nposts: {\n  shape: ${form}\n  author: int {constraint: foreign-key}\n}\nposts.author -> users.id`)); assert.equal(t.type, 'er'); assert.equal(t.links.length, 1); }
  assert.equal(parts(fromD2('shape: sequence_diagram\nalice -> bob: hello\nbob -> alice: hi')).type, 'sequence');
  // A name in quotes with a point is one box, and not a box in a box.
  assert.deepEqual(parts(fromD2('"api.v1" -> api.v1')).items, ['box api.v1', 'group api', 'box v1']);
  fails(fromD2('a -> b\nc: {'), 2, /./);
});

test('PlantUML: a sequence with blocks, notes and answers', () => {
  const p = parts(fromPlantuml('@startuml\ntitle Log in\nactor "The user" as U\nparticipant Web\ndatabase DB\nU -> Web ++ : opens\nalt correct\n  Web -> DB : finds\n  DB --> Web : user\nelse not correct\n  Web -> Web : waits\nend\nnote over Web : 3 times\nreturn page\n@enduml'));
  assert.equal(p.type, 'sequence'); assert.equal(p.title, 'Log in'); assert.deepEqual(p.links, ['The user > Web: opens', 'Web > DB: finds', 'DB > Web: user', 'Web > Web: waits', 'Web > The user: page']);
});

test('PlantUML: classes, entities, states, activities, parts and mindmaps', () => {
  const c = parts(fromPlantuml('@startuml\nObject <|-- ArrayList\nObject : equals()\nArrayList : Object[] data\nclass Item {\n  +name: String\n  +save()\n}\nArrayList o-- Item\nnote "Text" as N1\nN1 .. Item\n@enduml'));
  assert.equal(c.type, 'uml-class'); assert.deepEqual(c.items, ['class Object', 'method equals()', 'class ArrayList', 'field Object[] data', 'class Item', 'field + name: String', 'method + save()']); assert.deepEqual(c.links.map(l => l.split(':')[0]), ['ArrayList > Object', 'ArrayList > Item']);
  assert.equal(parts(fromPlantuml('entity User {\n  *id : int\n  --\n  name : text\n}\nentity Post {\n  *id : int\n}\nUser ||--o{ Post')).type, 'er');
  const s = parts(fromPlantuml('[*] --> Draft\nDraft --> Sent : send\nSent --> [*]')); assert.equal(s.type, 'state'); assert.ok(s.links.includes('Draft > Sent: send'));
  const a = parts(fromPlantuml('start\n:Read order;\nif (In stock?) then (yes)\n  :Pack;\nelse (no)\n  :Buy;\nendif\nstop')); assert.equal(a.type, 'graph'); assert.ok(a.items.includes('decision In stock?')); assert.ok(a.links.includes('In stock? > Pack: yes'));
  const d = parts(fromPlantuml('package Shop {\n  [Web] --> [API] : calls\n}\ndatabase Orders\nAPI --> Orders')); assert.deepEqual(d.items, ['group Shop', 'box Web', 'box API', 'store Orders']); assert.deepEqual(d.links, ['Web > API: calls', 'API > Orders']);
  assert.equal(parts(fromPlantuml('left to right direction\nactor Guest\nrectangle Restaurant {\n  usecase "Order food" as A\n  usecase "Pay" as B\n}\nGuest --> A\nGuest --> B')).type, 'use-case');
  assert.equal(parts(fromPlantuml('@startmindmap\n* Root\n** One\n*** Deep\n** Two\n@endmindmap')).type, 'mindmap');
  const w = parts(fromPlantuml('!include C4_Container.puml\nPerson(u, "User")\nSystem_Boundary(b, "Shop") {\n  Container(w, "Web", "React", "Shows, and sells")\n}\nRel(u, w, "Uses", "HTTPS")')); assert.equal(w.type, 'graph'); assert.equal(w.links.length, 1);
});

test('PlantUML: an error has the line of the text, and says what to do', () => {
  fails(fromPlantuml('@startgantt\n[A] lasts 3 days\n@endgantt'), 1, /saydraw help types/); fails(fromPlantuml('@startuml\nA -> B\nwhat is this\n@enduml'), 3, /cannot read/); fails(fromPlantuml('@startuml\n@enduml'), 1, /empty/);
});

test('the name, the block or the text tells the language, and a Saydraw text is never one of them', () => {
  assert.equal(byFile('a/b.PUML')?.name, 'PlantUML'); assert.equal(byFile('x.gv')?.name, 'Graphviz'); assert.equal(byFile('x.d2')?.name, 'D2'); assert.equal(byFile('x.dd'), undefined); assert.equal(byFile('dot'), undefined);
  assert.equal(byFence('PlantUML')?.name, 'PlantUML'); assert.equal(byFence('saydraw'), undefined);
  assert.equal(byText("' a comment\n@startuml\nA -> B\n@enduml")?.name, 'PlantUML'); assert.equal(byText('/* x */ digraph "G" {a}')?.name, 'Graphviz'); assert.equal(byText('graph TD\r\n  A{x}')?.name, 'Mermaid');
  for (const type of Object.keys(TYPES)) for (const e of examplesOf(type)) assert.equal(byText(EXAMPLES[e]), undefined, e);
});

test('the command draws and imports the files of the other languages', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw-')), run = (...args: string[]) => execFileSync(process.execPath, [path.resolve(import.meta.dirname, '../src/cli.ts'), ...args], { cwd: dir, encoding: 'utf8' });
  fs.writeFileSync(path.join(dir, 'a.dot'), 'digraph { a -> b }'); assert.match(run('a.dot'), /a\.svg/); assert.match(run('import', 'a.dot'), /^graph "A"/);
  fs.writeFileSync(path.join(dir, 'x.md'), '```js\n```\n\n```plantuml\nA -> B : hi\n```\n\n```d2\na -> b\n```\n'); assert.deepEqual(run('import', 'x.md', '-o', 'out').trim().split('\n').map(f => path.basename(f)), ['x-1.dd', 'x-2.dd']);
  fs.rmSync(dir, { recursive: true });
});

test('a node with many arrows gets one line with branches', () => {
  const names = Array.from({ length: 12 }, (_, i) => `leaf${i}`), r = compile(`graph "Hub"\nabout "One hub."\n\nbox hub "Hub"\n${names.map(n => `box ${n} "${n}"`).join('\n')}\n\n${names.map(n => `hub -> ${n}`).join('\n')}\n`); assert.ok(r.ok);
  const lines = r.scene.marks.flatMap(m => m.t === 'line' ? [m] : []); assert.equal(lines.length, 12); assert.equal(lines.reduce((s, l) => s + (l.hops?.length ?? 0), 0), 0);
  assert.ok(new Set(lines.map(l => `${l.points[0].x} ${l.points[0].y}`)).size < 12);
});
