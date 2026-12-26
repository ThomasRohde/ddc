// Each wrong change must give the expected error, and a damaged file must never stop the checker with a crash.
import { MERMAID_TYPES } from '../scripts/real.ts';
import { broken, SUBJECTS } from '../site/subjects.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { check } from '../src/index.ts';

const dir = new URL('../examples/', import.meta.url), names = fs.readdirSync(dir).filter(f => f.endsWith('.dd'));
const example = (name: string) => fs.readFileSync(new URL(name.replace(/(\.dd)?$/, '.dd'), dir), 'utf8');
const cases: [string, string | RegExp, string, RegExp][] = [
  ['flowchart', 'data -> vendor "NO"', 'data -> vendor', /must have a label/],
  ['state', ' initial', '', /Mark exactly one/],
  ['medallion', 'raw -> clean', 'raw -> gold', /next tier/],
  ['sankey', 'e2e -> pass 4000', 'e2e -> pass 4100', /receives 5000, but sends 5100/],
  ['db-schema', 'references customers id', 'references customers key', /has no column "key"/],
  ['db-schema', 'references customers id', 'references orders customer_id', /refers to itself/],
  ['axonometric-plan', 'wall at 300 0 to 306 260', 'wall at 100 0 to 106 260', /overlaps the box/],
  ['axonometric-plan', 'wall at 300 0 to 306 260', 'wall at 100 0 to 306 260', /must be long and straight/],
  ['sbgn', 'v1 -> bio', 'v1 -> bcar', /Add "return"/],
  ['sbgn', 'v1 -> bio', 'bcar -> bio', /Put a process between/],
  ['schedule-network', 'docs -> test', 'docs -> test\ntest -> scope', /cannot have a loop/],
  ['dependency', ' return focal', ' focal', /Add "return"/],
  ['arc-diagram', 'cart -> pricing', 'pricing -> cart', /Change the order/],
  ['git-graph', 'on main from h1', 'on main from c2', /different branch/],
  ['git-graph', 'on main from h1', 'on main from rel', /this must be the id of a commit or a merge/],
  ['procedure-chart', 'create voucher at finance', 'handle voucher', /does not exist yet/],
  ['packet-structure', '"Checksum" 16', '"Checksum" 12', /"Reserved" field of 4 bits/],
  ['packet-structure', '"Source port" 16', '"Source port" 20', /only 12 bits left/],
  ['dp-security-matrix', '  access sci read "SELECT"\n', '', /no line for the role "sci"/],
  ['dp-security-matrix', 'access eng rw\n', 'access eng write\n', /not correct here/],
  ['bump', '"zod" 4 2 1 1', '"zod" 4 2 1 2', /Use each rank/],
  ['heatmap', '1 0 2 1', '1 0 2', /has 3 values, but there are 4 columns/],
  ['heatmap', 'focal "Sprint 3"', 'focal "Sprint 5"', /is not a column/],
  ['box-plot', 'median 150', 'median 50', /must increase/],
  ['funnel', '900', '1900', /more than the stage before/],
  ['waterfall', '"2027 budget" 286', '"2027 budget" 290', /the bars before it give 286/],
  ['gantt', 'to 2027-01-15', 'to 2027-01-02', /before the start/],
  ['gantt', '2027-01-15', '2027-02-30', /not a real date/],
  ['timeline', '2026-10-01', '40', /dates only, or numbers only/],
  ['route-strip', 'at 1900', 'at 1200', /in the break/],
  ['route-strip', 'break 700 to 1500', 'break 1800 to 2500', /nothing after it/],
  ['route-strip', 'span 400 to 1900', 'span 0 to 1900', /at the same place/],
  ['nested', '"Leaked key" focal', '"Leaked key" focal\nlevel "Other"', /only one item at the top/],
  ['kanban', 'column "Done"\n  card "Remove', 'card "Remove', /cannot be at the top level/],
  ['service-blueprint', /  frontstage .*\n/g, '', /no stage has a "frontstage" line/],
  ['axonometric-plan', 'at 40 120 size 80', 'at 40 60 size 80', /overlaps the box/],
  ['containment', 'for db', 'for pay', /must be the id of a managed/],
  ['quadrant', 'y 0.9', 'y 9', /from 0 to 1/],
  ['process', 'at clean', 'at cleen', /Did you mean "clean"/],
  ['radar', '6 8 9 9 7', '6 8 9 9 17', /not between 0 and 10/],
  ['sequence', 'sequence "', 'sequnce "', /Did you mean "sequence"/],
  ['raci', '  responsible legal\n', '', /nobody does/],
  ['raci', 'accountable cfo', 'accountable cfo ops', /exactly one/],
  ['raci', 'consulted it ops', 'consulted it buyer', /already "(accountable|responsible)"/],
  ['comparison', '0 2 3 4', '0 2 3', /has 3 numbers, but there are 4 options/],
  ['comparison', '0 2 3 4', '0 2 3 5', /from 0 to 4/],
  ['capability-map', 'level 5', 'level 6', /from 0 to 5/],
  ['capability-map', 'scale "Maturity" 5\n', '', /needs a scale/],
  ['mindmap', 'branch "Weather"\n  branch', 'centre "Weather"\nbranch', /The limit is 1/],
  ['decision-tree', 'p 0.7', 'p 0.8', /add up to 1.1/],
  ['decision-tree', 'cost 250', 'cost -250', /cannot be less than 0/],
  ['causal-loop', 'load speed joy', 'speed load joy', /there is no such arrow/],
  ['causal-loop', 'users talk signups', 'talk signups', /"signups -> talk"/],
  ['use-case', 'borrow -> card includes', 'borrow -> card', /Add "includes" if/],
  ['use-case', 'bank -> fine', 'fine -> bank', /Write: bank -> fine/],
  ['use-case', 'bank -> fine', 'bank -> fine includes', /this arrow has no word/],
  ['use-case', 'borrow -> card includes', 'borrow -> card includes\ncard -> borrow extends', /loop/],
  ['network', '10.0.1.20', '10.0.2.20', /is not in "Application" \(10\.0\.1\.0\/24\)/],
  ['network', '10.0.1.20', '10.0.1.30', /used two times in "Application"/],
  ['network', '10.0.1.0/24', '10.0.1.0/33', /not a correct range/],
  ['network', '10.0.1.20', '10.0.1.300', /is not an address/],
  ['network', '  on app "10.0.1.20"', '  on app "10.0.1.20"\n  on app "10.0.1.21"', /already, on line/],
  ['file-tree', ' new focal', ' new removed focal', /Write only one of them/],
  ['decision-table', 'rule "Business" "< 1000" "-" gives "None"\n', '', /no rule for .*Business/],
  ['decision-table', '"1000 to 5000"', '"1000 to 6000"', /are both true for/],
  ['decision-table', '"Private" "< 500" "-"', '"Private" "< 500"', /2 conditions, but there are 3 inputs/],
  ['decision-table', '"Private" "< 500" "-"', '"Privat" "< 500" "-"', /Did you mean "Private"/],
  ['decision-table', '"< 500"', '"under 500"', /is not a range/],
  ['decision-table', /$/, 'otherwise "None"\n', /have all cases already/],
  ['driver-tree', '"a month" sum', '"a month"', /Add "sum" if you add the parts/],
  ['driver-tree', '"a month" sum', '"a month" sum now 5', /the program calculates/],
  ['driver-tree', 'now 2.5 before 3', 'now 2.5', /has no "before"/],
  ['driver-tree', 'now 2.5 before 3', 'now 2.5 before 3 minus', /only for a part of a "sum"/],
  ['value-stream', 'wait 8 "Review board"', 'wait 8 "Review board"\nwait 2', /is also a wait/],
  ['value-stream', 'step "Release" "Operations" work 0.5\n', '', /must end with a step/],
  ['trace', 'from 75 to 170', 'from 75 to 190', /add "async" if the parent does not wait/],
  ['trace', 'from 75 to 170', 'from 75 to 70', /The end must be after the start/],
  ['trace', '  span "Send receipt"', 'span "Send receipt"', /only one/],
  ['tornado', 'low 24 high 58', 'low 58 high 24', /must be less than "high"/],
  ['tornado', 'low 24 high 58', 'low 44 high 58', /The base must be between them/],
  ['calendar', 'week 2027-02-08', 'week 2027-02-09', /is not a Monday\. The Monday of this week is 2027-02-08/],
  ['calendar', 'week 2027-02-08 2 1', 'week 2027-02-08 2', /6 numbers\. Write 7/],
  ['calendar', 'starts" 2027-03-08', 'starts" 2028-03-08', /there is no number for/],
  ['railroad', '      token "async"\n      token "return"\n      token "focal"\n', '', /choice/],
  ['transit-map', '  stop wallet "Wallets"\n  via basket', '  stop wallet "Wallets"\n  via launch\n  via basket', /two times|loop/],
  ['train-graph', 'stop market 06:46 06:47', 'stop market 06:47 06:46', /go forward/],
  ['train-graph', 'stop market 06:46 06:47', 'stop market 2027-01-15T06:46', /some have no day/],
  ['train-graph', 'at 9', 'at 26', /at the same distance/],
  ['recipe', 'fry beef', 'fry beef oil', /goes into "Fry" already/],
  ['recipe', 'step fry "Fry" oil onion', 'step fry "Fry" oil', /no step uses "Onion, chopped"/],
  ['recipe', 'minutes 8', '', /has no "minutes"/],
  ['roadmap', 'from "Q3 2027" to "Q4 2027" after id', 'from "Q2 2027" to "Q4 2027" after id', /Start it in "Q3 2027" or later/],
  ['roadmap', 'from "Q1 2027" to "Q2 2027"', 'from "Q2 2027" to "Q1 2027"', /before it starts/],
  ['roadmap', 'in "Q4 2027"', 'in "Q4 2072"', /is not a column.*Use: Q1 2027/],
  ['scorecard', '91 92 92 94 95 96', '91 92 92 94 95', /has 5 values, but there are 6 columns/],
  ['combo', '18.2 17.9', '17.9', /has 5 values, but there are 6 columns/],
  ['combo', 'growth "2021" to "2026"', 'growth "2026" to "2021"', /Write: growth "2021" to "2026"/],
  ['combo', 'growth "2021" to "2026"', 'growth "2021" to "2027"', /"2027" is not a column/],
  ['forecast', 'base 84 93', 'base 93', /there are 11 columns/],
  ['forecast', '78 81', '88 81', /"low" cannot be more than "base"/],
  ['forecast', '90 106', '80 106', /"high" cannot be less than "base"/],
  ['cost-curve', 'cost 38 size 22', 'cost 38 size 0', /size must be more than 0/],
  ['range', '420 to 540 mid 480', '540 to 420 mid 480', /Write the smaller number first/],
  ['range', '420 to 540 mid 480', '420 to 540 mid 580', /must be in the range/],
  ['issue-tree', 'issue "Do we earn less?"', 'issue "Do we earn less?" no', /Remove "no"/],
  ['issue-tree', 'issue "Do we earn less?"', 'issue "Do we earn less?" "Look at it"', /on each of them/],
  ['issue-tree', 'owner "Li"', 'owner "Li" yes no', /not the two/],
  ['risk-matrix', 'likelihood 4 impact 5', 'likelihood 6 impact 5', /whole number from 1 to 5/],
  ['maturity', 'now 3.5 target 4', 'now 3.5 target 3', /cannot be less/],
  ['maturity', 'now 3.5 target 4', 'now 3.5 target 6', /level from 1 to 5/],
  ['tech-radar', 'item "PostgreSQL" ring "Use"', 'item "PostgreSQL" ring "Used"', /is not a ring.*Use: Use, Try, Study, Stop/],
  ['tech-radar', 'ring "Study" new', 'ring "Study" new in', /only one of them/],
  ['tech-radar', 'rings "Use" "Try" "Study" "Stop"', 'rings "Use" "Try"', /Write 3 to 5/],
  ['survey', '28 34 18 14 6', '0 0 0 0 0', /all numbers are 0/],
  ['pareto', '"Customs" 24', '"Customs" -24', /cannot be less than 0/],
  ['expectation-curve', 'years 10', 'years -1', /cannot be less than 0/],
];

