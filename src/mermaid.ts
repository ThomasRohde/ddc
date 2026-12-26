// Reads a Mermaid diagram and writes the same diagram in the language of saydraw.
//
// It reads the types in KINDS. The result is only a text, so a person can improve it.
// `notes` tells what the result does not have, such as the colours. Nothing goes away silently.

export type Imported = { ok: true; text: string; /** What is different from the Mermaid diagram. */ notes: Note[] } | { ok: false; errors: Note[] };
export type Note = { line: number; msg: string };
export type Line = { n: number; s: string; /** The indent. */ pad?: number };

const KINDS: [RegExp, string][] = [[/^(flowchart|graph)\b/i, 'flowchart'], [/^sequenceDiagram\b/i, 'sequenceDiagram'], [/^stateDiagram(-v2)?\b/i, 'stateDiagram'], [/^classDiagram(-v2)?\b/i, 'classDiagram'], [/^erDiagram\b/i, 'erDiagram'], [/^mindmap\b/i, 'mindmap'], [/^pie\b/i, 'pie'], [/^gantt\b/i, 'gantt'], [/^quadrantChart\b/i, 'quadrantChart'], [/^gitGraph\b/i, 'gitGraph']];
export const READS = KINDS.map(k => k[1]);
export class Stop extends Error { line: number; constructor(line: number, msg: string) { super(msg); this.line = line; } }

