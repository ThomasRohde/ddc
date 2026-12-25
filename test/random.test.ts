// Examines random diagrams with the scripts from diagram-design. They need Python 3.
import { test } from 'node:test';
import { BOARDS, CHARTS, NEW, NEWER, ORDERS, OTHERS, SETS, randomDiagrams } from './random.ts';
import { run, skill, styles, write } from './vendor.ts';

const files = [...randomDiagrams(2512, 48, NEW), ...randomDiagrams(1101, 104, NEWER), ...randomDiagrams(20261224, 60), ...randomDiagrams(1868, OTHERS.length * 8, OTHERS), ...randomDiagrams(1843, CHARTS.length * 6, CHARTS), ...randomDiagrams(1943, 90, SETS), ...randomDiagrams(1984, 120, BOARDS), ...randomDiagrams(1969, 90, ORDERS)].map((text, i) => write(`random-${i}`, text, styles[i % styles.length]).file);
for (const script of ['self_check', 'verify_geometry']) test(`${script}: random diagrams`, () => run(`${skill}/${script}.py`, files));
