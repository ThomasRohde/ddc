// Makes the VS Code extension: editors/vscode/dist/extension.cjs, its icon, and the license files that the package must have.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { build } from 'esbuild';

const root = path.join(import.meta.dirname, '..'), at = (f: string) => path.join(root, f), to = (f: string) => at(`editors/vscode/${f}`);
await build({ entryPoints: [to('extension.ts')], outfile: to('dist/extension.cjs'), bundle: true, platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'], minify: true, logLevel: 'warning' });
fs.writeFileSync(to('icon.png'), new Resvg(fs.readFileSync(at('site/icon.svg'), 'utf8'), { fitTo: { mode: 'width', value: 256 } }).render().asPng());
for (const f of ['LICENSE', 'LICENSE-APACHE.txt', 'NOTICE.md']) fs.copyFileSync(at(f), to(f));
