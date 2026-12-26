// Gives the same requests to Claude with diagram-design and with ddc, and records what each run used.
// It uses the `claude` command on this computer, and thus the plan or the API key of that command. See README.md.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { cases, here, readStream, type Run } from './common.ts';

const { values: o } = parseArgs({ options: {
  original: { type: 'string' }, out: { type: 'string', default: 'bench-out' }, model: { type: 'string', default: 'claude-opus-5-6' }, effort: { type: 'string', default: 'medium' },
  repeats: { type: 'string', default: '3' }, only: { type: 'string' }, 'max-usd': { type: 'string' }, 'dry-run': { type: 'boolean', default: false },
} });
const fail = (m: string): never => { console.error(m); process.exit(2); };
if (!o.original || !fs.existsSync(path.join(o.original, '.claude-plugin/plugin.json'))) fail('Give --original <folder>: a clone of https://github.com/cathrynlavery/diagram-design');
if (!o['max-usd'] && !o['dry-run']) fail('Give --max-usd <amount>: the run stops when the sum of the API prices reaches it.');
const built = path.join(here, '../dist/saydraw.mjs'); if (!fs.existsSync(built)) fail('Run `npm run build` first.');

const out = path.resolve(o.out), original = path.resolve(o.original!), bin = path.join(out, 'bin'), only = o.only?.split(',');
fs.mkdirSync(bin, { recursive: true });
fs.copyFileSync(built, path.join(bin, 'saydraw.mjs'));
fs.writeFileSync(path.join(bin, 'saydraw'), `#!/bin/sh\nexec node "$(dirname "$0")/saydraw.mjs" "$@"\n`, { mode: 0o755 });
fs.writeFileSync(path.join(bin, 'saydraw.cmd'), `@node "%~dp0saydraw.mjs" %*\r\n`);

const rules = 'Put all your files in the current folder. The finished diagram must be out.html in this folder. Nobody can answer a question during this work. When you are done, reply in at most 3 sentences.';
const tool = { original: 'Use the diagram-design:diagram-design skill, and follow it.', ddc: 'To draw a diagram, run `saydraw help` and follow the steps.' };

function claude(cwd: string, prompt: string, side: Run['side']) {
  const args = ['-p', '--model', o.model, '--effort', o.effort, '--output-format', 'stream-json', '--verbose', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence',
    '--permission-mode', 'acceptEdits', '--permission-prompts', 'none', '--tools', 'Bash,Read,Write,Edit,Skill', '--allowedTools', 'Bash,Read,Write,Edit,Skill', ...(side === 'original' ? ['--plugin-dir', original, '--add-dir', original] : [])];
  return new Promise<string>((resolve, reject) => {
    const p = spawn('claude', args, { cwd, env: { ...process.env, PATH: side === 'ddc' ? bin + path.delimiter + process.env.PATH : process.env.PATH }, stdio: ['pipe', 'pipe', 'inherit'] });
    let text = ''; p.stdout.on('data', d => text += d); p.on('error', reject); p.on('close', () => resolve(text)); p.stdin.end(prompt);
  });
}

type Job = { case: string; edit?: string; type: string; prompt: string; from?: string };
const jobs = (side: Run['side'], repeat: number): Job[] => cases.filter(c => !only || only.includes(c.id)).flatMap(c => [
  { case: c.id, type: c.type, prompt: `${c.brief}\n\n${tool[side]} ${rules}` },
  // Each change starts from the drawing that the same side made for the first request.
  ...(c.edits ?? []).map(e => ({ case: c.id, edit: e.id, type: c.type, from: `${c.id}-${side}-${repeat}`, prompt: `The current folder has a diagram in out.html, and the files that made it. Change it: ${e.brief}\n\n${tool[side]} ${rules}` })),
]);

const log = path.join(out, 'runs.jsonl');
const runs: Run[] = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
let spent = runs.reduce((s, r) => s + r.usd, 0);
const sha = spawnSync('git', ['-C', original, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
fs.writeFileSync(path.join(out, 'versions.json'), JSON.stringify({ original: sha, ddc: spawnSync('git', ['-C', here, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim(), claudeCode: o['dry-run'] ? '' : spawnSync('claude', ['--version'], { encoding: 'utf8' }).stdout.trim(), model: o.model, effort: o.effort }, null, 2));

for (let repeat = 1; repeat <= +o.repeats; repeat++) {
  // The sides take turns, so that a slow hour of the API has an effect on both.
  const [a, b] = [jobs('original', repeat), jobs('ddc', repeat)];
  for (const [side, job] of a.flatMap((j, i) => [['original', j], ['ddc', b[i]]] as ['original' | 'ddc', Job][])) {
    const id = [job.case, job.edit, side, repeat].filter(Boolean).join('-'), dir = path.join(out, 'runs', id);
    if (runs.some(r => r.id === id && r.ok)) continue;
    if (o['dry-run']) { console.log(`${id}\n${job.prompt}\n`); continue; }
    if (spent >= +o['max-usd']!) fail(`Stopped before ${id}: the API price is now $${spent.toFixed(2)}. Use a larger --max-usd to continue.`);
    fs.rmSync(dir, { recursive: true, force: true });
    if (job.from) { const from = path.join(out, 'runs', job.from); if (!fs.existsSync(path.join(from, 'out.html'))) { console.log(`${id}: no first drawing to change`); continue; } fs.cpSync(from, dir, { recursive: true }); }
    fs.mkdirSync(dir, { recursive: true });
    const before = job.from ? fs.readFileSync(path.join(dir, 'out.html'), 'utf8') : '';
    const text = await claude(dir, job.prompt, side);
    fs.mkdirSync(path.join(out, 'streams'), { recursive: true }); fs.writeFileSync(path.join(out, 'streams', `${id}.jsonl`), text);
    const r = readStream(text), file = path.join(dir, 'out.html');
    const problem = !r.ok ? r.reply || 'Claude did not finish' : !fs.existsSync(file) ? 'no out.html' : fs.readFileSync(file, 'utf8') === before ? 'out.html did not change' : undefined;
    const run: Run = { id, case: job.case, edit: job.edit, type: job.type, side, repeat, model: o.model, effort: o.effort, ...r, ok: r.ok && !problem, problem };
    runs.push(run); spent += run.usd; fs.appendFileSync(log, JSON.stringify(run) + '\n');
    console.log(`${id}: ${problem ?? 'ok'}, $${run.usd.toFixed(3)}, ${run.seconds.toFixed(0)} s, ${run.corrections} corrections (sum $${spent.toFixed(2)})`);
    if (!r.ok && !run.usd) fail('Claude did not start. Is the command signed in?');
  }
}
