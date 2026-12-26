// The faults that a test of version 1.3.0 from the outside found.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { textLength, unusedParts } from '../src/style.ts';
import { check, compile, fromMermaid, fromPlantuml, resolveStyle, STYLES } from '../src/index.ts';
import type { Mark } from '../src/scene.ts';
import { EXAMPLES } from '../src/package.ts';

const root = path.join(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw-')), at = (f: string) => path.join(dir, f), put = (f: string, text: string | Uint8Array) => { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), text); return at(f); };
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const saydraw = (args: string[], input?: string | Uint8Array) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(root, 'src/cli.ts'), ...args], { cwd: dir, input, encoding: 'utf8' });
const draw = (text: string, style = 'editorial') => { const r = compile(text, { style }); assert.ok(r.ok, JSON.stringify(r.errors)); return r; };
const texts = (marks: Mark[]): Extract<Mark, { t: 'text' }>[] => marks.flatMap(m => m.t === 'group' ? texts(m.marks) : m.t === 'text' ? [m] : []);
const errors = (text: string) => check(text).errors.map(e => `${e.line}: ${e.msg}`);

test('a long name of an area stays in its box, in all styles', () => {
  const zone = 'architecture "T"\nabout "A."\ninput web "Web"\nzone "Payment card compliance environment, region west"\n  service pay "Payments"\nweb -> pay "HTTPS"\n';
  const all = [zone, zone.replace(/"Payment card.*"/, '"Card payment core services"'), zone.replace(/"Payment card.*"/, '"Betalingskortsikkerhedsafdelingen"'), zone.replace('zone "', 'admin "').replace('service', 'managed'), zone.replace('zone "', 'network n "'),
    'deployment "T"\nabout "A."\nzone "Azure subscription for the payment services, production"\n  host a "Web" "VM"\nzone "Data centre"\n  host b "DB" "VM"\na -> b "SQL"\n'];
  for (const text of all) for (const name of Object.keys(STYLES)) { const { scene, warnings } = draw(text, name), style = STYLES[name], areas = scene.marks.flatMap(m => m.t === 'box' && ['zone', 'admin', 'network'].includes(m.role) && m.box.h > 20 ? [m.box] : []); assert.deepEqual(warnings, []);
    const titles = texts(scene.marks).filter(m => m.role === 'zone'); assert.ok(titles.length); for (const t of titles) assert.ok(areas.some(b => t.at.x >= b.x && t.at.x + textLength(style, 'zone', t.text) <= b.x + b.w && t.at.y > b.y && t.at.y < b.y + b.h), `${name}: ${t.text}`); }
});
test('a text that a side of the drawing cuts gives a warning, and the examples have none', () => {
  const long = EXAMPLES.bump.replace(/^columns "[^"]*"/m, 'columns "The first quarter of the year for the northern region of the country"');
  assert.match(draw(long).warnings.map(w => w.msg).join(), /The first quarter.*a side of the drawing cuts it/);
  for (const [name, text] of Object.entries(EXAMPLES)) assert.ok(!draw(text).warnings.some(w => /cuts it/.test(w.msg)), name);
});
test('the name of a line in a transit map does not touch the first stop', () => {
  const style = STYLES.editorial, all = texts(draw('transit-map "T"\nabout "A."\nline "Data and analytics platform"\n  stop a "Event stream for all orders"\n  stop b "Search"\nline "Shop"\n  stop c "Design"\n  via b\n').scene.marks);
  const name = all.find(m => m.text === 'platform')!, stop = all.find(m => m.text.startsWith('Event'))!; assert.ok(name.at.x < stop.at.x - textLength(style, 'pointName', stop.text) / 2);
});
test('a treemap shows small and large parts correctly', () => {
  const svg = draw('treemap "T"\nabout "a"\nunit "u"\npart "A" 1000\npart "B" 3\npart "C" 0.2\n').svg; assert.match(svg, /99\.7%/); assert.match(svg, /C: 0\.2 u, &lt;0\.1%/); assert.doesNotMatch(svg, /· 100%/);
});

