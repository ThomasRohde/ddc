import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, compile, fromMermaid } from '../src/index.ts';

const read = (text: string) => { const r = fromMermaid(text, 'Test'); assert.ok(r.ok, JSON.stringify(r)); const c = check(r.text); assert.deepEqual(c.errors, [], r.text); assert.ok(compile(r.text).ok); return { ...c.model, notes: r.notes.map(n => n.msg), text: r.text }; };
const arrows = (m: ReturnType<typeof read>) => m.links.map(l => `${l.from}>${l.to}${l.args[0] ? `:${l.args[0]}` : ''}${[...l.flags].map(f => ` ${f}`).join('')}`);

test('reads a flowchart with chains, groups, shapes and all kinds of arrows', () => {
  const m = read(`---\ntitle: Orders\n---\nflowchart LR\n  %% a comment\n  a["Web shop"] --> b(Orders) & c[(Stock)]\n  b -->|asks| d{In stock?}\n  d -. no .-> a\n  d == yes ==> e\n  b --- c\n  c <--> e([End])\n  subgraph g1 [Money and "more"]\n    direction TB\n    f --> h[/Invoice/]\n    subgraph inner\n      i\n    end\n  end\n  e --> g1\n  style a fill:#f00\n  a --> a`);
  assert.equal(m.type, 'graph'); assert.equal(m.title, 'Orders');
  assert.deepEqual(arrows(m), ['a>b', 'a>c', 'b>d:asks', 'd>a:no weak', 'd>e:yes strong', 'b>c line', 'c>e both', 'f>h', 'e>g1', 'a>a']);
  assert.deepEqual(m.items.filter(x => x.kind === 'group').map(x => [x.args[0], x.children.map(c => c.id)]), [['Money and "more"', ['f', 'h', 'inner']], ['inner', ['i']]]);
  assert.equal(m.items.find(x => x.id === 'c')!.kind, 'store'); assert.equal(m.items.find(x => x.id === 'd')!.kind, 'decision');
  assert.match(m.notes.join(), /colours/i);
});

test('reads a sequence diagram with notes and blocks in blocks', () => {
  const m = read(`sequenceDiagram\n  autonumber\n  actor U as User\n  participant A as Shop API\n  U->>+A: POST /pay\n  Note over U,A: a note\n  loop each minute\n    alt paid\n      A-->>U: 200\n    else refused\n      A-->>U: 402\n    end\n  end\n  par one\n    A->>B: log\n  and two\n    A-)B: event\n  end\n  A-->>-U: done`);
  assert.equal(m.type, 'sequence'); assert.deepEqual(m.links.map(l => l.args[0]), ['POST /pay', '200', '402', 'log', 'event', 'done']);
  assert.deepEqual(m.items.map(x => x.kind), ['input', 'service', 'service', 'note', 'loop', 'alt', 'else', 'par', 'and']);
});

test('reads states, classes and entities', () => {
  assert.equal(read('stateDiagram-v2\n  [*] --> Idle\n  Idle --> Busy : start\n  Busy --> [*]').type, 'state');
  const c = read('classDiagram\n  class Animal {\n    +String name\n    +eat() void\n  }\n  Animal <|-- Dog\n  Dog "1" --> "*" Bone : buries'); assert.equal(c.type, 'uml-class'); assert.equal(c.links.length, 2);
  const e = read('erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER {\n    int id PK\n    string note\n  }'); assert.equal(e.type, 'er'); assert.equal(e.links.length, 1);
});

test('an error has the line of the Mermaid text', () => {
  const bad = fromMermaid('flowchart LR\n  a --> b\n  a -> c'); assert.ok(!bad.ok); assert.equal(bad.errors[0].line, 3);
  const other = fromMermaid('journey\n  title x'); assert.ok(!other.ok); assert.match(other.errors[0].msg, /flowchart, sequenceDiagram/);
  const empty = fromMermaid('flowchart LR\n'); assert.ok(!empty.ok);
});

test('reads what the test with new diagrams found', () => {
  const kinds = (t: string) => read(t).items.map(x => `${x.kind} ${x.args[0]}`);
  assert.deepEqual(kinds('flowchart TD\n  A{one line\nand more} -- yes, long text --> B'), ['decision one line', 'box B']);
  assert.deepEqual(kinds('flowchart TD\n  a["Web"]%%{fill:#fff}\n  b@{ label: "Data" } --> a\n  b@{ shape: cyl }'), ['box Web', 'store Data']);
  assert.deepEqual(kinds('stateDiagram-v2\n  box: Sandbox Pool\n  state box {\n    a: Solver\n  }\n  [*] --> box'), ['group Sandbox Pool', 'box Solver', 'terminal Start']);
  assert.deepEqual(kinds('sequenceDiagram\n  participant A as one<br/>two\n  A-XB: lost\n  A->>B:'), ['service one', 'service B']);
  assert.deepEqual(kinds('stateDiagram-v2\n  A --> B\n  note right of B : waits\n  note left of A\n    first\n    second\n  end note'), ['box A', 'box B', 'box Note', 'box Note']);
  assert.deepEqual(kinds('flowchart TD\n  a[Layer one] ---\n  b\n  subgraph a\n    c\n  end'), ['box b', 'group Layer one', 'box c']);
  const c = read('classDiagram\n  Shape<|--Circle\n  Shape"1"*--"*"Point\n  A --> B: next\n  A --> B: before\n  class A {\n    title: string\n  }');
  assert.deepEqual(c.links.map(l => `${l.from} ${l.to} ${l.args.join(' ')}`.trim()), ['Circle Shape extends', 'Shape Point owns', 'A B knows next', 'A B knows before']); assert.equal(c.items.find(x => x.id === 'A')!.children.length, 1);
});

test('reads mindmaps, pies, plans, quadrants and git graphs', () => {
  const type = (t: string) => { const m = read(t); return `${m.type} ${m.items.length}`; };
  assert.equal(type('mindmap\n  root((Trip))\n    Food\n      Bread\n    Travel\n      Train'), 'mindmap 5');
  assert.equal(type('pie showData\n  title Fruit\n  "Apples" : 3\n  "Pears" : 7.5'), 'bar 3');
  assert.equal(type('quadrantChart\n  x-axis Low --> High\n  y-axis Small --> Large\n  A: [0.3, 0.6]\n  B: [0.4, 0.2]'), 'quadrant 4');
  assert.equal(type('gitGraph\n  commit\n  branch dev\n  commit\n  commit\n  checkout main\n  merge dev'), 'git-graph 6');
  const g = fromMermaid('gantt\n  dateFormat YYYY-MM-DD\n  section One\n  Plan :done, a, 2027-01-04, 3d\n  Build :after a, 1w\n  Ship :milestone, 2027-01-20, 0d'); assert.ok(g.ok);
  assert.match(g.text, /task "Plan" 2027-01-04 to 2027-01-06\n  task "Build" 2027-01-07 to 2027-01-13\n\nmarker "Ship" 2027-01-20/);
});
