// Compares the two drawings of each request. The judge sees A and B, not which tool made them.
// It judges each pair two times, with the sides changed over, because a judge can prefer the first picture.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { cases, here, readStream, type Run } from './common.ts';

const { values: o } = parseArgs({ options: { original: { type: 'string' }, out: { type: 'string', default: 'bench-out' }, model: { type: 'string', default: 'claude-opus-5-6' }, python: { type: 'string', default: 'python3' } } });
if (!o.original) { console.error('Give --original <folder>: the clone of diagram-design'); process.exit(2); }
const out = path.resolve(o.out), log = path.join(out, 'judge.jsonl'), old = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
const runs: Run[] = fs.readFileSync(path.join(out, 'runs.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const scores = { type: 'object', additionalProperties: false, required: ['correct', 'readable', 'look', 'defects'], properties: { correct: { type: 'integer' }, readable: { type: 'integer' }, look: { type: 'integer' }, defects: { type: 'array', items: { type: 'string' } } } };
const schema = JSON.stringify({ type: 'object', additionalProperties: false, required: ['A', 'B', 'better'], properties: { A: scores, B: scores, better: { type: 'string', enum: ['A', 'B', 'equal'] } } });

function render(run: Run): string {
  const png = path.join(out, 'png', `${run.id}.png`); fs.mkdirSync(path.dirname(png), { recursive: true });
  if (!fs.existsSync(png)) { const r = spawnSync(o.python, [path.join(here, 'render.py'), path.join(out, 'runs', run.id, 'out.html'), png, '1.5'], { encoding: 'utf8' }); if (r.status) throw new Error(`${run.id}: ${r.stderr || r.error}`); }
  return png;
}

for (const a of runs.filter(r => r.ok && r.side === 'original')) {
  const b = runs.find(r => r.ok && r.side === 'ddc' && r.case === a.case && r.edit === a.edit && r.repeat === a.repeat); if (!b) continue;
  const c = cases.find(c => c.id === a.case)!, edit = c.edits?.find(e => e.id === a.edit);
  for (const [A, B] of [[a, b], [b, a]]) {
    const id = `${A.id}|${B.id}`; if (old.includes(JSON.stringify(id))) continue;
    const dir = path.join(out, 'pair'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    fs.copyFileSync(render(A), path.join(dir, 'A.png')); fs.copyFileSync(render(B), path.join(dir, 'B.png'));
    const prompt = `Two people drew a diagram for the same request. Look at A.png and B.png in the current folder, and judge them strictly. A picture can have more than one drawing, such as an overview and a detail.

The request: ${c.brief}${edit ? `\nThen this change: ${edit.brief}` : ''}

Give each picture 1 (bad) to 5 (very good) for:
- correct: it has all the facts of the request, and no invented or changed facts. A part that is put together with another part or left out is a loss.
- readable: a reader understands it quickly. Look for text that is cut, small or on a line, for lines that cross or are hard to follow, and for bad use of space.
- look: it looks well made.
List each defect that you can see, in a few words. Then say which picture you would give to the reader. The title and the headings are not in the pictures, so ignore that. Do not guess how the pictures were made.`;
    const r = spawnSync('claude', ['-p', '--model', o.model, '--effort', 'medium', '--output-format', 'stream-json', '--verbose', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence', '--permission-prompts', 'none', '--tools', 'Read', '--allowedTools', 'Read', '--json-schema', schema], { cwd: dir, input: prompt, encoding: 'utf8', maxBuffer: 1e9 });
    const end = r.stdout.split('\n').filter(l => l.includes('"type":"result"')).map(l => JSON.parse(l)).at(-1);
    if (!end?.structured_output) { console.log(`${id}: no answer. ${end?.result ?? r.stderr}`); continue; }
    const verdict = end.structured_output, side = { A: A.side, B: B.side, equal: 'equal' }[verdict.better as 'A' | 'B' | 'equal'];
    fs.appendFileSync(log, JSON.stringify({ id, case: a.case, edit: a.edit, repeat: a.repeat, better: side, [A.side]: verdict.A, [B.side]: verdict.B, usd: readStream(r.stdout).usd }) + '\n');
    console.log(`${id}: ${side}`);
  }
}
