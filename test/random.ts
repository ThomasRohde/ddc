// Makes random but correct diagrams, to find layouts that nobody thought of. The same seed gives the same diagrams.
import { check } from '../src/index.ts';

const NAMES = ['Billing', 'Customer portal', 'Auth', 'Ledger', 'Risk engine', 'Order queue', 'Catalogue', 'Search index', 'Partner bank', 'Reporting'];
const LABELS = ['READ', 'WRITE', 'GET /ORDERS', 'EVENT', 'PUBLISH', 'AUTHORISE ALL'];
const KINDS = ['service', 'store', 'external', 'input'];

export function randomDiagrams(seed: number, count: number): string[] {
  const below = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  const out: string[] = [];
  while (out.length < count) { const text = one(below); if (!check(text).errors.length) out.push(text); }
  return out;
}

function one(below: (n: number) => number): string {
  const lanes = below(3) === 0, n = 4 + below(6), groups = lanes ? 2 + below(3) : below(3);
  const names = [...NAMES]; for (let i = names.length - 1; i > 0; i--) { const j = below(i + 1); [names[i], names[j]] = [names[j], names[i]]; }
  const group = names.slice(0, n).map((_, i) => lanes ? i % groups : groups && i > 0 && below(3) ? 1 + Math.floor(i * groups / n) : 0);
  const lines = [lanes ? 'swimlane "Random"' : 'architecture "Random"', 'about "A random diagram."'];
  const node = (i: number) => lanes ? `step n${i} "${names[i]}"${below(2) ? ' "team"' : ''}` : `${KINDS[below(4)]} n${i} "${names[i]}"${below(2) ? ' "host:80"' : ''}${i === 1 ? ' focal' : ''}`;
  if (!lanes) group.forEach((g, i) => { if (!g) lines.push(node(i)); });
  for (let g = lanes ? 0 : 1; g < (lanes ? groups : groups + 1); g++) {
    const members = group.flatMap((x, i) => x === g ? [i] : []);
    if (members.length) lines.push(`${lanes ? 'lane' : 'zone'} "Area ${g}"`, ...members.map(i => '  ' + node(i)));
  }
  const pairs = new Map<string, [number, number]>(), add = (a: number, b: number) => pairs.set(`${a} ${b}`, [a, b]);
  for (let i = 1; i < n; i++) add(below(i), i);
  for (let k = below(4); k > 0; k--) { const a = below(n - 1); add(a, a + 1 + below(n - 1 - a)); }
  for (const [a, b] of pairs.values()) lines.push(`n${a} -> n${b}${below(4) ? ` "${LABELS[below(6)]}"` : ''}${below(5) === 0 ? ' async' : ''}`);
  if (below(2)) {
    const list = [...pairs.values()], path = [list[below(list.length)][1]];
    while (path[0] !== 0) path.unshift(list.find(p => p[1] === path[0])![0]);
    lines.push(`n${path.at(-1)} -> n0 "RETRY" return`);
    if (below(2) && path.length > 2) lines.push('main ' + path.map(i => 'n' + i).join(' -> '));
  }
  return lines.join('\n') + '\n';
}
