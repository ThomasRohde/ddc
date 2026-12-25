// Makes random but correct diagrams, to find layouts that nobody thought of. The same seed gives the same diagrams.
import { check } from '../src/index.ts';

const NAMES = ['Billing', 'Customer portal', 'Auth', 'Ledger', 'Risk engine', 'Order queue', 'Catalogue', 'Search index', 'Partner bank', 'Reporting'];
const LABELS = ['READ', 'WRITE', 'GET /ORDERS', 'EVENT', 'PUBLISH', 'AUTHORISE ALL'];
const KINDS = ['service', 'store', 'external', 'input'];

export function randomDiagrams(seed: number, count: number, make: Maker[] = [one]): string[] {
  const below = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  const out: string[] = [];
  while (out.length < count) { const text = make[out.length % make.length](below); if (!check(text).errors.length) out.push(text); }
  return out;
}

type Below = (n: number) => number;
type Maker = (below: Below) => string;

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

const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
const file = (type: string, lines: string[]) => [`${type} "Random"`, 'about "A random diagram."', ...lines].join('\n') + '\n';

/** One maker for each of the other types. */
export const OTHERS: Maker[] = [
  below => { const n = 3 + below(6), lines = times(n, i => `state s${i} "${NAMES[i]}"${below(3) ? '' : ' "one line"'}${i ? '' : ' initial'}${i === n - 1 ? ' final' : ''}`);
    for (let i = 1; i < n; i++) lines.push(`s${below(i)} -> s${i} "${LABELS[below(6)].toLowerCase()}"`); lines.push(`s${n - 2} -> s0 "again" return`); if (below(2)) lines.push(`s${n - 1} -> s${n - 1} "retry"`); return file('state', lines); },
  below => { const n = 2 + below(4), size = times(n, () => 1 + below(7)), used = new Set<string>(); let keys = 0; const types = ['uuid', 'text', 'numeric(12,2)', 'timestamptz'];
    return file('db-schema', times(n, t => t).flatMap(t => [`table t${t} "${NAMES[t].toLowerCase().replace(' ', '_')}"`, ...times(size[t], c => { const to = below(n), row = below(size[to]), ref = c > 0 && below(3) === 0 && keys < 6 && !used.has(`${to} ${t}`); if (ref) { keys++; used.add(`${to} ${t}`); }
      return `  column c${c} "${types[below(4)]}"${c ? '' : ' key'}${ref ? ` references t${to} c${row}${below(3) ? '' : ' cascade'}` : ''}${below(3) ? '' : ' required'}`; }), ...(below(3) ? [] : [`  more ${1 + below(9)}`]), ...(below(3) ? [] : [`  index "idx_${t}"`])])); },
  below => { const a = 1 + below(3), b = 1 + below(3), c = 1 + below(2), names = times(8, i => i), left = times(a, () => times(b, () => below(4) ? 1 + below(90) : 0)); times(a, i => { left[i][i % b] += 5; }); times(b, j => { left[j % a][j] += 5; });
    const flows = left.flatMap((r, i) => r.flatMap((v, j) => v ? [`a${i} -> b${j} ${v}`] : [])); times(b, j => { let sum = left.reduce((s, r) => s + r[j], 0); times(c, k => { const v = k === c - 1 ? sum : Math.min(sum - 1, 1 + below(sum)); if (v > 0) flows.push(`b${j} -> c${k} ${v}`); sum -= v; }); });
    return file('sankey', ['unit "t"', ...([['a', a], ['b', b], ['c', c]] as const).flatMap(([id, n], s) => [`stage "Stage ${s + 1}"`, ...times(n, i => `  node ${id}${i} "${NAMES[names.shift()!]}"`)]), ...flows]); },
  below => { const n = 2 + below(5), k = 3 + below(22); return file('streamgraph', ['unit "t"', `columns ${times(k, i => `"P${i + 1}"`).join(' ')}`, ...times(n, s => `series "${NAMES[s]}" ${times(k, () => below(5) ? below(100) / 4 : 0).join(' ')}`)]); },
  below => { const w = 100 + below(900), d = 100 + below(900), n = 1 + below(8), cols = Math.ceil(Math.sqrt(n)), cw = Math.floor(w / cols), cd = Math.floor(d / Math.ceil(n / cols));
    return file('axonometric-plan', [`plate ${w} ${d}`, ...times(n, i => { const x = i % cols * cw, y = Math.floor(i / cols) * cd; return below(2) ? `room "${NAMES[i]}" "Detail" at ${x} ${y} size ${cw} ${cd}\n  box at ${x + 5} ${y + 5} size ${Math.floor(cw / 3)} ${Math.floor(cd / 3)}` : `building "${NAMES[i]}" at ${x + 2} ${y + 2} size ${cw - 9} ${cd - 9} height ${1 + below(Math.floor(w / 3))}`; }), `wall at ${cw - 5} 0 to ${cw - 1} ${cd}`]); },
  below => { const n = 2 + below(3), lines = ['compartment "Cell"', ...times(n + 1, i => `  molecule m${i} "${NAMES[i]}"`), '  molecule e "Enzyme"', ...times(n, i => `  process p${i} "v${i + 1}"`)];
    times(n, i => lines.push(`m${i} -> p${i}`, `p${i} -> m${i + 1}`)); lines.push(`e -> p${below(n)} modulates`); if (below(2)) lines.push(`m${n} -> p0${below(2) ? ' modulates' : ' return'}`); return file('sbgn', lines); },
  below => { const n = 4 + below(6), used = new Set<string>(), lines = times(n, i => `${below(5) ? 'package' : 'external'} p${i} "${NAMES[i]}"${below(2) ? ' "packages/one"' : ''}`);
    const add = (a: number, b: number) => { if (a !== b && !used.has(`${a} ${b}`)) { used.add(`${a} ${b}`); lines.push(`p${Math.min(a, b)} -> p${Math.max(a, b)}`); used.add(`${b} ${a}`); } }; for (let i = 1; i < n; i++) add(below(i), i); for (let k = below(5); k > 0; k--) add(below(n), below(n)); return file('dependency', lines); },
  below => { const n = 2 + below(2), lines = ['start s "Begin"', ...times(n, i => `decision d${i} "${NAMES[i]} correct?"`), ...times(n, i => `step t${i} "${NAMES[i + 4]}"`), 'end e "Done"'];
    times(n, i => lines.push(`d${i} -> ${i < n - 1 ? `d${i + 1}` : 'e'} "YES"`, `d${i} -> t${i} "NO"`, below(2) ? `t${i} -> ${i ? `d${below(i + 1)}` : 's'} "AGAIN" return` : `t${i} -> e`)); lines.splice(2 + 2 * n, 0, 's -> d0'); return file('flowchart', lines); },
  below => { const n = 3 + below(5), lines = times(n, i => [`entity e${i} "${NAMES[i]}"`, '  field "id" key', ...times(below(6), k => `  field "column_${k}"${below(3) ? '' : ' ref'}`)]).flat(); for (let i = 1; i < n; i++) lines.push(`e${below(i)} -> e${i}${below(3) ? ` "${LABELS[below(6)]}"` : ''} from "1" to "0..*"`); if (n > 3 && below(2)) lines.push('e0 -> e3 from "0..1" to "1"'); return file('er', [...new Map(lines.map(l => [l.match(/^e\d -> e\d/)?.[0] ?? {}, l])).values()]); },
  below => { const n = 3 + below(5), lines = times(n, i => [`${['class', 'abstract', 'interface'][below(3)]} c${i} "${NAMES[i].replace(' ', '')}"`, ...times(below(4), k => `  field "- value${k}: number"`), ...times(below(3), k => `  method "+ run${k}(): void"`)]).flat();
    for (let i = 1; i < n; i++) lines.push(`c${i} -> c${below(i)} ${['extends', 'implements', 'uses', 'knows'][below(4)]}`); if (below(2)) lines.push(`c0 -> c${n - 1} owns from "1" to "0..*"`); return file('uml-class', lines); },
  below => { const n = 4 + below(6), lines = times(n, i => `package p${i} "${NAMES[i]}"`); for (let i = 1; i < n; i++) lines.push(`p${below(i)} -> p${i}${below(2) ? ` "${LABELS[below(6)]}"` : ''}`); return file('arc-diagram', lines); },
  below => { const n = 3 + below(6); return file('loop', ['hub "Record" "one place"', ...times(n, i => `station "${NAMES[i]}"${below(2) ? ' "one line of text"' : ''}${below(2) ? ` writes "${LABELS[below(6)]}"` : ''}`)]); },
  below => { const n = 4 + below(6), v = () => (below(99) + 1) / 100, lines = times(n, i => `component c${i} "${NAMES[i]}" visible ${v()} evolution ${v()}`); for (let i = 1; i < n; i++) lines.push(`c${below(i)} -> c${i}`); return file('wardley', lines); },
  below => { const n = 2 + below(3); return file('medallion', [...times(n, i => [`tier t${i} "${NAMES[i]}" "bucket-${i}"`, ...['tool', 'format', 'writer'].flatMap(k => below(3) ? [`  ${k} "${NAMES[below(10)]}"`] : [])]).flat(), ...times(n - 1, i => `t${i} -> t${i + 1} "${LABELS[below(4)]}"`)]); },
  below => { const n = 4 + below(4), mark = times(n, i => i && i < n - 1 ? ['', '', 'added', 'removed', 'moved'][below(5)] : ''), lines = ['before "one"', 'after "two"', ...times(n, i => `${KINDS[below(3)]} n${i} "${NAMES[i]}"${below(2) ? ` "v2"${mark[i] || below(2) ? '' : ' was "v1"'}` : ''}${mark[i] ? ` ${mark[i]}` : ''}`)]; let changes = 0;
    for (let i = 1; i < n; i++) { const j = below(i), f = [mark[i], mark[j]], flag = f.includes('removed') ? (f.includes('added') ? null : 'removed') : f.includes('added') ? 'added' : ''; if (flag !== null) lines.push(`n${j} -> n${i}${below(2) ? ` "${LABELS[below(4)]}"` : ''}${flag ? ` ${flag}` : ''}`); if (flag) changes++; }
    if (!changes && !mark.some(x => x)) lines[lines.length - 1] = lines.at(-1)! + ' added'; return file('architecture-delta', lines); },
  below => { const n = 3 + below(6), lines = ['unit "days"', ...times(n, i => `task t${i} "${NAMES[i]}" ${1 + below(9)}${below(3) ? '' : '.5'}`)]; for (let i = 1; i < n; i++) lines.push(`t${below(i)} -> t${i}`); return file('schedule-network', lines); },
  below => { const z = 2 + below(3), size = times(z, () => 1 + below(5)), lines: string[] = [], ids: string[] = []; size.forEach((n, k) => { lines.push(`zone "Area ${k + 1}"`); times(n, () => { const i = ids.length; ids.push(`n${i}`); lines.push(`  ${KINDS[below(3)]} n${i} "${NAMES[i % 10]} ${i}"${below(2) ? ' "one line"' : ''}`); }); });
    const used = new Set<string>(); times(Math.min(12, ids.length), i => { const j = below(ids.length); if (i !== j && !used.has(`${j} ${i}`)) { used.add(`${i} ${j}`); lines.push(`n${i} -> n${j}${below(2) ? ' "CSV"' : ''}`); } }); lines.push('footer "Directory" "sign-in"'); return file('it-state', [...new Set(lines)]); },
  below => { const c = 2 + below(3), s = 1 + below(4), k = times(c, () => 1 + below(2)), ids = k.flatMap((n, i) => times(n, j => ({ id: `c${i}${j}`, i }))); return file('high-level', [...times(s, i => `source s${i} "${NAMES[i]}" "data"`), ...k.flatMap((n, i) => [`phase "Phase ${i + 1}"`, ...times(n, j => `  component c${i}${j} "${NAMES[(i * 2 + j + 4) % 10]}"`)]), 'bar flow "Control" "Airflow"', 'crosscut "Security"',
    ...times(s, i => `s${i} -> c0${below(k[0])}${below(2) ? ' "LOAD"' : ''}`), ...ids.filter(x => x.i).map(x => `c${x.i - 1}${below(k[x.i - 1])} -> ${x.id}${below(2) ? ' "WRITE"' : ''}`), ...ids.filter(() => below(3) === 0).map(x => `flow -> ${x.id} async`)]); },
  below => { const a = 1 + below(4), b = 1 + below(4), n = 1 + below(4); return file('dp-integration', [...times(a, i => `source s${i} "${NAMES[i]}"`), 'platform "Platform"', '  bar top "Control" "schedules"', ...times(n, i => `  component p${i} "${NAMES[i + 4]}" "part"`), ...times(b, i => `consumer u${i} "${NAMES[9 - i]}"`), 'footer "Logs"',
    ...times(a, i => `s${i} -> p${below(n)} "${LABELS[below(4)]}"`), ...times(n - 1, i => `p${below(i + 1)} -> p${i + 1}`), ...times(b, i => `${below(4) ? `p${below(n)}` : 'top'} -> u${i} "${LABELS[below(4)]}"`), ...(below(2) ? [`top -> p${below(n)} async`] : [])]); },
  below => { const n = 3 + below(4), z = 1 + below(3), lines: string[] = []; times(z, k => { lines.push(`zone "Zone ${k + 1}"`); times(n, i => { if (i % z === k) lines.push(`  host h${i} "${NAMES[i]}" "POD"${below(3) ? '' : ' copies 3'}`, ...times(below(3), a => `    artifact "part-${a}" "v${a}.1"`)); }); }); for (let i = 1; i < n; i++) lines.push(`h${below(i)} -> h${i}${below(2) ? ' "HTTPS:443"' : ''}`); return file('deployment', lines); },
  below => { const s = 3 + below(4), l = 2 + below(3), at = times(s, () => below(l)); return file(below(2) ? 'process' : 'data-flow', [...times(s, i => `stage s${i} "Stage ${i + 1}"`), ...times(l, k => [`lane "${NAMES[k]}" code "L${k}"`, ...times(s, i => i).filter(i => at[i] === k || i === k).map(i => `  task t${k}${i} "${NAMES[(i + k) % 10]}" at s${i}${below(2) ? ' tool "Trino"' : ''}${below(2) ? ' in "FILE"' : ''} out "TABLE"`)]).flat(),
    ...times(s - 1, i => `t${at[i]}${i} -> t${at[i + 1]}${i + 1}${below(3) ? '' : ' "READY"'}`)]); },
];

