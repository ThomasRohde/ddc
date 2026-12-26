// Installs the package in an empty folder, as a user does, and uses it. Plain JavaScript, so that Node 20 can run it.
// node scripts/try-package.mjs [file.tgz]     Without a file, it packs the package first.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const root = path.join(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw package ')), windows = process.platform === 'win32';
// npm and the installed command are .cmd files on Windows, and these need a shell. There, "npm" with quotes does not find its own files.
const call = (command, args) => windows ? [[command, ...args].map(a => /^[\w-]+$/.test(a) ? a : `"${a}"`).join(' '), []] : [command, args], options = { cwd: dir, encoding: 'utf8', shell: windows };
const run = (command, args, cwd = dir) => execFileSync(...call(command, args), { ...options, cwd, stdio: ['ignore', 'pipe', 'inherit'] });
const start = async (command, args) => (await promisify(execFile)(...call(command, args), { ...options, maxBuffer: 1e8 })).stdout;
const lines = text => text.replace(/\r\n/g, '\n');

try {
  const given = process.argv[2], tgz = given ? path.resolve(given) : path.join(dir, JSON.parse(run('npm', ['pack', '--json', '--pack-destination', dir], root).replace(/^[^[{]*/, ''))[0].filename);
  fs.writeFileSync(path.join(dir, 'package.json'), '{ "private": true, "type": "module" }');
  run('npm', ['install', '--no-audit', '--no-fund', tgz]);
  const home = path.join(dir, 'node_modules/saydraw'), { version, dependencies } = JSON.parse(fs.readFileSync(path.join(home, 'package.json'), 'utf8'));
  assert.equal(dependencies, undefined);
  for (const f of ['README.md', 'LICENSE', 'NOTICE.md', 'LICENSE-APACHE.txt', 'LICENSE-OFL.txt', 'docs/danish.json']) assert.ok(fs.existsSync(path.join(home, f)), `${f} is not in the package`);

  const saydraw = path.join(dir, 'node_modules/.bin', windows ? 'saydraw.cmd' : 'saydraw');
  assert.equal(run(saydraw, ['--version']).trim(), version);
  assert.match(run(saydraw, ['help']), /To make a diagram/);
  assert.equal(run(path.join(dir, 'node_modules/.bin', windows ? 'ddc.cmd' : 'ddc'), ['--version']).trim(), version); // the first name of the command

  // Each example gives the drawing in docs/gallery, on each system.
  const examples = fs.readdirSync(path.join(root, 'examples')).filter(f => f.endsWith('.dd')).map(f => f.slice(0, -3));
  const names = examples.values(), work = async () => {
    for (const name of names) {
      fs.writeFileSync(path.join(dir, `${name}.dd`), await start(saydraw, ['example', name]));
      await start(saydraw, [`${name}.dd`]);
      assert.equal(fs.readFileSync(path.join(dir, `${name}.svg`), 'utf8'), lines(fs.readFileSync(path.join(root, 'docs/gallery/editorial', `${name}.svg`), 'utf8')), name);
    }
  };
  await Promise.all(Array.from({ length: os.availableParallelism() }, work));
  run(saydraw, ['sequence.dd', '-o', 'sequence.pptx', '--style', 'signal']);
  assert.equal(fs.readFileSync(path.join(dir, 'sequence.pptx')).subarray(0, 2).toString(), 'PK');

  // A Markdown file gets its drawing, with the fonts in it. A PNG needs a package that is not here.
  fs.writeFileSync(path.join(dir, 'notes.md'), `# Notes\n\n<!-- saydraw\n${fs.readFileSync(path.join(dir, 'sequence.dd'), 'utf8')}-->\n`); const drawing = run(saydraw, ['notes.md']).trim();
  assert.match(fs.readFileSync(path.join(dir, drawing), 'utf8'), /@font-face/); assert.ok(fs.readFileSync(path.join(dir, 'notes.md'), 'utf8').includes(`](${drawing})`));
  await assert.rejects(start(saydraw, ['sequence.dd', '-o', 'sequence.png']), e => e.stderr.includes('npm install @resvg/resvg-js'));

  fs.writeFileSync(path.join(dir, 'use.js'), `import { compile } from 'saydraw';\nimport { embedFonts } from 'saydraw/fonts';\nimport fs from 'node:fs';\nconst r = compile(fs.readFileSync('sequence.dd', 'utf8'));\nconsole.log(r.ok && r.svg.startsWith('<svg') && embedFonts(r.svg).text.includes('@font-face'));`);
  assert.equal(run(process.execPath, ['use.js']).trim(), 'true');
  console.log(`The package ${version} works on ${process.platform} with Node ${process.versions.node}: ${examples.length} examples.`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
