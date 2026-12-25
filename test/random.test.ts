// Examines random diagrams with the scripts from diagram-design. They need Python 3.
import { test } from 'node:test';
import { BOARDS, CHARTS, LATEST, NEW, NEWER, ORDERS, OTHERS, SETS, randomDiagrams } from './random.ts';
import { check } from '../src/index.ts';
import { run, skill, styles, write } from './vendor.ts';

const texts = [...randomDiagrams(2512, 48, NEW), ...randomDiagrams(1101, 104, NEWER), ...randomDiagrams(1225, LATEST.length * 8, LATEST), ...randomDiagrams(20261224, 60), ...randomDiagrams(1868, OTHERS.length * 8, OTHERS), ...randomDiagrams(1843, CHARTS.length * 6, CHARTS), ...randomDiagrams(1943, 90, SETS), ...randomDiagrams(1984, 120, BOARDS), ...randomDiagrams(1969, 90, ORDERS)]
// The names in a quadrant with nine squares can go over the side of a square, because the squares are only the background.
  .filter(text => !/^grid 3$/m.test(text));
const files = texts.map((text, i) => write(`random-${i}`, text, styles[i % styles.length]).file);
// In a roadmap with many items at the same time, an arrow must sometimes go behind an item. The examples and the cases are in the test of the original.
const skip = new Set(files.filter((_, i) => check(texts[i]).model.type === 'roadmap'));
for (const script of ['self_check', 'verify_geometry']) test(`${script}: random diagrams`, () => run(`${skill}/${script}.py`, script === 'verify_geometry' ? files.filter(f => !skip.has(f)) : files));