const words = (below: Below, n: number) => times(n, () => ['data', 'team', 'review', 'a', 'customer', 'of', 'infrastructure', 'plan', 'cost', 'WMS', 'every'][below(11)]).join(' ');
const text = (below: Below) => `"${NAMES[below(10)]}${below(4) ? '' : ' ' + words(below, 1 + below(3))}"${below(2) ? ` "${words(below, 1 + below(4))}"` : ''}`;
/** Lines of a hierarchy. The first item is at the top, and each item has at most `breadth` items below it. */
const branches = (below: Below, n: number, depth: number, breadth: number, kind: (leaf: boolean) => string) => {
  const parent = [-1], level = [0], kids = [0]; for (let i = 1; i < n; i++) { const free = parent.flatMap((_, k) => level[k] < depth - 1 && kids[k] < breadth ? [k] : []); if (!free.length) break; const p = free[below(free.length)]; parent.push(p); level.push(level[p] + 1); kids.push(0); kids[p]++; }
  const show = (i: number): string[] => [`${'  '.repeat(level[i])}${kind(!kids[i])} ${text(below)}${i === 1 ? ' focal' : ''}`, ...parent.flatMap((p, k) => p === i ? show(k) : [])]; return show(0);
};
/** Makers for the types with a hierarchy, sets or layers. */
export const SETS: Maker[] = [
  below => file('tree', branches(below, 2 + below(18), 4, 5, () => 'node')),
  below => file('org-chart', [...branches(below, 2 + below(10), 4, 5, leaf => leaf ? ['team', 'person', 'gap', 'gate'][below(4)] : 'team'), ...times(below(3), () => `note "${words(below, 4 + below(14))}"`)]),
  below => file('nested', branches(below, 2 + below(9), 6, 4, () => 'level')),
  below => { const n = 2 + below(2), sized = below(2); return file('venn', [...times(n, i => `set s${i} ${text(below)}${sized ? ` size ${1 + below(90)}` : ''}`), `overlap s0 s1 "${words(below, 2)}"${n === 2 ? ' focal' : ''}`, ...(n === 3 ? [`overlap s0 s1 s2 "${words(below, 3)}" focal`, `overlap s1 s2 "${words(below, 2)}"`] : [])]); },
  below => file(below(2) ? 'pyramid' : 'layers', [...(below(2) ? [`axis "${words(below, 2)}"`] : []), ...times(3 + below(4), i => `layer ${text(below)}${i === 1 ? ' focal' : ''}`)]),
  below => { let v = 100 + below(90000); return file('funnel', ['unit "users"', ...times(3 + below(4), i => { v = below(v + 1); return `stage "${NAMES[i]} ${words(below, below(4))}" ${v}${i === 2 ? ' focal' : ''}`; })]); },
];
/** Makers for the boards and the blocks. */
export const BOARDS: Maker[] = [
  below => { const state = ['', '', '', ' waiting', ' done']; return file('kanban', times(2 + below(4), i => [`column "${NAMES[i]}"${below(2) ? ` limit ${1 + below(4)}` : ''}`, ...times(1 + below(2), k => `  card ${text(below)}${i === 1 && !k ? ' blocked' : state[below(5)]}`), ...(below(3) ? [] : [`  more ${1 + below(40)}`])]).flat()); },
  below => file('journey', [`persona "${words(below, 1 + below(6))}"`, ...times(3 + below(4), i => [`stage "${words(below, 1 + below(3))}" feeling ${['high', 'neutral', 'low'][below(3)]}`, `  action "${words(below, 1 + below(6))}"`, ...(below(2) ? [`  touchpoint "${words(below, 2)}"`] : []), ...(below(3) ? [] : [`  note "${words(below, 5)}"`]), ...(i === 1 && below(2) ? [`  pain "${words(below, 4)}"`] : [])]).flat()]),
  below => file('service-blueprint', times(4 + below(3), i => [`stage "${words(below, 1 + below(3))}"`, ...['customer', 'frontstage', 'backstage'].map(k => below(5) ? `  ${k} ${text(below)}` : `  ${k} "Not applicable"`), ...(below(2) ? [`  support ${text(below)}${i === 2 ? ' focal' : ''}`] : []), ...(below(3) ? [] : [`  evidence ${text(below)}`])]).flat()),
  below => file('story-map', [...times(1 + below(3), i => `release r${i} "${words(below, 1 + below(3))}"`), ...times(1 + below(5), i => [`activity "${NAMES[i]}"`, ...times(below(3), () => `  step "${words(below, 1 + below(3))}"`), ...times(1 + below(2), k => `  story ${text(below)} in r0${i || k ? '' : ' risk'}`)]).flat()]),
  below => file('requirement-traceability', times(1 + below(6), i => [`requirement "R-${i}" "${words(below, 2 + below(6))}" source "${words(below, 2)}"${below(2) ? ' citation "4.1"' : ''}${i ? '' : ' focal'}`, ...(below(3) ? [`  satisfied "D-${i}" "${words(below, 3)}"`] : []), ...(below(3) ? [`  verified "T-${i}" "${words(below, 3)}"`] : [])]).flat()),
  below => { const r = 2 + below(5); return file('dp-security-matrix', [...times(r, i => `role r${i} ${text(below)}`), ...times(2 + below(8), k => [`component "${NAMES[k]}"${below(2) ? ' "SQL"' : ''}`, ...times(r, i => `  access r${i} ${['full', 'rw', 'read', 'none'][below(4)]}${below(4) ? '' : ` "${words(below, 1 + below(3))}"`}${i + k ? '' : ' focal'}`)]).flat()]); },
  below => file('fishbone', [`effect "${words(below, 2 + below(6))}"`, ...times(2 + below(5), i => [`category "${NAMES[i]}"${i === 1 ? ' focal' : ''}`, ...times(1 + below(3), () => `  cause "${words(below, 1 + below(6))}"`)]).flat()]),
  below => { const bits = [8, 16, 32, 64][below(4)], out: number[] = []; for (let r = 1 + below(2); r > 0; r--) { const a = 1 + below(bits - 2), b = 1 + below(bits - a); out.push(a, b, ...(bits - a - b ? [bits - a - b] : [])); } return file('packet-structure', [`bits ${bits}`, 'source "Illustrative"', ...out.map((n, i) => `field "${NAMES[i]}" ${n}${i === 1 ? ' focal' : ''}`)]); },
];
/** Makers for the types that show time and order. */
export const ORDERS: Maker[] = [
  below => { const dates = below(2) > 0, n = 2 + below(8), date = (v: number) => new Date(Date.UTC(2020, 0, 1 + v)).toISOString().slice(0, 10), at = (v: number) => dates ? date(v) : `${v}`, wide = [20, 90, 700, 4000][below(4)], cut = below(3) ? 0 : wide * 3;
    const spot = () => { const v = below(wide); return cut && v > wide / 2 ? v + cut : v; }, whole = () => { const a = below(wide / 2), b = a + 1 + below(wide / 2); return `${at(a)} to ${at(cut && b > wide / 2 ? b + cut : b)}`; };
    return file('timeline', [...(dates ? [] : ['unit "km"']), ...times(n, i => `event "${words(below, 1 + below(4))}" ${at(i ? spot() : 0)}${below(3) ? '' : ` note "${words(below, 1 + below(4))}"`}${i === 1 ? ' focal "The first one"' : ''}`), ...times(below(5), () => `span "${words(below, 1 + below(3))}" ${whole()}`), ...(cut ? [`break ${at(Math.floor(wide / 2) + 1)} to ${at(Math.floor(wide / 2) + cut)}`] : [])]); },
  below => { const n = 2 + below(8), at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + 10 + below(below(2) ? 1000 : 60)); const basis = () => ['measured', 'surveyed', 'estimated'][below(3)], last = at.at(-1)!;
    return file('route-strip', ['unit "m"', ...at.map((v, i) => `site "${words(below, 1 + below(2))}" at ${v} as ${['terminal', 'station', 'junction', 'enclosure', 'chamber', 'support'][below(6)]} basis ${basis()}${i === 1 ? ' focal "Not built yet"' : ''}`), ...times(below(5), () => `drop "${NAMES[below(10)]}" at ${below(last + 1)} basis ${basis()}`), ...at.slice(1).flatMap((v, i) => i && !below(6) ? [] : [`span ${at[i]} to ${v} as ${['buried', 'duct', 'aerial', 'surface', 'indoor', 'subsea'][below(6)]} basis ${basis()}`]).slice(0, 8)]); },
  below => { const n = 3 + below(5), k = below(n); return file('steps', times(n, i => `step ${text(below)}${i === k ? ` focal${below(2) ? ' "Two experts read it"' : ''}` : ''}`)); },
  below => { const n = 1 + below(4), lines = ['branch b0 "main"', 'commit c0 on b0', ...times(n, i => `branch b${i + 1} "${['feat/', 'fix/'][below(2)]}${NAMES[i].toLowerCase()}" from c0`)], on = [0], head: number[] = times(n + 1, i => i ? -1 : 0), last = 4 + below(12);
    for (let i = 1; i < last; i++) { const b = below(n + 1), from = below(n + 1), more = `${below(3) ? '' : ` tag "v1.${i}"`}${i === 3 ? ' focal "Goes to customers"' : ''}`, name = below(2) ? ` "${words(below, 1 + below(3))}"` : ''; lines.push(head[from] >= 0 && on[head[from]] !== b ? `merge c${i}${name} on b${b} from c${head[from]}${more}` : `commit c${i}${name} on b${b}${more}`); on[i] = b; head[b] = i; } return file('git-graph', lines); },
  below => { const offices = 1 + below(4), docs = 1 + below(3), at: number[] = [], lines = [...times(offices, i => `office o${i} "${NAMES[i]}"`), ...times(docs, i => `document d${i} "${NAMES[i + 4]} form"${below(2) ? ` copies ${1 + below(3)} source "Citizen"` : ''}${below(2) ? ' final "In the archive"' : ''}`)]; let moves = 0, total = 0;
    const steps = 2 + below(8); for (let s = 0; s < steps; s++) { lines.push(`step "${words(below, 1 + below(5))}" by "Clerk"${below(2) ? ' time "2 days"' : ''}${s === 1 ? ' focal "The longest wait"' : ''}`);
      for (let k = 1 + below(3); k > 0 && total < 24; k--, total++) { const d = below(docs), o = below(offices); if (at[d] === undefined) { at[d] = o; lines.push(`  create d${d} at o${o}`); continue; } const other = at.findIndex((v, i) => v !== undefined && i !== d);
        if (below(2) && at[d] !== o && moves < 6) { moves++; at[d] = o; lines.push(`  move d${d} to o${o}`); } else if (other >= 0 && !below(3)) lines.push(`  copy d${d} to d${other}`); else lines.push(`  ${['handle', 'inspect', 'delay', 'file', 'destroy'][below(5)]} d${d}${below(2) ? ` "${words(below, 1 + below(4))}"` : ''}`); } }
    return file('procedure-chart', lines); },
  below => file('event-modeling', times(2 + below(5), i => [`stage "${words(below, 1 + below(3))}"`, ...['command', 'event', 'view'].flatMap(k => k === 'event' || below(3) ? [`  ${k} "${words(below, 1 + below(5))}"${i === 1 && k === 'event' ? ' focal "All other stages wait for this"' : ''}`] : [])]).flat()),
];

