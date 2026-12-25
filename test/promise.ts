// The promise of docs/PROMISE.md for the language: a file that is correct in one version is correct in the next one.
import { pattern, WHY } from '../src/language/check.ts';
import { soft, TYPES, type Type } from '../src/language/grammar.ts';

type Kept = Pick<Type, 'stmts' | 'link' | 'hints' | 'loop' | 'full' | 'focal' | 'columns' | 'depth' | 'children'> & { links?: number; label?: number; each?: Record<string, number>; limits?: { of: string[]; min?: number; max?: number }[] };
export type Language = { why: number; types: Record<string, Kept> };

const kept = (t: Type): Kept => ({ stmts: t.stmts, link: t.link, hints: t.hints, loop: t.loop, full: t.full, focal: t.focal ?? 2, columns: t.columns, depth: t.depth, children: t.children,
  links: t.links && soft(t.links).max, label: t.label && soft(t.label).max, each: t.each && Object.fromEntries(Object.entries(t.each).map(([k, v]) => [k, soft(v).max])), limits: t.limits?.map(l => ({ of: l.of, min: l.min, max: l.max })) });
/** The language of this version. */
export const now = (): Language => ({ why: WHY, types: Object.fromEntries(Object.entries(TYPES).map(([k, t]) => [k, kept(t)])) });

/** A value of the kind `a` must also be correct for the kind `b`. */
const accepts = (b: string, a: string): boolean => { const plain = (x: string) => x.replace('?', '').split('=')[0], [x, y] = [plain(a), plain(b)]; if (a.endsWith('?') && !b.endsWith('?')) return false;
  if (x === y) return true; if (x.includes('|')) return x.split('|').every(w => y.split('|').includes(w)); const [p, k] = x.split('@'), [q, l] = y.split('@'); if (p === q && p.startsWith('ref')) return !l || !!k && k.split('+').every(w => l.split('+').includes(w));
  return x === 'signed' && y === 'num' || ['num', 'date'].includes(x) && y === 'when'; };

/** What is wrong with a line that was correct with the pattern `a`, if the pattern is now `b`. */
function line(a: string, b: string, isLink = false): string[] {
  const x = pattern(a, isLink), y = pattern(b, isLink), out: string[] = [];
  x.first.forEach((v, i) => { if (!y.first[i] || !accepts(y.first[i], v)) out.push(`value ${i + 1} was ${v}`); }); if (y.first.slice(x.first.length).some(v => !v.endsWith('?'))) out.push('it needs one more value');
  for (const [k, v] of [...x.need, ...x.may]) { const w = y.need.get(k) ?? y.may.get(k); if (!w || w.length !== v.length || !v.every((q, i) => accepts(w[i], q))) out.push(`"${k}" is different`); }
  for (const k of y.need.keys()) if (!x.need.has(k)) out.push(`it needs "${k}"`); for (const f of x.flags) if (!y.flags.includes(f)) out.push(`"${f}" is not there`);
  return out;
}

/** Each part of the old language that is not correct in the new one. */
export function broken(old: Language, next: Language): string[] {
  const out: string[] = [], INF = Infinity; if (next.why < old.why) out.push('a reason after focal is shorter');
  for (const [name, a] of Object.entries(old.types)) { const b = next.types[name], bad = (m: string) => out.push(`${name}: ${m}`); if (!b) { bad('the type is not there'); continue; }
    for (const s of a.stmts) for (const parent of s.in!) { const word = s.p.split(' ')[0], t = b.stmts.find(t => t.p.split(' ')[0] === word && t.in!.includes(parent)); if (!t) bad(`"${word}" is not permitted ${parent ? `in "${parent}"` : 'at the top level'}`); else line(s.p, t.p).forEach(m => bad(`"${word}": ${m}`)); }
    if (a.link !== undefined) if (b.link === undefined) bad('it has no arrows'); else line(a.link, b.link, true).forEach(m => bad(`arrow: ${m}`));
    if (a.hints && !b.hints) bad('it has no hints'); if (!a.loop && b.loop) bad('a loop of arrows is an error'); for (const f of b.full ?? []) if (!a.full?.includes(f) && a.stmts.some(s => s.p.split(' ')[0].split('|').includes(f))) bad(`an empty "${f}" is an error`);
    for (const k of ['links', 'label', 'focal', 'depth', 'children'] as const) if ((b[k] ?? INF) < (a[k] ?? INF)) bad(`the limit for ${k} is smaller`);
    if (b.columns && (!a.columns || b.columns[0] > a.columns[0] || b.columns[1] < a.columns[1])) bad('the limit for the names in "columns" is smaller');
    for (const [k, v] of Object.entries(b.each ?? {})) if (v < (a.each?.[k] ?? INF)) bad(`the limit for "${k}" is smaller`);
    for (const l of b.limits ?? []) { const o = a.limits?.find(o => o.of.some(k => l.of.includes(k)) && o.of.length <= l.of.length && l.of.slice(0, o.of.length).join() === o.of.join()); if ((l.min ?? 0) > (o?.min ?? 0)) bad(`it needs more ${l.of.join(', ')}`); // A limit for a line that is new cannot break an old text.
      if ((l.max ?? INF) < (o?.max ?? INF) && l.of.some(k => a.stmts.some(s => s.p.split(' ')[0].split('|').includes(k)))) bad(`the limit for ${l.of.join(', ')} is smaller`); }
  }
  return out;
}