for (const [name, from, to, want] of cases) test(`${name}: ${want.source}`, () => {
  const text = example(name), changed = text.replace(from, to);
  assert.notEqual(changed, text, 'the change did nothing');
  const errors = check(changed).errors.map(e => e.msg);
  assert.ok(errors.some(e => want.test(e)), `got ${JSON.stringify(errors)}`);
});

test('two loops through one item give two errors', () => {
  const errors = check('architecture "x"\nabout "y"\nservice a "A"\nservice b "B"\nservice c "C"\nservice d "D"\nservice e "E"\na -> b "1"\nb -> c "2"\nc -> a "3"\nc -> d "4"\nd -> e "5"\ne -> c "6"\n').errors;
  assert.deepEqual(errors.map(e => e.line), [10, 13]);
});
test('two items can send each other one arrow without "return"', () => {
  assert.deepEqual(check('architecture "x"\nabout "y"\nservice a "A"\nstore b "B"\na -> b "write"\nb -> a "read"\n').errors, []);
});

test('all examples are correct', () => { for (const f of names) assert.deepEqual(check(example(f)).errors, [], f); });

test('a damaged file never stops the checker', () => {
  for (const f of names) {
    const lines = example(f).split('\n');
    lines.forEach((line, i) => {
      const words = line.split(' ');
      for (const damaged of [null, line + ' 5', '  ' + line, line.replace(/"/, ''), words.slice(0, -1).join(' '), [...words].reverse().join(' '), line.trimStart(), line + '\n' + line]) {
        const copy = [...lines]; if (damaged === null) copy.splice(i, 1); else copy[i] = damaged;
        try { check(copy.join('\n')); } catch (e) { assert.fail(`${f}:${i + 1} ${JSON.stringify(damaged)}: ${(e as Error).stack}`); }
      }
    });
  }
});

const chart = (type: string, ...lines: string[]) => check([`${type} "T"`, 'about "T."', ...lines].join('\n') + '\n').errors.map(e => `${e.line}: ${e.msg}`).join('\n');
test('the marks on a chart have rules', () => {
  const bars = ['unit "DKK"', 'bar "2025" 4', 'bar "2026" 5'], parts = ['unit "DKK"', 'columns "A" "B"', 'bar "2025" 4 1', 'bar "2026" 5 2'];
  assert.equal(chart('bar', ...bars, 'growth "2025" to "2026"', 'difference "2025" to "2026"', 'limit 4.5 "Target"', 'source "Accounts"'), '');
  assert.match(chart('bar', ...bars, 'growth "2025" to "2027"'), /^6: "2027" is not the name of a "bar"/);
  assert.match(chart('bar', ...bars, 'difference "2026" to "2025"'), /Write: difference "2025" to "2026"/);
  assert.match(chart('stacked-bar', ...parts, 'share', 'growth "2025" to "2026"'), /"growth" shows nothing/); assert.equal(chart('stacked-bar', ...parts, 'share'), '');
  assert.match(chart('quadrant', 'x "a" "b"', 'y "c" "d"', 'size "DKK"', 'item "E" x 0.5 y 0.5 size 4', 'item "F" x 0.2 y 0.5'), /"F" has no "size"/);
  assert.match(chart('quadrant', 'x "a" "b"', 'y "c" "d"', 'item "E" x 0.5 y 0.5 size 4', 'item "F" x 0.2 y 0.5 size 3'), /say what the sizes are/);
  assert.match(chart('quadrant', 'x "a" "b"', 'y "c" "d"', 'grid 4', 'item "E" x 0.5 y 0.5', 'item "F" x 0.2 y 0.5'), /write "grid 3"/);
  assert.match(chart('comparison', 'option "A"', 'option "B"', 'criterion "C" 1 2 weight 2', 'criterion "D" 1 2'), /"D" has no "weight"/);
});
test('each type can have one line with its source', () => {
  for (const f of names) { const text = example(f), more = text.trimEnd() + '\nsource "Annual report 2026"\n', own = /\nsource "/.test(text); if (!own) assert.deepEqual(check(more).errors, [], f); }
  assert.match(chart('bar', 'unit "DKK"', 'bar "A" 1', 'bar "B" 1', 'source "C"', 'source "D"'), /already a "source" line/);
});

test('Saydraw finds each mistake of the site, and Mermaid has no type for the task', () => {
  for (const s of SUBJECTS) { const text = example(s.example); assert.deepEqual(check(text).errors, []); assert.ok(text.includes(s.from), s.example); assert.ok(check(broken(text, s)).errors.length, s.example); assert.ok(!MERMAID_TYPES.includes(s.example)); }
});