test('import writes to a folder, for one block too', () => {
  const block = '```mermaid\ngraph TD\n A-->B\n```\n', one = put('one.md', `# T\n\n${block}`), two = put('two.md', block + '\n' + block);
  for (const folder of ['new', 'new', 'with.point']) { if (folder.includes('.')) fs.mkdirSync(at(folder)); const r = saydraw(['import', one, '-o', folder]); assert.equal(r.status, 0, r.stderr); assert.ok(fs.existsSync(at(`${folder}/one.dd`))); }
  assert.equal(saydraw(['import', two, '-o', 'new']).status, 0); assert.ok(fs.existsSync(at('new/two-1.dd')) && fs.existsSync(at('new/two-2.dd'))); assert.equal(saydraw(['import', one, '-o', 'x.txt']).status, 2);
  assert.match(saydraw([one]).stderr, /has 1 Mermaid diagram.*saydraw import/s);
});
test('a mindmap or a WBS with one or two branches is correct', () => {
  for (const [kind, type] of [['wbs', 'mindmap'], ['mindmap', 'mindmap']]) { const r = fromPlantuml(`@start${kind}\n* Root\n** A\n** B\n@end${kind}`); assert.ok(r.ok); assert.ok(r.text.startsWith(type)); draw(r.text); }
  const one = fromPlantuml('@startwbs\n* Root\n** A\n*** B\n*** C\n@endwbs'); assert.ok(one.ok); assert.match(one.text, /^tree .*\n.*\n\nnode "Root"\n  node "A"\n    node "B"/); draw(one.text);
});
test('import says what it leaves out, and describes the diagram with its names', () => {
  const s = fromMermaid('sequenceDiagram\nautonumber\nAlice->>John: Hi\nloop every minute\nJohn->>Alice: x\nend'); assert.ok(s.ok); assert.match(s.text, /about "Alice and John\."/); assert.match(s.notes[0].msg, /numbers of the messages/); assert.equal(s.notes[0].line, 2);
  const c = fromMermaid('classDiagram\nclass A {\n -secret() void$\n +count()$ int\n +char* p\n}\nA <|-- B'); assert.ok(c.ok); assert.match(c.text, /"- secret\(\) void"/); assert.match(c.text, /"\+ count\(\) int"/); assert.match(c.text, /"\+ char\* p"/); assert.equal(c.notes.length, 1);
});

test('a style file tells you about each part that changes nothing', () => {
  for (const [change, want] of [[{ palete: {} }, /Did you mean "palette"/], [{ officeFont: {} }, /officeFonts/], [{ boxes: { store: { fil: 'ink' } } }, /boxes\.store\.fil .*"fill"/], [{ boxes: { store: { shape: 'blob' } } }, /rect, pill/], [{ background: 'stripes' }, /plain, grid, dots/]] as const) { assert.match(unusedParts(change).join(), want); }
  for (const s of Object.values(STYLES)) assert.deepEqual(unusedParts(s), []); assert.deepEqual(unusedParts({ $schema: 'x', extends: 'signal', shape: { radius: 2 }, taste: { colour: 'x' } }), []);
  for (const wrong of [null, [], 5, { palette: 5 }, { boxes: { store: 'ink' } }]) assert.throws(() => resolveStyle(wrong as never), /must (be|have) an? (JSON )?object/);
  put('a.dd', EXAMPLES.gantt); put('s.json', '{\n  "extends": "signal",\n  "palete": {}\n}'); const r = saydraw(['a.dd', '-s', 's.json', '--json']), j = JSON.parse(r.stdout); assert.equal(r.status, 0); assert.deepEqual([j.ok, j.problems[0].file, j.problems[0].line, j.problems[0].level], [true, 's.json', 3, 'warning']);
});

