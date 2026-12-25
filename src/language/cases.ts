// The cases of a decision table. The program finds two rules that are true at the same time, and a case that has no rule.
import type { Item } from './check.ts';

/** A place on the number line: before the number (0), or after it (1). So "< 5" and "<= 5" end at different places. */
type Edge = [value: number, side: 0 | 1];
type Span = [from: Edge, to: Edge];
const N = '(-?\\d+(?:\\.\\d+)?)', FORMS: [RegExp, (a: number, b: number) => Span][] = [
  [new RegExp(`^< ?${N}$`), a => [[-Infinity, 0], [a, 0]]], [new RegExp(`^<= ?${N}$`), a => [[-Infinity, 0], [a, 1]]], [new RegExp(`^> ?${N}$`), a => [[a, 1], [Infinity, 1]]], [new RegExp(`^>= ?${N}$`), a => [[a, 0], [Infinity, 1]]],
  [new RegExp(`^${N}$`), a => [[a, 0], [a, 1]]], [new RegExp(`^${N} to ${N}$`), (a, b) => [[a, 0], [b, 0]]]];
const order = (a: Edge, b: Edge) => a[0] === b[0] ? a[1] - b[1] : a[0] < b[0] ? -1 : 1;
function span(text: string): Span | null {
  if (text === '-') return [[-Infinity, 0], [Infinity, 1]];
  for (const [form, make] of FORMS) { const m = form.exec(text); if (m) { const s = make(+m[1], +m[2]); return order(s[0], s[1]) < 0 ? s : null; } } return null;
}
export const isRange = (text: string) => span(text) !== null;

/** One possible value of an input, or one part of its numbers. */
type Option = { say: string; fits: (cell: string) => boolean };
function options(input: Item, cells: string[]): Option[] {
  if (input.kind === 'input') return (input.args[1] as string[]).map(v => ({ say: `"${v}"`, fits: c => c === '-' || c === v }));
  const cuts: Edge[] = [[-Infinity, 0]]; for (const e of cells.flatMap(c => span(c)!).sort(order)) if (order(cuts.at(-1)!, e)) cuts.push(e); if (cuts.at(-1)![0] !== Infinity) cuts.push([Infinity, 1]);
  return cuts.slice(1).map((to, i) => { const from = cuts[i], low = from[0] === -Infinity ? '' : `${from[1] ? 'more than' : 'from'} ${from[0]}`, high = to[0] === Infinity ? '' : `${to[1] ? 'up to' : 'less than'} ${to[0]}`;
    return { say: from[0] === to[0] ? `${from[0]}` : !low && !high ? 'all numbers' : !high ? from[1] ? low : `${from[0]} or more` : !low ? to[1] ? `${to[0]} or less` : high : `${low} to ${high}`, fits: (c: string) => { const s = span(c)!; return order(s[0], from) <= 0 && order(s[1], to) >= 0; } }; });
}
/** `both`: two rules, and a case in which they are both true. `none`: a case that has no rule. */
export function conflicts(inputs: Item[], rules: Item[]): { both: [Item, Item, string][]; none: string | null } {
  const list = inputs.map((q, i) => options(q, rules.map(r => r.args[0][i]))), say = (pick: Option[]) => pick.map((o, i) => `${inputs[i].args[0]}: ${o.say}`).join(', '), both: [Item, Item, string][] = [];
  rules.forEach((b, j) => { for (const a of rules.slice(0, j)) { const pick = list.map((l, i) => l.find(o => o.fits(a.args[0][i]) && o.fits(b.args[0][i]))); if (pick.every(p => p)) { both.push([a, b, say(pick as Option[])]); break; } } });
  // The same rules can stay after different values, so a group of rules is examined one time for each input.
  const seen = new Set<string>(), gap = (i: number, left: Item[]): Option[] | null => {
    if (!left.length) return list.slice(i).map(l => l[0]); if (i === inputs.length || left.some(r => r.args[0].slice(i).every((c: string) => c === '-'))) return null;
    const key = `${i} ${left.map(r => r.line).join(' ')}`; if (seen.has(key)) return null; seen.add(key);
    for (const o of list[i]) { const g = gap(i + 1, left.filter(r => o.fits(r.args[0][i]))); if (g) return [o, ...g]; } return null; };
  const none = gap(0, rules); return { both, none: none && say(none) };
}