const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ', semi: ';', colon: ':', num: '#', lpar: '(', rpar: ')', rarr: '→', larr: '←', harr: '↔', mdash: '—', ndash: '–', middot: '·', bull: '•', hellip: '…', times: '×', le: '≤', ge: '≥', ne: '≠' };
/** The lines of a Mermaid text, without quotes, tags and codes. */
export function plain(raw: string): string[] {
  let s = raw.trim(); if (/^"[\s\S]*"$/.test(s)) s = s.slice(1, -1).trim(); if (/^`[\s\S]*`$/.test(s)) s = s.slice(1, -1).trim();
  s = s.replace(/<br\s*\/?\s*>|<\/(?:p|div|li|h\d)>|\\n/gi, '\n').replace(/<\/?(?:b|i|u|s|em|strong|small|sub|sup|code|span|div|p|font|center|li|ul|ol|h\d|a|img|kbd|big|tt)\b[^<>]*>/gi, '');
  s = s.replace(/[&#](#?)(\w+);/g, (all, _, k: string) => { const code = /^\d+$/.test(k) ? +k : /^x[0-9a-f]+$/i.test(k) ? parseInt(k.slice(1), 16) : 0; return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : NAMED[k] ?? all; });
  s = s.replace(/\bfa[bsrl]?:fa-[\w-]+/g, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1');
  return s.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
export const one = (raw: string) => plain(raw).join(' ');
export const quote = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
/** Name and details: the first line of the text, and the other lines. */
export const parts = (raw: string, id: string): string => { const [name, ...rest] = plain(raw); return quote(name ?? id) + (rest.length ? ' ' + rest.map(quote).join('\u0000').replace(/"\u0000"/g, '\\n') : ''); };

/** Gives each Mermaid name an id that saydraw accepts. The same name always gets the same id. */
export function naming() {
  const ids = new Map<string, string>(), used = new Set<string>();
  return (name: string): string => { const old = ids.get(name); if (old) return old;
    let s = name.normalize('NFD').replace(/\p{Mn}/gu, '').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, ''); if (!/^[A-Za-z]/.test(s)) s = s ? `n${s}` : 'n';
    let id = s === 'n' ? 'n1' : s; for (let i = 2; used.has(id); i++) id = s === 'n' ? `n${i}` : `${s}_${i}`; used.add(id); ids.set(name, id); return id; };
}

export type Head = { title: string; about: string; lines: Line[]; kind: string; first: Line };
function read(source: string): Head {
  const all = source.replace(/^\uFEFF/, '').split(/\r?\n/).map((s, i): Line => ({ n: i + 1, s })); let title = '', about = '', at = all.findIndex(l => l.s.trim());
  if (at >= 0 && all[at].s.trim() === '---') { const end = all.findIndex((l, i) => i > at && l.s.trim() === '---'); if (end < 0) throw new Stop(all[at].n, 'the block that starts with --- has no end.'); title = all.slice(at, end).map(l => l.s.match(/^\s*title:\s*(.+)$/)?.[1]).find(Boolean) ?? ''; at = end + 1; }
  // Comments, and settings in %%{ }%%, which can have more than one line.
  const lines: Line[] = []; let setting = false, long: string[] | null = null;
  for (const l of all.slice(Math.max(at, 0))) { let s = l.s.trim(); if (setting) { setting = !s.includes('}%%'); continue; } if (s.startsWith('%%{')) { setting = !s.includes('}%%'); continue; } if (!s || s.startsWith('%%')) continue;
    if (long) { if (s.includes('}')) { about = [...long, s.replace(/}.*/, '')].join(' ').trim(); long = null; } else long.push(s); continue; }
    s = s.replace(/(^|[\s\])}"])%%.*$/, '$1').trimEnd(); const acc = s.match(/^acc(Title|Descr)\s*:\s*(.*)$/); if (acc) { if (acc[1] === 'Title') title ||= acc[2]; else about = acc[2]; continue; } if (/^accDescr\s*\{/.test(s)) { long = [s.replace(/^accDescr\s*\{/, '')]; if (s.includes('}')) { about = long[0].replace(/}.*/, '').trim(); long = null; } continue; }
    const t = s.match(/^title:?\s+(.+)$/); if (t && lines.length && /^(sequenceDiagram|gantt|pie|quadrantChart)/i.test(lines[0].s)) { title ||= t[1]; continue; }
    lines.push({ n: l.n, s, pad: l.s.search(/\S/) }); }
  if (!lines.length) throw new Stop(1, 'the file is empty. The first line must be a Mermaid type, such as: flowchart LR');
  const pie = lines[0].s.match(/^pie\b.*?\btitle\s+(.+)$/); if (pie) title ||= pie[1];
  const kind = KINDS.find(([r]) => r.test(lines[0].s))?.[1]; if (!kind) throw new Stop(lines[0].n, `saydraw does not read "${lines[0].s.split(/[\s:]/)[0]}". It reads: ${READS.join(', ')}. For others, write the diagram again: saydraw help types.`);
  return { title: one(title), about: one(about), kind, first: lines[0], lines: lines.slice(1) };
}

// ---------------------------------------------------------------- flowchart
export type Shape = 'box' | 'store' | 'decision' | 'terminal' | 'input' | 'external';
export type FNode = { name: string; raw?: string; shape: Shape; group: FGroup | null; order: number };
export type FGroup = { name: string; raw: string; parent: FGroup | null; order: number };
export type FEdge = { from: string; to: string; label: string; flags: string[]; line: number };
/** The shapes, with the long signs first. */
const SHAPES: [string, string, Shape][] = [['(((', ')))', 'terminal'], ['([', '])', 'terminal'], ['((', '))', 'terminal'], ['[(', ')]', 'store'], ['[[', ']]', 'box'], ['{{', '}}', 'box'], ['[/', '/]', 'box'], ['[/', '\\]', 'box'], ['[\\', '\\]', 'box'], ['[\\', '/]', 'box'], ['[', ']', 'box'], ['(', ')', 'box'], ['{', '}', 'decision'], ['>', ']', 'box']];
const NEW_SHAPES: Record<string, Shape> = { cyl: 'store', cylinder: 'store', db: 'store', database: 'store', 'das': 'store', 'h-cyl': 'store', 'lin-cyl': 'store', disk: 'store', diam: 'decision', diamond: 'decision', decision: 'decision', question: 'decision', stadium: 'terminal', pill: 'terminal', terminal: 'terminal', circle: 'terminal', circ: 'terminal', 'dbl-circ': 'terminal', 'fr-circ': 'terminal', 'sm-circ': 'terminal' };
const ID = /(?:[^\s[\](){}<>|&;"'`=~\-:@,]|-(?![-.])|=(?!=)|:(?!::)|~(?!~~)|@(?!\{))+/y;
const ARROW = /(?:[\w-]+@)?([<xo]?)(--+|==+|-\.+-?|~~~+)([>xo]?)/y;

function flowchart(h: Head, notes: Note[]): string[] {
  const nodes = new Map<string, FNode>(), groups: FGroup[] = [], edges: FEdge[] = []; let open: FGroup | null = null, order = 0; const lost = new Map<string, number>(), lose = (what: string, n: number) => { if (!lost.has(what)) lost.set(what, n); };
  const node = (name: string, raw?: string, shape?: Shape) => { let x = nodes.get(name); if (!x) nodes.set(name, x = { name, shape: 'box', group: open, order: order++ }); else if (open && !x.group && raw === undefined) x.group = open; else if (open && !x.group) x.group = open; if (raw !== undefined) { x.raw = raw; x.shape = shape!; } return name; };
  // A text in quotes or brackets can go over more than one line.
  const openText = (t: string) => { let end = ''; for (let i = 0; i < t.length; i++) { if (t[i] === '"') { const q = t.indexOf('"', i + 1); if (q < 0) return true; i = q; } else if (end) { if (t[i] === end) end = ''; } else if (/[\w.]/.test(t[i - 1] ?? '') && '[({'.includes(t[i])) end = { '[': ']', '(': ')', '{': '}' }[t[i]]!; } return !!end; };
  const full: Line[] = []; for (const l of [{ n: h.first.n, s: h.first.s.replace(/^(flowchart|graph)(-elk)?\s*(TB|TD|BT|RL|LR|>|<|\^|v)?\s*;?/i, '') }, ...h.lines]) { const last = full.at(-1); if (last && openText(last.s)) last.s += '\n' + l.s; else if (last && /(?:--+|==+|-\.+-|~~~)[>xo]?\s*(?:\|[^|]*\|)?\s*$|&\s*$/.test(last.s)) last.s += ' ' + l.s; else if (l.s) full.push({ ...l }); }
  for (const { n, s } of full) {
    let i = 0; const skip = () => { while (/\s/.test(s[i] ?? '')) i++; }, bad = (what: string): never => { throw new Stop(n, `saydraw cannot read this line from "${s.slice(i, i + 24)}": ${what}`); };
    const take = (r: RegExp) => { r.lastIndex = i; const m = r.exec(s); if (m) i += m[0].length; return m; };
    /** The text up to `end`, which is not in quotes. */
    const until = (end: string[]): [string, string] => { let quoted = false; for (let k = i; k < s.length; k++) { if (s[k] === '"') quoted = !quoted; if (!quoted) { const e = end.find(e => s.startsWith(e, k)); if (e) { const t = s.slice(i, k); i = k + e.length; return [t, e]; } } } return bad(`there is no "${end[0]}".`); };
    while (i < s.length) {
      skip(); if (s[i] === ';') { i++; continue; } if (i >= s.length) break; const rest = s.slice(i);
      if (/^(classDef|class|style|linkStyle)\b/.test(rest) && !/^(class|style)\s*(--|==|-\.|\[|\()/.test(rest)) { lose('colours', n); break; } if (/^click\b/.test(rest)) { lose('links', n); break; } if (/^direction\s+(TB|TD|BT|RL|LR)\s*;?$/.test(rest)) break;
      const sub = rest.match(/^subgraph\b\s*(.*?)\s*;?$/s); if (sub) { const m = sub[1].match(/^([^["]+?)\s*\[(.*)\]$/s), g: FGroup = m ? { name: m[1], raw: m[2], parent: open, order: order++ } : { name: sub[1].replace(/^"|"$/g, ''), raw: sub[1], parent: open, order: order++ }; groups.push(g); open = g; break; }
      if (/^end\s*;?$/.test(rest)) { if (!open) bad('there is no subgraph to close.'); open = open!.parent; break; }
      const list = (): string[] => { const out: string[] = []; for (;;) { skip(); const id = take(ID); if (!id) bad('an id must be here.'); const name = id![0]; let raw: string | undefined, shape: Shape = 'box';
        if (s.startsWith('@{', i)) { i += 2; const [t] = until(['}']); shape = NEW_SHAPES[t.match(/shape\s*:\s*["']?([\w-]+)/)?.[1] ?? ''] ?? 'box'; const old = nodes.get(name); if (!/shape\s*:/.test(t) && old) shape = old.shape; if (/(^|,)\s*(icon|img)\s*:/.test(t)) lose('icons and pictures', n); raw = t.match(/label\s*:\s*("[^"]*"|'[^']*'|[^,]+)/)?.[1].replace(/^'|'$/g, '') ?? old?.raw ?? name; }
        else { const starts = SHAPES.filter(q => s.startsWith(q[0], i)), long = starts[0]?.[0]; if (long) { const same = starts.filter(q => q[0] === long); i += long.length; const [t, end] = until(same.map(q => q[1])); raw = t; if (/\bfa[bsrl]?:fa-/.test(t)) lose('icons and pictures', n); shape = same.find(q => q[1] === end)![2]; } }
        if (take(/:::[\w-]+(?:,[\w-]+)*/y)) lose('colours', n); out.push(node(name, raw, shape)); skip(); if (s[i] !== '&') return out; i++; } };
      let from = list();
      for (;;) { skip(); const a = take(ARROW); if (!a) break; let [, tail, body, head] = a, label = '';
        if (body.startsWith('~')) { from = list(); lose('invisible arrows', n); continue; }
        if (!head && !/^\s*(\||[\p{L}\p{N}_]+\s*(?:[[({>&;]|$|--|==|-\.))/u.test(s.slice(i)) || !head && /^(--|==|-\.)$/.test(body)) { // -- text -->
          const sign = body[0] === '=' ? '=' : body.includes('.') ? '.' : '-', end = sign === '=' ? /==+([>xo]?)/g : sign === '.' ? /\.+-([>xo]?)/g : /--+([>xo]?)/g; end.lastIndex = i; let m = end.exec(s); while (m && (s.slice(i, m.index).split('"').length - 1) % 2) m = end.exec(s); if (!m) bad('the arrow has no end.'); label = s.slice(i, m!.index); i = m!.index + m![0].length; head = m![1]; }
        skip(); if (s[i] === '|') { i++; label = until(['|'])[0]; }
        const flags = [body.includes('.') ? 'weak' : body[0] === '=' ? 'strong' : '', tail && head ? 'both' : !head && !tail ? 'line' : ''].filter(Boolean); if (head === 'x' || head === 'o') lose('the cross or the circle at the end of an arrow', n);
        const to = list(); for (const x of from) for (const y of to) edges.push({ from: tail && !head ? y : x, to: tail && !head ? x : y, label: one(label), flags, line: n }); from = to; }
      skip(); if (i < s.length && s[i] !== ';') bad('this is not known.');
    }
  }
  if (open) throw new Stop(h.lines.at(-1)?.n ?? 1, `the subgraph "${(open as FGroup).name}" has no "end".`);
  const out = writeGraph(nodes, groups, edges, notes);
  for (const [what, line] of lost) notes.push({ line, msg: `${what} are not in the result.${what === 'colours' ? ' A style gives the colours: saydraw help styles.' : ''}`.replace('arrow are', 'arrow is') });
  return out;
}

/** The lines of a `graph`: the boxes in their groups, and then the arrows. */
export function writeGraph(nodes: Map<string, FNode>, groups: FGroup[], edges: FEdge[], notes: Note[]): string[] {
  // An arrow can go to a group. Mermaid writes only its name, so it looks like a node.
  for (const g of groups) { const x = nodes.get(g.name); if (!x) continue; if (x.raw === undefined) nodes.delete(g.name); else if ([...nodes.values()].some(q => q.group === g)) { nodes.delete(g.name); if (g.raw === g.name) g.raw = x.raw; } }
  const has = (g: FGroup): boolean => [...nodes.values()].some(x => x.group === g) || groups.some(q => q.parent === g && has(q));
  for (const g of [...groups]) if (!has(g)) { groups.splice(groups.indexOf(g), 1); if (!nodes.has(g.name)) nodes.set(g.name, { name: g.name, raw: g.raw, shape: 'box', group: g.parent, order: g.order }); }
  const id = naming(), out: string[] = [];
  for (const x of nodes.values()) id('\u0001' + x.name); const key = (name: string) => nodes.has(name) ? id('\u0001' + name) : id('\u0002' + name);
  const write = (parent: FGroup | null, pad: string) => { for (const x of [...[...nodes.values()].filter(q => q.group === parent), ...groups.filter(q => q.parent === parent)].sort((a, b) => a.order - b.order)) if ('shape' in x) out.push(`${pad}${x.shape} ${key(x.name)} ${parts(x.raw ?? x.name, x.name)}`); else { out.push(`${pad}group ${key(x.name)} ${quote(one(x.raw) || x.name)}`); write(x, pad + '  '); } };
  write(null, ''); if (edges.length) out.push('');
  for (const e of edges) { if (e.from === e.to && !nodes.has(e.to)) { notes.push({ line: e.line, msg: `the arrow from the group "${e.from}" to itself is not in the result.` }); continue; }
    out.push([key(e.from), '->', key(e.to), ...(e.label ? [quote(e.label)] : []), ...e.flags].join(' ')); }
  return out;
}

// ---------------------------------------------------------------- sequence
const MESSAGE = /^(.+?)\s*(<<-->>|<<->>|--?>>|--?>|--?x|--?\)|--?X)\s*([+-]?)\s*([^:]+?)\s*(?::\s*(.*))?$/;
const LIFE = 'where a participant starts or ends (create and destroy) is not in the result.';
/** A block that has no frame in the result. The reader of a different language writes this line, and gives its own note. */
export const FRAME = '\u0001frame';
/** `kinds`: the kinds of participants that Mermaid does not have, such as a store. */
export function sequence(h: Head, notes: Note[], kinds?: Map<string, string>): string[] {
  const id = naming(), who = new Map<string, { raw: string; kind: string }>(), body: string[] = [], stack: string[] = [], calls: [string, string][] = [], lost = new Set<string>(); let pad = '';
  const known = (name: string) => { if (!who.has(name)) who.set(name, { raw: name, kind: 'service' }); return id(name); }, lose = (n: number, msg: string) => { if (!lost.has(msg)) { lost.add(msg); notes.push({ line: n, msg }); } };
  const isMessage = (s: string) => MESSAGE.test(s) && !/^note\b/i.test(s);
  for (const { n, s: raw } of h.lines) { const s = raw.replace(/;$/, ''); let m: RegExpMatchArray | null;
    if (m = s.match(/^(create\s+)?(participant|actor)\s+(.+?)(?:\s*@\{(.*)\})?(?:\s+as\s+(.+))?$/i)) { const type = m[4]?.match(/["']?type["']?\s*:\s*["']?(\w+)/)?.[1].toLowerCase(), alias = m[4]?.match(/["']?alias["']?\s*:\s*"([^"]*)"/)?.[1]; if (m[1]) lose(n, LIFE);
      who.set(m[3], { raw: m[5] ?? alias ?? m[3], kind: kinds?.get(m[3]) ?? (type === 'actor' || m[2].toLowerCase() === 'actor' ? 'input' : /^(database|collections|queue)$/.test(type ?? '') ? 'store' : 'service') }); id(m[3]); continue; }
    if (/^autonumber\b/i.test(s) && !isMessage(s)) { lose(n, 'the numbers of the messages are not in the result.'); continue; }
    if (m = s.match(/^(activate|deactivate|destroy|links?|properties|details)\b/i)) if (!isMessage(s)) { if (/^destroy/i.test(m[1])) lose(n, LIFE); else if (!/activate/i.test(m[1])) lose(n, 'the links and the details of a participant are not in the result.'); continue; }
    if (m = s.match(/^note\s+(over|left of|right of)\s+([^:]+):\s*(.+)$/i)) { const names = m[2].split(',').map(x => x.trim()), ids = names.map(known); body.push(`${pad}note ${[...new Set([ids[0], ids.at(-1)])].join(' ')} ${quote(one(m[3]))}`); continue; }
    if (m = s.match(/^box\b(.*)$/i)) { stack.push('box'); lose(n, 'the boxes around participants are not in the result.'); continue; }
    if (s === FRAME) { stack.push('box'); continue; }
    if (m = s.match(/^rect\b/i)) { stack.push('box'); lose(n, 'colours are not in the result.'); continue; }
    if ((m = s.match(/^(loop|alt|opt|par|critical|break)\b\s*(.*)$/i)) && !isMessage(s)) { const k = m[1].toLowerCase(), kind = k === 'critical' || k === 'break' ? 'opt' : k; if (k === 'critical') lose(n, 'saydraw has no "critical" block. It is "opt" in the result, or "alt" if it has an "option", but its first part always happens.'); if (k === 'break') lose(n, 'saydraw has no "break" block. It is "opt" in the result, but the sequence stops after it.'); stack.push(kind); body.push(`${pad}${kind} ${quote(one(m[2]) || k)}`); pad += '  '; continue; }
    if ((m = s.match(/^(else|and|option)\b\s*(.*)$/i)) && !isMessage(s)) { const top = stack.at(-1); if (!top || top === 'box') throw new Stop(n, `"${m[1]}" is not in a block.`); if (top === 'opt') { const at = body.findLastIndex(l => l.startsWith(`${pad.slice(2)}opt `)); body[at] = body[at].replace('opt ', 'alt '); stack[stack.length - 1] = 'alt'; } body.push(`${pad.slice(2)}${stack.at(-1) === 'par' ? 'and' : 'else'} ${quote(one(m[2]) || m[1].toLowerCase())}`); continue; }
    if (/^end$/i.test(s)) { const top = stack.pop(); if (!top) throw new Stop(n, 'there is no block to close.'); if (top !== 'box') pad = pad.slice(2); continue; }
    if (m = s.match(MESSAGE)) { const [, a, sign, , b, text] = m, from = known(a.trim()), to = known(b.trim()), back = sign.startsWith('--') && calls.some(([x, y]) => x === to && y === from); if (!back) calls.push([from, to]);
      if (/x$/i.test(sign)) lose(n, 'the cross at the end of an arrow is not in the result.'); if (sign.startsWith('<<')) lose(n, 'an arrow in two directions is one arrow in the result.');
      body.push(`${pad}${from} -> ${to}${one(text ?? '') ? ' ' + quote(one(text)) : ''}${back && from !== to ? ' return' : sign.endsWith(')') ? ' async' : ''}`); continue; }
    throw new Stop(n, `saydraw cannot read this line: ${s}`); }
  if (stack.length) throw new Stop(h.lines.at(-1)!.n, `a "${stack.at(-1)}" block has no "end".`);
  // A block with only one case is `opt` here.
  body.forEach((l, i) => { const m = l.match(/^( *)alt /); if (m) { const next = body.slice(i + 1).find(q => !q.startsWith(m[1] + '  ')); if (!next?.startsWith(m[1] + 'else ')) body[i] = l.replace('alt ', 'opt '); } });
  // saydraw has no line for a participant without a message.
  const busy = new Set(body.flatMap(l => l.match(/^ *(\w+) -> (\w+)/)?.slice(1) ?? [])), idle = [...who].filter(([name]) => !busy.has(id(name)));
  if (busy.size) for (const [name, x] of idle) { who.delete(name); const key = id(name); notes.push({ line: h.first.n, msg: `"${one(x.raw)}" has no message, so it is not in the result.` }); for (let i = body.length - 1; i >= 0; i--) if (/^ *note /.test(body[i])) { const [, a, ids, b] = body[i].match(/^( *note )([\w ]+?)( ".*)$/)!, left = ids.split(' ').filter(q => q !== key); if (left.length) body[i] = a + left.join(' ') + b; else body.splice(i, 1); } }
  return [...[...who].map(([name, x]) => `${x.kind} ${id(name)} ${parts(x.raw, name).replace(/\\n/g, ' ')}`), '', ...body];
}

// ---------------------------------------------------------------- state
const COLOURS = 'colours are not in the result. A style gives the colours: saydraw help styles.';
export const PARALLEL = 'the line between parts that run at the same time is not in the result.', BARS = 'the bar of a fork or a join is a box in the result.';
export function state(h: Head, notes: Note[]): string[] {
  type S = { name: string; raw?: string; extra: string[]; shape: Shape; group: FGroup | null; order: number; /** The item that a note is about. */ about?: string }; const all = new Map<string, S>(), groups: FGroup[] = [], links: { from: string; to: string; label: string; line: number }[] = []; let open: FGroup | null = null, order = 0, note: S | null = null; const id = naming();
  const lost = new Set<string>(), lose = (n: number, msg: string) => { if (!lost.has(msg)) { lost.add(msg); notes.push({ line: n, msg }); } };
  const get = (name: string, end = false): string => { const key = name === '[*]' ? `${end ? 'end' : 'start'} ${open?.name ?? ''}`.trim() : name; if (!all.has(key)) all.set(key, { name: key, raw: name === '[*]' ? (end ? 'End' : 'Start') : undefined, extra: [], shape: name === '[*]' ? 'terminal' : 'box', group: open, order: order++ }); return key; };
  for (const { n, s: raw } of h.lines) { const s = raw.replace(/;$/, ''); let m: RegExpMatchArray | null;
    if (note) { if (/^end note$/i.test(s)) note = null; else note.extra.push(s); continue; } if (/^(direction|classDef|class|hide|scale)\b/i.test(s) && !/-->|^\w+\s*:/.test(s)) { if (/^class/i.test(s)) lose(n, COLOURS); continue; } if (s === '--') { lose(n, PARALLEL); continue; } if (/:::\w/.test(s)) lose(n, COLOURS);
    if (/^note\b/i.test(s)) { const m = s.match(/^note\s+(?:left|right)\s+of\s+([^\s:]+)\s*(?::\s*(.*))?$/i); if (!m) throw new Stop(n, `saydraw cannot read this line: ${s}`);
      const name = `note ${order}`, x: S = { name, raw: 'Note', extra: m[2] ? [m[2]] : [], shape: 'box', group: open, order: order++, about: m[1] }; all.set(name, x); if (m[2] === undefined) note = x; continue; }
    if (m = s.match(/^state\s+"([^"]*)"\s+as\s+([^\s{]+)\s*(\{)?$/)) { if (m[3]) { const g: FGroup = { name: m[2], raw: m[1], parent: open, order: order++ }; groups.push(g); open = g; } else all.get(get(m[2]))!.raw = m[1]; continue; }
    if (m = s.match(/^state\s+([^\s{]+)\s*\{$/)) { const g: FGroup = { name: m[1], raw: m[1], parent: open, order: order++ }; groups.push(g); open = g; continue; }
    if (m = s.match(/^state\s+([^\s{]+)\s*(?:<<(\w+)>>)?$/)) { const x = all.get(get(m[1]))!; if (m[2] === 'choice') x.shape = 'decision'; else if (m[2]) lose(n, BARS); continue; }
    if (s === '}') { if (!open) throw new Stop(n, 'there is no block to close.'); open = open.parent; continue; }
    if (m = s.match(/^(\[\*\]|[^\s:]+)\s*-->\s*(\[\*\]|[^\s:]+)\s*(?::\s*(.*))?$/)) { const from = get(m[1].replace(/:::\w+$/, '')), to = get(m[2].replace(/:::\w+$/, ''), true); links.push({ from, to, label: one(m[3] ?? ''), line: n }); continue; }
    if (m = s.match(/^([^\s:]+)\s*:\s*(.+)$/)) { const x = all.get(get(m[1]))!; if (x.raw === undefined) x.raw = m[2]; else x.extra.push(m[2]); continue; }
    if (/^[^\s:]+$/.test(s)) { get(s); continue; }
    throw new Stop(n, `saydraw cannot read this line: ${s}`); }
  for (const g of groups) { const x = all.get(g.name); if (!x) continue; all.delete(g.name); if (x.raw !== undefined) g.raw = [...(g.raw === g.name || x.raw === g.name ? [] : [g.raw]), x.raw, ...x.extra].join(' '); }
  // A plain state diagram has its own type. With blocks or questions, the general type fits better.
  const starts = links.filter(l => l.from === 'start'), simple = !groups.length && [...all.values()].every(x => x.shape !== 'decision' && !x.about) && all.size <= 15 && starts.length === 1 && !starts[0].label && links.length <= 24 && links.every(l => l.label.length <= 36);
  const text = (x: S) => parts([x.raw ?? x.name.replace(/_/g, ' '), ...x.extra].join('\n'), x.name);
  if (simple) { const first = starts[0].to, ends = new Set(links.filter(l => l.to === 'end').map(l => l.from)), own = links.filter(l => l.from !== 'start' && l.to !== 'end'), final = (x: string) => ends.has(x) && !own.some(l => l.from === x), real = [...all.values()].filter(x => x.name !== 'start' && x.name !== 'end');
    if ([...ends].every(final) && real.length > 1) { const fwd: typeof own = [], reach = (a: string, b: string, seen = new Set<string>()): boolean => a === b || !seen.has(a) && (seen.add(a), fwd.some(l => l.from === a && reach(l.to, b, seen))), rows = own.map(l => { const back = l.from !== l.to && reach(l.to, l.from); if (!back) fwd.push(l); return `${id(l.from)} -> ${id(l.to)}${l.label ? ' ' + quote(l.label) : ''}${back ? ' return' : ''}`; });
      // In this type a text has one line.
      const flat = (x: S) => { const [name, ...rest] = plain([x.raw ?? x.name.replace(/_/g, ' '), ...x.extra].join('\n')); return quote(name ?? x.name) + (rest.length ? ' ' + quote(rest.join(', ')) : ''); };
      return ['state', ...real.map(x => `state ${id(x.name)} ${flat(x)}${x.name === first ? ' initial' : ''}${final(x.name) ? ' final' : ''}`), '', ...rows]; } }
  const out: string[] = [], write = (parent: FGroup | null, pad: string) => { for (const x of [...[...all.values()].filter(q => q.group === parent), ...groups.filter(q => q.parent === parent)].sort((a, b) => a.order - b.order)) if ('shape' in x) out.push(`${pad}${x.shape} ${id(x.name)} ${text(x)}`); else { out.push(`${pad}group ${id(x.name)} ${quote(one(x.raw))}`); write(x, pad + '  '); } };
  write(null, ''); return ['graph', ...out, '', ...links.map(l => `${id(l.from)} -> ${id(l.to)}${l.label ? ' ' + quote(l.label) : ''}`), ...[...all.values()].filter(x => x.about && (all.has(x.about) || groups.some(g => g.name === x.about))).map(x => `${id(x.name)} -> ${id(x.about!)} weak line`)];
}

// ---------------------------------------------------------------- class
const RELATION = /^([^\s"]+?)\s*(?:"([^"]*)")?\s*(<\|--|<\|\.\.|--\|>|\.\.\|>|\*--|--\*|o--|--o|<--|-->|<\.\.|\.\.>|--|\.\.)\s*(?:"([^"]*)")?\s*([^\s":]+)\s*(?::\s*(.*))?$/;
export function classes(h: Head, notes: Note[]): string[] {
  type C = { name: string; raw?: string; kind: string; members: string[] }; const all = new Map<string, C>(), links: string[] = [], id = naming(), kinds: string[] = []; let open: C | null = null, space = false, marks = false;
  const generic = (s: string) => s.replace(/~([^~]+)~/g, '<$1>'), clean = (s: string) => s.replace(/`/g, '').replace(/:::\w+$/, ''), get = (raw: string) => { const name = clean(raw), key = name.replace(/~.*~$/, ''); let c = all.get(key); if (!c) all.set(key, c = { name: key, raw: generic(name), kind: 'class', members: [] }); return c; };
  const member = (c: C, s: string, n: number) => { const k = s.match(/^<<\s*(.+?)\s*>>$/); if (k) { if (/^interface$/i.test(k[1])) c.kind = 'interface'; else if (/^abstract$/i.test(k[1])) c.kind = 'abstract'; else c.raw = `${c.raw} «${k[1]}»`; return; } const text = s.replace(/\)\s*[$*](?=\s|$)/, ')').replace(/\$\s*$/, '').replace(/^([^\s(]*\([^)]*\).*\S)\*\s*$/, '$1'); if (text !== s && !marks) { marks = true; notes.push({ line: n, msg: 'the marks for static ($) and abstract (*) are not in the result.' }); }
    c.members.push(generic(one(text)).replace(/^([+\-#~])\s*/, '$1 ')); };
  for (const { n, s } of h.lines) { let m: RegExpMatchArray | null;
    if (open) { if (s === '}') open = null; else member(open, s.replace(/;$/, ''), n); continue; }
    if (/^(direction|classDef|style|cssClass|callback|link|click|note)\b/.test(s) && !RELATION.test(s)) { const msg = /^note\b/.test(s) ? 'a note is not in the result.' : /^(callback|link|click)\b/.test(s) ? 'links are not in the result.' : /^direction\b/.test(s) ? '' : COLOURS; if (msg && !notes.some(q => q.msg === msg)) notes.push({ line: n, msg }); continue; }
    if (/^namespace\s/.test(s)) { space = true; notes.push({ line: n, msg: 'the frame of a namespace is not in the result.' }); continue; } if (s === '}' && space) { space = false; continue; }
    if (m = s.match(/^class\s+([^\s[{:]+)(?::::\w+)?\s*(?:\["?(.*?)"?\])?\s*(?:<<(.+?)>>)?\s*(\{)?\s*(\})?$/)) { const c = get(m[1]); if (m[2]) c.raw = m[2]; if (m[3]) member(c, `<<${m[3]}>>`, n); if (m[4] && !m[5]) open = c; continue; }
    if (m = s.match(/^<<(.+?)>>\s+(\S+)$/)) { member(get(m[2]), `<<${m[1]}>>`, n); continue; }
    if (m = s.match(RELATION)) { const left = /^(<\|)/.test(m[3]) || m[3] === '<--' || m[3] === '<..' || m[3] === '--*' || m[3] === '--o', a = get(m[1]), b = get(m[5]), [from, to] = left ? [b, a] : [a, b], [q0, q1] = left ? [m[4], m[2]] : [m[2], m[4]], sign = m[3];
      const kind = sign.includes('|') ? (sign.includes('.') ? 'implements' : 'extends') : sign.includes('*') ? 'owns' : sign.includes('o') ? 'has' : sign.includes('.') ? 'uses' : 'knows', text = one(m[6] ?? ''); links.push(`${id(from.name)} -> ${id(to.name)} ${kind}${text ? ' ' + quote(text) : ''}${q0 ? ` from ${quote(q0)}` : ''}${q1 ? ` to ${quote(q1)}` : ''}`); continue; }
    if (m = s.match(/^([^\s:]+)\s*:\s*(.+)$/)) { member(get(m[1]), m[2], n); continue; }
    throw new Stop(n, `saydraw cannot read this line: ${s}`); }
  for (const c of all.values()) { const fields = c.kind === 'interface' ? [] : c.members.filter(t => !t.includes('(')), rest = c.members.filter(t => c.kind === 'interface' || t.includes('(')); kinds.push(`${c.kind} ${id(c.name)} ${quote(c.raw ?? c.name)}`, ...fields.map(t => `  field ${quote(t)}`), ...rest.map(t => `  method ${quote(t)}`)); }
  if (new Set(links).size < links.length) notes.push({ line: h.first.n, msg: 'a relation that is there two times is there once in the result.' });
  return [...kinds, '', ...new Set(links)];
}

// ---------------------------------------------------------------- er
const MANY: Record<string, string> = { '||': '1', '|o': '0..1', 'o|': '0..1', '}|': '1..*', '|{': '1..*', '}o': '0..*', 'o{': '0..*' };
export const TYPES = 'the types of the columns are not in the result. The type db-schema shows them: saydraw help db-schema.', UNIQUE = 'which columns are unique is not in the result. The type db-schema shows it: saydraw help db-schema.';
/** A column without a type has the type "-" here. */
export function er(h: Head, notes: Note[]): string[] {
  const all = new Map<string, { raw: string; fields: string[] }>(), links: string[] = [], id = naming(), lose = (line: number, msg: string) => { if (!notes.some(q => q.msg === msg)) notes.push({ line, msg }); }; let open = '';
  const get = (raw: string) => { const m = raw.trim().match(/^"?([^"[]+?)"?\s*(?:\["?(.*?)"?\])?$/)!, x = all.get(m[1]); if (!x) all.set(m[1], { raw: m[2] ?? m[1], fields: [] }); else if (m[2]) x.raw = m[2]; return m[1]; };
  for (const { n, s } of h.lines) { let m: RegExpMatchArray | null;
    if (open) { if (s === '}') { open = ''; continue; } m = s.match(/^(\S+)\s+(\S+)\s*([PFU]K(?:\s*,\s*[PFU]K)*)?\s*(".*")?/); if (!m) throw new Stop(n, `saydraw cannot read this line: ${s}`); if (m[1] !== '-') lose(n, TYPES); if (m[3]?.includes('UK')) lose(n, UNIQUE); if (m[4]) lose(n, 'the comments of the columns are not in the result.'); all.get(open)!.fields.push(`  field ${quote(m[2])}${m[3]?.includes('PK') ? ' key' : ''}${m[3]?.includes('FK') ? ' ref' : ''}`); continue; }
    if (/^(direction|classDef|class|style)\b/.test(s) && !/--|\.\.|\{/.test(s)) { if (!/^direction/.test(s)) lose(n, COLOURS); continue; }
    if (m = s.match(/^(.+?)\s*(\|\||\|o|\}\||\}o)(--|\.\.)(\|\||o\||\|\{|o\{)\s*(.+?)\s*(?::\s*(.*))?$/)) { const a = get(m[1]), b = get(m[5]), t = one(m[6] ?? ''); if (m[3] === '..') lose(n, 'which relations have a dashed line (non-identifying) is not in the result.'); links.push(`${id(a)} -> ${id(b)}${t ? ' ' + quote(t) : ''} from "${MANY[m[2]]}" to "${MANY[m[4]]}"`); continue; }
    if (m = s.match(/^(.+?)\s*\{\s*(\})?$/)) { const name = get(m[1]); if (!m[2]) open = name; continue; }
    if (/^\S+$/.test(s)) { get(s); continue; } throw new Stop(n, `saydraw cannot read this line: ${s}`); }
  return [...[...all].flatMap(([name, x]) => [`entity ${id(name)} ${quote(x.raw)}`, ...x.fields]), '', ...links];
}

// ---------------------------------------------------------------- mindmap, pie, gantt, quadrant and git
/** The text of a mindmap item is in the sign of its shape. */
const inShape = (s: string) => s.match(/^[^\s([{)"]*\s*(?:\(\((.*)\)\)|\)\)(.*)\(\(|\)(.*)\(|\{\{(.*)\}\}|\[(.*)\]|\((.*)\))$/s)?.slice(1).find(t => t !== undefined) ?? s;
export function mindmap(h: Head, notes: Note[]): string[] {
  const out: string[] = [], pads: number[] = [], many = h.lines.filter(l => !/^(:::|::icon)/.test(l.s)); if (!many.length) return [];
  for (const { n, s, pad = 0 } of h.lines) { if (/^(:::|::icon)/.test(s)) { if (!notes.length) notes.push({ line: n, msg: 'icons and classes are not in the result.' }); continue; }
    while (pads.length > 1 && pad <= pads.at(-1)!) pads.pop(); const text = quote(one(inShape(s)) || s); if (!pads.length) { out.push(`centre ${text}`, ''); pads.push(pad); continue; } out.push(`${'  '.repeat(pads.length - 1)}branch ${text}`); pads.push(pad); }
  return out;
}

function pie(h: Head, notes: Note[]): string[] {
  const rows = h.lines.filter(l => !/^showData$/i.test(l.s)).map(({ n, s }) => { const m = s.match(/^("[^"]*"|'[^']*')\s*:\s*([\d.]+)$/); if (!m) throw new Stop(n, `saydraw cannot read this line: ${s}`); return { name: one(m[1].replace(/^'|'$/g, '"')), v: +m[2] }; });
  notes.push({ line: h.first.n, msg: 'the pie is a bar chart in the result, because lengths are easier to compare than angles. Write in "unit" what the numbers are.' });
  return ['unit "value"', '', ...rows.sort((a, b) => b.v - a.v).map(r => `bar ${quote(r.name)} ${r.v}`)];
}

function quadrant(h: Head, notes: Note[]): string[] {
  const axis: Record<string, string> = { x: 'x "Low" "High"', y: 'y "Low" "High"' }, out: string[] = [];
  for (const { n, s } of h.lines) { let m: RegExpMatchArray | null;
    if (m = s.match(/^([xy])-axis\s+(.+?)(?:\s*-->\s*(.+))?$/i)) { const [a, b] = [one(m[2]), one(m[3] ?? '')]; axis[m[1].toLowerCase()] = `${m[1].toLowerCase()} ${b ? `${quote(a)} ${quote(b)}` : `"Low" "High" ${quote(a)}`}`; continue; }
    if (/^quadrant-[1-4]\b/i.test(s)) { if (!notes.some(q => /corners/.test(q.msg))) notes.push({ line: n, msg: 'the names of the four corners are not in the result.' }); continue; } if (/^classDef\b/.test(s)) continue;
    if (m = s.match(/^(.+?)(?::::\w+)?\s*:\s*\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]\s*(.*)$/)) { if ((m[4] || s.includes(':::')) && !notes.some(q => /sizes/.test(q.msg))) notes.push({ line: n, msg: 'the colours and the sizes of the points are not in the result.' }); out.push(`item ${quote(one(m[1]))} x ${+m[2]} y ${+m[3]}`); continue; }
    throw new Stop(n, `saydraw cannot read this line: ${s}`); }
  return [axis.x, axis.y, '', ...out];
}

const DAY = 86400000, day = (t: number) => new Date(t).toISOString().slice(0, 10);
function gantt(h: Head, notes: Note[]): string[] {
  const out: string[] = [], marks: string[] = [], ends = new Map<string, number>(), starts = new Map<string, number>(); let form = 'YYYY-MM-DD', last: number | undefined, whole = 0, phase = false;
  const date = (s: string): number | undefined => { const keys = form.match(/YYYY|MM|DD/g) ?? [], m = s.match(new RegExp(`^${form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('YYYY', '(\\d{4})').replace(/MM|DD/g, '(\\d{1,2})')}$`)); if (!m || keys.length !== 3) return undefined; const v = (k: string) => +m[keys.indexOf(k) + 1]; return Date.UTC(v('YYYY'), v('MM') - 1, v('DD')); };
  for (const { n, s } of h.lines) { let m: RegExpMatchArray | null;
    if (m = s.match(/^dateFormat\s+(\S+)/i)) { form = m[1]; if (!/^(?=.*YYYY)(?=.*MM)(?=.*DD)[^Hhms]*$/.test(form)) throw new Stop(n, `saydraw reads only days in a gantt, such as YYYY-MM-DD, and not "${form}".`); continue; } if (/^inclusiveEndDates/i.test(s)) { whole = DAY; continue; }
    if (/^(excludes|includes)\b/i.test(s)) { notes.push({ line: n, msg: 'saydraw does not know the free days, so a task with a length can end too early. Examine its dates.' }); continue; } if (/^(axisFormat|tickInterval|todayMarker|weekday|weekend|topAxis|click)\b/i.test(s)) { if (/^click/i.test(s) && !notes.some(q => /^links/.test(q.msg))) notes.push({ line: n, msg: 'links are not in the result.' }); continue; }
    if (m = s.match(/^section\s+(.+)$/i)) { out.push(...(out.length ? [''] : []), `phase ${quote(one(m[1]))}`); phase = true; continue; }
    if (!(m = s.match(/^(.+?)\s*:\s*(.+)$/))) throw new Stop(n, `saydraw cannot read this line: ${s}`);
    let f = m[2].split(',').map(t => t.trim()); const tags = f.filter(t => /^(done|active|crit|milestone|vert)$/.test(t)); f = f.filter(t => !tags.includes(t)); const isTime = (t: string) => date(t) !== undefined || /^(after|until)\s/.test(t) || /^[\d.]+\s*(ms|[smhdwMy])$/.test(t), name = f.length === 3 || f.length === 2 && !isTime(f[0]) ? f.shift()! : '', at = f.length > 1 ? f[0] : '', end = f.at(-1) ?? '';
    const after = at.match(/^after\s+(.+)$/)?.[1].split(/\s+/).map(q => ends.get(q)), from = after ? (after.includes(undefined) ? undefined : Math.max(...after as number[])) : at ? date(at) : last; if (from === undefined) throw new Stop(n, `saydraw cannot find the first day of "${m[1]}". Write a date.`);
    const size = end.match(/^([\d.]+)\s*([hdwMy])$/), until = end.match(/^until\s+(\S+)$/)?.[1], to = size ? from + +size[1] * { h: DAY / 24, d: DAY, w: 7 * DAY, M: 30 * DAY, y: 365 * DAY }[size[2]]! : until ? starts.get(until) : date(end) === undefined ? undefined : date(end)! + whole; if (to === undefined) throw new Stop(n, `saydraw cannot find the last day of "${m[1]}". Write a date.`);
    last = to; if (name) { ends.set(name, to); starts.set(name, from); } if (tags.includes('milestone') || tags.includes('vert')) { marks.push(`marker ${quote(one(m[1]))} ${day(from + (to - from) / 2)}`); continue; }
    if (!phase) { out.push('phase "Tasks"'); phase = true; } out.push(`  task ${quote(one(m[1]))} ${day(from)} to ${day(Math.max(from, to - 1))}`); if (tags.length && !notes.some(q => /ready/.test(q.msg))) notes.push({ line: n, msg: 'which tasks are ready, active or critical is not in the result.' }); }
  return [...out, ...(marks.length ? ['', ...marks] : [])];
}

function git(h: Head, notes: Note[]): string[] {
  const id = naming(), out: string[] = [], tip = new Map<string, string>(); let on = 'main', k = 0; out.push('branch main "main"'); id('\u0001main');
  const b = (name: string) => id('\u0001' + name), clean = (s: string) => s.replace(/^"|"$/g, '');
  for (const { n, s } of h.lines) { let m: RegExpMatchArray | null; const v = (key: string) => s.match(new RegExp(`\\b${key}:\\s*"([^"]*)"`))?.[1], own = v('id'), key = () => own ? id(own) : `c${++k}`, more = () => (own || v('msg') ? ' ' + quote(v('msg') ?? own!) : ''), tag = v('tag') ? ` tag ${quote(v('tag')!)}` : '';
    const lose = (msg: string) => { if (!notes.some(q => q.msg === msg)) notes.push({ line: n, msg }); }; if (/\btype:\s*(REVERSE|HIGHLIGHT)/.test(s)) lose('the type of a commit (REVERSE or HIGHLIGHT) is not in the result.');
    // A copy of a commit is a commit with the same text.
    if (/^cherry-pick\b/.test(s)) { if (!own) throw new Stop(n, 'cherry-pick needs the id of a commit.'); const c = `c${++k}`; out.push(`commit ${c} ${quote(`Copy of ${own}`)} on ${b(on)}${tag}`); tip.set(on, c); lose('the line from a commit to its copy (cherry-pick) is not in the result.'); continue; }
    if (/^commit\b/.test(s)) { const c = key(); out.push(`commit ${c}${more()} on ${b(on)}${tag}`); tip.set(on, c); continue; }
    if (m = s.match(/^branch\s+("[^"]+"|\S+)/)) { const name = clean(m[1]), from = tip.get(on); if (from) tip.set(name, from); out.push(`branch ${b(name)} ${quote(name)}${from ? ` from ${from}` : ''}`); on = name; continue; }
    if (m = s.match(/^(?:checkout|switch)\s+("[^"]+"|\S+)/)) { on = clean(m[1]); if (on !== 'main' && !tip.has(on) && !out.some(l => l.startsWith(`branch ${b(on)} `))) throw new Stop(n, `there is no branch "${on}".`); continue; }
    if (m = s.match(/^merge\s+("[^"]+"|\S+)/)) { const from = tip.get(clean(m[1])); if (!from) throw new Stop(n, `there is no commit on the branch "${clean(m[1])}".`); const c = key(); out.push(`merge ${c}${more()} on ${b(on)} from ${from}${tag}`); tip.set(on, c); continue; }
    throw new Stop(n, `saydraw cannot read this line: ${s}`); }
  return out;
}


/** Writes the first lines of a text around its body. */
export function assemble(type: string, body: string[], given: { title: string; about: string; first: Line }, title: string, notes: Note[]): Imported {
  // A mindmap has branches on two sides, so it needs two. With one branch, a tree shows the same.
  if (type === 'mindmap' && body.filter(l => l.startsWith('branch ')).length === 1) { type = 'tree'; body = body.filter(Boolean).map(l => l.startsWith('centre ') ? l.replace('centre', 'node') : '  ' + l.replace('branch', 'node')); }
  const names = body.flatMap(l => /^\s*(?!(?:unit|x|y|columns|commit|merge|phase|alt|else|opt|loop|par|and|note|field|method) )[\w-]+(?: [\w-]+)? "((?:[^"\\]|\\.)*)"/.exec(l)?.[1] ?? []).map(t => t.trim()).filter(Boolean), some = names.length > 6 ? [...names.slice(0, 5), `${names.length - 5} more`] : names, about = given.about ? quote(given.about) : `"${some.length > 1 ? `${some.slice(0, -1).join(', ')} and ${some.at(-1)}.` : `${names[0] ?? title}.`}"`;
  if (!names.length) throw new Stop(given.first.n, 'the diagram is empty.');
  return { ok: true, text: `${type} ${quote(given.title || title)}\nabout ${about}\n\n${body.join('\n').trim()}\n`, notes: notes.sort((a, b) => a.line - b.line) };
}

/** Runs a reader. Each error has a line and a message. */
export function reading(read: () => Imported): Imported {
  try { return read(); } catch (e) { if (e instanceof Stop) return { ok: false, errors: [{ line: e.line, msg: e.message }] }; throw e; }
}

/** Changes a Mermaid diagram into a Saydraw text. `title` is for a diagram that has no title. */
export function fromMermaid(source: string, title = 'Diagram'): Imported {
  return reading(() => {
    const notes: Note[] = [], h = read(source); let type = { flowchart: 'graph', sequenceDiagram: 'sequence', stateDiagram: '', classDiagram: 'uml-class', erDiagram: 'er', mindmap: 'mindmap', pie: 'bar', gantt: 'gantt', quadrantChart: 'quadrant', gitGraph: 'git-graph' }[h.kind]!, body = { flowchart, sequenceDiagram: sequence, stateDiagram: state, classDiagram: classes, erDiagram: er, mindmap, pie, gantt, quadrantChart: quadrant, gitGraph: git }[h.kind]!(h, notes); if (!type) { type = body[0]; body = body.slice(1); }
    return assemble(type, body, h, title, notes);
  });
}
