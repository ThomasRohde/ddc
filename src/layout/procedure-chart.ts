import type { Item, Model } from '../language/check.ts';
import { snap, type Mark, type Pt } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, longest, textMark, type Drawing } from './common.ts';
import { symbol } from './symbol.ts';
import { word, type Word } from '../words.ts';

const KINDS: Record<string, [symbol: string, text: Word | '']> = { create: ['square', 'Created'], move: ['move', 'Moved'], handle: ['circle', 'Handled'], inspect: ['diamond', 'Inspected'], delay: ['delay', 'Waits'], file: ['down', 'Filed'], destroy: ['cross', 'Destroyed'], copy: ['copy', 'Data copied'], end: ['', 'Arrives'], mark: ['', ''] };
const R = 10, TEXT = 124;
/** One activity of a document. `level` is its line in the step, because one step can have more than one activity. */
type Stop = { kind: string; doc: number; office: number; step: number; level: number; sub: string[]; focal: boolean; /** The document that gets the data of a copy. */ to?: number };

export function procedureChart(m: Model, style: Style): Drawing {
  const offices = items(m, 'office'), docs = items(m, 'document'), list = items(m, 'step'), find = (l: Item[], id: string) => l.findIndex(x => x.id === id), where: number[] = [], stops: Stop[] = [], levels = list.map(() => 1);
  list.forEach((s, step) => { const last = docs.map(() => -1), across = new Set<number>(), focal = isFocal(s);
    for (const a of s.children) { const doc = find(docs, a.args[0]), to = a.kind === 'copy' ? find(docs, a.props.to) : undefined; if (a.kind === 'create') where[doc] = find(offices, a.props.at);
      let level = last[doc] + 1; if (to !== undefined) level = Math.max(level, last[to]); if (a.kind === 'move' || a.kind === 'copy') { while (across.has(level)) level++; across.add(level); }
      const named = docs.length > 1 || a.kind === 'create', sub = [named ? docs[doc].args[0] : '', a.args[1] ?? ''].filter(Boolean).flatMap(t => wrap(style, 'sub', t, TEXT));
      stops.push({ kind: a.kind, doc, office: where[doc], step, level, sub, focal, to }); last[doc] = level;
      if (to !== undefined) { stops.push({ kind: 'mark', doc: to, office: where[to], step, level, sub: [], focal }); last[to] = level; }
      if (a.kind === 'move') { where[doc] = find(offices, a.props.to); if (!list.slice(step).some((q, k) => q.children.some((b, n) => (k || n > s.children.indexOf(a)) && (b.args[0] === docs[doc].id || b.kind === 'copy' && b.props.to === docs[doc].id)))) stops.push({ kind: 'end', doc, office: where[doc], step, level: ++last[doc], sub: wrap(style, 'sub', docs[doc].args[0], TEXT), focal }); }
      levels[step] = Math.max(levels[step], ...last.map(l => l + 1)); } });

  // Sizes: a line of a step has a symbol with its text, and below it space for the arrows between offices.
  const nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), oh = lineHeight(style, 'note'), DOWN = Math.max(24, Math.ceil(Math.max(...stops.map(s => s.sub.length)) * sh + nh / 2 + 6)), LINE = snap(DOWN + 28);
  const own = longest(style, 'name', list.map(s => s.args[0])), SIDE = snap(Math.max(172, own)), left = list.map(s => ({ name: wrap(style, 'name', s.args[0], SIDE), sub: wrap(style, 'sub', [s.args[1] ?? s.props.by, s.props.time].filter(Boolean).join(', '), SIDE), why: s.props.why ? wrap(style, 'note', s.props.why, SIDE) : [] }));
  const HEAD = snap(lineHeight(style, 'zone') + 8), y: number[] = []; let bottom = HEAD; list.forEach((_, i) => { y[i] = bottom; const t = left[i]; bottom += Math.max(levels[i] * LINE, snap(t.name.length * nh + t.sub.length * sh + t.why.length * oh + 24)); });
  const NUM = 32, does = (kind: string) => { const t = KINDS[kind][1]; return t && word(style, t); }, tracks = offices.map((_, o) => docs.map((_, d) => d).filter(d => stops.some(s => s.office === o && s.doc === d))), wide = (o: number, d: number) => 40 + snap(Math.max(56, ...stops.filter(s => s.office === o && s.doc === d).flatMap(s => [textWidth(style, 'name', does(s.kind)), ...s.sub.map(t => textWidth(style, 'sub', t))])));
  const x0: number[] = [], w: number[] = []; let right = NUM + SIDE + 24; offices.forEach((o, i) => { x0[i] = right; w[i] = Math.max(snap(textWidth(style, 'zone', o.args[0]) + 24), tracks[i].reduce((a, d) => a + wide(i, d), 8)); right += w[i] + 8; }); right -= 8;
  const X = (s: Stop) => { let x = x0[s.office] + 22; for (const d of tracks[s.office]) { if (d === s.doc) break; x += wide(s.office, d); } return x; }, Y = (s: Stop) => y[s.step] + 24 + s.level * LINE + (s.kind === 'mark' ? DOWN : 0);

  const marks: Mark[] = offices.flatMap((o, i): Mark[] => [{ t: 'box', role: 'backdrop', box: { x: x0[i], y: HEAD, w: w[i], h: bottom - HEAD } }, textMark('zone', o.args[0], x0[i] + 12, Math.round(lineHeight(style, 'zone') * 0.8))]);
  list.forEach((s, i) => { const t = left[i], focal = isFocal(s), top = y[i] + 24 - nh / 2; marks.push({ t: 'line', role: 'rule', points: [{ x: 0, y: y[i] }, { x: right, y: y[i] }] }, ...block(style, 'zone', [String(i + 1).padStart(2, '0')], 0, top + (nh - lineHeight(style, 'zone')) * 0.8), ...block(style, 'name', t.name, NUM, top, { focal }), ...block(style, 'sub', t.sub, NUM, top + t.name.length * nh + 1), ...block(style, 'note', t.why, NUM, top + t.name.length * nh + t.sub.length * sh + 3, { focal: true })); });

  const over: Mark[] = [];
  /** The document that gets the data is new in this step, and nothing happens to it later. The arrow goes to its symbol. */
  const direct = (s: Stop) => { const line = stops.filter(q => q.doc === s.doc), i = line.indexOf(s), p = line[i - 1]; return i === line.length - 1 && !!p && p.step === s.step && p.level === s.level && !!KINDS[p.kind][0]; };
  docs.forEach((_, d) => { const line = stops.filter(s => s.doc === d); line.forEach((s, i) => { const n = line[i + 1], a: Pt = { x: X(s), y: Y(s) + (s.kind === 'mark' ? 0 : R) }; if (!n || n.kind === 'mark' && direct(n)) return; const b: Pt = { x: X(n), y: Y(n) - (n.kind === 'mark' ? 0 : n.kind === 'end' ? 4 : R + 1) };
    if (s.kind === 'move' && a.x !== b.x) { const c = Y(s) + DOWN; marks.push({ t: 'line', role: 'flow', arrow: n.kind !== 'mark', focal: s.focal, points: [a, { x: a.x, y: c }, { x: b.x, y: c }, b] }); } else if (b.y > a.y) marks.push({ t: 'line', role: 'branch', points: [a, b] }); }); });
  for (const s of stops) { const x = X(s), yy = Y(s), shape = KINDS[s.kind][0], text = does(s.kind);
    if (s.to !== undefined) { const other = stops[stops.indexOf(s) + 1], c = yy + DOWN; marks.push({ t: 'line', role: 'async', arrow: true, points: [{ x, y: yy + R }, { x, y: c }, ...direct(other) ? [{ x: X(other), y: c }, { x: X(other), y: yy + R + 1 }] : [{ x: X(other) + (X(other) > x ? -4 : 4), y: c }]] }); }
    if (s.kind === 'mark' && direct(s)) continue;
    over.push(shape ? symbol(shape, x, yy, R, { role: 'symbol', focal: s.focal }) : { t: 'circle', role: 'dot', at: { x, y: yy }, r: 4 });
    if (text) over.push(...block(style, 'name', [text], x + 18, yy - nh / 2), ...block(style, 'sub', s.sub, x + 18, yy + nh / 2)); }

  // What the text says about each document: its copies, its source and its end.
  const facts = docs.map(d => ({ d, text: [d.props.source ? word(style, 'From: {name}', d.props.source) : '', d.props.copies ? d.props.copies === 1 ? word(style, '1 copy') : word(style, '{number} copies', d.props.copies) : '', d.props.final ? word(style, 'At the end: {text}', d.props.final) : ''].filter(Boolean).join('. ') })).filter(f => f.text); let end = bottom;
  if (facts.length) { const col = NUM + SIDE + 24; end += 20; marks.push(...block(style, 'zone', [word(style, 'Documents')], 0, end + (nh - lineHeight(style, 'zone')) * 0.8)); let yy = end; const first = NUM + 80, at = Math.max(col, first + Math.max(...facts.map(f => textWidth(style, 'name', f.d.args[0]))) + 16);
    for (const f of facts) { const t = wrap(style, 'sub', f.text, right - at); marks.push(...block(style, 'name', [f.d.args[0]], first, yy), ...block(style, 'sub', t, at, yy + (nh - sh) * 0.8)); yy += Math.max(nh, t.length * sh) + 6; } end = yy; }
  return { marks: [...marks, ...over], area: { x: 0, y: 0, w: right, h: end }, legend: [], notes: list.map(s => ({ line: s.line })) };
}
