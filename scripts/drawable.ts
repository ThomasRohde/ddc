// The examples and the difficult cases that this version can draw.
import fs from 'node:fs';
import path from 'node:path';
import { check, DRAWN } from '../src/index.ts';

const root = path.join(import.meta.dirname, '..');
export type Drawable = { name: string; type: string; text: string };
const list = (dir: string): Drawable[] => fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.dd')).sort().map(f => {
  const text = fs.readFileSync(path.join(root, dir, f), 'utf8'); return { name: f.slice(0, -3), type: check(text).model.type, text };
}).filter(d => DRAWN.includes(d.type));
export const examples = list('examples'), cases = list('test/cases');
