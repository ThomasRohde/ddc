// Examines the PowerPoint files: the package, the text, and the position of each arrow. It needs Python 3 to read the ZIP files.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { cases, examples } from '../scripts/drawable.ts';
import { compile, STYLES } from '../src/index.ts';
import { upper } from '../src/style.ts';
import { unshift, type LineMark, type Mark, type Pt } from '../src/scene.ts';
import { BOARDS, LATEST, NEW, NEWER, ORDERS, OTHERS, randomDiagrams, SETS } from './random.ts';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw-pptx-')); after(() => fs.rmSync(dir, { recursive: true, force: true }));
const draw = (text: string, style = 'editorial') => { const r = compile(text, { style }); assert.ok(r.ok, JSON.stringify(r.errors)); return r; };
// Python reads each file: it examines the checksums and the XML, and gives back the slide.
const READ = `
import json, sys, zipfile, xml.dom.minidom as xml
out = {}
for f in sys.argv[1:]:
    z = zipfile.ZipFile(f); assert z.testzip() is None, f
    for n in z.namelist():
        xml.parseString(z.read(n))
        assert b'\${' not in z.read(n), f + ': ' + n
    out[f] = z.read('ppt/slides/slide1.xml').decode()
print(json.dumps(out))`;
const all = [...examples, ...cases].flatMap(d => Object.keys(STYLES).map(style => ({ name: `${d.name}-${style}`, ...draw(d.text, style) })))
  .concat([...randomDiagrams(80, 24, NEW), ...randomDiagrams(81, 39, NEWER), ...randomDiagrams(82, LATEST.length * 2, LATEST), ...randomDiagrams(20261225, 40), ...randomDiagrams(76, 44, OTHERS), ...randomDiagrams(77, 24, SETS), ...randomDiagrams(78, 24, BOARDS), ...randomDiagrams(79, 24, ORDERS)].map((text, i) => ({ name: `random-${i}`, ...draw(text, Object.keys(STYLES)[i % 4]) })))
  .map(d => { const file = path.join(dir, d.name + '.pptx'); fs.writeFileSync(file, d.pptx()); return { ...d, file }; });
const read = spawnSync('python3', ['-c', READ, ...all.map(d => d.file)], { encoding: 'utf8', maxBuffer: 1 << 28 }); assert.equal(read.status, 0, read.stderr);
const slides: Record<string, string> = JSON.parse(read.stdout);

const flat = (marks: Mark[]): Exclude<Mark, { t: 'group' }>[] => marks.map(unshift).flatMap(m => m.t === 'group' ? flat(m.marks) : [m]);
const num = (s: string, re: RegExp) => Number(re.exec(s)?.[1] ?? 0);
/** The points of a connector, with the formulas that PowerPoint has for each kind. */
function points(xml: string): Pt[] {
  const x = num(xml, /<a:off x="(-?\d+)/), y = num(xml, /<a:off [^>]*y="(-?\d+)/), w = num(xml, /<a:ext cx="(\d+)/), h = num(xml, /<a:ext [^>]*cy="(\d+)/), kind = /prst="(\w+)"/.exec(xml)![1], [a, b, c] = [1, 2, 3].map(i => num(xml, new RegExp(`name="adj${i}" fmla="val (-?\\d+)"`)) / 100000);
  const p: Record<string, number[][]> = { straightConnector1: [[0, 0], [1, 1]], bentConnector2: [[0, 0], [1, 0], [1, 1]], bentConnector3: [[0, 0], [a, 0], [a, 1], [1, 1]], bentConnector4: [[0, 0], [a, 0], [a, b], [1, b], [1, 1]], bentConnector5: [[0, 0], [a, 0], [a, b], [c, b], [c, 1], [1, 1]] };
  return p[kind].map(([u, v]) => { let dx = (u - 0.5) * w * (/flipH="1"/.test(xml) ? -1 : 1), dy = (v - 0.5) * h * (/flipV="1"/.test(xml) ? -1 : 1); if (/rot="5400000"/.test(xml)) [dx, dy] = [-dy, dx]; return { x: x + w / 2 + dx, y: y + h / 2 + dy }; });
}

