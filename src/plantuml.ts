// Reads a PlantUML diagram and writes the same diagram in the language of saydraw.
//
// The lines of sequence, class, state and mindmap diagrams become the lines that the readers in mermaid.ts know.
// Components, use cases, C4 and activities have their own readers here. They make a `graph`, or a `use-case`.
import { fromGraphviz } from './graphviz.ts';
import { assemble, BARS, classes, er, FRAME, mindmap, naming, one, PARALLEL, plain, quote, reading, sequence, state, Stop, writeGraph, type FEdge, type FGroup, type FNode, type Head, type Imported, type Line, type Note, type Shape } from './mermaid.ts';

type Body = [string, string[]];
type Told = (n: number, msg: string) => void;
const COLOURS = 'colours are not in the result. A style gives the colours: saydraw help styles.', cannot = (n: number, s: string): never => { throw new Stop(n, `saydraw cannot read this line: ${s}`); };

type Source = { start: string; title: string; lines: Line[]; first: Line; /** The text between the first and the last line, as it is. */ raw: string; macros: boolean };
/** Takes out the comments, the settings and the title. */
function clean(source: string, tell: Told): Source {
  const all = source.replace(/^\uFEFF/, '').split(/\r?\n/).map((s, i): Line => ({ n: i + 1, s })), from = all.findIndex(l => /^\s*@start\w+/.test(l.s)), to = all.findIndex((l, i) => i > from && /^\s*@end\w+/.test(l.s)), start = from < 0 ? 'uml' : all[from].s.match(/@start(\w+)/)![1].toLowerCase(), mine = all.slice(from + 1, to < 0 ? undefined : to);
  const lines: Line[] = [], names = new Map<string, string>(); let title = '', skip: RegExp | null = null, deep = 0, titles: string[] | null = null, macros = false;
  for (const l of mine) { let s = l.s, m: RegExpMatchArray | null;
    if (skip) { if (skip.test(s)) skip = null; continue; } if (deep) { deep += (s.match(/\{/g)?.length ?? 0) - (s.match(/\}/g)?.length ?? 0); continue; }
    if (titles) { if (/^\s*end ?title\s*$/i.test(s)) { title = titles.join(' '); titles = null; } else titles.push(s.trim()); continue; }
    if (/^\s*\/'/.test(s)) { if (!s.includes("'/")) skip = /'\//; continue; } s = s.replace(/\/'.*?'\//g, ''); if (/^\s*'/.test(s) || !s.trim()) continue; const t = s.trim(); if (/<[$&][\w-]+[^<>]*>/.test(t)) tell(l.n, 'icons are not in the result.');
    if (/^<style>/i.test(t)) { skip = /<\/style>/i; tell(l.n, COLOURS); continue; } if (/^(skinparam|skin)\b/i.test(t)) { deep = (t.match(/\{/g)?.length ?? 0) - (t.match(/\}/g)?.length ?? 0); tell(l.n, COLOURS); continue; }
    if (m = t.match(/^!(?:define|\$?\w+\s*=)\s*(.*)$/)) { const d = t.match(/^!define\s+(\w+)\s+(.+)$/) ?? t.match(/^!\$?(\w+)\s*=\s*"?(.*?)"?$/); if (d) names.set(d[1], d[2]); continue; }
    if (/^!(include|import)/i.test(t)) { if (/c4|awspuml|azure|gcp|elastic|k8s/i.test(t)) macros = true; else if (!/theme/i.test(t)) tell(l.n, 'the text of a different file (!include) is not in the result.'); continue; } if (/^!(theme|pragma|assume)/i.test(t)) continue;
    if (/^!/.test(t)) throw new Stop(l.n, `saydraw does not read "${t.split(/\s/)[0]}". Write the lines that it makes.`);
    if (/^title\s*$/i.test(t)) { titles = []; continue; } if (m = t.match(/^title\s+(.+)$/i)) { title = m[1]; continue; }
    if (m = t.match(/^(?:(?:left|right|center|top|bottom)\s+)*(header|footer|legend|caption)\b\s*(.*)$/i)) { if (/^(legend)$/i.test(m[1]) || !m[2]) skip = new RegExp(`^\\s*end ?${m[1]}`, 'i'); tell(l.n, `the ${m[1].toLowerCase()} is not in the result.`); continue; }
    if (/^(scale|hide|show|remove|restore|set|left to right direction|top to bottom direction|page|allow_?mixing|sprite|LAYOUT_\w+|SHOW_\w+|HIDE_\w+|Update\w+|Add\w+Tag|SetProp\w*|AddProp\w*)\b/i.test(t) && !/->|^set\w/i.test(t)) continue;
    // A text in quotes can go over more than one line.
    const before = lines.at(-1); if (before && /(?:^[a-z]+\s+(?:\S+\s+as\s+)?|\bas\s+)"[^"]*$/i.test(before.s)) { before.s += '<br>' + t; continue; }
    for (const [k, v] of names) s = s.replace(new RegExp(`\\$?\\b${k}\\b`, 'g'), () => v); lines.push({ n: l.n, s: s.trim(), pad: s.search(/\S/) }); }
  if (titles || skip) throw new Stop(mine.at(-1)?.n ?? 1, titles ? 'the title has no "end title".' : 'a block has no end.');
  if (!lines.length) throw new Stop(1, 'the diagram is empty.'); return { start, title: one(title), lines, first: lines[0], raw: mine.map(l => l.s).join('\n'), macros };
}

