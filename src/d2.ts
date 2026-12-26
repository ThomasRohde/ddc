// Reads a D2 diagram and writes the same diagram in the language of saydraw: `sequence`, `uml-class`, `er` or `graph`.
import { assemble, naming, one, plain, quote, reading, sequence, Stop, TYPES, UNIQUE, writeGraph, type FEdge, type FGroup, type FNode, type Imported, type Line, type Note, type Shape } from './mermaid.ts';

type Item = { /** The name, as its author wrote it. */ name: string; path: string; label?: string; shape?: string; near?: boolean; group: Item | null; items: Item[]; /** The lines of a table or a class. */ rows: [string, string, string][]; line: number };
type Link = { from: Item; to: Item; label: string; flags: string[]; line: number; group: Item };
type Entry = { keys: string[]; ops: string[]; value?: string; block?: Entry[]; line: number };

const SETTINGS = new Set(['shape', 'style', 'label', 'icon', 'near', 'width', 'height', 'top', 'left', 'direction', 'tooltip', 'link', 'class', 'classes', 'vars', 'constraint', 'source-arrowhead', 'target-arrowhead', 'grid-rows', 'grid-columns', 'grid-gap', 'vertical-gap', 'horizontal-gap']);
const SHAPE: Record<string, Shape> = { cylinder: 'store', stored_data: 'store', queue: 'store', diamond: 'decision', oval: 'terminal', circle: 'terminal', person: 'input', 'c4-person': 'input', cloud: 'external' };