test('each arrow has the same form as in the SVG', () => {
  for (const d of all) {
    const lines = flat(d.scene.marks).filter((m): m is LineMark => m.t === 'line'), found = [...slides[d.file].matchAll(/<p:cxnSp>.*?<\/p:cxnSp>|<p:sp>(?:(?!<\/p:sp>).)*<a:path [^>]*fill="none">.*?<\/p:sp>/g)].map(m => m[0]).filter(x => !/name="Icon /.test(x));
    assert.equal(found.length, lines.length, d.name);
    // The slide has its own scale and position. The two lines with the largest distance between them give these numbers.
    const pairs = found.flatMap((xml, i) => xml.startsWith('<p:cxnSp') ? [{ got: points(xml), want: lines[i].points, name: /name="([^"]*)"/.exec(xml)![1] }] : []);
    // An arrow that goes back to its start position is up to half a point away, because PowerPoint does not permit a connector without a width.
    for (const axis of ['x', 'y'] as const) {
      const ends = pairs.filter(p => p.want.length < 4).flatMap(p => [[p.want[0][axis], p.got[0][axis]], [p.want.at(-1)![axis], p.got.at(-1)![axis]]]).sort((a, b) => a[0] - b[0]), [lo, hi] = [ends[0], ends.at(-1)!]; if (!lo || hi[0] - lo[0] < 50) continue;
      const scale = (hi[1] - lo[1]) / (hi[0] - lo[0]);
      for (const p of pairs) { assert.equal(p.got.length, p.want.length, `${d.name}: ${p.name}`); p.want.forEach((q, i) => assert.ok(Math.abs(lo[1] + (q[axis] - lo[0]) * scale - p.got[i][axis]) < 12700, `${d.name}: ${p.name}, ${axis} of point ${i}`)); }
    }
  }
});

test('an arrow between two nodes is attached to both of them', () => {
  const xml = slides[all.find(d => d.name === 'architecture-editorial')!.file], one = /<p:cxnSp>(?:(?!<\/p:cxnSp>).)*name="Flow: Web client to API gateway".*?<\/p:cxnSp>/.exec(xml)![0];
  for (const [tag, name] of [['stCxn', 'Web client'], ['endCxn', 'API gateway']]) assert.match(xml, new RegExp(`<p:cNvPr id="${new RegExp(`${tag} id="(\\d+)"`).exec(one)![1]}" name="${name}"/>`));
  for (const d of all) for (const [, id, site] of slides[d.file].matchAll(/<a:(?:st|end)Cxn id="(\d+)" idx="(-?\d+)"/g)) { assert.ok(slides[d.file].includes(`<p:cNvPr id="${id}" `), d.name); assert.ok(Number(site) >= 0, d.name); }
});

test('each shape has its own number, and all texts are on the slide', () => {
  for (const d of all) {
    const xml = slides[d.file], ids = [...xml.matchAll(/<p:cNvPr id="(\d+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, d.name);
    const shown = [...xml.matchAll(/<a:t>(.*?)<\/a:t>/g)].map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')).join('\n');
    for (const m of flat(d.scene.marks)) for (const t of m.t === 'text' ? [m.text] : m.t === 'box' && m.name ? [m.name.join(' '), ...(m.sub?.length ? [0, ...m.parts ?? []].map((from, k, all) => m.sub!.slice(from, all[k + 1]).join(' ')) : [])] : []) assert.ok(shown.includes(t) || shown.includes(upper(t)), `${d.name}: ${t}`);
    assert.doesNotMatch(xml, /NaN|undefined|Infinity|<p:pic>/, d.name);
  }
});

/** All words of the texts, sorted. A text on more than one line in the SVG is one text on the slide. */
const wordsOf = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`, 'g'))].flatMap(m => m[1].toUpperCase().split(/\s+/)).filter(Boolean).sort();
test('the slide has the same texts and icons as the SVG, no more and no fewer', () => {
  for (const d of all) {
    // The first text on the slide is the title, which an SVG has in its own element.
    const xml = slides[d.file].replace(/<p:sp>(?:(?!<\/p:sp>).)*type="title".*?<\/p:sp>/, ''); assert.deepEqual(wordsOf(xml, 'a:t'), wordsOf(d.svg, 'text'), d.name);
    assert.equal(xml.match(/name="Icon /g)?.length ?? 0, d.svg.match(/aria-hidden="true"/g)?.length ?? 0, `${d.name}: icons`);
    // An empty line above a text moves the text down.
    assert.doesNotMatch(xml, /<a:t><\/a:t><\/a:r><\/a:p><a:p>/, d.name);
  }
});

test('the same text gives the same file', () => { const { text } = examples[0]; assert.deepEqual(draw(text).pptx(), draw(text).pptx()); });
test('a table moves with its rows', () => assert.match(slides[all.find(d => d.name === 'db-schema-editorial')!.file], /<p:grpSp><p:nvGrpSpPr><p:cNvPr id="\d+" name="public\.orders"/));
test('a node moves with its badge', () => assert.match(slides[all.find(d => d.name === 'dependency-editorial')!.file], /<p:grpSp><p:nvGrpSpPr><p:cNvPr id="\d+" name="core"/));
test('the title of a table is round only at the top, in PowerPoint and in SVG', () => { const name = (style: string) => slides[all.find(d => d.name === `db-schema-${style}`)!.file];
  assert.match(name('signal'), /round2SameRect"><a:avLst><a:gd name="adj1" fmla="val \d+"\/><a:gd name="adj2" fmla="val 0"/); assert.equal(name('blueprint').includes('round2SameRect'), false);
  assert.match(draw(examples.find(e => e.name === 'db-schema')!.text, 'signal').svg, /<path d="M [\d.]+,[\d.]+ V [\d.]+ A [\d.]+,[\d.]+ 0 0 1 [\d.]+,[\d.]+ H [\d.]+ A [\d.]+,[\d.]+ 0 0 1 [\d.]+,[\d.]+ V [\d.]+ Z"/); });