/** A text of PlantUML: `\n` is a new line, and the signs for bold, colours and icons go away. */
const words = (s: string) => s.replace(/\\[nlr]/g, '<br>').replace(/<(?:color|size|font|back)[:\s][^<>]*>|<\/(?:color|size|font|back)>|<[$&][^<>]*>/gi, '').replace(/\*\*|\/\/(?=\w)|(?<=\w)\/\/(?!\w)|""|__|~~/g, '').trim(), flat = (s: string) => words(s).replace(/<br>/g, ' ').replace(/\s+/g, ' ');
const bare = (s: string) => s.trim().replace(/^"(.*)"$/s, '$1');
/** The colour and the stereotype after a name. */
const TAIL = /(?:\s+(?:<<[^<>]*>>|#[\w#;:.|/\\-]+|\$[\w-]+|order\s+\d+))+\s*$/;
/** The arrows of class, state and component diagrams: the sign on the left, the line, and the sign on the right. */
const ARROW = /(<\|\||<\||<<|<|\*|(?<=\s|^)[ox+#^}](?=[-.=~])|(?<=\s|^)[|}][|o]|0\)?|\(0\)?|\))?([-.=~]+)(?:(\[[^\]]*\])|(?:left|right|up|down|le|ri|do|[lrud]|\(?0\)?|[()])(?=[-.=~]))*([-.=~]*)(\|\|>|\|>|>>|>|\*|[ox+#^{](?=\s|$)|[|o][|{]|\(0?|0)?/;
type Arrow = { left: string; line: string; right: string; hidden: boolean; /** Has a half circle or a small circle, for an interface. */ socket: boolean; from: string; to: string; q0: string; q1: string; label: string };
const ENDS = 'the special signs at the ends of an arrow are not in the result.';
/** Reads a line such as `A "1" -down-> "many" B : text`. */
function arrow(s: string): Arrow | null {
  // The names can have signs of an arrow in them, so these parts are away for a moment.
  const kept: string[] = [], safe = s.replace(/"[^"]*"|\[[^\]]*\](?![-.=~>])|\([^()]*\)|:[^:]+:(?=\s*[-.=~<])|<<[^<>]+>>/g, t => /^\[[#a-z]/.test(t) && /(hidden|#|bold|dashed|dotted|thickness|plain|norank)/.test(t) ? t : `\u0001${kept.push(t) - 1}\u0002`), back = (t: string) => t.replace(/\u0001(\d+)\u0002/g, (_, k) => kept[+k]);
  const cut = safe.search(/\s:\s|\s:(?=\S)|(?<=[\w\u0002]):\s/), body = cut < 0 ? safe : safe.slice(0, cut), label = cut < 0 ? '' : back(safe.slice(cut).replace(/^\s*:\s*/, '')), m = ARROW.exec(body); if (!m || !m[0]) return null;
  let a = back(body.slice(0, m.index)).trim(), b = back(body.slice(m.index + m[0].length)).trim(), q0 = '', q1 = ''; if (!a || !b) return null;
  const x = a.match(/^(.+?)\s+"([^"]*)"$/); if (x) { a = x[1]; q0 = x[2]; } const y = b.match(/^"([^"]*)"\s+(.+)$/); if (y) { b = y[2]; q1 = y[1]; }
  return { left: m[1] ?? '', line: m[2] + m[4], right: m[5] ?? '', hidden: /hidden/.test(m[0]), socket: /[()0]/.test(m[0].replace(/\[.*?\]/g, '')), from: a, to: b.replace(TAIL, ''), q0, q1, label };
}

/** Tells what goes away with the part after a name: a type in << >>, and a colour. */
const tail = (s: string, n: number, tell: Told) => { const t = TAIL.exec(s)?.[0] ?? ''; if (/<<\s*[^<>]*[^<>\s]/.test(t)) tell(n, 'the types in << >> are not in the result.'); if (/#\w/.test(t)) tell(n, COLOURS); };

// ---------------------------------------------------------------- sequence
const PEOPLE: Record<string, string> = { participant: 'service', actor: 'input', boundary: 'service', control: 'service', entity: 'service', database: 'store', collections: 'store', queue: 'store' };
const PERSON = new RegExp(`^(?:create\\s+)?(${Object.keys(PEOPLE).join('|')})\\s+(.+)$`, 'i');
const SEND = /^("[^"]*"|\[|\?|[^\s"<>\-:[\]]+(?:\s+(?=[<\\/-]))?|[^"<>:[\]]+?\s+)?\s*([ox]?(?:<<|<|\\\\|\/\/|\\|\/)?[ox]?)(-+)(?:\[[^\]]*\])?(-*)([ox]?(?:>>|>|\\\\|\/\/|\\|\/)?[ox]?)(?=\s|"|\]|\?|[\p{L}\p{N}_$@])\s*("[^"]*"|\]|\?|[^":]+?)?\s*(?:as\s+(\S+?)\s*)?((?:\+\+|--|\*\*|!!)*)\s*(?:#\w+\s*)?(?::\s*(.*))?$/u;
function readSequence(d: Source, notes: Note[], tell: Told): Body {
  const id = naming(), kinds = new Map<string, string>(), known = new Set<string>(), people: Line[] = [], out: Line[] = [], stack: string[] = [], calls: [string, string][] = []; let note: { n: number; who: string; text: string[]; end: RegExp } | null = null, last = '', part: { n: number; id: string; text: string[]; kind: string } | null = null;
  const person = (name: string, text: string, kind: string, n: number) => { const key = id(name); if (!known.has(key)) { known.add(key); people.push({ n, s: `${kind === 'input' ? 'actor' : 'participant'} ${key} as ${words(text) || name}` }); if (kind !== 'input') kinds.set(key, kind); } return key; };
  const who = (raw: string | undefined, n: number) => { const s = (raw ?? '').trim(); return !s || /^[[\]?]$/.test(s) ? person('\u0001outside', 'Outside', 'external', n) : person(bare(s), bare(s), 'service', n); }, over = (names: string, text: string, n: number) => out.push({ n, s: `note over ${names}: ${words(text)}` });
  for (const { n, s } of d.lines) { let m: RegExpMatchArray | null;
    if (note) { if (note.end.test(s)) { over(note.who, note.text.join('<br>'), note.n); note = null; } else note.text.push(s); continue; }
    if (part) { if (s === ']') { person(part.id, part.text.map(t => t.replace(/^=+\s*|\s*=+$/g, '').replace(/^-{2,}$/, '')).filter(Boolean).join('<br>'), part.kind, part.n); part = null; } else part.text.push(s); continue; }
    if ((m = s.match(PERSON)) && !/^(?:<<?|[ox]?--?[>x\\/[-])/.test(m[2])) { tail(m[2], n, tell); if (/^create/i.test(s)) tell(n, 'where a participant starts or ends (create and destroy) is not in the result.'); const kind = PEOPLE[m[1].toLowerCase()], rest = m[2].replace(TAIL, '').trim(), long = rest.match(/^(\S+)\s*\[$/); if (long) { part = { n, id: long[1], text: [], kind }; continue; }
      const as = rest.match(/^(".*?"|\S+)\s+as\s+(".*?"|\S.*)$/), [name, text] = !as ? [bare(rest), bare(rest)] : as[1].startsWith('"') || !as[2].startsWith('"') ? [bare(as[2]), bare(as[1])] : [bare(as[1]), bare(as[2])]; person(name, text, kind, n); continue; }
    if (/^autonumber\b/i.test(s) && !SEND.test(s)) { tell(n, 'the numbers of the messages are not in the result.'); continue; }
    if (/^(destroy|create)\b/i.test(s) && !SEND.test(s)) { tell(n, 'where a participant starts or ends (create and destroy) is not in the result.'); continue; } if (/^(newpage|mainframe)\b/i.test(s) && !SEND.test(s)) { tell(n, `${s.split(/\s/)[0].toLowerCase()} is not in the result.`); continue; }
    if (/^(activate|deactivate|autoactivate|ignore|skin)\b/i.test(s) && !SEND.test(s) || /^(\|{2,3}|\|\|\d+\|\||\.{3})$/.test(s)) { if (/^\.{3}$/.test(s)) tell(n, 'a line for a delay (...) is not in the result.'); continue; }
    if (/^==.*==$/.test(s)) { tell(n, 'the lines between parts of the sequence (== ==) are not in the result.'); continue; } if (/^\.{3}.*\.{3}$/.test(s)) { tell(n, 'a line for a delay (...) is not in the result.'); continue; }
    if (m = s.match(/^\/?\s*([hr]?)note\s+(left|right|over|across)\b\s*(?:of\s+)?([^:]*?)\s*(#\w+\s*)?(?::\s*(.*))?$/i)) { const names = m[3].replace(TAIL, '').trim(), at = names ? names.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x => who(x, n)).join(',') : last || people[0]?.s.split(' ')[1]; if (!at) throw new Stop(n, 'there is no participant for this note.');
      if (m[5] === undefined) note = { n, who: at, text: [], end: new RegExp(`^end ?${m[1]}note$`, 'i') }; else over(at, m[5], n); continue; }
    if (m = s.match(/^ref\s+over\s+([^:]+?)\s*(?::\s*(.*))?$/i)) { const at = m[1].split(',').map(x => who(x, n)).join(','); if (m[2] === undefined) note = { n, who: at, text: [], end: /^end ?ref$/i }; else over(at, m[2], n); continue; }
    if (m = s.match(/^(alt|opt|loop|par2?|break|critical)\b\s*(.*)$/i)) { stack.push(m[1].toLowerCase()); out.push({ n, s: `${m[1].toLowerCase().replace('par2', 'par')} ${flat(m[2].replace(/^#\w+\s*/, ''))}` }); continue; }
    if (m = s.match(/^else\b\s*(.*)$/i)) { const top = stack.at(-1); if (!top) throw new Stop(n, '"else" is not in a block.'); if (top === 'group') { tell(n, 'the frame of a group is not in the result.'); continue; } out.push({ n, s: `${top.startsWith('par') ? 'and' : 'else'} ${flat(m[1].replace(/^#\w+\s*/, ''))}` }); continue; }
    if (/^(group|partition)\b/i.test(s)) { stack.push('group'); out.push({ n, s: FRAME }); tell(n, 'the frame of a group is not in the result.'); continue; } if (/^box\b/i.test(s)) { tell(n, 'the boxes around participants are not in the result.'); continue; } if (/^end ?box$/i.test(s)) continue;
    if (/^end\b/i.test(s)) { if (!stack.pop()) throw new Stop(n, 'there is no block to close.'); out.push({ n, s: 'end' }); continue; }
    if (m = s.match(/^return\b\s*(.*)$/i)) { const c = calls.pop(); if (!c) throw new Stop(n, 'there is no message to return from.'); out.push({ n, s: `${c[1]} -->> ${c[0]}: ${words(m[1])}` }); continue; }
    if ((m = s.replace(/^&\s*/, '').match(SEND)) && (m[2] || m[5])) { const [, x, left, d1, d2, right, y, as, , text] = m, back = /[<\\/]/.test(left) && !/[>\\/]/.test(right), alias = as ? person(as, bare(y ?? ''), 'service', n) : '', a = who(x, n), b = alias || who(y, n), [p, q] = back ? [b, a] : [a, b], dashed = (d1 + d2).length > 1, sign = `${left}${right}`;
      if (/x/.test(sign)) tell(n, 'the cross at the end of an arrow is not in the result.'); if (/</.test(left) && />/.test(right)) tell(n, 'an arrow in two directions is one arrow in the result.'); out.push({ n, s: `${p} ${dashed ? '--' : '-'}${/>>|<</.test(sign) && !dashed ? ')' : '>>'} ${q}: ${words(text ?? '')}` }); if (!dashed && p !== q) calls.push([p, q]); else if (dashed) { const i = calls.findLastIndex(c => c[0] === q && c[1] === p); if (i >= 0) calls.splice(i, 1); } last = q; continue; }
    cannot(n, s); }
  if (note) throw new Stop(note.n, 'the note has no end.');
  return ['sequence', sequence({ title: '', about: '', kind: '', first: d.first, lines: [...people, ...out] }, notes, kinds)];
}

// ---------------------------------------------------------------- class and entities
const CLASS = /^(?:(?:public|private|protected)\s+)?(abstract\s+class|abstract|class|interface|enum|annotation|entity|struct|exception|protocol|metaclass|stereotype|object|record|dataclass)\s+(?!:\s|[^\w\s\"$]*(?:--?|\.\.?)[^\w\s\"]*\s|o--|o\.\.)("[^"]*"|[^\s"{]+?(?:<.*>)?)(?=\s|\{|$)\s*(?:as\s+("[^"]*"|[^\s{]+))?\s*(.*)$/i;
function readClasses(d: Source, notes: Note[], tell: Told): Body {
  const id = naming(), out: Line[] = [], frames: string[] = [], entity = d.lines.some(l => /^entity\b/i.test(l.s)) && !d.lines.some(l => /^(abstract|class|interface|enum)\b/i.test(l.s)), short = (s: string) => bare(s).replace(/::.*$/, '').replace(/<.*>$/, ''); const loose = new Set<string>(); let open = false, note: RegExp | null = null, after = false;
  const member = (s: string, n: number) => { if (/\{(static|classifier|abstract)\}/i.test(s)) tell(n, 'the marks for {static} and {abstract} are not in the result.'); if (/^(--|\.\.|==|__)\s*[^\s\-.=_]/.test(s)) tell(n, 'the names of the parts in a class are not in the result.'); const t = s.replace(/\{(?:field|method)\}\s*/gi, '').replace(/\{(static|classifier|abstract)\}\s*/gi, '').trim(); return /^(--|\.\.|==|__)/.test(t) ? '' : t; };
  for (const { n, s } of d.lines) { let m: RegExpMatchArray | null;
    if (note) { if (note.test(s)) note = null; continue; }
    if (open) { if (s === '}') { open = false; after = false; out.push({ n, s: '}' }); continue; } if (entity) { if (/^(--|\.\.|==|__)/.test(s)) { after = true; continue; } const f = s.match(/^([*+#-]?)\s*([^\s:]+)\s*:?\s*(.*)$/); if (f) { const tags = `${f[3]}`.toUpperCase(), key = /<<\s*PK|\bPK\b|PRIMARY/.test(tags) || !after && f[1] === '*' && d.raw.includes('--'), ref = /<<\s*FK|\bFK\b|FOREIGN/.test(tags); if (/<<\s*(?!\s|PK\b|FK\b)[^<>]+>>/i.test(f[3])) tell(n, 'the marks in << >> of a column are not in the result.'); if (after && f[1] === '*') tell(n, 'which columns must have a value (*) is not in the result.');
        out.push({ n, s: `${flat(f[3]).replace(/<<.*?>>/g, '').trim().replace(/\s+/g, '_') || '-'} ${f[2]}${key || ref ? ' ' + [key ? 'PK' : '', ref ? 'FK' : ''].filter(Boolean).join(',') : ''}` }); } continue; }
      const t = member(s, n); if (t) out.push({ n, s: t }); continue; }
    if (/^note\b/i.test(s)) { tell(n, 'a note is not in the result.'); if (m = s.match(/\bas\s+(\w+)/i)) loose.add(m[1]); if (!/:/.test(s) && !/^note\s+"/i.test(s)) note = /^end ?note$/i; continue; }
    if (m = s.match(/^(package|namespace|together|rectangle|folder|frame|node|cloud|database|component)\b.*\{$/i)) { frames.push(s); tell(n, 'the frame of a package is not in the result.'); continue; } if (s === '}') { if (!frames.pop()) throw new Stop(n, 'there is no block to close.'); continue; }
    if (m = s.match(CLASS)) { let kind = m[1].toLowerCase().replace(/\s+class/, ''), rest = m[4]; const first = bare(m[2]), other = m[3] && bare(m[3]), quoted = m[3]?.startsWith('"') && !m[2].startsWith('"'), [name, text] = other === undefined ? [first, first] : quoted ? [first, other] : [other, first], key = id(short(name)), type = rest.match(/<<\s*([^<>]+?)\s*>>/)?.[1]; if (type && (entity || /^(interface|protocol|abstract)$/.test(kind))) tell(n, 'the types in << >> are not in the result.'); if (/(^|\s)#\w/.test(rest)) tell(n, COLOURS);
      const up = [...rest.matchAll(/\b(extends|implements)\s+([\w.<>$, ]+?)(?=\s*(?:\{|$|\bimplements\b|<<|#))/g)], inside = rest.match(/\{\s*(.*?)\s*(\})?$/);
      if (entity) { out.push({ n, s: `${key}["${flat(text)}"] {` }); if (!inside || inside[2]) out.push({ n, s: '}' }); else open = true; continue; }
      const box = kind === 'interface' || kind === 'protocol' ? 'interface' : kind === 'abstract' ? 'abstract' : type && /^\([A-Z],/.test(type) ? type.split(/\)\s*/)[1] : type ?? (kind === 'class' ? '' : kind === 'enum' ? 'enumeration' : kind);
      out.push({ n, s: `class ${key}["${flat(text)}"]` }); if (box) out.push({ n, s: `<<${box}>> ${key}` }); for (const u of up) for (const t of u[2].split(/,(?![^<]*>)/)) out.push({ n, s: `${id(short(t.trim()))}["${t.trim()}"]`.replace(/^/, 'class ') }, { n, s: `${key} ${u[1] === 'extends' ? '--|>' : '..|>'} ${id(short(t.trim()))}` });
      if (inside) { out.push({ n, s: `class ${key} {` }); for (const t of (inside[1] ?? '').split(/;/)) if (member(t, n)) out.push({ n, s: member(t, n) }); if (inside[2]) out.push({ n, s: '}' }); else open = true; } continue; }
    const a = arrow(s); if (a) { if (a.hidden || loose.has(a.from) || loose.has(a.to)) continue; if (/^[x#]$/.test(a.left) || /^[x#]$/.test(a.right) || a.socket) tell(n, ENDS); if (/\w::\w/.test(a.from + ' ' + a.to)) tell(n, 'an arrow to a member of a class goes to the class in the result.'); if (/^\(.*,.*\)$/.test(a.from) || /^\(.*,.*\)$/.test(a.to)) { tell(n, 'a class of a relation, such as (A, B) .. C, is not in the result.'); continue; } const { left, right, line } = a, x = id(short(a.from)), y = id(short(a.to)), dots = line.includes('.') ? '..' : '--', many = /^([|}][|o]|)$/.test(left) && /^([|o][|{]|)$/.test(right) && !!(left || right);
      for (const [t, k] of [[a.from, x], [a.to, y]]) if (entity || many) { if (!out.some(l => l.s.startsWith(`${k}[`))) out.push({ n, s: `${k}["${flat(short(t))}"] {` }, { n, s: '}' }); } else if (!out.some(l => l.s.startsWith(`class ${k}[`))) out.push({ n, s: `class ${k}["${flat(short(t))}"]` });
      if (entity) { out.push({ n, s: many ? `${x} ${left || '||'}${dots}${right || '||'} ${y} : ${flat(a.label)}` : `${x} ||--|| ${y} : ${flat(a.label)}` }); if (!many) tell(n, 'the quantity at an end of a relation is 1 if the text does not say it.'); continue; }
      const l = /\||\^/.test(left) ? '<|' : left === '*' || left === '+' ? '*' : left === 'o' ? 'o' : /</.test(left) ? '<' : '', r = l ? '' : /\||\^/.test(right) ? '|>' : right === '*' || right === '+' ? '*' : right === 'o' ? 'o' : />/.test(right) ? '>' : '', only = (t: string) => t.replace(/"/g, "'"), text = flat(a.label).replace(/^[<>]\s+|\s+[<>]$/g, '').replace(/^<<\s*(.*?)\s*>>$/, '$1'), sign = `${l}${dots}${r}`;
      out.push({ n, s: `${x}${a.q0 ? ` "${only(a.q0)}"` : ''} ${/^(<\|\.\.|<\|--|\.\.\|>|--\|>|\*--|--\*|o--|--o|<--|-->|<\.\.|\.\.>|--|\.\.)$/.test(sign) ? sign : sign.replace('..', '--')}${a.q1 ? ` "${only(a.q1)}"` : ''} ${y}${text ? ` : ${text}` : ''}` }); continue; }
    if (m = s.match(/^("[^"]*"|[\w.$]+)\s*:\s*(.+)$/)) { const t = member(m[2], n); if (t) out.push({ n, s: `${id(short(m[1]))} : ${t}` }); continue; }
    cannot(n, s); }
  if (open || frames.length) throw new Stop(d.lines.at(-1)!.n, 'a block has no "}".'); const h: Head = { title: '', about: '', kind: '', first: d.first, lines: out };
  return entity ? ['er', er(h, notes)] : ['uml-class', classes(h, notes)];
}

// ---------------------------------------------------------------- state
function readState(d: Source, notes: Note[], tell: Told): Body {
  const out: Line[] = []; let long: { name: string; text: string[]; n: number } | null = null, free = false;
  for (const { n, s: raw } of d.lines) { let s = raw, m: RegExpMatchArray | null; if (free) { if (/^end ?note$/i.test(s)) free = false; continue; } if (long) { if (/^end ?note$/i.test(s)) { out.push({ n: long.n, s: `note right of ${long.name} : ${long.text.join('<br>')}` }); long = null; } else long.text.push(words(s)); continue; }
    if (/^note\s+(on|as|")/i.test(s) || /^note\s+(left|right|top|bottom)\s*(:|$)/i.test(s)) { tell(n, 'a note is not in the result.'); if (!/:|"/.test(s)) free = true; continue; }
    if (m = s.match(/^note\s+(?:left|right|top|bottom)\s+of\s+([^\s:]+)\s*(?::\s*(.*))?$/i)) { if (m[2] === undefined) long = { name: m[1], text: [], n }; else out.push({ n, s: `note right of ${m[1]} : ${words(m[2])}` }); continue; }
    if (/^(--+|\|\|+)$/.test(s)) { tell(n, PARALLEL); continue; }
    if (/^state\b(?!\s*(?::|[^\w\s"]*[-.]))/i.test(s)) { s = s.replace(/\s+#[\w#;:.|/\\-]+/g, ''); const kind = s.match(/<<\s*(\w+)\s*>>/)?.[1]?.toLowerCase(); s = s.replace(/\s*<<[^<>]*>>/, ''); const as = s.match(/^state\s+([^\s"]+)\s+as\s+"([^"]*)"\s*(\{)?$/i); if (as) s = `state "${as[2]}" as ${as[1]}${as[3] ? ' {' : ''}`; const colon = s.match(/^state\s+([^\s":]+)\s*:\s*(.+)$/i); if (colon) { out.push({ n, s: `${colon[1]} : ${words(colon[2])}` }); continue; }
      if (/^state\s+"[^"]*"\s*\{?$/i.test(s)) { const t = s.match(/"([^"]*)"/)![1]; s = `state "${words(t)}" as ${t.replace(/[\s:]+/g, '_')}${s.endsWith('{') ? ' {' : ''}`; } else s = s.replace(/"([^"]*)"/, (_, t: string) => `"${words(t)}"`).replace(/\s*\{$/, ' {'); out.push({ n, s: /^State/.test(s) ? 'state' + s.slice(5) : s.replace(/^state/i, 'state') });
      const name = s.match(/^state\s+([^\s"{]+)$/i)?.[1]; if (kind === 'choice' && name) out.push({ n, s: `state ${name} <<choice>>` }); else if (/^(fork|join)$/.test(kind ?? '')) tell(n, BARS); else if (kind && kind !== 'choice') tell(n, 'the types in << >> are not in the result.'); continue; }
    if (s === '}') { out.push({ n, s }); continue; }
    const a = arrow(s); if (a) { if (a.hidden) continue; const back = /</.test(a.left) && !/>/.test(a.right), fix = (t: string) => { if (/\[H\*?\]/.test(t)) tell(n, 'the history of a block ([H]) is a normal box in the result.'); return t.replace(/<<.*?>>/, '').trim().replace(/^"(.*)"$/, '$1').replace(/^(?!\[\*\]).*$/, t => t.replace(/[\s:[\]]+/g, '_')); }, [x, y] = back ? [a.to, a.from] : [a.from, a.to]; out.push({ n, s: `${fix(x)} --> ${fix(y)}${a.label ? ` : ${words(a.label)}` : ''}` }); continue; }
    if (m = s.match(/^([^\s:]+)\s*:\s*(.+)$/)) { out.push({ n, s: `${m[1]} : ${words(m[2])}` }); continue; } cannot(n, s); }
  // In PlantUML this text is below the name. In Mermaid it is in the place of the name.
  const has = new Set(out.flatMap(l => l.s.match(/^state\s+"[^"]*"\s+as\s+([^\s{]+)/)?.[1] ?? [])); for (let i = 0; i < out.length; i++) { const name = out[i].s.match(/^([^\s:]+) : /)?.[1]; if (name && !has.has(name)) { has.add(name); out.splice(i++, 0, { n: out[i].n, s: `state "${name.replace(/_/g, ' ')}" as ${name}` }); } }
  const [type, ...body] = state({ title: '', about: '', kind: '', first: d.first, lines: out }, notes); return [type, body];
}

// ---------------------------------------------------------------- components, deployment, use cases and C4
const KIND: Record<string, Shape> = { actor: 'input', person: 'input', database: 'store', storage: 'store', queue: 'store', collections: 'store', cloud: 'external', usecase: 'terminal' };
const PART = /^(actor|person|agent|artifact|boundary|card|circle|cloud|collections|component|control|database|entity|file|folder|frame|hexagon|interface|label|node|package|process|queue|rectangle|stack|storage|usecase|action|port|portin|portout|together|namespace)\b(\/)?\s*(.*)$/i;
const C4 = /^(Person|System|Container|Component|Node|Deployment_Node|Boundary|Enterprise_Boundary|System_Boundary|Container_Boundary)(Db|Queue)?(_Ext|_L|_R)?\s*\(/, CALL = /^(\w+)\s*\((.*)\)\s*(\{)?$/;
/** The values between the brackets of a macro. Settings such as `$tags=...` go away. */
const values = (s: string) => (s.match(/\s*(?:\$\w+\s*=\s*)?"[^"]*"|[^,]+/g) ?? []).map(t => t.trim()).filter(t => t && !t.startsWith('$')).map(bare);
function readParts(d: Source, notes: Note[], tell: Told): Body {
  const nodes = new Map<string, FNode>(), groups: FGroup[] = [], edges: FEdge[] = [], kinds = new Map<string, string>(), stack: (FGroup | null)[] = []; let open: FGroup | null = null, k = 0, note: { name: string; to: string; text: string[]; n: number } | null = null, long: { name: string; text: string[]; shape: Shape } | null = null;
  const names = new Map<string, string>(), put = (name: string, raw: string, shape: Shape, kind = '') => { names.set(raw, name); const x = nodes.get(name); if (x) { x.raw = raw; x.shape = shape; if (open) x.group = open; } else if (!groups.some(g => g.name === name)) nodes.set(name, { name, raw, shape, group: open, order: k++ }); if (kind) kinds.set(name, kind); return name; }, frame = (name: string, raw: string) => { const g: FGroup = { name, raw, parent: open, order: k++ }; groups.push(g); names.set(raw, name); stack.push(open); open = g; };
  /** An end of an arrow, such as `[Name]`, `(Name)`, `:Name:` or `Name`. */
  const end = (raw: string): string => { let s = raw.replace(/<<.*?>>/g, '').trim(), shape: Shape = 'box', kind = ''; if (/^\(\)\s*/.test(s)) s = s.slice(2).trim(); else if (/^\[.*\]$/s.test(s)) s = s.slice(1, -1).trim(); else if (/^\(.*\)\/?$/s.test(s)) { s = s.replace(/^\(|\)\/?$/g, '').trim(); shape = 'terminal'; kind = 'case'; } else if (/^:.*:\/?$/s.test(s)) { s = s.replace(/^:|:\/?$/g, '').trim(); shape = 'input'; kind = 'actor'; }
    s = bare(s); if (nodes.has(s) || groups.some(g => g.name === s)) return s; const old = names.get(words(s)); return old ?? put(s, words(s), shape, kind); };
  /** The name and the text of `"Text" as name`, `name as "Text"`, `[Text] as name` or only one of them. */
  const both = (rest: string): [string, string] => { const s = rest.replace(TAIL, '').trim(), m = s.match(/^("[^"]*"|\[[^\]]*\]|\([^()]*\)|:[^:]+:|\S+)\s+as\s+("[^"]*"|\[[^\]]*\]|\([^()]*\)|:[^:]+:|\S+)/), strip = (t: string) => bare(t.replace(/^\[(.*)\]$|^\((.*)\)$|^:(.*):$/s, '$1$2$3').trim()); if (!m) return [strip(s), words(strip(s))]; const swap = /^"/.test(m[2]) && !/^["[(:]/.test(m[1]); return swap ? [strip(m[1]), words(strip(m[2]))] : [strip(m[2]), words(strip(m[1]))]; };
  const link = (from: string, to: string, label: string, flags: string[], line: number) => edges.push({ from, to, label, flags, line });
  for (const { n, s: line } of d.lines) { let s = line, m: RegExpMatchArray | null;
    if (note) { if (/^end ?note$/i.test(s)) { put(note.name, ['Note', ...note.text].join('<br>'), 'box'); if (note.to) link(note.name, note.to, '', ['weak', 'line'], note.n); note = null; } else note.text.push(words(s)); continue; }
    if (long) { const last = s.endsWith(']'); if (last) s = s.slice(0, -1); if (!/^(-{2,}|={2,}|\.{2,})$/.test(s) && s) long.text.push(words(s.replace(/^=+\s*/, ''))); if (last) { put(long.name, long.text.join('<br>') || long.name, long.shape); long = null; } continue; }
    if (s === '}') { if (!stack.length) throw new Stop(n, 'there is no block to close.'); open = stack.pop()!; continue; } if (s === '{') { frame(`group ${k}`, 'Group'); continue; }
    if (m = s.match(/^note\s+(?:left|right|top|bottom)\s+of\s+(.+?)\s*(?::\s*(.*))?$/i)) { const to = end(m[1].replace(/\s+#\w+$/, '')), name = `note ${k}`; if (m[2] === undefined) note = { name, to, text: [], n }; else { put(name, `Note<br>${words(m[2])}`, 'box'); link(name, to, '', ['weak', 'line'], n); } continue; }
    if (m = s.match(/^note\s+"([^"]*)"\s+as\s+(\S+)/i)) { put(m[2], `Note<br>${words(m[1])}`, 'box'); continue; } if (m = s.match(/^note\s+as\s+(\S+)/i)) { note = { name: m[1], to: '', text: [], n }; continue; } if (/^note\b/i.test(s)) { tell(n, 'a note is not in the result.'); if (!s.includes(':')) note = { name: '\u0001', to: '', text: [], n }; continue; }
    // C4, and the icons of clouds, are macros: Name(alias, "text", ...).
    if ((d.macros || C4.test(s) || /^(Bi)?Rel(_\w+)?\s*\(/.test(s)) && (m = s.match(CALL))) { const v = values(m[2]), f = m[1];
      if (/^(Bi)?Rel/.test(f)) { if (v.length < 2) throw new Stop(n, 'a relation needs two names.'); const back = /Back/.test(f), [a, b] = [end(v[0]), end(v[1])]; link(back ? b : a, back ? a : b, flat([v[2] ?? '', v[3] ? `[${v[3]}]` : ''].filter(Boolean).join(' ')), /^Bi/.test(f) ? ['both'] : [], n); continue; } if (/^Lay_/.test(f)) continue;
      if (!v.length) throw new Stop(n, `"${f}" needs a name.`); const [alias, text = alias, a = '', b = ''] = v; if (m[3]) { frame(alias, words(text)); continue; } const inner = /^(Container|Component)/.test(f), detail = inner ? [b, a && `[${a}]`] : /^(Person|System)/.test(f) ? [a] : [a && `[${a}]`, b];
      put(alias, [words(text), ...detail.filter(Boolean).map(words)].join('<br>'), /_Ext/.test(f) ? 'external' : /^Person/.test(f) ? 'input' : /Db$|Db_|Queue|DynamoDB|RDS|S3|Aurora|Redis/i.test(f) ? 'store' : 'box'); continue; }
    if (m = s.match(PART)) { const kind = m[1].toLowerCase(), shape = KIND[kind] ?? 'box'; let rest = m[3]; tail(rest.replace(/\s*\{\s*\}?$/, ''), n, tell); if (!/^\s*(<?[-.=~]+|<)/.test(rest)) { if (/\{\s*\}?$/.test(rest)) { const closed = rest.endsWith('}'); rest = rest.replace(/\s*\{\s*\}?$/, ''); const [name, text] = rest ? both(rest) : [`${kind} ${k}`, kind === 'together' ? '' : kind]; if (closed) put(name, text, shape, kind === 'usecase' ? 'case' : ''); else if (kind === 'together') { stack.push(open); } else frame(name, text); continue; }
        if (m = rest.match(/^(\S+)\s*(?:<<.*?>>)?\s*\[\s*([^\]]*)$/)) { long = { name: bare(m[1]), text: m[2] ? [words(m[2])] : [], shape }; continue; } if (m = rest.match(/^(\S+)\s*(?:<<.*?>>)?\s*\[([^\]]+)\]$/)) { put(bare(m[1]), words(m[2]), shape); continue; }
        const [name, text] = both(rest); if (!name) cannot(n, s); put(name, text, shape, kind === 'usecase' ? 'case' : kind === 'actor' ? 'actor' : ''); continue; } }
    const a = arrow(s); if (a) { const x = end(a.from), y = end(a.to); if (a.hidden) continue; if (a.socket || /^[x#]$/.test(a.left) || /^[x#]$/.test(a.right)) tell(n, ENDS); const l = /[<*o|^+]/.test(a.left) && !/^[(0]/.test(a.left), r = /[>*o|^+]/.test(a.right), up = /\||\^/.test(a.left + a.right), text = flat(a.label).replace(/^[<>]\s+|\s+[<>]$/g, ''); link(l && !r ? y : x, l && !r ? x : y, text || (up ? 'is a' : ''), [/[.~]/.test(a.line) ? 'weak' : a.line.includes('=') ? 'strong' : '', l && r ? 'both' : !l && !r ? 'line' : ''].filter(Boolean), n); if (a.q0 || a.q1) tell(n, 'the texts at the ends of an arrow are not in the result.'); continue; }
    if (/^(\[|\(|:|\(\))/.test(s) && !/[-.]>/.test(s)) { tail(s, n, tell); const shape: Shape = s.startsWith(':') ? 'input' : /^\((?!\))/.test(s) ? 'terminal' : 'box', [name, text] = both(s.replace(/^\(\)\s*/, '')); put(name, text, shape, shape === 'input' ? 'actor' : shape === 'terminal' ? 'case' : ''); continue; }
    cannot(n, s); }
  if (note || long) throw new Stop(d.lines.at(-1)!.n, 'a text has no end.'); if (stack.length) throw new Stop(d.lines.at(-1)!.n, 'a block has no "}".'); if (nodes.delete('\u0001')) kinds.delete('\u0001');
  // Actors and cases have their own type, if the drawing has nothing more.
  const list = [...nodes.values()], kind = (x: string) => kinds.get(x), actors = list.filter(x => kind(x.name) === 'actor'), uses = list.filter(x => kind(x.name) === 'case'), word = (e: FEdge) => /include/i.test(e.label) ? 'includes' : /extend/i.test(e.label) ? 'extends' : '';
  const whole = groups.length < 2 && uses.length > 1 && uses.length < 17 && actors.length > 0 && actors.length < 9 && actors.length + uses.length === list.length && actors.every(x => !x.group) && uses.every(x => uses[0].group === x.group) && edges.length < 27 && list.every(x => edges.some(e => e.from === x.name || e.to === x.name)) && uses.every(x => plain(x.raw ?? '').length < 2);
  if (whole && edges.every(e => kind(e.from) === 'actor' && kind(e.to) === 'case' && !e.label || kind(e.from) === 'case' && kind(e.to) === 'actor' && !e.label || kind(e.from) === 'case' && kind(e.to) === 'case' && word(e)) && new Set(edges.map(e => [e.from, e.to].sort().join('\u0001'))).size === edges.length) { const id = naming();
    return ['use-case', [...actors.map(x => `actor ${id(x.name)} ${quote(one(x.raw ?? x.name))}`), `system ${quote(one(groups[0]?.raw ?? '') || d.title || 'System')}`, ...uses.map(x => `  case ${id(x.name)} ${quote(one(x.raw ?? x.name))}`), '', ...edges.map(e => { const turn = kind(e.to) === 'actor'; return `${id(turn ? e.to : e.from)} -> ${id(turn ? e.from : e.to)}${word(e) ? ' ' + word(e) : ''}`; })]]; }
  return ['graph', writeGraph(nodes, groups, edges, notes)];
}

// ---------------------------------------------------------------- activity
type Way = { from: string; label: string };
function readActivity(d: Source, notes: Note[], tell: Told): Body {
  const nodes = new Map<string, FNode>(), groups: FGroup[] = [], edges: FEdge[] = []; let now: Way[] = [], k = 0, lane: FGroup | null = null, open: FGroup | null = null, text: { n: number; s: string } | null = null, note = false, turn = 0;
  type Block = { kind: 'if' | 'while' | 'repeat' | 'fork' | 'switch'; at: string; ends: Way[]; start: Way[]; no?: string; breaks: Way[] }; const stack: Block[] = [], frames: (FGroup | null)[] = [];
  const add = (raw: string, shape: Shape, n: number): string => { const name = `s${++k}`; nodes.set(name, { name, raw: words(raw), shape, group: open ?? lane, order: turn++ }); for (const w of now) edges.push({ from: w.from, to: name, label: w.label, flags: [], line: n }); now = [{ from: name, label: '' }]; return name; }, top = (kind: Block['kind'], n: number, what: string): Block => { const b = stack.at(-1); if (b?.kind !== kind) throw new Stop(n, `"${what}" has no "${kind}".`); return b; };
  const start = (kind: Block['kind'], at: string): Block => { const b: Block = { kind, at, ends: [], start: now, breaks: [] }; stack.push(b); return b; }, label = (s: string | undefined) => flat((s ?? '').replace(/^\((.*)\)$/s, '$1'));
  const back = (to: string, n: number, says = '') => { for (const w of now) edges.push({ from: w.from, to, label: w.label || says, flags: [], line: n }); };
  for (const { n, s: raw } of d.lines) { let s = raw, m: RegExpMatchArray | null;
    if (note) { if (/^end ?note$/i.test(s)) note = false; continue; } if (text) { text.s += '<br>' + s; if (!/[;|<>/\]}\\]$/.test(s)) continue; s = text.s; text = null; }
    if (/^:/.test(s) && !/[;|<>/\]}\\]\s*(<<.*>>)?$/.test(s)) { text = { n, s }; continue; }
    if (m = s.match(/^(?:#[\w#;:.|/\\-]+)?:(.*?)[;|<>/\]}\\]\s*(?:<<.*>>)?$/s)) { add(m[1], 'box', n); continue; }
    if (/^start$/i.test(s)) { now = []; add('Start', 'terminal', n); continue; } if (/^(stop|end)$/i.test(s)) { add('End', 'terminal', n); now = []; continue; } if (/^(detach|kill)$/i.test(s)) { now = []; continue; }
    if (m = s.match(/^\|(?:#[\w]+\|)?([^|]+)\|(.*)$/)) { const name = m[2] ? m[1].trim() : flat(m[1]), raw = flat(m[2] || m[1]); let g = groups.find(x => x.name === `lane ${name}`); if (!g) groups.push(g = { name: `lane ${name}`, raw, parent: null, order: turn++ }); lane = g; continue; }
    if (m = s.match(/^(?:partition|group|package|rectangle|card)\s+(?:#\w+\s+)?("[^"]*"|[^{]*?)\s*\{?$/i)) { const g: FGroup = { name: `part ${k} ${groups.length}`, raw: flat(bare(m[1])) || 'Part', parent: open ?? lane, order: turn++ }; groups.push(g); frames.push(open); open = g; continue; } if (s === '}' || /^end ?group$/i.test(s)) { if (!frames.length) throw new Stop(n, 'there is no block to close.'); open = frames.pop()!; continue; }
    if (m = s.match(/^-(?:\[[^\]]*\])?->\s*(.*?);?$/) ?? s.match(/^->\s*(.*?);?$/)) { const t = flat(m[1]); if (t) now = now.map(w => ({ ...w, label: w.label ? `${w.label}, ${t}` : t })); continue; }
    if (m = s.match(/^(?:floating\s+)?note\s+(?:left|right)\b.*?(:)?/i)) { tell(n, 'a note is not in the result.'); if (!s.includes(':')) note = true; continue; }
    if (m = s.match(/^(?:#\w+:)?if\s*\((.*?)\)\s*(?:(?:is|equals)\s*(\(.*?\))\s*)?(?:then\s*(\(.*\))?)?\s*$/i)) { const at = add(m[1] || '?', 'decision', n), b = start('if', at); b.no = ''; now = [{ from: at, label: label(m[3] ?? m[2]) }]; continue; }
    if (m = s.match(/^(?:\((.*?)\)\s*)?else\s*if\s*\((.*?)\)\s*(?:(?:is|equals)\s*(\(.*?\))\s*)?(?:then\s*(\(.*\))?)?\s*$/i)) { const b = top('if', n, 'elseif'); b.ends.push(...now); now = [{ from: b.at, label: label(m[1]) }]; b.at = add(m[2] || '?', 'decision', n); now = [{ from: b.at, label: label(m[4] ?? m[3]) }]; continue; }
    if (m = s.match(/^else\s*(\(.*\))?\s*$/i)) { const b = top('if', n, 'else'); b.ends.push(...now); b.no = undefined; now = [{ from: b.at, label: label(m[1]) }]; continue; }
    if (/^end ?if$/i.test(s)) { const b = top('if', n, 'endif'); stack.pop(); now = [...b.ends, ...now, ...(b.no !== undefined ? [{ from: b.at, label: '' }] : [])]; continue; }
    if (m = s.match(/^switch\s*\((.*)\)$/i)) { start('switch', add(m[1] || '?', 'decision', n)); now = []; continue; } if (m = s.match(/^case\s*(\(.*\))$/i)) { const b = top('switch', n, 'case'); b.ends.push(...now); now = [{ from: b.at, label: label(m[1]) }]; continue; } if (/^end ?switch$/i.test(s)) { const b = top('switch', n, 'endswitch'); stack.pop(); now = [...b.ends, ...now]; continue; }
    if (m = s.match(/^while\s*\((.*?)\)\s*(?:is\s*(\(.*\)))?$/i)) { const at = add(m[1] || '?', 'decision', n); start('while', at); now = [{ from: at, label: label(m[2]) }]; continue; } if (m = s.match(/^end ?while\s*(\(.*\))?$/i)) { const b = top('while', n, 'endwhile'); stack.pop(); back(b.at, n); now = [{ from: b.at, label: label(m[1]) }, ...b.breaks]; continue; }
    if (m = s.match(/^repeat\s*while\s*(?:\((.*?)\))?\s*(?:is\s*(\(.*?\)))?\s*(?:not\s*(\(.*\)))?$/i)) { const b = top('repeat', n, 'repeat while'); stack.pop(); const at = add(m[1] || '?', 'decision', n), first = `s${+b.at + 1}`; edges.push({ from: at, to: nodes.has(first) ? first : at, label: label(m[2]), flags: [], line: n }); now = [{ from: at, label: label(m[3]) }, ...b.breaks]; continue; }
    if (m = s.match(/^repeat\s*(?::(.*);)?$/i)) { start('repeat', String(k)); if (m[1]) add(m[1], 'box', n); continue; } if (m = s.match(/^backward\s*:(.*);$/i)) { tell(n, 'the step on the way back of a loop is not in the result.'); continue; }
    if (/^break$/i.test(s)) { const b = stack.findLast(b => b.kind === 'while' || b.kind === 'repeat'); if (!b) throw new Stop(n, '"break" is not in a loop.'); b.breaks.push(...now); now = []; continue; }
    if (/^(fork|split)$/i.test(s)) { tell(n, 'the bar of a fork is not in the result. Steps that run at the same time have arrows from the same box.');
      // Two arrows from a decision mean one or the other. So the work that is parallel starts from its own box.
      if (now.some(w => w.label || nodes.get(w.from)?.shape === 'decision')) add('In parallel', 'box', n); start('fork', ''); continue; } if (/^(fork|split) ?again$/i.test(s)) { const b = top('fork', n, s); b.ends.push(...now); now = b.start; continue; } if (/^(end ?(fork|split|merge)|(fork|split) ?end)\b.*$/i.test(s)) { const b = top('fork', n, s); stack.pop(); now = [...b.ends, ...now]; continue; }
    cannot(n, s); }
  if (text) throw new Stop(text.n, 'a step must end with ";".'); if (stack.length) throw new Stop(d.lines.at(-1)!.n, `the "${stack.at(-1)!.kind}" has no end.`);
  return ['graph', writeGraph(nodes, groups, edges, notes)];
}

// ---------------------------------------------------------------- all kinds
function readMindmap(d: Source, notes: Note[]): Body {
  const lines: Line[] = []; let long: Line | null = null, side = 0;
  for (const { n, s } of d.lines) { if (long) { const last = s.endsWith(';'); long.s += '<br>' + words(last ? s.slice(0, -1) : s); if (last) long = null; continue; } if (/^(left|right) side$/i.test(s)) { side++; continue; } const m = s.match(/^([*+-]+)(?:\[#[^\]]*\])?(_)?\s*(:)?(.*)$/); if (!m) return cannot(n, s); const l: Line = { n, pad: m[1].length, s: words(m[4]) }; if (m[3] && !m[4].endsWith(';')) long = l; else if (m[3]) l.s = l.s.slice(0, -1); lines.push(l); }
  if (long) throw new Stop(long.n, 'a text that starts with ":" must end with ";".'); return ['mindmap', mindmap({ title: '', about: '', kind: '', first: d.first, lines }, notes)];
}

/** Finds the kind of a diagram, because PlantUML does not have a word for it. */
function kindOf(d: Source): 'sequence' | 'class' | 'state' | 'parts' | 'activity' {
  const has = (r: RegExp) => d.lines.some(l => r.test(l.s));
  if (has(/^(start|stop|repeat|fork|split)$/i) || has(/^(if|while)\s*\(.*\)\s*(then|is)?\b/i) || has(/^:.*;$/)) return 'activity';
  if (has(/^\(\*\)|(?:->|-->)\s*\(\*\)/)) throw new Stop(d.lines.find(l => /\(\*\)/.test(l.s))!.n, 'saydraw does not read the old form of an activity diagram. Use the form with "start" and ":step;".');
  if (d.macros || has(C4) || has(/^(Bi)?Rel(_\w+)?\s*\(/)) return 'parts'; if (has(/^state\b(?!\s*[-<])/i) || has(/(^|\s)\[\*\](\s|$)/)) return 'state';
  if (has(/^(participant|autonumber|activate|alt|loop|opt|return|create\s+(participant|actor)|box|collections|==.*==)\b/i) || has(/^==/)) return 'sequence';
  if (has(/^(abstract|class|enum|annotation|struct|object|record|exception)\b(?!\s*(?::|[-<}|*.]|o--))/i) || has(/^(interface|entity)\b.*\{$/i) || has(/<\|[-.]|[-.]\|>|\s\*[-.]|[-.]\*\s|\so--|--o\s|[|}][|o]--|--[|o][|{]/) && !has(/^(usecase|component|node)\b|^\(|\s\(|^:|\{$/i)) return 'class';
  if (has(/^(component|node|package|cloud|rectangle|usecase|folder|frame|artifact|storage|card|agent|hexagon|stack|file|person|interface|together|label|process)\b(?!\s*[-<])/i) || has(/^(\[[^\]]+\]|\(\)?[^()]+\)|:[^:]+:|\(\)\s)/) || has(/[-.=]+(\w+[-.]+)?>?\s*(\[[^\]]+\]|\([^()]+\))/) || has(/^(database|actor|queue)\b.*\{$/i)) return 'parts';
  return has(/^[\w.]+\s+-\s+[\w.]+/) || has(/^note\s+"[^"]*"\s+as\s/i) ? 'class' : 'sequence';
}

/** Changes a PlantUML diagram into a Saydraw text. `title` is for a diagram that has no title. */
export function fromPlantuml(source: string, title = 'Diagram'): Imported {
  return reading(() => {
    const notes: Note[] = [], said = new Set<string>(), tell: Told = (line, msg) => { if (!said.has(msg)) { said.add(msg); notes.push({ line, msg }); } }, d = clean(source, tell), given = { title: d.title, about: '', first: d.first };
    if (d.start === 'dot') return fromGraphviz(d.raw, d.title || title);
    if (d.start === 'mindmap' || d.start === 'wbs') { const [type, body] = readMindmap(d, notes); return assemble(type, body, given, title, notes); }
    if (d.start !== 'uml' && d.start !== 'c4') throw new Stop(1, `saydraw does not read "@start${d.start}". It reads @startuml, @startmindmap, @startwbs and @startdot. For others, write the diagram again: saydraw help types.`);
    const [type, body] = { sequence: readSequence, class: readClasses, state: readState, parts: readParts, activity: readActivity }[kindOf(d)](d, notes, tell); return assemble(type, body, given, title, notes);
  });
}
