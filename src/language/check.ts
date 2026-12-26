// Reads a diagram file and checks it against grammar.ts. It does not draw.
import { address, range, type Range } from './address.ts';
import { conflicts, isRange } from './cases.ts';
import { ALIASES, iconGroups, iconName } from '../icons.ts';
import { soft, TYPES, type Soft, type Type } from './grammar.ts';

type Tok = { k: 'text' | 'num' | 'date' | 'word' | 'arrow'; v: string };
export type Item = { kind: string; line: number; id?: string; args: any[]; props: Record<string, any>; flags: Set<string>; parent: Item | null; children: Item[]; depth: number };
export type Link = Omit<Item, 'kind' | 'id' | 'children' | 'depth'> & { from: string; to: string };
export type Hint = { kind: 'main' | 'rank'; ids: string[]; line: number };
export type Model = { type: string; title: string; about: string; /** Where the facts come from. */ source?: string; items: Item[]; links: Link[]; hints: Hint[] };
export type Problem = { line: number; msg: string };

// ---------------------------------------------------------------- words
const TOKEN = /\s+|#.*|("(?:[^"\\]|\\["\\n])*")|(<?[-=.]+>+)|((?:\d{4}-\d\d-\d\dT)?\d\d?:\d\d|\d{4}-\d\d(?:-\d\d)?)(?!\S)|([+-]?\d+(?:\.\d+)?)(?!\S)|([A-Za-z]\w*(?:-[A-Za-z0-9]\w*)*)|(.)/y;
/** One of the things that a noun names: "classes" becomes "class". */
const single = (noun: string) => noun.replace(/\w+/g, w => /^(series|process|axis|class|serves)$/.test(w) ? w : w.replace(/ies$/, 'y').replace(/(ss|x|ch)es$/, '$1').replace(/([^s])s$/, '$1'));
/** The message for a character that cannot be there. */
function strange(text: string, at: number, c: string): string {
  if (/[\u201c-\u201f\u00ab\u00bb\u2033\uff02]/.test(c)) return `${c} is a curly quote. Use straight quotes: "text".`;
  const start = text.lastIndexOf(' ', at) + 1, w = /\S*/y; w.lastIndex = start; const all = w.exec(text)![0];
  if (/^(<[-=.]*|[-=.]+|[-=.]*[\u2010-\u2015]+>?|[\u2190-\u21ff])$/.test(all) && start) { const [, a, b] = /^(\S+) \S+ (\S+)/.exec(text) ?? []; return `"${all}" is not an arrow in this language. Write "->"${/^<|\u2190/.test(all) && b ? `, and turn the two names: ${b} -> ${a}` : ''}.`; }
  if (/^\d{1,4}([/.])\d{1,2}\1\d{1,4}$/.test(all)) return `"${all}" is not a date here. Write the year, the month and the day, such as 2027-01-15.`;
  if (/^[+-]?\.\d+$/.test(all)) return `"${all}" is not a number here. Write ${all.replace('.', '0.')}.`;
  const unit = /^([+-]?\d+(?:\.\d+)?)[^\d\s.,'"-]+$/.exec(all); if (unit) return `"${all}" is not a number here. Write ${unit[1]} for a number, or "${all}" in double quotes for a text.`;
  const number = /[+-]?\d[\d.,'eE+-]*(?!\S)/y; number.lastIndex = text.lastIndexOf(' ', at) + 1; const n = number.exec(text)?.[0];
  if (n && number.lastIndex > at) { const plain = /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(n) ? n.replace(/,/g, '') : /^[+-]?\d+(\.\d+)?e[+-]?\d+$/i.test(n) && /^-?\d+(\.\d+)?$/.test(String(+n)) ? String(+n) : ''; return `"${n}" is not a number here. ${plain ? `Write ${n.startsWith('+') && !plain.startsWith('+') ? '+' : ''}${plain}.` : 'Write only digits, and a point for decimals, such as 1250.5.'}`; }
  return `unexpected "${c}". Put texts in double quotes.`;
}
/** The message for a text that does not end, or that has a backslash with no meaning. */
function unclosed(rest: string): string {
  const whole = /^"(?:[^"\\]|\\.)*"/.exec(rest)?.[0]; if (whole) return `a backslash in a text needs a second one. Write: ${whole.replace(/\\(["\\])|\\/g, (_, c) => c ? `\\${c}` : '\\\\')}`;
  return `a text has no closing quote. Add ".${/\\"\s*$/.test(rest) ? ' The sign \\" is a quote in the text. If the text ends with a backslash, write two.' : ''}`;
}
function tokens(text: string, fail: (m: string) => void): Tok[] | null {
  const out: Tok[] = []; let m: RegExpExecArray | null; TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length && (m = TOKEN.exec(text))) {
    if (m[1]) out.push({ k: 'text', v: m[1].slice(1, -1).replace(/\\(.)/g, (_, c) => c === 'n' ? '\n' : c) });
    else if (m[2]) out.push({ k: 'arrow', v: m[2] });
    else if (m[3]) out.push({ k: 'date', v: m[3].replace(/^(\d):|T(\d):/, (_, a, b) => a ? `0${a}:` : `T0${b}:`) });
    else if (m[4]) out.push({ k: 'num', v: m[4] });
    else if (m[5]) out.push({ k: 'word', v: m[5] });
    else if (m[6]) { fail(m[6] === '"' ? unclosed(text.slice(m.index)) : strange(text, m.index, m[6])); return null; }
  }
  return out;
}
/** The number of typing errors between two words. Two letters in the wrong order are one error. */
function distance(a: string, b: string) { let old: number[] = [], p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? old[j - 2] + 1 : 99); old = p; p = q; } return p[b.length]; }
export const near = (w: string, list: Iterable<string>) => {
  const [best] = [...list].map(x => [w.length > 2 && x.length > 2 && (x.startsWith(w) || w.startsWith(x)) ? 1 : distance(w, x), x] as const).sort((a, b) => a[0] - b[0]);
  return best && best[0] <= Math.min(3, Math.ceil(w.length / 3)) ? ` Did you mean "${best[1]}"?` : '';
};
const isDate = (x: string): boolean => { if (x.includes(':')) { const [d, t] = x.includes('T') ? x.split('T') : [null, x], [h, m] = t.split(':').map(Number); return h < 24 && m < 60 && (!d || isDate(d)); } const full = x.length === 7 ? x + '-01' : x, d = new Date(full + 'T00:00:00Z'); return !isNaN(+d) && d.toISOString().slice(0, 10) === full; };

// ---------------------------------------------------------------- patterns
type Pattern = { word: string; first: string[]; need: Map<string, string[]>; may: Map<string, string[]>; flags: string[] };
const cache = new Map<string, Pattern>();
export function pattern(p: string, isLink = false): Pattern {
  const key = (isLink ? '>' : '') + p; const hit = cache.get(key); if (hit) return hit;
  const out: Pattern = { word: '', first: [], need: new Map(), may: new Map(), flags: [] };
  const flags = p.match(/\{(.*?)\}/); if (flags) out.flags = flags[1].split(' ');
  for (const raw of p.replace(/\{.*?\}/, '').split(' ').filter(Boolean)) {
    const opt = raw.startsWith('['), a = raw.replace(/[[\]]/g, '');
    if (!isLink && !out.word) out.word = a;
    else if (a.includes(':')) { const [k, v] = a.split(':'); (opt ? out.may : out.need).set(k, v.split(',')); }
    else out.first.push(opt ? a + '?' : a);
  }
  cache.set(key, out); return out;
}
const NAMES: Record<string, string> = { id: 'id', word: 'name', text: '"text"', texts: '"text" "text" ...', num: '10', nums: '10 20 ...', signed: '+10', date: '2027-01-15', when: '2027-01-15', time: '08:15', ref: 'id', refs: 'id id ...' };
const show = (a: string) => a.includes('=') ? a.split('=')[1] : a.includes('|') ? a : a.includes('@') && !a.startsWith('id') ? a.split('@')[1].split('+')[0] + '-id' : NAMES[a.replace('?', '').split('@')[0]];
export function usage(p: string, isLink = false) {
  const x = pattern(p, isLink);
  return [isLink ? 'from -> to' : x.word, ...x.first.map(a => a.endsWith('?') ? `[${show(a)}]` : show(a)), ...[...x.need].map(([k, v]) => `${k} ${v.map(show).join(' ')}`),
    ...[...x.may].map(([k, v]) => `[${k} ${v.map(show).join(' ')}${k === 'focal' ? ' ["why"]' : ''}]`), ...x.flags.map(f => f === 'focal' ? '[focal ["why"]]' : `[${f}]`)].join(' ');
}

/** Blocks of messages in a `sequence`. */
const BLOCKS = ['alt', 'else', 'opt', 'loop', 'par', 'and'];
/** The length of the reason after `focal`. */
export const WHY = 40;
type Read = { id?: string; args: any[]; props: Record<string, any>; flags: Set<string>; refs: [string, string | undefined][] };
function read(toks: Tok[], p: Pattern, form: string, fail: (m: string) => void): Read | null {
  const out: Read = { args: [], props: {}, flags: new Set(), refs: [] }; let i = 0;
  const named = (t?: Tok) => !!t && t.k === 'word' && (p.need.has(t.v) || p.may.has(t.v) || p.flags.includes(t.v));
  const bad = (m: string) => { fail(`${m} Write: ${form}`); return null; };
  const one = (atom: string): any => {
    const [a, kind] = atom.split('=')[0].split('@'), t = toks[i];
    if (!t) return undefined;
    if (a.includes('|')) { if (t.k !== 'word' || !a.split('|').includes(t.v)) return undefined; i++; return t.v; }
    const ok = a === 'time' ? t.k === 'date' && t.v.includes(':') : a === 'when' ? t.k === 'date' || t.k === 'num' : a === 'signed' ? t.k === 'num' : a === 'ref' || a === 'id' ? t.k === 'word' : t.k === a;
    if (!ok) return undefined;
    if (t.k === 'date' && !isDate(t.v)) { bad(`${t.v} is not a real ${t.v.includes(':') ? 'time' : 'date'}.`); return null; }
    if (a === 'date' && t.v.includes(':')) { bad(`"${t.v}" has a time. Write only the day, such as 2027-01-15.`); return null; }
    if (a === 'date' && t.v.length === 7) { bad(`${t.v} has no day. Write a full date, such as ${t.v}-01.`); return null; }
    if (a === 'signed' && !/^[+-]/.test(t.v)) { bad(`"${t.v}" has no sign. Write +${t.v} or -${t.v}.`); return null; }
    i++; if (a === 'ref') out.refs.push([t.v, kind]);
    return t.k === 'num' ? +t.v : t.v;
  };
  const wrong = (atom: string) => { const t = toks[i], a = atom.split('@')[0];
    if (t?.k === 'word' && a.startsWith('text')) return bad(`"${t.v}" must have double quotes.`);
    return bad(t ? `"${t.v}" is not correct here.` : 'the line is not complete.'); };
  for (const raw of p.first) {
    const opt = raw.endsWith('?'), a = raw.replace('?', '');
    if (a === 'texts' || a === 'nums' || a === 'refs') { const list: any[] = [], el = a === 'refs' ? 'ref' : a.slice(0, -1);
      while (i < toks.length && !named(toks[i])) { const v = one(el); if (v === null) return null; if (v === undefined) break; list.push(v); }
      if (!list.length) return wrong(el); out.args.push(list); continue; }
    if (opt && named(toks[i])) { out.args.push(null); continue; }
    const v = one(a); if (v === null) return null;
    if (v === undefined) { if (opt) { if (a !== 'id') out.args.push(null); continue; } return wrong(a); }
    if (a === 'text' && !opt && !v.trim()) return bad('the text is empty.');
    if (a === 'id') out.id = v; else out.args.push(v);
  }
  while (i < toks.length) { const t = toks[i];
    if (!named(t)) { if (t.k === 'text' || t.k !== 'word') return bad(`"${t.v}" is not correct here.`);
      const all = [...p.need.keys(), ...p.may.keys(), ...p.flags]; return bad(`"${t.v}" is not known here.${near(t.v, all)}`); }
    i++; if (t.v in out.props || out.flags.has(t.v)) return bad(`"${t.v}" is written two times.`);
    const reason = () => { if (t.v !== 'focal' || toks[i]?.k !== 'text') return true; const why = toks[i++].v; out.props.why = why; return !!why.trim() && [...why].length <= WHY || bad(`the reason after "focal" has ${[...why].length} characters. Use 1 to ${WHY}.`); };
    const atoms = p.need.get(t.v) ?? p.may.get(t.v); if (!atoms) { out.flags.add(t.v); if (!reason()) return null; continue; }
    const vals: any[] = []; for (const a of atoms) { const v = one(a); if (v === null) return null; if (v === undefined) return wrong(a); vals.push(v); }
    if (t.v === 'icon' && !iconName(vals[0])) { fail(`there is no icon "${vals[0]}".${near(vals[0].toLowerCase(), [...Object.values(iconGroups()).flat(), ...Object.keys(ALIASES)])} "saydraw help icons" shows all names. If no icon fits, leave it out.`); return null; }
    out.props[t.v] = atoms.length > 1 ? vals : vals[0]; if (!reason()) return null;
  }
  for (const k of p.need.keys()) if (!(k in out.props)) return bad(`"${k}" is missing.`);
  return out;
}

// ---------------------------------------------------------------- the file
/** `errors` stop the drawing. `warnings` are about a diagram that is larger than what is good to read. */
export function check(src: string): { model: Model; errors: Problem[]; warnings: Problem[] } {
  const errors: Problem[] = [], warnings: Problem[] = [], warn = (line: number, msg: string) => { warnings.push({ line, msg }); }, err = (line: number, msg: string) => { errors.push({ line, msg }); };
  let mild = 0;                                                   // errors that do not prevent the later checks, so that one run finds more
  const m: Model = { type: '', title: '', about: '', items: [], links: [], hints: [] };
  const ids = new Map<string, Item>(), refs: [string, string | undefined, number][] = [];
  const broken = new Set<string>();                               // ids from lines with an unknown keyword
  const lost: string[] = [];                                      // the keywords of lines that are not in the model, if the author's word is almost right
  let T: Type | undefined, stack: Item[] = [], dead = false;

  src.split(/\r?\n/).forEach((raw, n0) => {
    const line = n0 + 1, fail = (msg: string) => err(line, msg);
    if (dead || /^\s*(#|$)/.test(raw)) return;
    const pad = raw.match(/^\s*/)![0], depth = pad.length / 2;
    // The line is not in the model. Its id is not an unknown id, and its keyword is not a missing one.
    const skip = () => { lost.push(raw.trim().split(/\s/)[0]); const id = /^\w+\s+([A-Za-z][\w-]*)/.exec(raw.trim())?.[1]; if (id) broken.add(id); };
    if (pad.includes('\t') || !Number.isInteger(depth) || depth > stack.length) skip();
    if (pad.includes('\t')) return fail('a tab is not allowed. Indent with 2 spaces.');
    if (!Number.isInteger(depth)) return fail(`${pad.length} spaces of indent. Use 2 spaces for each level.`);
    const t = tokens(raw.trim(), fail); if (!t) skip(); if (!t || !t.length) return;
    const head = t[0].v;
    // A new line is only for the details of a box. A title or a label is one line.
    if (t.some((x, i) => x.k === 'text' && x.v.includes('\n') && !(m.type === 'graph' && i === 3 && t[2].k === 'text' && t[1].k === 'word'))) return fail(m.type === 'graph' ? 'only the second text of an item can have "\\n".' : 'a text cannot have "\\n" in this diagram type. Write one line.');
    if (!T) {
      T = t[0].k === 'word' ? TYPES[head] : undefined;
      if (!T || t.length !== 2 || t[1].k !== 'text' || depth) { dead = true;
        return fail(T ? `write the type and the title, such as: ${head} "My title"` : `"${head}" is not a diagram type.${near(head, Object.keys(TYPES))} Write the type and the title, such as: architecture "Payments".`); }
      m.type = head; m.title = t[1].v; return;
    }
    if (depth > stack.length) return fail(stack.length ? 'the indent is too large. Go in one level at a time.' : 'this line is indented, but the line before it is not a block. Remove the indent.');
    stack = stack.slice(0, depth); const parent = stack.at(-1) ?? null;

    if (t[1]?.k === 'arrow') {                                   // an arrow in second position: ids need no reserved words
      if (T.link === undefined) return fail(`this diagram type has no arrows. Remove this line.`);
      if (t[1].v !== '->') return fail(`"${t[1].v}" is not an arrow in this language. Write "->".${/async/.test(T.link) ? ' Add "async" at the end for an event.' : ''}${/return/.test(T.link) ? ' Add "return" for an arrow that goes back.' : ''}`);
      if (parent && !BLOCKS.includes(parent.kind)) return fail('an arrow must not be indented here. Put the arrows after the blocks.');
      if (t[0].k !== 'word' || t[2]?.k !== 'word') return fail(`Write: ${usage(T.link, true)}`);
      const r = read(t.slice(3), pattern(T.link, true), usage(T.link, true), fail);
      const l: Link = { from: head, to: t[2].v, line, args: r?.args ?? [], props: r?.props ?? {}, flags: r?.flags ?? new Set(), parent };
      refs.push([l.from, undefined, line], [l.to, undefined, line]); m.links.push(l); if (parent) (parent as any).messages = ((parent as any).messages ?? 0) + 1;
      const label = l.args.find(a => typeof a === 'string' && t.some(x => x.k === 'text' && x.v === a));
      const size = soft(T.label ?? 99); if (label && label.length > size.max) mild++, fail(`the arrow label "${label}" has ${label.length} characters. The limit is ${size.max}. Make it shorter.`); else if (label && label.length > size.good) warn(line, `the arrow label "${label}" has ${label.length} characters. ${size.good} or fewer are easier to read.`);
      return;
    }
    if (head === 'about' && !parent) { if (t.length !== 2 || t[1].k !== 'text') return fail('Write: about "One sentence that describes the diagram."'); m.about = t[1].v; return; }
    // Where the facts come from. In some types "source" with an id is an item, so there only a line with one text is this.
    if (head === 'source' && !parent && !T.stmts.some(s => s.p === 'source text') && (t[1]?.k === 'text' && t.length === 2 || !T.stmts.some(s => s.p.startsWith('source ')))) {
      if (t[1]?.k !== 'text' || t.length !== 2 || !t[1].v.trim()) return fail('Write: source "Annual report 2026"'); if (m.source) return fail('there is already a "source" line. Put all sources in one line.'); m.source = t[1].v; return; }
    if (T.hints && !parent && (head === 'main' || head === 'rank')) {
      const kinds = t.map(x => x.k).join(' '), main = head === 'main';
      if (!(main ? /^word word( arrow word)+$/ : /^word word( word)+$/).test(kinds)) return fail(main ? 'Write: main a -> b -> c' : 'Write: rank a b c');
      const list = t.slice(1).filter(x => x.k === 'word').map(x => x.v); list.forEach(id => refs.push([id, undefined, line])); m.hints.push({ kind: head, ids: list, line }); return;
    }
    const forms = T.stmts.filter(s => s.p.split(' ')[0] === head), here = parent?.kind ?? '';
    const form = forms.find(s => s.in!.includes(here));
    if (!form) {
      if (forms.length) { const where = [...new Set(forms.flatMap(s => s.in!))];
        return fail(`"${head}" cannot be ${parent ? `in "${here}"` : 'at the top level'}. Put it ${where.map(w => w ? `in "${w}"` : 'at the top level, with no indent').join(' or ')}.`); }
      const words = [...new Set(['about', ...T.stmts.map(s => s.p.split(' ')[0]), ...(T.hints ? ['main', 'rank'] : [])])];
      if (t[1]?.k === 'word') broken.add(t[1].v); const meant = near(head, words).split('"')[1]; if (meant) lost.push(meant);
      return fail(`"${head}" is not a keyword in this diagram type.${near(head, words)} Keywords: ${words.join(', ')}.`);
    }
    const r = read(t.slice(1), pattern(form.p), usage(form.p), fail);
    const item: Item = { kind: head, line, id: r?.id, args: r?.args ?? [], props: r?.props ?? {}, flags: r?.flags ?? new Set(), parent, children: [], depth };
    const taken = item.id && ids.get(item.id);
    if (taken) fail(`the id "${item.id}" is already used on line ${taken.line}. Use a different id.`); else if (item.id) ids.set(item.id, item);
    else if (!r && /^\w+ id/.test(form.p) && t[1]?.k === 'word') ids.set(t[1].v, item);       // do not report the arrows of a broken line again
    r?.refs.forEach(([id, kind]) => refs.push([id, kind, line]));
    m.items.push(item); parent?.children.push(item);
    if (T.stmts.some(s => s.in!.includes(head)) || BLOCKS.includes(head) && m.type === 'sequence') stack.push(item);
  });

  if (!T) { if (!dead && !errors.length) err(1, 'the file is empty. Write the type and the title, such as: architecture "Payments".'); return { model: m, errors, warnings }; }
  if (dead) return { model: m, errors, warnings };

  // ---- rules for all types
  if (!m.about) mild++, err(1, 'there is no "about" line. Add: about "One sentence that describes the diagram."');
  const of = (...k: string[]) => m.items.filter(x => k.includes(x.kind));
  for (const [id, kind, line] of refs) { const x = ids.get(id), kinds = kind?.split('+'); if (x ? !kinds || kinds.includes(x.kind) : broken.has(id)) continue; const pool = [...ids].filter(([, v]) => !kinds || kinds.includes(v.kind)).map(([k]) => k);
    if (!x) err(line, `"${id}" is not declared.${near(id, pool)}`); else err(line, `"${id}" is a ${x.kind}, but this must be the id of a ${kinds!.join(' or a ')}.${near(id, pool) || (pool.some(k => ids.get(k)!.line < line) ? ` For example: ${pool.filter(k => ids.get(k)!.line < line).slice(-3).join(', ')}.` : '')}`); }
  const bound = errors.length === mild; let enough = true;
  const focal = [...m.items, ...m.links].filter(x => x.flags.has('focal')), fmax = T.focal ?? 2;
  if (focal.length > fmax) err(focal[fmax].line, `${focal.length} focal items. The limit is ${fmax}. Remove "focal" from the less important items.`);
  for (const L of T.limits ?? []) { const x = of(...L.of), noun = L.noun ?? (L.of[0] + (x.length === 1 || /s$/.test(L.of[0]) ? '' : 's'));
    if (L.max !== undefined && x.length > L.max) err(x[L.max].line, `${x.length} ${noun}. The limit is ${L.max}. ${L.max === 1 ? 'Remove one.' : L.fix}`);
    else if (L.good !== undefined && x.length > L.good) warn(x[L.good].line, `${x.length} ${noun}. ${L.good} or fewer are easier to read. If the reader does not need them all in one picture: ${L.fix![0].toLowerCase()}${L.fix!.slice(1)}`);
    if (L.min && x.length < L.min) { enough = false; if (x.length + lost.filter(k => L.of.includes(k)).length < L.min) err(1, x.length ? `${x.length} ${x.length === 1 ? single(noun) : noun}. The minimum is ${L.min}.` : `there is no "${L.of[0]}" line. Add: ${usage(T.stmts.find(s => s.p.split(' ')[0] === L.of[0])!.p)}`); } }
  const arrows = soft(T.links ?? Infinity); if (m.links.length > arrows.max) err(m.links[arrows.max].line, `${m.links.length} arrows. The limit is ${arrows.max}. Make an overview diagram and a detail diagram.`);
  else if (m.links.length > arrows.good) warn(m.links[arrows.good].line, `${m.links.length} arrows. ${arrows.good} or fewer are easier to read.`);
  /** The line below a block has an error, so the block is perhaps not empty. */
  const all = src.split(/\r?\n/), hidden = (line: number) => { let k = line; while (k < all.length && /^\s*(#|$)/.test(all[k])) k++; return k < all.length && /^\s/.test(all[k]) && errors.some(e => e.line === k + 1); };
  for (const x of of(...(T.full ?? []))) if (!x.children.length && !(x as any).messages && !hidden(x.line)) err(x.line, `this "${x.kind}" block is empty. Add lines below it, with an indent, or remove it.`);

  if (bound) { graph(m, T, ids, err); if (T.each) each(m, T.each, err, warn); if (T.depth) depthMax(m, T.depth, T.children, err); if (enough) RULES[m.type]?.(m, err, of, warn); }
  for (const list of [errors, warnings]) list.sort((a, b) => a.line - b.line);
  return { model: m, errors, warnings };
}

function graph(m: Model, T: Type, ids: Map<string, Item>, err: (l: number, s: string) => void) {
  if (T.link === undefined) return;
  const isNode = (x: Item) => !!x.id && !['stage', 'network', 'tier'].includes(x.kind);
  const nodes = m.items.filter(isNode), linked = new Set(m.links.flatMap(l => [l.from, l.to]));
  // Two arrows between the same nodes, such as a read and a write, are not a loop. The second one does not control the layout.
  if (['architecture', 'deployment'].includes(m.type)) { const main = m.hints.find(h => h.kind === 'main')?.ids ?? [], on = (l: Link) => main.some((x, i) => x === l.from && main[i + 1] === l.to);
    m.links.forEach((l, i) => { const o = m.links.slice(0, i).find(q => q.from === l.to && q.to === l.from); if (o && !l.flags.has('return') && !o.flags.has('return')) (on(l) ? o : l).props.pair = true; }); }
  // An arrow of the software is also an arrow of its host.
  for (const x of m.items) if (x.kind === 'artifact' && x.id && x.parent?.id && linked.has(x.id)) linked.add(x.parent.id);
  if (!['it-state', 'graph', 'uml-class', 'er'].includes(m.type)) for (const x of nodes) if (!linked.has(x.id!) && x.kind !== 'endpoint' && x.kind !== 'managed' && x.kind !== 'artifact') err(x.line, `"${x.id}" has no arrows. Connect it or remove it.`);
  const fwd = m.links.filter(e => !e.flags.has('return') && !e.flags.has('peering') && !e.flags.has('modulates') && !e.flags.has('inhibits') && !e.flags.has('removed') && !e.props.pair);
  const selfOk = m.type === 'state' || m.type === 'sequence' || m.type === 'graph';
  for (const e of m.links) if (e.from === e.to && !selfOk) err(e.line, 'an arrow cannot go to its own start. Remove it.');
  const seenPair = new Map<string, number>(); if (!['sequence', 'state', 'graph'].includes(m.type)) for (const e of m.links) { const k = [e.from, e.to, ...(['uml-class', 'er'].includes(m.type) ? e.args : [])].join(' '); if (seenPair.has(k) && !e.flags.has('removed') && !e.flags.has('added')) err(e.line, `the arrow "${e.from} -> ${e.to}" is already on line ${seenPair.get(k)}. Remove one.`); seenPair.set(k, e.line); }
  const path = (a: string, b: string, seen = new Set([a])): Link[] | null => { for (const e of fwd) if (e.from === a && e.from !== e.to && !seen.has(e.to)) { if (e.to === b) return [e]; seen.add(e.to); const r = path(e.to, b, seen); if (r) return [e, ...r]; } return null; };
  const told = new Set<Link>(), canReturn = T.link.includes('return');
  if (T.loop) {
    for (const e of fwd) { if (e.from === e.to || told.has(e)) continue; const back = path(e.to, e.from); if (!back) continue;
      const loop = [e, ...back]; loop.forEach(x => told.add(x));
      err(Math.max(...loop.map(x => x.line)), `these arrows make a loop: ${[...loop.map(x => x.from), e.from].join(' -> ')} (lines ${loop.map(x => x.line).sort((a, b) => a - b).join(', ')}). ${canReturn ? 'Add "return" to the arrow that goes back, such as an answer, a retry or a second visit.' : 'This diagram type cannot have a loop. Remove one arrow.'}`); }
    if (!told.size) for (const e of m.links) if (e.flags.has('return') && e.from !== e.to && !path(e.to, e.from)) err(e.line, `"${e.from} -> ${e.to}" is marked "return", but there is no path from ${e.to} to ${e.from}. Remove "return".`);
  }
  // A network or a stage is a place for nodes. Only a peering line connects two networks.
  const place = (id: string) => { const x = ids.get(id); return x && x.kind !== 'tier' && !isNode(x) ? x : undefined; }, inside = (x: Item, y: Item): boolean => !!x.parent && (x.parent === y || inside(x.parent, y));
  for (const e of m.links) { const a = place(e.from), b = place(e.to);
    if (e.flags.has('peering')) { if (!a || !b) err(e.line, `a peering line connects two networks, but "${a ? e.to : e.from}" is not a network. Remove "peering", or write the ids of two networks.`); else if (inside(a, b) || inside(b, a)) err(e.line, `one of these networks is in the other. A peering line connects two separate networks. Remove this line.`); }
    else if (a?.kind === 'network' && b?.kind === 'network') err(e.line, `"${e.from}" and "${e.to}" are networks. Add "peering" to connect them, or connect the nodes in them.`);
    else if (a || b) { const x = (a ?? b)!; err(e.line, `"${x.id}" is a ${x.kind}. An arrow connects ${x.kind === 'stage' ? 'tasks' : 'nodes'}. Write the id of ${x.kind === 'stage' ? 'a task' : `a node in this ${x.kind}`}.`); } }
  for (const h of m.hints) for (const id of h.ids) { const x = place(id); if (x) { err(h.line, `"${id}" is a ${x.kind}. "${h.kind}" needs the ids of ${x.kind === 'stage' ? 'tasks' : 'nodes'}.`); return; } }
  const mains = m.hints.filter(h => h.kind === 'main'); if (mains.length > 1) err(mains[1].line, 'there can be only one "main" line.');
  for (const h of mains) h.ids.slice(1).forEach((b, i) => { if (!fwd.some(e => e.from === h.ids[i] && e.to === b)) err(h.line, `the main path uses "${h.ids[i]} -> ${b}", but there is no such forward arrow. Add the arrow or change the path.`); });
  if (!T.loop || told.size) return;
  const root = new Map([...ids.keys()].map(k => [k, k])), find = (k: string): string => root.get(k) === k ? k : find(root.get(k)!);
  for (const h of m.hints.filter(h => h.kind === 'rank')) { h.ids.forEach(id => root.set(find(id), find(h.ids[0])));
    const left = new Set([...root.keys()].map(find)); let go = true;
    while (go) { go = false; for (const k of left) if (!fwd.some(e => e.from !== e.to && left.has(find(e.from)) && find(e.to) === k)) { left.delete(k); go = true; } }
    if (left.size) { err(h.line, `"rank ${h.ids.join(' ')}" is not possible, because an arrow or a path connects these items. Remove one of them.`); break; } }
}

// ---------------------------------------------------------------- rules for one type
type Fail = (line: number, msg: string) => void;
type Rule = (m: Model, err: Fail, of: (...k: string[]) => Item[], warn: Fail) => void;
const E6 = (x: number) => Math.round(x * 1e6);
const tableRule = (row: string, more?: Rule, arg = 1): Rule => (m, err, of, warn) => {
  const c = of('columns')[0], want = c?.args[0].length ?? 1, cols = TYPES[m.type].columns;
  if (c && cols && (want < cols[0] || want > cols[1])) err(c.line, `${want} columns. ${cols[0] === cols[1] ? `Write exactly ${cols[0]}.` : `Write ${cols[0]} to ${cols[1]}.`}`);
  for (const r of of(row)) { const got = r.args[arg].length; if (got !== want) err(r.line, `"${r.args[0]}" has ${got} values, but there ${want === 1 ? 'is 1 column' : `are ${want} columns`}.${c ? '' : ' Add a "columns" line, or write one value.'}`); }
  more?.(m, err, of, warn);
};
const inRange = (kind: string, keys: string[], max = () => 1): Rule => (_m, err, of) => { for (const x of of(kind)) for (const k of keys) if (k in x.props && (x.props[k] < 0 || x.props[k] > max())) err(x.line, `${k} is ${x.props[k]}. Write a value from 0 to ${max()}.`); };
const positive = (kind: string, arg = 1): Rule => (_m, err, of) => { for (const x of of(kind)) if (![x.args[arg]].flat().every((v: number) => v >= 0)) err(x.line, 'a value cannot be less than 0 in this diagram type.'); };
const focalColumn = (kind: string): Rule => (_m, err, of) => { const c = of('columns')[0]?.args[0] ?? [], f = of(kind).filter(x => 'focal' in x.props);
  if (f.length > 1) err(f[1].line, 'there can be only one focal cell.'); for (const x of f) if (!c.includes(x.props.focal)) err(x.line, `"${x.props.focal}" is not a column.${near(x.props.focal, c)}`); };
/** The two names of a `growth` or `difference` line: they are names of `kind`, in their order. */
const between = (line: string, ...kind: string[]): Rule => (_m, err, of) => { const column = kind[0] === 'columns', list: string[] = column ? of('columns')[0]?.args[0] ?? [] : of(...kind).map(x => x.args[0]), noun = column ? 'a column' : `the name of a "${kind.join('" or "')}"`;
  for (const x of of(line)) { const names = [x.args[0], x.props.to] as string[], no = names.find(t => !list.includes(t)); if (no !== undefined) { err(x.line, `"${no}" is not ${noun}.${near(no, list)} Use: ${list.join(', ')}.`); continue; }
    const twice = names.find(t => list.indexOf(t) !== list.lastIndexOf(t)), [a, b] = names.map(t => list.indexOf(t)); if (twice !== undefined) err(x.line, `there are two with the name "${twice}". Give them different names.`); else if (a >= b) err(x.line, a > b ? `"${names[1]}" is before "${names[0]}". Write: ${line} "${names[1]}" to "${names[0]}"` : `the two names are the same. Write: ${line} "${list[0]}" to "${list.at(-1)}"`); } };
/** All lines of a kind have this value, or none of them has it. */
const together = (kind: string, key: string): Rule => (_m, err, of) => { const list = of(kind), no = list.find(x => !(key in x.props)); if (no && list.some(x => key in x.props)) err(no.line, `"${no.args[0]}" has no "${key}", but others have one. Add it, or remove "${key}" from all.`); for (const x of list) if (key in x.props && !(x.props[key] > 0)) err(x.line, `"${key}" must be more than 0.`); };
const all = (...r: Rule[]): Rule => (m, err, of, warn) => r.forEach(f => f(m, err, of, warn));
/** Too many lines give an error. Many lines, more than the first number of a `Soft`, give a warning. */
const many = (list: { line: number }[], limit: number | Soft, noun: string, fix: string, err: Fail, warn: Fail) => { const { good, max } = soft(limit), n = list.length;
  if (n > max) err(list[max].line, `${n} ${noun}. The limit is ${max}. ${fix}`.trim()); else if (n > good) warn(list[good].line, `${n} ${noun}. ${good} or fewer are easier to read.`); };
const each = (m: Model, limits: Record<string, number | Soft>, err: Fail, warn: Fail) => { for (const [k, limit] of Object.entries(limits)) { const [parent, kind] = k.split(' ');
  for (const p of m.items.filter(x => x.kind === parent)) many(p.children.filter(c => c.kind === kind), limit, kind === 'column' ? 'columns' : `"${kind}" lines in one ${parent}`, kind === 'column' ? 'Write "more 5" for five others that are not shown.' : '', err, warn); } };
const depthMax = (m: Model, max: number, breadth: number | undefined, err: Fail) => { for (const x of m.items) { if (x.depth === max && x.parent?.children[0] === x) err(x.line, `this is level ${x.depth + 1}. The limit is ${max} levels. Move these lines and the lines in them to a higher level.`); if (breadth && x.children.length > breadth) err(x.children[breadth].line, `${x.children.length} children. The limit is ${breadth}. Put them in groups.`); } };
const roots = (kind: string[]): Rule => (_m, err, of) => { const r = of(...kind).filter(x => !x.parent); if (r.length > 1) err(r[1].line, 'there can be only one item at the top. Indent this line below another item.'); };
const ordered = (kind: string): Rule => (_m, err, of) => { for (const x of of(kind)) { const a = kind === 'task' || (kind === 'span' && typeof x.args[1] !== 'undefined') ? x.args[1] : x.args[0]; if (x.props.to <= a && !(kind === 'task' && x.props.to === a)) err(x.line, `the end is before the start, or equal to it.${String(a).length === 5 && String(a).includes(':') ? ' If it is after midnight, write the day in each time: 2027-01-15T23:50.' : ''}`); } };

const exits: Rule = (m, err, of) => { for (const d of of('decision')) { const o = m.links.filter(l => l.from === d.id); if (o.length < 2 || o.length > 3) err(d.line, `a decision must have 2 or 3 exits. This one has ${o.length}.`); for (const l of o) if (!l.args[0]) err(l.line, 'an arrow from a decision must have a label, such as "YES".'); } };

const RULES: Record<string, Rule> = {
  graph: (m, err) => { const byId = new Map(m.items.map(x => [x.id, x]));
    for (const l of m.links) { if (l.from === l.to && byId.get(l.from)?.kind === 'group') err(l.line, 'an arrow cannot go from a group to itself. Write the id of an item in the group, or remove this arrow.'); if (l.flags.has('both') && l.flags.has('line')) err(l.line, 'write "both" or "line", not the two words.'); if (l.flags.has('weak') && l.flags.has('strong')) err(l.line, 'write "weak" or "strong", not the two words.'); }
    for (const h of m.hints) for (const id of h.ids) if (byId.get(id)?.kind === 'group') err(h.line, `"${id}" is a group. "${h.kind}" needs the ids of items.`); },
  architecture: (_m, err, of) => { for (const e of of('endpoint')) if (!e.parent) err(e.line, 'an endpoint must be in a network.'); },
  'high-level': (m, err) => { for (const x of m.items) if (x.id && x.kind !== 'bar') { const o = m.links.filter(l => l.from === x.id); if (o.length > 3) err(o[3].line, `"${x.id}" has ${o.length} outgoing arrows. The limit is 3. Use a hub.`); } },
  medallion: (m, err, of) => { const t = of('tier').map(x => x.id), s = of('source')[0]; for (const l of m.links) if (l.to === s?.id || (l.from === s?.id ? t.indexOf(l.to) !== 0 : t.indexOf(l.to) !== t.indexOf(l.from) + 1)) err(l.line, 'an arrow must go to the next tier. The arrow of the source goes to the first tier.');
    for (const r of of('reader')) if (t.indexOf(r.props.to) < t.indexOf(r.props.reads)) err(r.line, `"${r.props.to}" is before "${r.props.reads}". Write the first tier, and then the last one.`); },
  dependency: (m, err) => { const r = m.links.filter(l => l.flags.has('return')); if (r.length > 1) err(r[1].line, 'a dependency diagram can show only one loop. Make a second diagram.'); },
  'arc-diagram': (m, err, of) => { const o = of('package').map(x => x.id); for (const l of m.links) { const back = o.indexOf(l.to) < o.indexOf(l.from);
    if (back && !l.flags.has('return')) err(l.line, `"${l.to}" is before "${l.from}" in the list. Change the order of the packages, or add "return".`); if (!back && l.flags.has('return')) err(l.line, 'this arrow goes forward. Remove "return".'); } },
  swimlane: exits,
  er: (m, _err, _of, warn) => { for (const l of m.links) if (!l.props.from || !l.props.to) warn(l.line, `the quantity at ${l.props.from ? `"${l.to}"` : l.props.to ? `"${l.from}"` : 'the two ends'} is missing. Add ${[l.props.from ? '' : 'from "1"', l.props.to ? '' : 'to "N"'].filter(Boolean).join(' ')}.`); },
  flowchart: (m, err, of, warn) => { exits(m, err, of, warn);
    for (const x of of('end')) if (m.links.some(l => l.from === x.id)) err(x.line, 'an "end" cannot have an outgoing arrow.'); },
  state: (m, err, of) => { const i = of('state').filter(x => x.flags.has('initial')); if (i.length !== 1) err(i[1]?.line ?? 1, `${i.length} states are marked "initial". Mark exactly one.`); for (const x of of('state')) if (x.flags.has('final') && m.links.some(l => l.from === x.id)) err(x.line, 'a "final" state cannot have an outgoing arrow.'); },
  deployment: (m, err) => { const host = (id: string) => { const x = m.items.find(x => x.id === id); return x?.kind === 'artifact' ? x.parent!.id! : id; }; for (const l of m.links) if (l.from !== l.to && host(l.from) === host(l.to) && [l.from, l.to].includes(host(l.from))) err(l.line, `"${l.from}" and "${l.to}" are on the same host, or one of them is this host. An arrow can connect two programs of a host, but not a host and its own program. Remove this arrow.`);
    // An arrow in a host is a short line between two programs, one below the other.
    for (const h of m.items) { const own = h.children.filter(c => c.kind === 'artifact'), q = own.map(c => c.id); if (h.kind === 'host') for (const l of m.links) { const a = q.indexOf(l.from), b = q.indexOf(l.to); if (a >= 0 && b >= 0 && Math.abs(a - b) > 1) err(l.line, `"${l.from}" and "${l.to}" are not next to each other on their host. Write their "artifact" lines one after the other, or remove this arrow.`); else if (a >= 0 && b >= 0 && m.links.some(o => o.from === l.to && o.to === l.from && o.line < l.line)) err(l.line, `there is already an arrow between "${l.to}" and "${l.from}" on this host. Put the two actions in one label.`); } } },
  process: cells, 'data-flow': cells,
  sankey: (m, err, of) => { const st = of('stage'), at = (id: string) => st.findIndex(s => s.children.some(c => c.id === id)); const sum = (f: (l: Link) => boolean) => m.links.filter(f).reduce((a, l) => a + E6(l.args[0]), 0);
    for (const l of m.links) { if (!(l.args[0] > 0)) err(l.line, 'a quantity must be more than 0.'); if (at(l.to) <= at(l.from)) err(l.line, 'a flow must go to a later stage.'); }
    for (const n of st.slice(1, -1).flatMap(s => s.children)) { const i = sum(l => l.to === n.id), o = sum(l => l.from === n.id); if (i && o && i !== o) err(n.line, `"${n.id}" receives ${i / 1e6}, but sends ${o / 1e6}. The two values must be equal${o < i ? `, or add a node such as "Other" that receives the ${(i - o) / 1e6} that stay` : ''}.`); } },
  'db-schema': (_m, err, of, warn) => { many(of('column').filter(c => c.props.references), [6, 12], 'foreign keys', 'Make two diagrams.', err, warn);
    for (const c of of('column')) { const r = c.props.references; if (!r) { if (c.flags.has('cascade')) err(c.line, '"cascade" needs "references".'); continue; }
      const t = of('table').find(x => x.id === r[0]); if (!t) err(c.line, `the table "${r[0]}" is not declared.${near(r[0], of('table').map(x => x.id!))}`); else { const cols = t.children.filter(x => x.kind === 'column').map(x => x.args[0]); if (!cols.includes(r[1])) err(c.line, `the table "${r[0]}" has no column "${r[1]}".${near(r[1], cols)}`); if (t === c.parent && r[1] === c.args[0]) err(c.line, `the column "${r[1]}" refers to itself. Refer to a different column.`); } } },
  'uml-class': (_m, err, of, warn) => { for (const c of of('class', 'abstract', 'interface')) for (const k of ['field', 'method']) many(c.children.filter(x => x.kind === k), [5, k === 'field' ? 20 : 24], `${k}s`, 'Show only the important ones.', err, warn); },
  sbgn: (m, err, of) => { const p = new Set(of('process').map(x => x.id)); for (const l of m.links) if (p.has(l.from) === p.has(l.to)) err(l.line, p.has(l.from) ? 'an arrow cannot connect two processes. Put a molecule between them.' : 'an arrow cannot connect two molecules. Put a process between them.'); },
  'schedule-network': (_m, err, of) => { for (const t of of('task')) if (!(t.args[1] > 0)) err(t.line, 'a duration must be more than 0.'); },
  wardley: all(inRange('component', ['visible', 'evolution', 'to']), (_m, err, of) => { const c = of('component').filter(x => 'to' in x.props); if (c.length > 2) err(c[2].line, 'more than 2 moving components. Show the 2 important ones.'); for (const x of c) if (x.props.to <= x.props.evolution) err(x.line, '"to" must be more than "evolution".'); }),

  sequence: (m, err, of, warn) => { m.links.forEach((e, i) => { if (e.flags.has('return') && !m.links.slice(0, i).some(p => !p.flags.has('return') && p.from === e.to && p.to === e.from)) err(e.line, `"${e.from} -> ${e.to}" is marked "return", but ${e.to} did not call ${e.from} before this line.`); });
    many(of('alt', 'opt', 'loop', 'par'), [4, 12], 'blocks', 'Make an overview diagram and a detail diagram.', err, warn);
    // The next line with the same indent, a block or an arrow, tells if the cases are together.
    const kin = [...m.items.filter(x => BLOCKS.includes(x.kind) || x.kind === 'note'), ...m.links] as (Item | Link)[]; kin.sort((a, b) => a.line - b.line);
    for (const x of of('alt', 'par', 'else', 'and')) { const mine = kin.filter(q => q.parent === x.parent), at = mine.indexOf(x), kind = (q?: Item | Link) => q && 'kind' in q ? q.kind : '', prev = kind(mine[at - 1]), next = kind(mine[at + 1]);
      if (x.kind === 'alt' && next !== 'else') err(x.line, 'an "alt" must have an "else". Use "opt" if there is only one case.'); if (x.kind === 'par' && next !== 'and') err(x.line, 'a "par" must have an "and". Without a second part, nothing happens at the same time.');
      if (x.kind === 'else' && !['alt', 'else'].includes(prev)) err(x.line, '"else" must follow an "alt" block.'); if (x.kind === 'and' && !['par', 'and'].includes(prev)) err(x.line, '"and" must follow a "par" block.'); }
    for (const x of of('note')) if (x.args[0].length > 2) err(x.line, 'a note is for one item, or from one item to a second one. Write 1 or 2 ids.'); },
  gantt: all(ordered('task'), (_m, err, of) => { for (const k of of('marker')) { const t = of('task').find(t => t.id && t.id === k.props.after); if (t && t.props.to > k.args[1]) err(k.line, `"${t.args[0]}" ends on ${t.props.to}, after this day. Change a date, or remove "after".`); } }),
  timeline: all((_m, _err, of) => { if (of('unit').length) return;                             // a number with no unit is a year
    const year = (v: any) => Number.isInteger(v) && v >= 1000 && v < 3000 ? String(v) : v; for (const x of of('event', 'span')) x.args[1] = year(x.args[1]); for (const x of of('break')) x.args[0] = year(x.args[0]); for (const x of of('span', 'break')) x.props.to = year(x.props.to); },
    ordered('span'), ordered('break'), (_m, err, of) => { const w = [...of('event').map(x => [x.args[1], x.line]), ...of('span').map(x => [x.args[1], x.line]), ...of('break').map(x => [x.args[0], x.line])] as [any, number][]; const t = typeof w[0]?.[0]; for (const [v, l] of w) if (typeof v !== t) { err(l, 'use dates only, or numbers only.'); return; }
    const clock = (v: any) => typeof v === 'string' && v.length === 5 && v.includes(':'); for (const [v, l] of [...w, ...of('span', 'break').map(x => [x.props.to, x.line] as [any, number])]) if (clock(v) !== clock(w[0]?.[0])) { err(l, 'some times have a day, and some have no day. Write all as 06:10, or all as 2027-01-15T06:10.'); return; }
    if (t === 'number' && !of('unit').length) err(1, 'numbers that are not years must have a unit. Add: unit "km"'); inBreak(err, of, of('event').map(x => [x.args[1], x.line]), of('span').flatMap(x => [x.args[1], x.props.to])); }),
  'route-strip': all((_m, err, of) => { for (const x of of('span', 'break')) if (x.props.to <= x.args[0]) err(x.line, 'the end is before the start, or equal to it.'); const at = of('site').map(x => x.props.at); for (const x of of('span')) for (const v of [x.args[0], x.props.to]) if (!at.includes(v)) err(x.line, `there is no site at ${v}. A span must start and end at a site.`); { const list = of('span').sort((a, b) => a.args[0] - b.args[0]); list.slice(1).forEach((x, i) => { if (x.args[0] < list[i].props.to) err(x.line, `this span and the span of line ${list[i].line} are at the same place. Each part of the route has one span.`); }); }
    inBreak(err, of, of('site', 'drop').map(x => [x.props.at, x.line])); }),
  steps: (_m, err, of) => { if (!of('step').some(x => x.flags.has('focal'))) err(1, 'mark one step as "focal".'); },
  'git-graph': (_m, err, of) => { const c = of('commit', 'merge', 'branch'), branch = new Map<string, string>(); for (const x of c) { if (x.kind === 'branch') { branch.set(x.id!, x.id!); const f = c.find(y => y.id === x.props.from); if (f && (f.kind === 'branch' || f.line > x.line)) err(x.line, 'a branch must start from an earlier commit.'); }
      else { if (c.find(y => y.id === x.props.on)!.line > x.line) err(x.line, 'declare the branch before its commits.'); if (x.kind === 'merge') { const f = c.find(y => y.id === x.props.from)!; if (f.kind === 'branch' || f.line > x.line) err(x.line, 'a merge must come from an earlier commit.'); else if (f.props.on === x.props.on) err(x.line, 'a merge must come from a different branch.'); } } } },
  'procedure-chart': (_m, err, of) => { const where = new Map<string, string>(); for (const x of of('create', 'move', 'handle', 'inspect', 'delay', 'file', 'destroy', 'copy')) { const d = x.args[0]; if (x.kind === 'create') { if (where.has(d)) err(x.line, `"${d}" already exists.`); where.set(d, x.props.at); }
      else if (!where.has(d)) { err(x.line, `"${d}" does not exist yet. Add: create ${d} at an office.`); where.set(d, ''); } else if (x.kind === 'copy') { const to = x.props.to; if (to === d) err(x.line, `"${d}" cannot be copied to itself. Write the document that gets the data.`); else if (!where.has(to)) { err(x.line, `"${to}" does not exist yet. Add before this line: create ${to} at an office.`); where.set(to, ''); } } else if (x.kind === 'move') { if (where.get(d) === x.props.to) err(x.line, `"${d}" is already at "${x.props.to}".`); where.set(d, x.props.to); } } },
  'event-modeling': (_m, err, of) => { for (const s of of('stage')) for (const k of ['command', 'event', 'view']) { const n = s.children.filter(c => c.kind === k).length; if (n > 1) err(s.line, `${n} "${k}" lines in one stage. The limit is 1. Make another stage.`); } },

  kanban: (_m, err, of) => {  for (const c of of('card')) if (c.flags.size > 1) err(c.line, 'a card can have only one state.'); },
  'service-blueprint': (_m, err, of) => { for (const k of ['customer', 'frontstage', 'backstage']) if (!of(k).length) err(1, `no stage has a "${k}" line. Add it to the stages that have one.`); },
  'story-map': (_m, err, of, warn) => { const r = of('story').filter(s => s.flags.has('risk')); if (r.length > 1) err(r[1].line, 'mark only one story as "risk".'); for (const x of of('release')) { many(of('story').filter(s => s.props.in === x.id), [4, 10], `stories in "${x.id}"`, '', err, warn); } },
  'dp-security-matrix': (_m, err, of) => { for (const c of of('component')) { const got = c.children.map(x => x.args[0]); for (const r of of('role')) if (!got.includes(r.id)) err(c.line, `"${c.args[0]}" has no line for the role "${r.id}". Add: access ${r.id} none`); got.forEach((g, i) => { if (got.indexOf(g) !== i) err(c.children[i].line, `the role "${g}" is written two times.`); }); } },
  'packet-structure': (_m, err, of) => { const w = of('bits')[0].args[0]; if (![8, 16, 32, 64].includes(w)) err(of('bits')[0].line, 'write 8, 16, 32 or 64 bits.'); let at = 0; for (const f of of('field')) { const n = f.args[1]; if (!(n > 0) || !Number.isInteger(n)) { err(f.line, 'the width must be a whole number, more than 0.'); return; } if (at % w + n > w) { err(f.line, `"${f.args[0]}" is ${n} bits, but this row has only ${w - at % w} bits left. Divide the field into two parts.`); return; } at += n; }
    if (at % w) err(of('field').at(-1)!.line, `the last row has ${at % w} bits. Add a "Reserved" field of ${w - at % w} bits.`); if (at / w > 10) err(1, 'more than 10 rows. Make two diagrams.'); },

  raci: (_m, err, of) => { for (const t of of('task')) { const by = new Map<string, string>(), who = (k: string): string[] => t.children.filter(c => c.kind === k).flatMap(c => c.args[0]), a = who('accountable');
    if (a.length !== 1) err(t.line, `"${t.args[0]}" has ${a.length} accountable roles. Write exactly one. A role that helps is "responsible" or "consulted".`); if (!who('responsible').length) err(t.line, `nobody does "${t.args[0]}". Add: responsible role-id`);
    for (const c of t.children) for (const r of c.args[0]) { const old = by.get(r); if (old && [old, c.kind].sort().join() !== 'accountable,responsible') err(c.line, `the role "${r}" is already "${old}" in this task. Remove one of them.`); by.set(r, old ?? c.kind); } } },
  comparison: all(together('criterion', 'weight'), (_m, err, of) => { const n = of('option').length; for (const c of of('criterion')) { const v: number[] = c.args[2]; if (v.length !== n) err(c.line, `"${c.args[0]}" has ${v.length} numbers, but there are ${n} options. Write one number for each option.`); else if (v.some(q => !Number.isInteger(q) || q < 0 || q > 4)) err(c.line, 'write whole numbers from 0 to 4.'); } }),

  'causal-loop': (m, err, of) => { const seen = new Map<string, number>(); for (const l of of('loop')) { const list: string[] = l.args[1], twice = list.find((id, i) => list.indexOf(id) !== i);
    if (twice) { err(l.line, `"${twice}" is two times in this loop. Write each factor one time. The program closes the loop.`); continue; } if (list.length < 2) { err(l.line, 'a loop needs 2 factors or more.'); continue; }
    list.forEach((id, i) => { const to = list[(i + 1) % list.length]; if (!m.links.some(e => e.from === id && e.to === to)) err(l.line, `the loop "${l.args[0]}" uses "${id} -> ${to}", but there is no such arrow. Add the arrow, or change the order.`); });
    const from = list.indexOf([...list].sort()[0]), key = [...list.slice(from), ...list.slice(0, from)].join(' '); if (seen.has(key)) err(l.line, `this is the same loop as on line ${seen.get(key)}. Remove one.`); else seen.set(key, l.line); } },
  mindmap: (_m, err, of) => { const top = of('branch').filter(b => !b.parent); if (top.length < 2) err(1, 'write at least 2 branches with no indent.'); if (top.length > 8) err(top[8].line, `${top.length} main branches. The limit is 8. Put some of them below another branch.`); },
  'decision-tree': (_m, err, of) => { for (const o of of('option')) { if (o.props.cost < 0) err(o.line, 'a cost cannot be less than 0. Write the number without a sign.'); for (const c of o.children) if (!(c.props.p > 0 && c.props.p <= 1)) err(c.line, `p is ${c.props.p}. Write a probability above 0, up to 1.`);
    const sum = o.children.reduce((a, c) => a + E6(c.props.p), 0); if (o.children.length && Math.abs(sum - 1e6) > 1) err(o.line, `the probabilities below "${o.args[0]}" add up to ${sum / 1e6}. They must add up to 1.`); } },
  'capability-map': (_m, err, of) => { const s = of('scale')[0], max = s?.args[1]; if (s && ![2, 3, 4, 5].includes(max)) err(s.line, 'the scale must end at 2, 3, 4 or 5.');
    for (const c of of('capability')) if ('level' in c.props) { if (!s) err(c.line, 'a level needs a scale. Add: scale "Maturity" 5'); else if (!Number.isInteger(c.props.level) || c.props.level < 0 || c.props.level > max) err(c.line, `the level is ${c.props.level}. Write a whole number from 0 to ${max}.`); }
    if (s && !of('capability').some(c => 'level' in c.props)) err(s.line, 'no capability has a level. Add levels, or remove the scale.'); for (const g of of('group')) if (g.depth > 2) err(g.line, 'this is group level 4. The limit is 3. Make a second map for the details.'); },
  tree: roots(['node']), nested: roots(['level']), 'org-chart': roots(['team', 'person', 'gap', 'gate']),
  layers: (_m, err, of) => { for (const l of of('layer')) if ('size' in l.props && !(l.props.size > 0)) err(l.line, 'the size must be more than 0.'); if (of('unit').length && !of('layer').some(l => 'size' in l.props)) err(of('unit')[0].line, 'no layer has a size. Add "size 12" to the layers, or remove the unit.'); },
  venn: (_m, err, of) => { for (const x of of('overlap')) if (new Set(x.args[0]).size < 2) err(x.line, 'an overlap must have 2 or 3 different sets.'); },
  funnel: (_m, err, of) => { const s = of('stage'); s.slice(1).forEach((x, i) => { if (x.args[1] > s[i].args[1]) err(x.line, `${x.args[1]} is more than the stage before it (${s[i].args[1]}).`); }); },

  bar: tableRule('bar', all(positive('bar'), between('growth', 'bar'), between('difference', 'bar'))),
  'stacked-bar': tableRule('bar', all(positive('bar'), between('growth', 'bar'), between('difference', 'bar'), (_m, err, of) => { if (!of('share').length) return; for (const x of of('growth', 'difference')) err(x.line, `with "share" all bars have the same height, so "${x.kind}" shows nothing. Remove it, or remove "share".`); for (const b of of('bar')) if (b.args[1].every((v: number) => !v)) err(b.line, 'the total is 0, so it has no shares. Remove this bar, or remove "share".'); })),
  dumbbell: tableRule('row'),
  waterfall: all((_m, err, of) => { const b = of('total', 'subtotal', 'change'); if (b[0].kind !== 'total' || b.at(-1)!.kind !== 'total' || b.slice(1, -1).some(x => x.kind === 'total')) return err(b[0].line, 'the first and last bars must be "total". Use "subtotal" between them.');
    if (!(b[0].args[1] > 0)) return err(b[0].line, 'the first total must be more than 0.'); let sum = E6(b[0].args[1]); for (const x of b.slice(1)) { if (x.kind === 'change') { if (!x.args[1]) return err(x.line, 'a change of 0 is not visible. Remove it.'); sum += E6(x.args[1]); } else if (E6(x.args[1]) !== sum) return err(x.line, `"${x.args[0]}" is ${x.args[1]}, but the bars before it give ${sum / 1e6}. Correct the total or a change.`); } }, between('difference', 'total', 'subtotal')),
  line: tableRule('series', all(between('growth', 'columns'), (_m, err, of) => { const g = of('growth')[0]; if (g && of('series').length > 1 && !of('series').some(x => x.flags.has('focal'))) err(g.line, 'there are two series or more, so add "focal" to the one that this line is about.'); })), slopegraph: tableRule('series'), ridgeline: tableRule('series', positive('series')), streamgraph: tableRule('series', positive('series')),
  bump: tableRule('series', (_m, err, of) => { const s = of('series'), n = s.length; if (!s.every(x => x.args[1].length === s[0].args[1].length)) return; of('columns')[0].args[0].forEach((c: string, i: number) => { const r = s.map(x => x.args[1][i]).sort((a, b) => a - b); if (r.some((v, j) => v !== j + 1)) err(of('columns')[0].line, `the ranks for "${c}" are ${r.join(', ')}. Use each rank from 1 to ${n} one time.`); }); }),
  heatmap: tableRule('row', focalColumn('row')), marimekko: tableRule('group', all(positive('group'), focalColumn('group'))),
  bubble: (_m, err, of) => { for (const p of of('point')) if (!(p.props.size > 0)) err(p.line, 'the size must be more than 0.'); },
  beeswarm: (_m, err, of) => { const v = of('values').flatMap(x => x.args[0]), n = v.length + of('point').length; if (n < 20 || n > 300) err(1, `${n} values. Write 20 to 300.`); },
  'box-plot': (_m, err, of) => { for (const b of of('box')) { const { low, q1, median, q3, high } = b.props; if (!(low <= q1 && q1 <= median && median <= q3 && q3 <= high)) err(b.line, 'the values must increase: low, q1, median, q3, high.'); for (const o of b.children) if (o.args[0].some((v: number) => v >= low && v <= high)) err(o.line, 'an outlier must be less than "low" or more than "high".'); } },
  treemap: (_m, err, of) => { const total = of('part').reduce((a, p) => a + p.args[1], 0); for (const p of of('part')) if (!(p.args[1] > 0)) err(p.line, 'a part must be more than 0.'); else if (p.args[1] < total / 10000) err(p.line, `"${p.args[0]}" is less than 0.01% of the total, so its tile is too small to see. Add it to a different part, such as "Other".`); },
  radar: tableRule('series', (_m, err, of, warn) => { const c = of('columns')[0]; if (c?.args[0].length > 6) warn(c.line, `${c.args[0].length} criteria. 6 or fewer are easier to read.`); const s = of('scale')[0].args[0]; for (const x of of('series')) if (x.args[1].some((v: number) => v < 0 || v > s)) err(x.line, `a value is not between 0 and ${s}.`); }),
  polar: (_m, err, of) => { const s = of('scale')[0].args[0]; for (const x of of('ray')) if (x.args[1] < 0 || x.args[1] > s) err(x.line, `${x.args[1]} is not between 0 and ${s}.`); },
  'unit-grid': (_m, err, of) => { const f = of('filled')[0], n = f.args[0]; if (!Number.isInteger(n) || n < 0 || n > 100) err(f.line, 'write a whole number from 0 to 100.'); else if ('focal' in f.props && !(f.props.focal >= 1 && f.props.focal <= n)) err(f.line, `the focal unit must be from 1 to ${n}.`);
    for (const p of of('part')) { if (!Number.isInteger(p.args[0]) || p.args[0] < 1 || p.args[0] >= n) err(p.line, `write a whole number from 1 to ${n - 1}. The part is less than the filled squares.`); if ('focal' in f.props) err(f.line, 'use "part" or a focal square, not the two.'); } },

  quadrant: all(inRange('item', ['x', 'y']), together('item', 'size'), (_m, err, of) => { const sized = of('item').find(x => 'size' in x.props), line = of('size')[0]; if (sized && !line) err(sized.line, 'say what the sizes are. Add a line such as: size "Revenue, DKK million"'); if (line && !sized) err(line.line, 'no item has a size. Add "size" to each item, or remove this line.'); for (const g of of('grid')) if (g.args[0] !== 3) err(g.line, 'write "grid 3" for nine squares. For four squares, remove this line.'); }),
  scenarios: (_m, err, of) => { const seen = new Set(); for (const s of of('scenario')) { if (seen.has(s.args[0])) err(s.line, `"${s.args[0]}" is used two times.`); seen.add(s.args[0]); } },
  exploded: (_m, err, of) => { for (const p of of('part', 'detail')) if (!p.props.size.every((v: number) => v > 0)) err(p.line, 'each size must be more than 0.');
    for (const p of of('part')) if (p.flags.has('hollow') && p.children.length) err(p.children[0].line, `"${p.args[0]}" is hollow, so nothing can be on top of it. Remove "hollow", or put the detail on a different part.`); },
  'axonometric-plan': (_m, err, of) => { const [w, d] = of('plate')[0].args; const out = (x: number, y: number) => x < 0 || y < 0 || x > w || y > d;
    for (const b of of('room', 'building', 'box', 'rack', 'wall', 'road', 'tree')) { const [x, y] = b.props.at, [a, c] = b.props.size ? [x + b.props.size[0], y + b.props.size[1]] : b.props.to ?? [x, y]; if (out(x, y) || out(a, c)) err(b.line, `this is not fully on the plate (${w} x ${d}).`); }
    for (const w of of('wall', 'road')) { const [x, y] = w.props.at, [a, c] = w.props.to, u = Math.abs(a - x), v = Math.abs(c - y); if (Math.min(u, v) * 2 > Math.max(u, v) || !Math.max(u, v)) err(w.line, `a ${w.kind} must be long and straight. "at" and "to" are two opposite corners of it. For an L shape, write two ${w.kind}s.`); }
    // Two walls can meet. All other things need their own space.
    const s = of('building', 'box', 'rack', 'wall', 'tree'), area = (x: Item) => { const [x0, y0] = x.props.at, [x1, y1] = x.props.size ? [x0 + x.props.size[0], y0 + x.props.size[1]] : x.props.to ?? [x0, y0]; return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]; };
    s.forEach((a, i) => s.slice(0, i).forEach(b => { const p = area(a), q = area(b); if (a.kind !== b.kind || !['wall', 'tree'].includes(a.kind)) if (p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]) err(a.line, `this overlaps the ${b.kind} on line ${b.line}.`); })); },
  'use-case': (m, err, of) => { const actor = new Set(of('actor').map(a => a.id!)); for (const l of m.links) { const word = l.flags.has('includes') || l.flags.has('extends');
    if (actor.has(l.to)) err(l.line, `"${l.to}" is an actor. An arrow goes from an actor to a case. Write: ${actor.has(l.from) ? 'the id of a case after the arrow' : `${l.to} -> ${l.from}`}.`);
    else if (actor.has(l.from)) { if (word) err(l.line, `"${l.from}" is an actor, so this arrow has no word. Remove "${[...l.flags].join(' ')}".`); }
    else if (l.flags.size !== 1) err(l.line, l.flags.size ? 'write "includes" or "extends", not the two.' : `this arrow connects two cases. Add "includes" if "${l.from}" always does "${l.to}" too, or "extends" if "${l.from}" adds something to "${l.to}" in some cases.`); } },
  network: (_m, err, of) => { const ranges = new Map<string, Range>(), used = new Map<string, Item>();
    for (const n of of('net')) if (n.args[1] !== null && /\d.*[./:]/.test(n.args[1])) { const r = range(n.args[1]); if (typeof r === 'string') err(n.line, `"${n.args[1]}" is not a correct range. ${r}`); else ranges.set(n.id!, r); }
    for (const h of of('host')) { const on = new Map<string, number>(); for (const c of h.children) { const [id, text] = c.args, net = of('net').find(n => n.id === id)!, r = ranges.get(id);
      if (on.has(id)) err(c.line, `"${h.args[0]}" is on "${net.args[0]}" already, on line ${on.get(id)}. Remove one.`); on.set(id, c.line); if (text === null) continue;
      const a = address(text); if (!a) { err(c.line, `"${text}" is not an address. Write it as "10.0.1.4", or leave it out.`); continue; }
      if (r && (a.bits !== r.bits || a.value < r.first || a.value > r.last)) err(c.line, `the address ${text} is not in "${net.args[0]}" (${net.args[1]}). Correct the address or the network.`);
      const key = `${id} ${a.value}`, old = used.get(key); if (old && old !== h) err(c.line, `the address ${text} is used two times in "${net.args[0]}". "${old.args[0]}" has it already.`); used.set(key, h); } } },
  'file-tree': (_m, err, of) => { for (const x of of('folder', 'file')) { const f = ['new', 'changed', 'removed'].filter(k => x.flags.has(k)); if (f.length > 1) err(x.line, `"${x.args[0]}" is "${f[0]}" and also "${f[1]}". Write only one of them.`); } },
  'decision-table': (_m, err, of) => { const inputs = of('input', 'range'), rules = of('rule'), other = of('otherwise')[0]; let good = true; const no = (line: number, msg: string) => { good = false; err(line, msg); };
    for (const i of of('input')) { const v: string[] = i.args[1]; v.forEach((t, k) => { if (v.indexOf(t) !== k) no(i.line, `the value "${t}" is written two times.`); else if (t === '-') no(i.line, '"-" means all values, so it cannot be a value.'); }); }
    for (const r of rules) { const c: string[] = r.args[0]; if (c.length !== inputs.length) { no(r.line, `the rule has ${c.length} ${c.length === 1 ? 'condition' : 'conditions'}, but there ${inputs.length === 1 ? 'is 1 input' : `are ${inputs.length} inputs`}. Write one text for each input, and "-" if it is not important.`); continue; }
      c.forEach((t, k) => { const i = inputs[k]; if (i.kind === 'input') { if (t !== '-' && !i.args[1].includes(t)) no(r.line, `"${t}" is not a value of "${i.args[0]}".${near(t, i.args[1])} Use: ${i.args[1].join(', ')}, or "-" for all.`); } else if (!isRange(t)) no(r.line, `"${t}" is not a range for "${i.args[0]}". Write "< 500", "<= 500", "> 500", ">= 500", "500", "500 to 1000" or "-".`); }); }
    if (!good) return; const c = conflicts(inputs, rules);
    for (const [a, b, say] of c.both) err(b.line, `this rule and the rule on line ${a.line} are both true for ${say}. Change one of them.`); if (c.both.length) return;
    if (c.none && !other) err(rules.at(-1)!.line, `no rule for ${c.none}. Add a rule, or add a line for all other cases: otherwise "Result"`); if (!c.none && other) err(other.line, 'the rules have all cases already. Remove this line.'); },
  'driver-tree': all((_m, err, of) => { const all = of('driver'), ends = all.filter(x => !x.children.length);
    for (const x of all) { const sum = x.flags.has('sum'), product = x.flags.has('product'); if (sum && product) err(x.line, 'write "sum" or "product", not the two.');
      if (x.children.length) { if (!sum && !product) err(x.line, `"${x.args[0]}" has parts. Add "sum" if you add the parts, or "product" if you multiply them.`); if ('now' in x.props || 'before' in x.props) err(x.line, `the program calculates "${x.args[0]}" from its parts. Remove "${'now' in x.props ? 'now' : 'before'}".`); }
      else if (sum || product) err(x.line, `"${x.args[0]}" has no parts. Add parts below it, or remove "${sum ? 'sum' : 'product'}".`);
      if (x.flags.has('minus') && !x.parent?.flags.has('sum')) err(x.line, '"minus" is only for a part of a "sum".'); }
    for (const k of ['now', 'before']) { const no = ends.filter(x => !(k in x.props)); if (no.length && no.length < ends.length) err(no[0].line, `"${no[0].args[0]}" has no "${k}", but other drivers have one. Add it, or remove "${k}" from all drivers.`); }
    if (ends.some(x => 'before' in x.props) && !ends.some(x => 'now' in x.props)) err(ends[0].line, '"before" needs "now". Add the values of now.'); }, roots(['driver'])),
  'value-stream': (m, err) => { const flow = m.items.filter(x => x.kind !== 'unit'); for (const x of [flow[0], flow.at(-1)!]) if (x.kind === 'wait') err(x.line, `the flow must ${x === flow[0] ? 'start' : 'end'} with a step. Add a step, or remove this line.`);
    flow.forEach((x, i) => { if (x.kind === 'wait' && flow[i - 1]?.kind === 'wait') err(x.line, `line ${flow[i - 1].line} is also a wait. Write one wait with the total time.`); const v = x.kind === 'wait' ? x.args[0] : x.props.work; if (v < 0) err(x.line, 'a time cannot be less than 0.'); });
    if (!flow.some(x => (x.kind === 'wait' ? x.args[0] : x.props.work) > 0)) err(flow[0].line, 'all times are 0. Write the time of each step.'); },
  trace: all(roots(['span']), (_m, err, of) => { for (const x of of('span')) { const { from, to } = x.props; if (!(to > from)) { err(x.line, `"${x.args[0]}" ends at ${to}, but it starts at ${from}. The end must be after the start.`); continue; } const p = x.parent; if (!p) { if (x.flags.has('async')) err(x.line, 'the span at the top cannot be "async".'); continue; }
    if (from < p.props.from || from > p.props.to) err(x.line, `"${x.args[0]}" starts at ${from}, but its parent is from ${p.props.from} to ${p.props.to}. Correct a time, or change the indent.`); else if (to > p.props.to && !x.flags.has('async')) err(x.line, `"${x.args[0]}" ends at ${to}, after its parent (${p.props.to}). Correct a time, or add "async" if the parent does not wait for it.`); } }),
  tornado: (_m, err, of) => { const base = of('base')[0].args[0]; for (const f of of('factor')) { const { low, high } = f.props; if (!(low < high)) err(f.line, `low is ${low} and high is ${high}. "low" is the lowest result, so it must be less than "high".`); else if (base < low || base > high) err(f.line, `the base is ${base}, but this factor gives results from ${low} to ${high}. The base must be between them.`); } },
  calendar: (_m, err, of) => { const day = (t: string) => Date.parse(t + 'T00:00:00Z') / 864e5, weeks = of('week'), days = new Set<number>(); let last = -Infinity;
    weeks.forEach((w, i) => { const d = day(w.args[0]), v: number[] = w.args[1], off = (d + 3) % 7; if (off) err(w.line, `${w.args[0]} is not a Monday. The Monday of this week is ${new Date((d - off) * 864e5).toISOString().slice(0, 10)}.`); else if (d <= last) err(w.line, `${w.args[0]} is not after the week before it. Write the weeks in the order of time.`); last = Math.max(last, d);
      if (v.length > 7 || v.length < 7 && i < weeks.length - 1) err(w.line, `${v.length} numbers. Write 7 numbers, from Monday to Sunday.`); if (v.some(n => n < 0)) err(w.line, 'a number cannot be less than 0 in this diagram type.'); v.forEach((_, k) => days.add(d + k)); });
    if (last - day(weeks[0].args[0]) > 53 * 7) err(weeks.at(-1)!.line, 'the weeks are more than one year. Make one diagram for each year.');
    for (const k of of('marker')) if (!days.has(day(k.args[1]))) err(k.line, `there is no number for ${k.args[1]}. Write a day of the weeks above.`); },
  'transit-map': (_m, err, of) => { const next = new Map<string, Set<string>>(); let good = true;
    for (const l of of('line')) { const list = l.children.map(c => ({ id: (c.id ?? c.args[0]) as string, line: c.line })); if (list.length < 2) { good = false; err(l.line, `"${l.args[0]}" has 1 stop. A line has 2 stops or more.`); }
      list.forEach((c, i) => { if (list.findIndex(q => q.id === c.id) !== i) { good = false; err(c.line, `"${l.args[0]}" stops at "${c.id}" two times. Remove one.`); } if (i) next.set(list[i - 1].id, (next.get(list[i - 1].id) ?? new Set()).add(c.id)); }); }
    if (!good) return; const to = (a: string, b: string, seen = new Set<string>()): string[] | null => { if (a === b) return [a]; seen.add(a); for (const n of next.get(a) ?? []) if (!seen.has(n)) { const r = to(n, b, seen); if (r) return [a, ...r]; } return null; };
    for (const v of of('via')) { const list = v.parent!.children, i = list.indexOf(v), id = v.args[0], after = list[i + 1], before = list[i - 1]; const bad = after && to((after.id ?? after.args[0]) as string, id) || before && to(id, (before.id ?? before.args[0]) as string); if (bad) { err(v.line, `these stops make a loop: ${[...bad, bad[0]].join(' -> ')}. All lines go in the same direction. Change the order of the stops, or remove this line.`); return; } } },
  'train-graph': (_m, err, of) => { const at = new Map<number, Item>(); for (const s of of('station')) { const o = at.get(s.props.at); if (o) err(s.line, `"${s.args[0]}" and "${o.args[0]}" are at the same distance (${s.props.at}). Correct one of them.`); at.set(s.props.at, s); }
    let form = 0; for (const t of of('train')) { let last = ''; if (t.children.length < 2) err(t.line, `"${t.args[0]}" has 1 stop. A train has 2 stops or more.`);
      for (const c of t.children) for (const v of c.args.slice(1)) { if (v === null) continue; form ||= v.length; if (v.length !== form) { err(c.line, 'some times have a day, and some have no day. Write all as 08:15, or all as 2027-01-15T08:15.'); return; }
        if (v < last) err(c.line, `${v} is before ${last}. The times of a train go forward.${form === 5 ? ' If it is after midnight, write the day in each time: 2027-01-15T23:50.' : ''}`); last = v; }
      const stop = t.children.map(c => c.args[0]); t.children.forEach((c, i) => { if (i && stop[i] === stop[i - 1]) err(c.line, `the line before this one is also at "${stop[i]}". Write one line with two times.`); else if (i && c.args[1] === (t.children[i - 1].args[2] ?? t.children[i - 1].args[1])) err(c.line, `the train leaves "${stop[i - 1]}" and arrives at "${stop[i]}" at the same time (${c.args[1]}). Correct one of the times.`); }); } },
  recipe: (_m, err, of) => { const items = of('item', 'step'), by = new Map(items.map(x => [x.id!, x])), user = new Map<string, Item>(), steps = of('step');
    for (const s of steps) for (const id of s.args[1] as string[]) { const x = by.get(id)!, u = user.get(id); if (u) err(s.line, `"${x.args[0]}" goes into "${u.args[0]}" already, on line ${u.line}. If you use it two times, write two items, each with its quantity.`); else if (x.line >= s.line) err(s.line, `this step uses "${x.args[0]}" before it is ready. Put the step of line ${x.line} first.`); user.set(id, s); }
    for (const x of of('item')) if (!user.has(x.id!)) err(x.line, `no step uses "${x.args[0]}". Add "${x.id}" to a step, or remove it.`);
    const ends = steps.filter(s => !user.has(s.id!)); if (ends.length > 1) err(ends[0].line, `no step uses the result of "${ends[0].args[0]}". Add "${ends[0].id}" to a later step.`);
    const timed = steps.filter(s => 'minutes' in s.props); for (const s of timed) if (!(s.props.minutes >= 0)) err(s.line, 'a time cannot be less than 0.'); if (timed.length && timed.length < steps.length) err(steps.find(s => !('minutes' in s.props))!.line, 'this step has no "minutes", but other steps have them. Add them, or remove "minutes" from all steps.');
    for (const s of of('serves')) if (!(s.args[0] > 0)) err(s.line, 'write a number that is more than 0.'); },
  roadmap: tableRule('none', (_m, err, of) => { const c: string[] = of('columns')[0].args[0], at = (t: string, line: number) => { const i = c.indexOf(t); if (i < 0) err(line, `"${t}" is not a column.${near(t, c)} Use: ${c.join(', ')}.`); return i; }, by = new Map(of('item').map(x => [x.id!, x])); if (!distinct(of('columns')[0], err)) return;
    for (const g of of('goal')) at(g.props.in, g.line); let good = true; for (const x of of('item')) { const a = at(x.props.from, x.line), b = 'to' in x.props ? at(x.props.to, x.line) : a; if (a < 0 || b < 0) good = false; else if (b < a) { good = false; err(x.line, `"${x.args[0]}" ends in "${c[b]}", before it starts in "${c[a]}". Change "from" or "to".`); } }
    if (good) for (const x of of('item')) { const p = x.props.after && by.get(x.props.after); if (!p) continue; const a = c.indexOf(x.props.from), b = c.indexOf(p.props.to ?? p.props.from); if (p === x) err(x.line, 'an item cannot be after itself. Remove "after".'); else if (b >= a) err(x.line, `"${x.args[0]}" starts in "${c[a]}", but "${p.args[0]}" ends in "${c[b]}". ${b + 1 < c.length ? `Start it in "${c[b + 1]}" or later, or end the other one earlier.` : 'End the other one earlier.'}`); } }),
  scorecard: tableRule('measure', undefined, 2),
  combo: all(tableRule('bars', undefined, 2), tableRule('line', undefined, 2), between('growth', 'columns')),
  forecast: tableRule('none', (_m, err, of) => { const c = of('columns')[0], [a, b, l, h] = ['actual', 'base', 'low', 'high'].map(k => of(k)[0]), n = c.args[0].length, A = a.args[0].length, B = b.args[0].length; if (A < 2) return err(a.line, '"actual" has 1 number. Write 2 or more.'); if (A + B !== n) return err(b.line, `there are ${n} columns, but "actual" and "base" together have ${A + B} numbers. Write ${n - A > 0 ? `${n - A} for "base"` : 'more columns'}.`);
    let good = true; for (const x of [l, h]) if (x.args[1].length !== B) { good = false; err(x.line, `"${x.kind}" has ${x.args[1].length} numbers, but "base" has ${B}. Write ${B}.`); }
    if (good) b.args[0].forEach((v: number, i: number) => { if (v < l.args[1][i]) err(l.line, `in "${c.args[0][A + i]}", "low" is ${l.args[1][i]}, but "base" is ${v}. "low" cannot be more than "base".`); if (v > h.args[1][i]) err(h.line, `in "${c.args[0][A + i]}", "high" is ${h.args[1][i]}, but "base" is ${v}. "high" cannot be less than "base".`); }); }),
  'cost-curve': (_m, err, of) => { for (const o of of('option')) if (!(o.props.size > 0)) err(o.line, 'the size must be more than 0.'); for (const t of of('target')) if (!(t.args[0] > 0)) err(t.line, 'the target must be more than 0.'); },
  range: (_m, err, of) => { for (const r of of('range')) { const a = r.args[2], { to, mid } = r.props; if (!(a < to)) err(r.line, `the range goes from ${a} to ${to}. Write the smaller number first.`); else if (mid < a || mid > to) err(r.line, `"mid" is ${mid}, but the range is from ${a} to ${to}. It must be in the range.`); } },
  'issue-tree': all(roots(['issue']), (_m, err, of) => { for (const x of of('issue')) { const f = ['yes', 'no'].filter(k => x.flags.has(k)); if (f.length > 1) err(x.line, 'write "yes" or "no", not the two.'); if (!x.children.length) continue;
    if (f.length) err(x.line, `the program finds the answer of "${x.args[0]}" from its smaller questions. Remove "${f[0]}".`); if (x.args[1] !== null || 'owner' in x.props) err(x.line, `"${x.args[0]}" has smaller questions. Write how to find the answer${'owner' in x.props ? ', and the owner,' : ''} on each of them.`); } }),
  'risk-matrix': (_m, err, of) => { const count = new Map<string, number>(); for (const x of of('risk', 'after')) { const { likelihood, impact } = x.props, wrong = ([['likelihood', likelihood], ['impact', impact]] as const).find(([, v]) => !Number.isInteger(v) || v < 1 || v > 5); if (wrong) { err(x.line, `${wrong[0]} is ${wrong[1]}. Write a whole number from 1 to 5.`); continue; }
    const k = `${likelihood} ${impact}`, n = (count.get(k) ?? 0) + 1; count.set(k, n); if (n === 10) err(x.line, `10 dots have likelihood ${likelihood} and impact ${impact}. The limit is 9. Put small risks together.`); } },
  maturity: tableRule('none', (_m, err, of) => { const n = of('columns')[0].args[0].length; for (const a of of('area')) { const { now, target, peers } = a.props, wrong = ([['now', now], ['target', target], ['peers', peers]] as const).find(([, v]) => v < 1 || v > n); if (wrong) err(a.line, `${wrong[0]} is ${wrong[1]}. Write a level from 1 to ${n}.`); else if (target < now) err(a.line, `the target is ${target}, but the level now is ${now}. The target cannot be less.`); } }),
  'tech-radar': (_m, err, of) => { const r = of('rings')[0], list: string[] = r.args[0]; if (list.length < 3 || list.length > 5) return err(r.line, `${list.length} rings. Write 3 to 5.`); if (!distinct(r, err)) return;
    for (const x of of('item')) { if (!list.includes(x.props.ring)) err(x.line, `"${x.props.ring}" is not a ring.${near(x.props.ring, list)} Use: ${list.join(', ')}.`); const f = ['in', 'out', 'new'].filter(k => x.flags.has(k)); if (f.length > 1) err(x.line, `"${x.args[0]}" is "${f[0]}" and also "${f[1]}". Write only one of them.`); } },
  survey: tableRule('question', all(positive('question'), (_m, err, of) => { for (const q of of('question')) if (q.args[1].every((v: number) => v === 0)) err(q.line, 'all numbers are 0. Write the answers, or remove the question.'); })),
  pareto: (_m, err, of) => { const list = of('cause', 'other'); for (const x of list) if (x.args[1] < 0) err(x.line, 'a value cannot be less than 0 in this diagram type.'); if (list.every(x => !(x.args[1] > 0))) err(list[0].line, 'all values are 0. Write how often each cause occurs.'); },
  'expectation-curve': (_m, err, of) => { for (const x of of('item')) if (x.props.years < 0) err(x.line, '"years" cannot be less than 0.'); },
};
/** Two names cannot be the same, because other lines use them. */
function distinct(x: Item, err: Fail): boolean { const list: string[] = x.args[0], twice = list.find((t, i) => list.indexOf(t) !== i); if (twice !== undefined) err(x.line, `the name "${twice}" is written two times. Use different names.`); return twice === undefined; }
/** A lane can have three rows, so one role can have three tasks in a stage. */
function cells(_m: Model, err: (l: number, s: string) => void, of: (...k: string[]) => Item[]) { const seen = new Map<string, number>(); for (const t of of('task')) { const k = t.parent!.line + ' ' + t.props.at, n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (n > 3) err(t.line, `this lane has ${n} tasks at "${t.props.at}". The limit is 3. Use another stage.`); } }
function inBreak(err: (l: number, s: string) => void, of: (...k: string[]) => Item[], points: any[][], ends: any[] = []) {
  const all = [...points.map(p => p[0]), ...ends], breaks = of('break').sort((a, b) => a.args[0] < b.args[0] ? -1 : 1);
  breaks.forEach((b, i) => { for (const [v, l] of points) if (v > b.args[0] && v < b.props.to) err(l, `this position is in the break on line ${b.line}.`);
    if (!all.some(v => v <= b.args[0]) || !all.some(v => v >= b.props.to)) err(b.line, 'a break leaves out a part between two positions, but there is nothing before it or nothing after it. Change it or remove it.');
    if (i && b.args[0] < breaks[i - 1].props.to) err(b.line, `this break and the break on line ${breaks[i - 1].line} are at the same place. Write one break.`); });
}

