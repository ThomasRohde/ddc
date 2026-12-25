// The syntax as a track. Each part knows its size and how to draw itself, so a part can contain other parts.
import type { Item, Model } from '../language/check.ts';
import type { Mark } from '../scene.ts';
import { textWidth, type Style } from '../style.ts';
import { isFocal, items, middle, path, textMark, type Drawing, type LegendEntry } from './common.ts';
import { word } from '../words.ts';

/** `up` and `down` are the distances from the track to the top and to the bottom. */
type Part = { w: number; up: number; down: number; draw: (x: number, y: number) => void };
const H = 32, GAP = 18, V = 14, SIDE = 24, TURN = 12, FULL = 1000;
export function railroad(m: Model, style: Style): Drawing {
  const under: Mark[] = [], over: Mark[] = [], notes: Drawing['notes'] = [], track = (...p: [number, number][]) => { const q = p.filter((a, i) => !i || a[0] !== p[i - 1][0] || a[1] !== p[i - 1][1]); if (q.length > 1) under.push(path('flow', q)); };
  const back = (x: number, y: number) => over.push({ t: 'area', role: 'lineEndFull', path: [['M', x - 5, y], ['L', x + 4, y - 4], ['L', x + 4, y + 4], ['Z']] });
  const pill = (token: boolean, text: string, x: Item): Part => { const role = token ? 'molecule' as const : 'leaf' as const, look = token ? 'value' as const : 'body' as const, w = Math.ceil(textWidth(style, look, text) + 28), focal = isFocal(x); return { w, up: H / 2, down: H / 2, draw: (a, y) => { const box = { x: a, y: y - H / 2, w, h: H }; if (focal) notes.push({ line: x.line, at: box, side: 'under' }); over.push({ t: 'box', role, box, focal }, textMark(look, text, a + w / 2, middle(style, look, y - H / 2, H), { anchor: 'middle', in: { role, focal } })); } }; };
  const row = (p: Part[]): Part => ({ w: p.reduce((a, q) => a + q.w, 0) + (p.length - 1) * GAP, up: Math.max(...p.map(q => q.up)), down: Math.max(...p.map(q => q.down)), draw: (x, y) => p.forEach((q, i) => { q.draw(x, y); x += q.w; if (i < p.length - 1) { track([x, y], [x + GAP, y]); x += GAP; } }) });
  const stack = (p: Part[]): Part => {
    const inner = Math.max(...p.map(q => q.w)), w = inner + 2 * SIDE, ys = [0]; p.slice(1).forEach((q, i) => ys.push(ys[i] + p[i].down + V + q.up));
    return { w, up: p[0].up, down: ys.at(-1)! + p.at(-1)!.down, draw: (x, y) => p.forEach((q, i) => { const yy = y + ys[i], a = x + SIDE + Math.round((inner - q.w) / 2), b = x + w;
      if (i) { track([x, y], [x + TURN, y], [x + TURN, yy], [a, yy]); track([a + q.w, yy], [b - TURN, yy], [b - TURN, y], [b, y]); } else { track([x, y], [a, y]); track([a + q.w, y], [b, y]); } q.draw(a, yy); }) };
  };
  const one = (x: Item): Part => {
    if (x.kind === 'token' || x.kind === 'name') return pill(x.kind === 'token', x.args[0], x);
    const list = x.children.map(one); if (x.kind === 'sequence') return row(list); if (x.kind === 'choice') return stack(list);
    if (x.kind === 'optional') return stack([{ w: 0, up: 8, down: 4, draw: () => {} }, row(list)]);
    // The way back is below the items, with the separator on it.
    const b = row(list), sep = x.args[0] ? pill(true, x.args[0], { ...x, flags: new Set() }) : null, w = Math.max(b.w, (sep?.w ?? 0) + 32) + 2 * SIDE, low = b.down + V + (sep ? H / 2 : 2);
    return { w, up: b.up, down: low + (sep ? H / 2 : 6), draw: (a, y) => { const o = a + Math.round((w - b.w) / 2), yy = y + low, s = a + (w - (sep?.w ?? 0)) / 2; track([a, y], [o, y]); track([o + b.w, y], [a + w, y]); b.draw(o, y);
      track([o + b.w, y], [a + w - TURN, y], [a + w - TURN, yy], [a + TURN, yy], [a + TURN, y], [o, y]); back(sep ? s + sep.w + 10 : a + w / 2, yy); sep?.draw(s, yy); } };
  };
  // A long track continues in a new row, as a text does.
  const rows: Part[][] = [[]]; for (const p of m.items.filter(x => !x.parent).map(one)) { const r = rows.at(-1)!; if (r.length && r.reduce((a, q) => a + q.w + GAP, 0) + p.w > FULL) rows.push([p]); else r.push(p); }
  const X0 = 34, parts = rows.map(row), right = X0 + Math.max(...parts.map(p => p.w)) + GAP; let y = 0;
  track([10, 0], [X0, 0]); parts.forEach((p, i) => { p.draw(X0, y); const end = X0 + p.w;
    if (i === parts.length - 1) { const e = end + 30; track([end, y], [e - 7, y]); over.push({ t: 'circle', role: 'ring', at: { x: e, y }, r: 7 }, { t: 'circle', role: 'dot', at: { x: e, y }, r: 3.5 }); return; }
    const low = y + p.down + 18, next = low + 18 + parts[i + 1].up; track([end, y], [right, y], [right, low], [X0 - 16, low], [X0 - 16, next], [X0, next]); back(right / 2, low); y = next; });
  over.push({ t: 'circle', role: 'dot', at: { x: 6, y: 0 }, r: 5 });
  const legend: LegendEntry[] = []; if (items(m, 'token').length || items(m, 'repeat').some(x => x.args[0])) legend.push({ box: 'molecule', text: word(style, 'Write this text') }); if (items(m, 'name').length) legend.push({ box: 'leaf', text: word(style, 'Put your own value here') }); if (m.items.some(isFocal)) legend.push({ box: 'molecule', focal: true, text: word(style, 'Most important part') });
  return { marks: [...under, ...over], area: { x: 0, y: -parts[0].up, w: Math.max(parts.length > 1 ? right : 0, X0 + parts.at(-1)!.w + 38), h: parts[0].up + y + parts.at(-1)!.down + 4 }, legend, notes };
}
