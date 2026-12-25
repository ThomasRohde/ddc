// Changes the examples and the cases a little, as an author does: a line goes away, a name becomes longer, an arrow goes to a different item.
// The program must draw each result, or give an error with a line number. The same seed gives the same texts.
import { cases, examples } from '../scripts/drawable.ts';

const NUMBERS = ['0', '1', '-5', '0.5', '7', '100', '12345678'];
type Below = (n: number) => number;
type Change = (lines: string[], i: number, below: Below, ids: string[]) => string[] | null;
const put = (lines: string[], i: number, ...now: string[]) => [...lines.slice(0, i), ...now, ...lines.slice(i + 1)];
const calm = (line: string) => line.replace(/ (focal|initial)( "[^"]*")?/, '');
const ARROW = /^(\S+) -> (\S+)(.*)$/;

const CHANGES: Change[] = [
  (l, i) => put(l, i),
  // A block goes away with all its lines.
  (l, i) => { const deep = l[i].search(/\S/); let end = i + 1; while (end < l.length && l[end].trim() && l[end].search(/\S/) > deep) end++; return end > i + 1 ? [...l.slice(0, i), ...l.slice(end)] : null; },
  (l, i) => put(l, i, l[i], calm(l[i])),
  // A new item, with an arrow or with none.
  (l, i, below, ids) => { const m = l[i].match(/^(\s*\w+ )([a-z]\w*)( ".*)$/); if (!m) return null; const more = put(l, i, l[i], m[1] + 'zz' + calm(m[3])); return below(3) ? [...more, below(2) ? `${ids[below(ids.length)]} -> zz` : `zz -> ${ids[below(ids.length)]}`] : more; },
  (l, i, below) => /"/.test(l[i]) ? put(l, i, l[i].replace(/"[^"]*"/, `"Name ${below(99)} of a longer kind"`)) : null,
  (l, i, below) => /"/.test(l[i]) ? put(l, i, l[i].replace(/"[^"]*"/, ['""', '"X"', '"Größe <&> 25 °C"', '"W W W W W W W W"', '"incomprehensibilities"', '"日本語の名前"'][below(6)])) : null,
  (l, i) => / "[^"]*"(?!.*")/.test(l[i]) ? put(l, i, l[i].replace(/ "[^"]*"(?!.*")/, '')) : null,
  // Arrows.
  (l, i, below, ids) => { const m = l[i].match(ARROW); return m && put(l, i, below(2) ? `${m[1]} -> ${ids[below(ids.length)]}${m[3]}` : `${ids[below(ids.length)]} -> ${m[2]}${m[3]}`); },
  (l, i, below) => { const m = l[i].match(ARROW); return m && put(l, i, `${m[2]} -> ${m[1]}${m[3]}${below(2) ? ' return' : ''}`); },
  (l, i, below) => ARROW.test(l[i]) ? put(l, i, l[i] + [' return', ' async', ' focal', ' "A label with words"'][below(4)]) : null,
  (l, _i, below, ids) => l.some(x => ARROW.test(x)) ? [...l, `${ids[below(ids.length)]} -> ${ids[below(ids.length)]}${below(2) ? ' "MORE"' : ''}${below(3) ? '' : ' return'}`] : null,
  (l, _i, below, ids) => [...l, `rank ${ids[below(ids.length)]} ${ids[below(ids.length)]}`],
  (l, _i, below) => { const a = l.flatMap(x => { const m = x.match(ARROW); return m ? [m] : []; }), one = a.length && a[below(a.length)], next = one && a.find(m => m[1] === one[2]); return one ? [...l.filter(x => !x.startsWith('main ')), `main ${one[1]} -> ${one[2]}${next ? ` -> ${next[2]}` : ''}`] : null; },
  // Numbers, order and marks.
  (l, i, below) => { const found = [...l[i].replace(/"[^"]*"/g, t => '"'.repeat(t.length)).matchAll(/(?<![\w-])[+-]?\d+(\.\d+)?(?![\w-])/g)]; if (!found.length) return null; const m = found[below(found.length)]; return put(l, i, l[i].slice(0, m.index) + NUMBERS[below(NUMBERS.length)] + l[i].slice(m.index + m[0].length)); },
  (l, i) => i + 1 < l.length && l[i + 1].trim() ? put(put(l, i + 1), i, l[i + 1], l[i]) : null,
  (l, i) => / focal/.test(l[i]) ? put(l, i, calm(l[i])) : null,
  (l, i, below) => put(l, i, l[i] + (below(2) ? ' focal' : ' focal "The most important one"')),
];

export function changed(seed: number, count: number): { name: string; text: string }[] {
  const below = (n: number) => { seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff; return (seed >> 8) % n; }, sources = [...examples, ...cases], out: { name: string; text: string }[] = [];
  while (out.length < count) {
    const { name, text } = sources[out.length % sources.length]; let lines = text.trimEnd().split('\n');
    for (let k = 1 + below(3); k > 0; k--) for (let tries = 0; tries < 20; tries++) {
      const i = 2 + below(lines.length - 2), ids = [...new Set(lines.flatMap(l => l.match(/^\s*[a-z]\S* ([a-z]\w*)(?= "|$| )/)?.[1] ?? []))], now = lines[i]?.trim() ? CHANGES[below(CHANGES.length)](lines, i, below, ids.length ? ids : ['none']) : null;
      if (now && now.length > 3) { lines = now; break; }
    }
    out.push({ name, text: lines.join('\n') + '\n' });
  }
  return out;
}