const row = (below: Below, n: number, top = 100) => times(n, () => below(6) ? below(top * 10) / 10 : 0).join(' ');
const columns = (n: number, word = 'C') => `columns ${times(n, i => `"${word}${i + 1}"`).join(' ')}`;
const order = (below: Below, n: number) => { const list = times(n, i => i); for (let i = n - 1; i > 0; i--) { const j = below(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
const focus = (below: Below, n: number) => { const k = below(n + 1); return (i: number) => i === k ? ' focal' : ''; };

/** One maker for each chart. */
export const CHARTS: Maker[] = [
  below => { const n = 2 + below(7), two = below(2), f = focus(below, n); return file('bar', ['unit "t"', ...(two ? [columns(2)] : []), ...times(n, i => `bar "${NAMES[i]}" ${row(below, 1 + two, 1000)}${f(i)}`)]); },
  below => { const n = 2 + below(7), k = 2 + below(4); return file('stacked-bar', ['unit "t"', columns(k, 'Part '), ...times(n, i => `bar "${NAMES[i]}" ${row(below, k)}`)]); },
  below => { const n = 4 + below(5); return file('dumbbell', ['unit "t"', columns(2), ...times(n, i => `row "${NAMES[i]}" ${row(below, 2)}`)]); },
  below => { const n = 1 + below(5), k = 2 + below(11), f = focus(below, n); return file('line', ['unit "t"', columns(k), ...times(n, i => `series "${NAMES[i]}" ${row(below, k)}${f(i)}`)]); },
  below => { const n = 4 + below(7), f = focus(below, n); return file('slopegraph', ['unit "t"', columns(2), ...times(n, i => `series "${NAMES[i]}" ${row(below, 2)}${f(i)}`)]); },
  below => { const n = 3 + below(8), k = 6 + below(12), f = focus(below, n); return file('ridgeline', ['unit "t"', columns(k), ...times(n, i => `series "${NAMES[i]}" ${row(below, k)}${f(i)}`)]); },
  below => { const n = 4 + below(5), k = 3 + below(5), f = focus(below, n), ranks = times(k, () => order(below, n)); return file('bump', [columns(k), ...times(n, i => `series "${NAMES[i]}" ${ranks.map(r => r[i] + 1).join(' ')}${f(i)}`)]); },
  below => { const n = 5 + below(6), f = focus(below, n); return file('scatter', ['x "a"', 'y "b"', ...times(n, i => `point "${NAMES[i]}" x ${below(900) / 10} y ${below(9000)}${f(i)}`)]); },
  below => { const n = 5 + below(6), f = focus(below, n); return file('bubble', ['x "a"', 'y "b"', 'size "c"', ...times(n, i => `point "${NAMES[i]}" x ${below(900) / 10} y ${below(9000)} size ${1 + below(500)}${f(i)}`)]); },
  below => { const n = below(4), f = focus(below, n); return file('beeswarm', ['unit "t"', `values ${times(20 + below(80), () => below(500) + below(500)).join(' ')}`, ...times(n, i => `point "${NAMES[i]}" ${below(1200)}${f(i)}`)]); },
  below => { const n = 2 + below(7), f = focus(below, n); return file('box-plot', ['unit "t"', ...times(n, i => { let v = below(100); const [low, q1, median, q3, high] = times(5, () => v += below(60)); return `box "${NAMES[i]}" low ${low} q1 ${q1} median ${median} q3 ${q3} high ${high}${f(i)}`; })]); },
  below => { const n = 3 + below(5), k = 3 + below(6), hot = below(n + 1); return file('heatmap', ['unit "t"', columns(k), ...times(n, i => `row "${NAMES[i]}" ${row(below, k)}${i === hot ? ` focal "C${1 + below(k)}" "The most calls"` : ''}`)]); },
  below => { const n = 4 + below(5), f = focus(below, n); return file('treemap', [`unit "${below(2) ? 'kB' : 'DKK thousand'}"`, ...times(n, i => `part "${NAMES[i]}" ${below(4) ? 20 + below(300) : 1 + below(1000)}${f(i)}`)]); },
  below => { const n = 3 + below(6), k = 2 + below(4), hot = below(n + 1); return file('marimekko', ['unit "t"', columns(k), ...times(n, i => `group "${NAMES[i]}" ${1 + below(90)} ${row(below, k - 1)}${i === hot ? ' focal "C1" "It is new"' : ''}`)]); },
  below => { const n = below(101); return file('unit-grid', ['unit "systems"', `filled ${n} "${NAMES[below(9)]}"${n > 3 && below(2) ? ' focal 3 "The first one"' : ''}`]); },
  below => { const n = 1 + below(5), k = 3 + below(3), f = focus(below, n); return file('radar', ['scale 100', columns(k, 'Axis '), ...times(n, i => `series "${NAMES[i]}" ${row(below, k)}${f(i)}`)]); },
  below => { const n = 4 + below(5), f = focus(below, n); return file('polar', ['unit "t"', 'scale 100', ...times(n, i => `ray "${NAMES[i]}" ${row(below, 1)}${f(i)}`)]); },
  below => { const n = 2 + below(11), f = focus(below, n); return file('quadrant', ['x "Easy" "Hard"', 'y "Small" "Large"', ...times(n, i => `item "${NAMES[i % NAMES.length]}${i < NAMES.length ? '' : ' B'}" x ${below(101) / 100} y ${below(101) / 100}${f(i)}`)]); },
  below => { const f = focus(below, 4); return file('scenarios', ['x "Few rules" "Many rules"', 'y "Slow growth" "Fast growth"', ...['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((at, i) => `scenario ${at} "${NAMES[i]}" "${'Each company does the work in a new way. '.repeat(1 + below(3)).trim()}"${f(i)}`)]); },
  below => { const n = 2 + below(4), f = focus(below, n), pair = n > 3 && below(2); return file('exploded', times(n, i => `part "${NAMES[i]}"${below(2) ? ' "a sub text"' : ''} size ${20 + below(180)} ${20 + below(180)} ${2 + below(30)}${pair ? ` level ${i < 2 ? i + 1 : i}` : ''}${['', ' round', ' corner 8'][below(3)]}${f(i)}`)); },
];

/** Makers for the types that are not in diagram-design. */
export const NEW: Maker[] = [
  below => { const max = 2 + below(4), leaf = (i: number) => `capability ${text(below).split('" ')[0].replace(/"?$/, '"')}${below(6) ? ` level ${below(max + 1)}` : ''}${i ? '' : ' focal "The most important one"'}`; let n = 0;
    return file('capability-map', [`scale "Maturity" ${max}`, ...times(2 + below(5), i => below(3) ? [`group "${NAMES[i]}${below(3) ? '' : ' ' + words(below, 3)}"`, ...times(1 + below(3), k => below(2) ? [`  group "${words(below, 1 + below(3))}"`, ...times(1 + below(5), () => `    ${leaf(n++)}`)] : [`  ${leaf(n++)}`]).flat()] : [leaf(n++)]).flat(), `capability "Last" level 1`, `capability "Very last" level 0`]); },
  below => { const r = 2 + below(6), kinds = ['consulted', 'informed', 'responsible']; return file('raci', [...times(r, i => `role r${i} ${text(below)}`), ...times(2 + below(8), t => { const list = order(below, r), a = list.shift()!, by = new Map<string, number[]>([['responsible', [below(2) ? a : list.shift()!]]]);
    for (const x of list) if (below(3)) { const k = kinds[below(3)]; by.set(k, [...by.get(k) ?? [], x]); } return [`task "${words(below, 1 + below(7))}"${t === 1 ? ' focal "A short reason"' : ''}`, `  accountable r${a}`, ...[...by].map(([k, v]) => `  ${k} ${v.map(x => `r${x}`).join(' ')}`)]; }).flat()]); },
  below => { const n = 2 + below(5), f = focus(below, n); return file('comparison', [...times(n, i => `option ${text(below)}${f(i)}${f(i) ? ' "The best for all"' : ''}`), ...times(2 + below(8), () => `criterion ${text(below)} ${times(n, () => below(5)).join(' ')}`)]); },
  below => file('mindmap', [`centre "${words(below, 1 + below(5))}"`, ...times(2 + below(6), () => below(3) ? branches(below, 1 + below(7), 4, 4, () => 'branch').map(l => l.replace(/^(\s*branch "[^"]*").*?( focal)?$/, '$1')) : [`branch "${words(below, 2)}"`]).flat().map((l, i) => i === 1 ? l + ' focal "A reason"' : l)]),
  below => file('decision-tree', ['unit "euro"', `decision "${words(below, 2 + below(6))}"`, ...times(2 + below(3), i => { const n = 1 + below(3), p = [[1], [0.4, 0.6], [0.2, 0.3, 0.5]][n - 1]; return [`  option "${NAMES[i]}${below(2) ? '' : ' ' + words(below, 4)}"${below(2) ? ` cost ${below(900)}` : ''}`, ...p.map(v => `    outcome "${words(below, 1 + below(5))}" p ${v} value ${below(9000) - 3000}`)]; }).flat()]),
  below => { const n = 3 + below(7), size = Math.min(n, 2 + below(5)), rest = n - size, links = new Map<string, string>(), sign = () => `${below(3) ? 'same' : 'opposite'}${below(6) ? '' : ' delay'}`, ring = (list: number[]) => list.forEach((a, i) => { const k = `f${a} -> f${list[(i + 1) % list.length]}`; if (!links.has(k)) links.set(k, sign()); });
    const one = times(size, i => i), two = [...(below(2) && size > 2 ? [0, 1] : [0]), ...times(rest, i => size + i)]; ring(one); if (two.length > 1) ring(two); return file('causal-loop', [...times(n, i => `factor f${i} "${NAMES[i]}${below(3) ? '' : ' ' + words(below, 2)}"${i ? '' : ' focal "Here"'}`), ...[...links].map(([k, v]) => `${k} ${v}`), `loop "First" ${one.map(i => 'f' + i).join(' ')}`, ...(two.length > 1 ? [`loop "${words(below, 2)}" ${two.map(i => 'f' + i).join(' ')}`] : [])]); },
];

const label = (i: number) => `${NAMES[i % NAMES.length]}${i < NAMES.length ? '' : ` ${1 + Math.floor(i / NAMES.length)}`}`;
/** Makers for the types of version 1.1. Some of the diagrams have the maximum size. */
export const NEWER: Maker[] = [
  below => { const a = 1 + below(5), c = 2 + below(12), used = new Set<string>(), lines = [...times(a, i => `actor a${i} "${label(i)}"`), `system "${words(below, 1 + below(4))}"`, ...times(c, i => `  case c${i} "${words(below, 1 + below(5))}"${i === 1 ? ' focal' : ''}`)], add = (x: string, y: string, more = '') => { if (x !== y && !used.has(`${x} ${y}`)) { used.add(`${x} ${y}`); lines.push(`${x} -> ${y}${more}`); } };
    times(c, i => i && below(3) === 0 ? add(`c${below(i)}`, `c${i}`, below(2) ? ' includes' : ' extends') : add(`a${below(a)}`, `c${i}`)); times(a, i => add(`a${i}`, `c${below(c)}`)); return file('use-case', lines); },
  below => { const n = 1 + below(5), h = n + below(11); return file('network', [...times(n, i => `net n${i} "${words(below, 1 + below(3))}"${below(4) ? ` "10.0.${i}.0/24"` : ''}`), ...times(h, i => [`host h${i} ${text(below)}${i === 1 ? ' focal' : ''}`, ...times(n, k => k).filter(k => k === i % n || k === i % n + 1 && !below(3) || !below(9)).slice(0, 4).map(k => `  on n${k}${below(4) ? ` "10.0.${k}.${i + 1}"` : ''}`)]).flat()]); },
  below => { let left = 2 + below(40); const mark = () => `${below(2) ? ` "${words(below, 1 + below(6))}"` : ''}${['', '', ' new', ' changed', ' removed'][below(5)]}`, inside = (depth: number): string[] => times(1 + below(5), i => { if (left-- <= 0) return []; const at = '  '.repeat(depth); return depth < 6 && below(2) ? [`${at}folder "${words(below, 1).toLowerCase()}-${i}"${mark()}`, ...inside(depth + 1)] : [`${at}file "${words(below, 1).toLowerCase()}${i}.ts"${mark()}`]; }).flat();
    return file('file-tree', [`folder "root"${mark()}`, ...inside(1)]); },
  below => { const n = 1 + below(4), sizes = times(n, () => 2 + below(3)), kind = times(n, () => below(2)), edges = sizes.map(s => times(s - 1, i => (i + 1) * (10 + below(90)) * (i + 1))), value = (k: number, v: number) => !kind[k] ? `Value ${v + 1}` : v === 0 ? `< ${edges[k][0]}` : v === sizes[k] - 1 ? `>= ${edges[k][v - 1]}` : `${edges[k][v - 1]} to ${edges[k][v]}`; const rules: string[] = [];
    const split = (at: number, row: string[]) => { if (at === n || at && !below(3)) { rules.push(`rule ${[...row, ...times(n - at, () => '-')].map(x => `"${x}"`).join(' ')} gives "${words(below, 1 + below(4))}"${rules.length === 1 ? ' focal' : ''}`); return; } times(sizes[at], v => split(at + 1, [...row, value(at, v)])); }; split(0, []);
    return file('decision-table', [...sizes.map((s, k) => kind[k] ? `range "${words(below, 1 + below(3))}"` : `input "${words(below, 1 + below(3))}" ${times(s, v => `"Value ${v + 1}"`).join(' ')}`), `output "${words(below, 1 + below(3))}"`, ...rules]); },
  below => { let left = 2 + below(16), hot = 0; const before = below(2), values = below(4), inside = (depth: number, sum: boolean): string[] => { const at = '  '.repeat(depth), parts = depth < 4 && left > 2 && (depth === 0 || below(2)) ? 2 + below(3) : 0; left--; const minus = depth && sum && !below(4) ? ' minus' : '', op = below(2) > 0;
      return [`${at}driver "${words(below, 1 + below(4))}"${below(2) ? ` "${['euro', '%', 'a month', 'thousand hours'][below(4)]}"` : ''}${parts ? op ? ' sum' : ' product' : values ? ` now ${1 + below(900) / 10}${before ? ` before ${1 + below(900) / 10}` : ''}` : ''}${minus}${depth === 1 && !hot++ ? ' focal' : ''}`, ...times(parts, () => inside(depth + 1, op)).flat()]; }; return file('driver-tree', inside(0, false)); },
  below => { const n = 2 + below(10); return file('value-stream', ['unit "hours"', ...times(n, i => [`step ${text(below)} work ${below(400) / 10}`, ...(i < n - 1 && below(4) ? [`wait ${below(3000) / 10}${below(3) ? ` "${words(below, 1 + below(4))}"` : ''}`] : [])]).flat()]); },
  below => { let left = 2 + below(24); const inside = (depth: number, a: number, b: number): string[] => { left--; const at = '  '.repeat(depth), out = [`${at}span ${text(below)} from ${a} to ${b}`]; let x = a; for (let k = depth < 5 ? below(5) : 0; k > 0 && left > 0 && b - x > 4; k--) { const s = x + below(Math.floor((b - x) / 3)), e = s + 1 + below(b - s); out.push(...inside(depth + 1, s, e)); if (below(2)) x = e; } return out; }; return file('trace', ['unit "ms"', ...inside(0, 0, 50 + below(5000))]); },
  below => { const base = below(200) - 60, f = focus(below, 10); return file('tornado', ['unit "million euro"', `base ${base}`, ...times(2 + below(12), i => { const a = below(300) / 10, b = below(300) / 10; return `factor "${words(below, 1 + below(5))}" low ${+(base - a).toFixed(1)} high ${+(base + b + (a + b ? 0 : 1)).toFixed(1)}${below(2) ? ` from "${-1 - below(20)}%" to "+${1 + below(200)}%"` : ''}${f(i)}`; })]); },
  below => { const n = 2 + below(below(3) ? 16 : 53), top = [3, 12, 90, 4000][below(4)], day = (w: number, d = 0) => new Date(Date.UTC(2024, 0, 1 + 7 * w + d)).toISOString().slice(0, 10), start = below(60); return file('calendar', ['unit "visits"', ...times(n, w => w && !below(12) && w < n - 1 ? [] : [`week ${day(start + w)} ${times(w === n - 1 ? 1 + below(7) : 7, () => below(4) ? below(top) : 0).join(' ')}`]).flat(), ...times(below(5), i => `marker "${words(below, 1 + below(4))}" ${day(start + (i * 5) % (n - 1), below(7))}`)]); },
  below => { let left = 1 + below(24); const item = (depth: number): string[] => { const at = '  '.repeat(depth), k = depth < 5 && left > 1 ? below(7) : 6; if (k > 3) { left--; return [`${at}${below(2) ? 'token' : 'name'} "${['--out', '->', 'number', ',', 'the name of a file', '(', 'expression'][below(7)]}"`]; } const n = k ? 1 + below(3) : 2 + below(3);
      return [`${at}${['choice', 'optional', below(2) ? 'repeat ","' : 'repeat', 'sequence'][k]}`, ...times(n, () => item(depth + 1)).flat()]; }; return file('railroad', times(1 + below(6), () => item(0)).flat()); },
  below => { const n = 2 + below(4), stops: { id: string; line: number }[] = [], lines: string[] = []; times(n, l => { lines.push(`line "${label(l)}"${l === 1 ? ' focal' : ''}`); const other = stops.filter(() => below(4) === 0).slice(0, 2); times(2 + below(4), k => { const id = `s${stops.length}`; lines.push(`  stop ${id} "${words(below, 1 + below(4))}"`); stops.push({ id, line: l }); if (other[k] && other[k].line !== l) lines.push(`  via ${other[k].id}`); }); }); return file('transit-map', lines); },
  below => { const n = 2 + below(9), at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + 1 + below(40)); const show = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    return file('train-graph', ['unit "km"', ...at.map((v, i) => `station s${i} "${label(i)}" at ${v}`), ...times(1 + below(9), t => { let m = 300 + below(500); const back = below(2), go = back ? times(n, i => n - 1 - i) : times(n, i => i), some = go.filter((s, i) => i === 0 || i === n - 1 || below(3)); return [`train "${['S', 'X', 'IC '][below(3)]}${t + 1}"${t === 2 ? ' focal' : ''}`, ...some.map((s, i) => { if (i) m += 1 + Math.abs(at[s] - at[some[i - 1]]) * (1 + below(2)); const a = m; if (i && i < some.length - 1 && below(2)) m += 1 + below(9); return `  stop s${s} ${show(a)}${m > a ? ` ${show(m)}` : ''}`; })]; }).flat()]); },
  below => { const n = 2 + below(16), free = times(n, i => `i${i}`), lines = [...(below(2) ? [`serves ${1 + below(12)}`] : []), ...times(below(3), () => `before "${words(below, 3 + below(8))}"`), ...times(n, i => `item i${i} "${words(below, 1 + below(3))}"${below(4) ? ` "${1 + below(900)} g"` : ''}`)], timed = below(3); let k = 0; const most = 1 + below(12);
    while (free.length > 1 || !k || k < most && below(2)) { const use = k >= most - 1 ? free.splice(0) : times(Math.min(free.length, 1 + below(4)), () => free.splice(below(free.length), 1)[0]); lines.push(`step t${k} "${words(below, 1 + below(5))}" ${use.join(' ')}${timed ? ` minutes ${below(90)}` : ''}${k === 1 ? ' focal' : ''}`); free.push(`t${k++}`); } return file('recipe', lines); },
];
