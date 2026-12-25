import type { Model } from '../language/check.ts';
import { snap, type Mark } from '../scene.ts';
import { lineHeight, textWidth, wrap, type Style } from '../style.ts';
import { block, isFocal, items, middle, textMark, type Drawing } from './common.ts';
import { word } from '../words.ts';

export function packetStructure(m: Model, style: Style): Drawing {
  const bits: number = items(m, 'bits')[0].args[0], fields = items(m, 'field'), W = 832, k = W / bits, nh = lineHeight(style, 'name'), sh = lineHeight(style, 'sub'), marks: Mark[] = [], notes: { key: string; text: string; range: string }[] = [];
  let at = 0; const range = (from: number, n: number) => n === 1 ? word(style, 'bit {number}', from) : word(style, 'bits {numbers}', `${from}\u2013${from + n - 1}`), cells = fields.map(f => { const from = at, n: number = f.args[1]; at += n; const w = n * k - 12, name = wrap(style, 'name', f.args[0], w), sub = [n === 1 ? word(style, '1 bit') : word(style, '{number} bits', n)];
    // A field that is too narrow for its name gets a letter. The names of the letters are below the drawing.
    const fits = name.length <= 3 && name.every(t => textWidth(style, 'name', t) <= w) && textWidth(style, 'sub', sub[0]) <= w; if (!fits) notes.push({ key: String.fromCharCode(65 + notes.length), text: f.args[0], range: range(from, n) });
    return { f, from, n, name: fits ? name : [notes.at(-1)!.key], sub: fits ? sub : [] }; });
  const H = Math.max(64, snap(Math.max(...cells.map(c => c.name.length)) * nh + sh + 5 + 20)), top = 28 + snap(lineHeight(style, 'tick')), rows = at / bits, step = bits === 8 ? 1 : bits === 64 ? 8 : 4, y = (r: number) => top + r * (H + 8);
  for (let b = 0; b <= bits; b += bits === 8 ? 1 : bits / 32 || 1) { const big = b % step === 0; marks.push({ t: 'line', role: 'axis', points: [{ x: b * k, y: top - (big ? 18 : 13) }, { x: b * k, y: top - 9 }] }); if (big) marks.push(textMark('tick', String(b), b * k, top - 24, { anchor: 'middle' })); }
  marks.push({ t: 'line', role: 'axis', points: [{ x: 0, y: top - 9 }, { x: W, y: top - 9 }] });
  const left = -snap(textWidth(style, 'tick', String(at)) + 20); marks.push(textMark('tick', 'bit', left, top - 24)); for (let r = 0; r < rows; r++) marks.push(textMark('tick', String(r * bits), left, middle(style, 'tick', y(r), H)));
  cells.forEach(c => marks.push({ t: 'box', role: 'step', focal: isFocal(c.f), box: { x: c.from % bits * k + 1, y: y(Math.floor(c.from / bits)), w: c.n * k - 2, h: H }, name: c.name, sub: c.sub }));
  let end = y(rows - 1) + H + 16; const lh = Math.max(nh, sh) + 4;
  if (notes.length) { const col = snap(Math.max(...notes.map(n => textWidth(style, 'name', n.key) + 12 + textWidth(style, 'body', n.text) + 12 + textWidth(style, 'sub', n.range))) + 32), across = Math.max(1, Math.floor(W / col));
    notes.forEach((n, i) => { const x = i % across * col, yy = end + Math.floor(i / across) * lh, tx = x + textWidth(style, 'name', n.key) + 12, base = Math.round(yy + 0.8 * nh); marks.push(textMark('name', n.key, x, base), textMark('body', n.text, tx, base), textMark('sub', n.range, tx + textWidth(style, 'body', n.text) + 12, base)); }); end += Math.ceil(notes.length / across) * lh + 8; }
  const source = items(m, 'source')[0]?.args[0] as string | undefined, foot = wrap(style, 'legend', `${source ? `${word(style, 'Source: {name}', source)}. ` : ''}${word(style, '{number} bits in total', at)}.`, W);
  marks.push(...block(style, 'legend', foot, 0, end)); const total = end + foot.length * lineHeight(style, 'legend');
  return { marks, area: { x: left, y: 0, w: W - left + 8, h: total }, legend: [] };
}
