// Examines each drawing with the scripts of diagram-design, looks for the facts of the request, and writes report.md.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { cases, type Run } from './common.ts';

const { values: o } = parseArgs({ options: { original: { type: 'string' }, out: { type: 'string', default: 'bench-out' }, python: { type: 'string', default: 'python3' } } });
if (!o.original) { console.error('Give --original <folder>: the clone of diagram-design'); process.exit(2); }
const out = path.resolve(o.out), lines = (f: string) => fs.existsSync(path.join(out, f)) ? fs.readFileSync(path.join(out, f), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
// A run that failed stays in the log, and its tokens count. The last run of an id is the result.
const all: Run[] = lines('runs.jsonl'), verdicts = lines('judge.jsonl');
const last = [...new Map(all.map(r => [r.id, r])).values()];

const skill = path.join(o.original, 'skills/diagram-design/scripts');
const checked = last.map(r => {
  const file = path.join(out, 'runs', r.id, 'out.html'), c = cases.find(c => c.id === r.case)!, own = path.join(o.original!, 'scripts', `verify-${r.type}.py`);
  if (!r.ok) return { ...r, findings: ['no drawing'], missing: [] as string[] };
  const findings = [path.join(skill, 'self_check.py'), path.join(skill, 'verify_geometry.py'), ...(fs.existsSync(own) ? [own] : [])].filter(s => spawnSync(o.python, ['-B', s, file]).status !== 0).map(s => path.basename(s));
  // Text can be in many tspan elements, thus compare without tags and spaces.
  const flat = (s: string) => s.toLowerCase().replace(/[\s\u00ad-]+/g, ''), svg = fs.readFileSync(file, 'utf8').match(/<svg[\s\S]*<\/svg>/)?.[0].replace(/<(title|desc|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '') ?? '';
  const edit = c.edits?.find(e => e.id === r.edit), facts = [...c.facts.filter(f => !edit?.without?.includes(f)), ...(edit?.facts ?? [])];
  return { ...r, findings, missing: facts.filter(f => !flat(svg).includes(flat(f))) };
});

const median = (v: number[]) => { const s = v.toSorted((a, b) => a - b), m = s.length >> 1; return s.length ? s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 : NaN; };
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const n = (x: number) => Math.round(x).toLocaleString('en-US'), money = (x: number) => `$${x.toFixed(3)}`, share = (v: boolean[]) => `${v.filter(Boolean).length} of ${v.length}`;
const table = (head: string[], rows: string[][]) => [head, head.map(() => '---'), ...rows].map(r => `| ${r.join(' | ')} |`).join('\n');
type Row = typeof checked[number];
const measures: [string, (r: Row[]) => string][] = [
  ['API price, median', r => money(median(r.map(x => x.usd)))],
  ['Output tokens, median', r => n(median(r.map(x => x.usage.output)))],
  ['Cache write tokens, median', r => n(median(r.map(x => x.usage.write5m + x.usage.write1h)))],
  ['Cache read tokens, median', r => n(median(r.map(x => x.usage.read)))],
  ['Uncached input tokens, median', r => n(median(r.map(x => x.usage.input)))],
  ['Time, median', r => `${n(median(r.map(x => x.seconds)))} s`],
  ['Requests to the API, median', r => n(median(r.map(x => x.requests)))],
  ['Finished with a drawing', r => share(r.map(x => x.ok))],
  ['No correction after a check', r => share(r.map(x => x.ok && !x.corrections))],
  ['No finding by the original scripts', r => share(r.map(x => !x.findings.length))],
  ['All expected words are in the drawing', r => share(r.map(x => x.ok && !x.missing.length))],
];
const both = (rows: Row[]) => table(['', 'diagram-design', 'ddc'], measures.map(([name, f]) => [name, ...(['original', 'ddc'] as const).map(s => { const r = rows.filter(x => x.side === s); return r.length ? f(r) : '-'; })]));
const groups = [...new Map(checked.map(r => [[r.case, r.edit].filter(Boolean).join(', '), 0])).keys()];
const of = (g: string, s: string) => checked.filter(r => r.side === s && [r.case, r.edit].filter(Boolean).join(', ') === g);
const isKnown = (id: string) => !!cases.find(c => c.id === id)!.known;
const judged = (v: any[]) => ['original', 'ddc', 'equal'].map(s => String(v.filter(x => x.better === s).length));

fs.writeFileSync(path.join(out, 'report.md'), `# Results

${table(['', ''], Object.entries(JSON.parse(fs.readFileSync(path.join(out, 'versions.json'), 'utf8'))).map(([k, v]) => [k, String(v)]))}

## New diagrams

${both(checked.filter(r => !r.edit))}

## Changes to a diagram

${both(checked.filter(r => r.edit))}

## Each request

${table(['Request', 'Price, original', 'Price, ddc', 'Time, original', 'Time, ddc', 'Judge: original / ddc / equal'], groups.map(g => [g, ...['original', 'ddc'].map(s => money(median(of(g, s).map(r => r.usd)))), ...['original', 'ddc'].map(s => `${n(median(of(g, s).map(r => r.seconds)))} s`), judged(verdicts.filter(v => [v.case, v.edit].filter(Boolean).join(', ') === g)).join(' / ')]))}

## Judge

${verdicts.length ? table(['Requests', 'Better: original / ddc / equal', ...['correct', 'readable', 'look'].map(k => `${k}: original / ddc`)], ([['All', verdicts], ['Known during the work on ddc', verdicts.filter(v => isKnown(v.case))], ['New', verdicts.filter(v => !isKnown(v.case))]] as [string, any[]][]).filter(([, v]) => v.length).map(([name, v]) => [name, judged(v).join(' / '), ...['correct', 'readable', 'look'].map(k => ['original', 'ddc'].map(s => mean(v.map(x => x[s][k])).toFixed(2)).join(' / '))])) : 'Not judged yet.'}

## Findings

${checked.flatMap(r => [...r.findings.map(f => `- ${r.id}: ${f}`), ...r.missing.map(m => `- ${r.id}: the word "${m}" is not in the drawing. Look: it can be there in other words.`)]).join('\n') || 'None.'}

Sum of the API prices, with failed runs: diagram-design ${money(all.filter(r => r.side === 'original').reduce((s, r) => s + r.usd, 0))}, ddc ${money(all.filter(r => r.side === 'ddc').reduce((s, r) => s + r.usd, 0))}, judge ${money(verdicts.reduce((s, v) => s + v.usd, 0))}.
`);
console.log(path.join(out, 'report.md'));