test('a file that is not UTF-8 gives an error, and its Markdown file does not change', () => {
  const latin = Buffer.from('bar "T"\nabout "a"\nunit "x"\nbar "Caf\u00e9" 1\nbar "C" 2\n', 'latin1'); put('l.dd', latin); const r = saydraw(['l.dd']); assert.equal(r.status, 1); assert.match(r.stderr, /l\.dd:4: .*UTF-8/); assert.ok(!fs.existsSync(at('l.svg'))); assert.equal(saydraw(['-'], latin).status, 1);
  put('c.dd', Buffer.from('# caf\u00e9\n' + EXAMPLES.gantt, 'latin1')); assert.equal(saydraw(['c.dd']).status, 0, 'a comment is not in the drawing');
  const md = Buffer.concat([Buffer.from('Caf\u00e9\n\n', 'latin1'), Buffer.from(`\`\`\`saydraw\n${EXAMPLES.gantt}\`\`\`\n`)]); put('l.md', md); assert.equal(saydraw(['l.md']).status, 1); assert.ok(fs.readFileSync(at('l.md')).equals(md));
  put('be.dd', Buffer.from('\uFEFF' + EXAMPLES.gantt, 'utf16le').swap16()); assert.equal(saydraw(['check', 'be.dd']).status, 0); put('mac.dd', EXAMPLES.gantt.replace(/\n/g, '\r')); assert.equal(saydraw(['check', 'mac.dd']).status, 0);
  put('bin.dd', Buffer.from([137, 80, 78, 71, 0, 0, 1])); assert.match(saydraw(['bin.dd']).stderr, /not a text file/);
});
test('more than one file: nothing is written if a name is wrong', () => {
  put('p/x.dd', EXAMPLES.bar); put('q/x.dd', EXAMPLES.line);
  for (const [args, want] of [[['p/x.dd', 'q/x.dd'], /both make/], [['p/x.dd', 'none.dd'], /no such file/]] as const) { const r = saydraw([...args, '-o', 'out']); assert.equal(r.status, 2); assert.match(r.stderr, want); assert.ok(!fs.existsSync(at('out'))); }
});
test('--format can agree with the name of the file', () => {
  put('f.dd', EXAMPLES.gantt); assert.equal(saydraw(['f.dd', '-f', 'svg', '-o', 'f.svg']).status, 0); assert.equal(saydraw(['f.dd', '-f', 'svg', '-o', '-']).status, 0); for (const o of ['f.svg', '-']) assert.equal(saydraw(['f.dd', '-f', 'png', '-o', o]).status, 2);
  assert.match(saydraw(['help', 'png']).stdout, /npm install -g @resvg\/resvg-js/); assert.match(saydraw(['--help']).stdout, /\.png \(needs one more package/);
});

test('an error names the cause, and not a result of it', () => {
  assert.deepEqual(errors('bar \u201cT\u201d\n'), ['1: \u201c is a curly quote. Use straight quotes: "text".']);
  const bar = (line: string) => errors(`bar "T"\nabout "a"\nunit "x"\nbar "A" 1\n${line}\n`).join('\n'); assert.match(bar('bar "B" 1e3'), /Write 1000\.$/); assert.match(bar('bar "B" 1,000'), /Write 1000\.$/); assert.match(bar('bar "B" -1,234.5'), /Write -1234\.5\.$/); assert.match(bar('bar "B" 1.250,5'), /only digits/); assert.match(bar('bar "B" 12a'), /double quotes/); assert.match(bar('bra "B" 2'), /Did you mean "bar"/);
  assert.equal(errors('architecture "T"\nabout "a"\ninptu a "A"\nservice b "B"\na -> b\n').length, 1); assert.match(errors('architecture "T"\nabout "a"\nservice b "B"\n')[0], /1: 1 node\. The minimum is 2/);
  assert.doesNotMatch(saydraw(['f.dd', '--bogus']).stderr, /Did you mean/);
});
test('a file far over the limits is refused in a short time', () => {
  const n = 8000, text = `graph "T"\nabout "a"\n${Array.from({ length: n }, (_, i) => `box n${i} "Item ${i}"`).join('\n')}\n${Array.from({ length: n - 1 }, (_, i) => `n${i >> 1} -> n${i + 1} "x"`).join('\n')}\n`, start = performance.now();
  assert.match(errors(text)[0], /8000 nodes\. The limit is 60/); assert.ok(performance.now() - start < 2000);
});
