// Writes test/promise/language.json: what a correct file can have in this version. Run it for each release, so that the next version keeps the new parts too.
// It refuses to write if this version breaks a file that was correct before.
import fs from 'node:fs';
import { broken, now, type Language } from '../test/promise.ts';

const file = new URL('../test/promise/language.json', import.meta.url);
if (fs.existsSync(file)) { const list = broken(JSON.parse(fs.readFileSync(file, 'utf8')) as Language, now()); if (list.length) { console.error(`This version breaks the promise in docs/PROMISE.md:\n${list.join('\n')}`); process.exit(1); } }
fs.writeFileSync(file, JSON.stringify(now(), null, 1) + '\n');