/** Reads the text as a tree of lines. */
function tree(source: string): Entry[] {
  let i = 0, n = 1; const step = () => { if (source[i] === '\n') n++; return source[i++]; }, more = () => i < source.length;
  /** A block text such as |md ... |, which can also start with || or |`. */
  const blockText = (): string => { const m = /\|+[^\w\s|]*/y; m.lastIndex = i; const start = m.exec(source)![0], end = [...start].reverse().join(''), first = n; for (let k = 0; k < start.length; k++) step(); const k = source.indexOf(end, i); if (k < 0) throw new Stop(first, `the text that starts with ${start} has no end.`);
    const text = source.slice(i, k), lang = /^(\w+)(?=\s)/.exec(text)?.[1]; while (i < k + end.length) step(); return text.slice(lang?.length ?? 0).split('\n').map(l => l.trim().replace(/^#+\s+|^[-*]\s+/, '').replace(/[*`]+/g, '').trim()).filter(Boolean).join('\n'); };
  const quoted = (): string => { const q = step(), first = n; let s = ''; while (more() && source[i] !== q) { if (source[i] === '\\' && q === '"') { step(); const c = step(); s += c === 'n' ? '\n' : c; } else s += step(); } if (!more()) throw new Stop(first, 'a text in quotes has no end.'); step(); return s; };
  const comment = () => { if (source.startsWith('"""', i)) { const first = n; for (let k = 0; k < 3; k++) step(); while (more() && !source.startsWith('"""', i)) step(); if (!more()) throw new Stop(first, 'a comment has no end.'); for (let k = 0; k < 3; k++) step(); } else while (more() && source[i] !== '\n') step(); };
  const space = () => { while (more() && /[ \t\r]/.test(source[i])) step(); };
  /** A value ends at the end of the line, at `;`, at a block or at a comment. */
  const value = (): string => { let s = ''; for (;;) { const c = source[i]; if (!more() || c === '\n' || c === ';' || c === '}' || c === ']' && !s.includes('[') || c === '{' && !s.endsWith('$') || c === '#' && /(^|\s)$/.test(s)) return s.trim(); if (c === '\\') { step(); if (source[i] === '\n') { step(); space(); } else { const k = step(); s += k === 'n' ? '\n' : k; } continue; } if (c === '{') { while (more() && source[i] !== '}') s += step(); } s += step(); } };
  const list = (inner: boolean, start: number): Entry[] => { const out: Entry[] = [];
    for (;;) { while (more() && /[\s;]/.test(source[i])) step(); if (!more()) { if (inner) throw new Stop(start, 'a block that starts with { has no end.'); return out; } if (source[i] === '}') { if (!inner) throw new Stop(n, 'there is no block to close.'); step(); return out; } if (source[i] === '#' || source.startsWith('"""', i)) { comment(); continue; }
      const e: Entry = { keys: [], ops: [], line: n }; let key = '';
      // The names and the arrows between them. A quoted name keeps its points, so they are \u0001 for a moment.
      for (;;) { const c = source[i]; if (!more() || /[\n;:{}]/.test(c) || c === '#' && /\s$/.test(key)) break; if ((c === '"' || c === "'") && !key.trim().replace(/.*\.$/, '')) { key += quoted().replace(/\./g, '\u0001'); continue; } if (c === '\\') { step(); if (source[i] === '\n') { step(); space(); } else key += step(); continue; }
        const arrow = /(<?)-{1,}(>?)/y; arrow.lastIndex = i; const a = arrow.exec(source); if (a && (a[1] || a[2] || a[0].length > 1)) { for (let k = 0; k < a[0].length; k++) step(); e.keys.push(key.trim()); e.ops.push(`${a[1]}-${a[2]}`); key = ''; space(); continue; } key += step(); }
      e.keys.push(key.trim()); space();
      if (source[i] === ':') { step(); space(); if (source[i] === '|') e.value = blockText(); else if (source[i] === '"' || source[i] === "'") e.value = quoted(); else if (source[i] === '[') { const first = i + 1; while (more() && source[i] !== ']') step(); e.value = e.keys[0] === 'constraint' ? source.slice(first, i).replace(/\s*;\s*/g, ', ') : ''; step(); } else if (source[i] !== '{') e.value = value(); space(); }
      if (source[i] === '{') { const first = n; step(); e.block = list(true, first); } space(); if (source[i] === '#') comment(); if (more() && !/[\n;}]/.test(source[i])) throw new Stop(n, `saydraw cannot read this line from "${source.slice(i, i + 24).split('\n')[0]}".`);
      if (e.keys.some(k => !k)) throw new Stop(e.line, e.ops.length ? 'an arrow must have a name at each end.' : 'a name must be before ":".'); out.push(e); } };
  return list(false, 1);
}

/** Changes a D2 diagram into a Saydraw text. `title` is for a diagram that has no title. */
export function fromD2(source: string, title = 'Diagram'): Imported {
  return reading(() => {
    const notes: Note[] = [], lost = new Map<string, number>(), lose = (what: string, n: number) => { if (!lost.has(what)) lost.set(what, n); }, links: Link[] = [], vars = new Map<string, string>(); let name = '';
    const root: Item = { name: '', path: '', group: null, items: [], rows: [], line: 1 }, classes = new Map<string, string>();
    const fill = (s: string, n: number) => s.replace(/\$\{([^{}]+)\}/g, (_, k: string) => { const v = vars.get(k.trim()); if (v === undefined) throw new Stop(n, `the variable "${k.trim()}" has no value.`); return v; }), split = (key: string) => key.split('.').map(k => k.trim().replace(/\u0001/g, '.')).filter(Boolean);
    const child = (at: Item, key: string, n: number): Item => { if (key === '_') return at.group ?? at; const path = `${at.path}\u0002${key.toLowerCase()}`; let x = at.items.find(q => q.path === path); if (!x) at.items.push(x = { name: key, path, group: at, items: [], rows: [], line: n }); return x; }, find = (at: Item, path: string[], n: number) => path.reduce((x, k) => child(x, k, n), at);
    const readVars = (list: Entry[], before: string) => { for (const e of list) { const k = before + split(e.keys[0]).join('.'); if (e.block) readVars(e.block, k + '.'); if (e.value !== undefined) vars.set(k, e.value); } };
    const setting = (x: Item, path: string[], e: Entry) => { const k = path[0], v = fill(e.value ?? '', e.line); if (k === 'shape') x.shape = v.replace(/-/g, '_'); else if (k === 'label') { if (v) x.label = v; const at = e.block?.find(q => q.keys[0] === 'near'); if (at) lose('the place of a text', e.line); } else if (k === 'style') lose('colours and lines', e.line); else if (k === 'class') { const s = classes.get(v); if (s && !x.shape) x.shape = s; } else if (k === 'icon') lose('icons', e.line); else if (k === 'link' || k === 'tooltip') lose('links and tooltips', e.line); else if (k === 'near' && /^(top|bottom|center)/.test(v)) x.near = true; };
    /** In a table or a class, each line is a row and not a box. */
    const table = (x: Item) => x.shape === 'sql_table' || x.shape === 'class';
    const walk = (list: Entry[], at: Item) => { const own = list.find(e => !e.ops.length && e.keys[0].toLowerCase() === 'shape'); if (own) at.shape = fill(own.value ?? '', own.line);
      for (const e of list) { const n = e.line, key = e.keys[0], first = split(key), low = first[0]?.toLowerCase() ?? '';
        if (/^\.{3}/.test(key) || /^@/.test(e.value ?? '')) throw new Stop(n, 'the text imports a different file. Put the text of that file here.'); if (/\*/.test(key.replace(/\u0001/g, '')) && !table(at)) { lose('settings for more than one item (*)', n); continue; }
        if (/^(layers|scenarios|steps)$/.test(low) && at === root) { lose('other pages (layers, scenarios and steps)', n); continue; }
        if (/^[!&]/.test(key)) { lose('filters', n); continue; } if (/^\(.*\)\[\d+\]/.test(key)) { lose('colours and lines', n); continue; }
        if (e.ops.length) { const list = e.keys.map(k => { const path = split(k); let x = at; for (const [i, key] of path.entries()) { if (x !== root && table(x) && i) break; x = child(x, key, n); } return x; }), style = e.block?.flatMap(q => q.keys[0] === 'style' ? (q.block ?? []).map(r => [r.keys[0], r.value]) : q.keys[0].startsWith('style.') ? [[q.keys[0].slice(6), q.value]] : []) ?? [], v = (k: string) => style.find(q => q[0] === k)?.[1], flag = +(v('stroke-dash') ?? 0) > 0 ? ['weak'] : +(v('stroke-width') ?? 0) > 2 ? ['strong'] : [];
          const label = fill(e.value ?? e.block?.find(q => q.keys[0] === 'label')?.value ?? '', n); if (style.length) lose('colours and lines', n); if (e.block?.some(q => /arrowhead/.test(q.keys[0]))) lose('the shapes and the texts at the ends of an arrow', n);
          list.slice(1).forEach((to, i) => { const op = e.ops[i], back = op === '<-', [a, b] = back ? [to, list[i]] : [list[i], to]; links.push({ from: a, to: b, label, flags: [...flag, ...(op === '<->' ? ['both'] : op === '-' ? ['line'] : [])], line: n, group: at }); }); continue; }
        if (low === 'vars') { readVars(e.block ?? [], ''); continue; } if (low === 'classes') { for (const c of e.block ?? []) { const s = c.block?.find(q => q.keys[0] === 'shape')?.value; if (s) classes.set(c.keys[0], s); } continue; }
        if (at !== root && table(at) && !(SETTINGS.has(low) && low !== 'label' && low !== 'link' && low !== 'class' && low !== 'icon' && low !== 'width' && low !== 'height')) { at.rows.push([key.replace(/\u0001/g, '.'), fill(e.value ?? '', n), e.block?.find(q => q.keys[0] === 'constraint')?.value ?? '']); continue; }
        const cut = first.findIndex(k => SETTINGS.has(k.toLowerCase())), x = find(at, cut < 0 ? first : first.slice(0, cut), n); if (cut >= 0) { setting(x, first.slice(cut).map(k => k.toLowerCase()), e); if (x === root && first[cut] === 'title') name = e.value ?? ''; continue; }
        if (e.value === 'null') { x.group!.items.splice(x.group!.items.indexOf(x), 1); for (let k = links.length - 1; k >= 0; k--) if (links[k].from === x || links[k].to === x) links.splice(k, 1); continue; }
        if (e.value) x.label = fill(e.value, n); if (e.block) walk(e.block, x); } };
    walk(tree(source.replace(/^\uFEFF/, '')), root);
    const all: Item[] = [], collect = (x: Item) => { for (const q of x.items) { all.push(q); collect(q); } }; collect(root);
    // A text with a fixed place, or an item with the name "title", is the title of the diagram.
    const used = new Set(links.flatMap(l => [l.from, l.to])); for (const x of [...all]) if (x.group === root && !x.items.length && !used.has(x) && (x.near || /^title$/i.test(x.name)) && !name) { name = plain(x.label ?? x.name)[0]; root.items.splice(root.items.indexOf(x), 1); all.splice(all.indexOf(x), 1); }
    const head = { title: one(name), about: '', first: { n: 1, s: '' } as Line }, told = () => { for (const [what, n] of lost) notes.push({ line: n, msg: `${what} are not in the result.${/^colours/.test(what) ? ' A style gives the look: saydraw help styles.' : ''}` }); }, id = naming(), text = (x: Item) => x.label ?? x.name;
    if (!all.length) throw new Stop(1, 'the diagram is empty.');

    if (root.shape === 'sequence_diagram' && all.every(x => x.group === root || used.has(x) || !x.items.length)) {
      // In a sequence, an item in an actor is a part of the line of that actor. A block with only messages is a group.
      const actor = (x: Item): Item => x.group === root ? x : actor(x.group!), groups = root.items.filter(x => links.some(l => l.group === x) && ![...used].some(u => actor(u) === x && u !== x && u.items.length)), kinds = new Map<string, string>(), lines: Line[] = [];
      const real = (x: Item): Item => { const top = actor(x); return groups.includes(top) && x !== top ? root.items.find(q => q.name.toLowerCase() === x.name.toLowerCase() && !groups.includes(q)) ?? x : top; }, people = [...new Set([...root.items.filter(x => !groups.includes(x)), ...links.flatMap(l => [real(l.from), real(l.to)])])]; if (groups.length) lose('the frames around messages', groups[0].line);
      for (const x of people) { const s = SHAPE[x.shape ?? '']; if (s === 'store' || s === 'external') kinds.set(id(x.path), s); lines.push({ n: x.line, s: `${s === 'input' ? 'actor' : 'participant'} ${id(x.path)} as ${plain(text(x)).join('<br>') || x.name}` }); }
      for (const l of links) lines.push({ n: l.line, s: `${id(real(l.from).path)} ${l.flags.includes('weak') ? '-->>' : '->>'} ${id(real(l.to).path)}: ${plain(l.label).join('<br>')}` });
      // A text in an item without an arrow is a note.
      for (const x of all) if (x.group !== root && !used.has(x) && !groups.includes(x.group!) && !x.items.length) lose('notes and marks on a line', x.line);
      const body = sequence({ title: '', about: '', kind: '', first: lines[0], lines }, notes, kinds); told(); return assemble('sequence', body, head, title, notes);
    }
    const tables = all.filter(table), kind = tables.length && all.every(x => table(x) || x.items.some(q => tables.includes(q))) ? tables.every(x => x.shape === 'class') ? 'uml-class' : tables.every(x => x.shape === 'sql_table') ? 'er' : null : null;
    if (kind && links.every(l => table(l.from) && table(l.to))) { const out: string[] = [], rows = new Set<string>(); if (all.length > tables.length) lose('the frames around tables', all.find(x => !table(x))!.line);
      if (kind === 'er') for (const [msg, has] of [[TYPES, (r: string[]) => !!r[1]], [UNIQUE, (r: string[]) => /unique/.test(r[2])]] as const) { const at = tables.find(x => x.rows.some(has)); if (at) notes.push({ line: at.line, msg }); }
      for (const x of tables) { out.push(`${kind === 'er' ? 'entity' : 'class'} ${id(x.path)} ${quote(one(text(x)))}`); for (const [k, v, c] of kind === 'er' ? x.rows : [...x.rows].sort((a, b) => +a[0].includes('(') - +b[0].includes('('))) out.push(kind === 'er' ? `  field ${quote(k)}${/primary/.test(c) ? ' key' : ''}${/foreign/.test(c) ? ' ref' : ''}` : `  ${k.includes('(') ? 'method' : 'field'} ${quote(v ? `${k}: ${v}` : k)}`); }
      for (const l of links) rows.add(kind === 'er' ? `${id(l.from.path)} -> ${id(l.to.path)}${one(l.label) ? ' ' + quote(one(l.label)) : ''}` : `${id(l.from.path)} -> ${id(l.to.path)} knows${one(l.label) ? ' ' + quote(one(l.label)) : ''}`); told(); return assemble(kind, [...out, '', ...rows], head, title, notes); }

    const nodes = new Map<string, FNode>(), groups: FGroup[] = [], made = new Map<Item, FGroup>(), edges: FEdge[] = []; let k = 0;
    const put = (x: Item) => { const up = made.get(x.group!) ?? null; if (x.items.length) { const g: FGroup = { name: x.path, raw: text(x), parent: up, order: k++ }; groups.push(g); made.set(x, g); x.items.forEach(put); } else nodes.set(x.path, { name: x.path, raw: [text(x), ...x.rows.map(([k, v, c]) => (v ? `${k}: ${v}` : k) + (c ? ` (${/primary/.test(c) ? 'PK' : /foreign/.test(c) ? 'FK' : c.replace(/_/g, ' ')})` : ''))].join('\n'), shape: SHAPE[x.shape ?? ''] ?? 'box', group: up, order: k++ }); }; root.items.forEach(put);
    for (const l of links) edges.push({ from: l.from.path, to: l.to.path, label: one(l.label), flags: l.flags, line: l.line });
    const body = writeGraph(nodes, groups, edges, notes); told(); return assemble('graph', body, head, title, notes);
  });
}
