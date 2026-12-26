// Makes dist: the library, and the command as one file (dist/saydraw.mjs) that works without the other files.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { EXAMPLES, VERSION } from '../src/package.ts';

const root = path.join(import.meta.dirname, '..'), at = (f: string) => path.join(root, f);
fs.rmSync(at('dist'), { recursive: true, force: true });
execFileSync(process.execPath, [at('node_modules/typescript/bin/tsc'), '-p', at('tsconfig.build.json')], { stdio: 'inherit' });
await build({
  entryPoints: [at('src/cli.ts')], outfile: at('dist/saydraw.mjs'), bundle: true, platform: 'node', format: 'esm', target: 'node20', logLevel: 'warning',
  plugins: [{ name: 'package-data', setup: b => { b.onLoad({ filter: /[\\/]src[\\/]package\.ts$/ }, () => ({ loader: 'js', contents: `export const VERSION = ${JSON.stringify(VERSION)}, EXAMPLES = ${JSON.stringify(EXAMPLES)};` })); } }],
});
fs.chmodSync(at('dist/saydraw.mjs'), 0o755);
