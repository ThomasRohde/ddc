// Reads a Graphviz diagram (DOT) and writes the same diagram in the language of saydraw, as the type `graph`.
import { assemble, one, reading, Stop, writeGraph, type FEdge, type FGroup, type FNode, type Imported, type Note, type Shape } from './mermaid.ts';

type Token = { t: 'id' | 'text' | 'html' | 'sign'; v: string; n: number };
type Attrs = Record<string, string>;
/** An end of an arrow: a node, or all nodes of a block in brackets. */
type End = string[];

const SHAPE: Record<string, Shape> = { cylinder: 'store', diamond: 'decision', Mdiamond: 'decision', ellipse: 'terminal', oval: 'terminal', circle: 'terminal', doublecircle: 'terminal', point: 'terminal', Mcircle: 'terminal' };
/** The name of a node is a word, a number or a text in quotes. */
const WORD = /-?(?:\.\d+|\d+(?:\.\d*)?)(?![\p{L}_])|[\p{L}_][\p{L}\p{N}_]*/yu;

function tokens(source: string): Token[] {
  const out: Token[] = []; let i = 0, n = 1;
  const move = (to: number) => { n += source.slice(i, to).split('\n').length - 1; i = to; }, find = (end: string, from: number, what: string): number => { const k = source.indexOf(end, from); if (k < 0) throw new Stop(n, `${what} has no end.`); return k; };
  while (i < source.length) { const c = source[i];
    if (/\s/.test(c)) { move(i + 1); continue; }
    if (source.startsWith('//', i) || c === '#' && (i === 0 || /\n[ \t]*$/.test(source.slice(0, i)))) { const k = source.indexOf('\n', i); move(k < 0 ? source.length : k); continue; }
    if (source.startsWith('/*', i)) { move(find('*/', i + 2, 'a comment') + 2); continue; }
    if (c === '"') { let k = i + 1; while (k < source.length && source[k] !== '"') k += source[k] === '\\' ? 2 : 1; if (k >= source.length) throw new Stop(n, 'a text in quotes has no end.');
      const v = source.slice(i + 1, k).replace(/\\\r?\n/g, '').replace(/\\"/g, '"'), last = out.at(-1), before = out.at(-2); if (last?.v === '+' && last.t === 'sign' && before?.t === 'text') { out.pop(); before.v += v; } else out.push({ t: 'text', v, n }); move(k + 1); continue; }
    if (c === '<') { let deep = 0, k = i; for (; k < source.length; k++) { if (source[k] === '<') deep++; else if (source[k] === '>' && !--deep) break; } if (k >= source.length) throw new Stop(n, 'a text in < > has no end.'); out.push({ t: 'html', v: source.slice(i + 1, k), n }); move(k + 1); continue; }
    const arrow = source.slice(i, i + 2); if (arrow === '->' || arrow === '--') { out.push({ t: 'sign', v: arrow, n }); move(i + 2); continue; }
    WORD.lastIndex = i; const w = WORD.exec(source); if (w) { out.push({ t: 'id', v: w[0], n }); move(i + w[0].length); continue; }
    if ('{}[]=;,:+'.includes(c)) { out.push({ t: 'sign', v: c, n }); move(i + 1); continue; }
    if (out.length && !out.reduce((k, x) => k + (x.t !== 'sign' ? 0 : x.v === '{' ? 1 : x.v === '}' ? -1 : 0), 0) && out.at(-1)!.v === '}') break;   // the graph is complete
    throw new Stop(n, `saydraw cannot read this line from "${source.slice(i, i + 24).split('\n')[0]}".`);
  }
  return out;
}

/** The fields of a record, such as `{ <a> one | two }`. */
const fields = (s: string) => s.replace(/\\([{}|<> ])/g, (_, c: string) => `\u0001${c.charCodeAt(0)};`).split(/[{}|]/).map(t => t.replace(/<[^<>]*>/g, '').replace(/\u0001(\d+);/g, (_, c) => String.fromCharCode(+c)).trim()).filter(Boolean).join('\n');
const html = (s: string) => s.replace(/<\/t[dr]>|<br\s*[^<>]*>/gi, '\n').replace(/<[^<>]*>/g, '');
/** `\N` is the name of the node. `\l` and `\r` end a line, as `\n` does. */
const label = (s: string, name: string) => s.replace(/\\([NGELTlrn\\])/g, (_, c: string) => c === 'N' ? name : 'lrn'.includes(c) ? '\n' : c === '\\' ? '\\' : '');

/** Changes a Graphviz diagram into a Saydraw text. `title` is for a diagram that has no title. */
export function fromGraphviz(source: string, title = 'Diagram'): Imported {
  return reading(() => {
    const list = tokens(source.replace(/^\uFEFF/, '')), notes: Note[] = [], nodes = new Map<string, FNode>(), look = new Map<string, Attrs>(), groups: FGroup[] = [], edges: FEdge[] = [], top: Attrs = {}; let at = 0, order = 0;
    const lost = new Map<string, number>(), line = () => (list[at] ?? list.at(-1))?.n ?? 1, is = (v: string) => list[at]?.t === 'sign' && list[at].v === v, take = (v: string) => is(v) && !!++at, need = (v: string) => { if (!take(v)) throw new Stop(line(), at < list.length ? `"${v}" must be before "${list[at].v}".` : `there is no "${v}" at the end.`); };
    const word = (v: string) => list[at]?.t === 'id' && list[at].v.toLowerCase() === v, name = (): string => { const t = list[at]; if (!t || t.t === 'sign') throw new Stop(line(), t ? `a name must be here, and not "${t.v}".` : 'the text ends too early.'); at++; return t.v; };
    if (word('strict')) at++; const directed = word('digraph'); if (!directed && !word('graph')) throw new Stop(line(), 'a Graphviz diagram starts with "digraph {" or "graph {".'); at++;
    if (!is('{')) name(); need('{');
    /** The settings in brackets. A label in < > is HTML. */
    const attrs = (): Attrs => { const out: Attrs = {}; while (take('[')) while (!take(']')) { const k = name(), t = take('=') ? list[at] : undefined; if (t) name(); out[k] = t ? t.t === 'html' ? html(t.v) : t.v : 'true'; if (t?.t === 'html') out[`${k} html`] = 'true'; if (!take(',')) take(';'); } return out; };
    type Scope = { group: FGroup | null; node: Attrs; edge: Attrs; own: Attrs; all: Set<string> };
    const node = (id: string, scope: Scope) => { if (!nodes.has(id)) { nodes.set(id, { name: id, shape: 'box', group: scope.group, order: order++ }); look.set(id, { ...scope.node }); } else if (scope.group && !nodes.get(id)!.group) nodes.get(id)!.group = scope.group; scope.all.add(id); return id; };
    const block = (up: Scope, id: string | null): End => { const own: Attrs = {}, group: FGroup | null = id !== null && /^cluster/.test(id) ? { name: id, raw: '', parent: up.group, order: order++ } : up.group; if (group !== up.group) groups.push(group!);
      const scope: Scope = { group, node: { ...up.node }, edge: { ...up.edge }, own, all: new Set() }; statements(scope); if (group !== up.group) group!.raw = label(own.label ?? '', '') || id!.replace(/^cluster_?/, '').replace(/_/g, ' ') || id!; for (const x of scope.all) up.all.add(x); return [...scope.all]; };
    const end = (scope: Scope): End => { if (word('subgraph')) { at++; const id = is('{') ? null : name(); need('{'); return block(scope, id); } if (take('{')) return block(scope, null); const id = node(name(), scope); while (take(':')) name(); return [id]; };
    function statements(scope: Scope): void {
      while (!take('}')) {
        if (at >= list.length) throw new Stop(line(), 'there is no "}" at the end.'); if (take(';') || take(',')) continue; const n = line(), next = list[at + 1];
        if (list[at].t === 'id' && next?.t === 'sign' && next.v === '[' && /^(graph|node|edge)$/i.test(list[at].v)) { const k = name().toLowerCase(), a = attrs(); Object.assign(k === 'node' ? scope.node : k === 'edge' ? scope.edge : scope.own, a); continue; }
        if (list[at].t !== 'sign' && next?.t === 'sign' && next.v === '=') { const k = name(); at++; const t = list[at]; name(); scope.own[k] = t.t === 'html' ? html(t.v) : t.v; continue; }
        const chain = [end(scope)]; while (is('->') || is('--')) { at++; chain.push(end(scope)); } const a = attrs();
        if (chain.length < 2) { if (Object.keys(a).length) for (const id of chain[0]) Object.assign(look.get(id)!, a); continue; }
        const e = { ...scope.edge, ...a }; if (/invis/.test(e.style ?? '')) { if (!lost.has('invisible arrows')) lost.set('invisible arrows', n); continue; }
        const head = e.arrowhead === 'none', tail = !!e.arrowtail && e.arrowtail !== 'none', dir = e.dir ?? (directed ? 'forward' : 'none'), both = dir === 'both' && !head, back = dir === 'back' || dir === 'both' && head && tail, bare = dir === 'none' || dir === 'forward' && head;
        const flags = [/dashed|dotted/.test(e.style ?? '') ? 'weak' : /bold/.test(e.style ?? '') || +(e.penwidth ?? 1) >= 2 ? 'strong' : '', both ? 'both' : bare ? 'line' : ''].filter(Boolean), text = one(label(e.label ?? e.xlabel ?? '', ''));
        chain.slice(1).forEach((to, i) => { for (const x of chain[i]) for (const y of to) { const p = e.ltail ?? x, q = e.lhead ?? y; edges.push({ from: back ? q : p, to: back ? p : q, label: text, flags, line: n }); } });
        if (e.color || e.fontcolor) { if (!lost.has('colours')) lost.set('colours', n); } if (e.URL || e.href) { if (!lost.has('links')) lost.set('links', n); } if (e.headlabel || e.taillabel) { if (!lost.has('the texts at the ends of an arrow')) lost.set('the texts at the ends of an arrow', n); }
      }
    }
    const root: Scope = { group: null, node: {}, edge: {}, own: top, all: new Set() }; statements(root);
    // A round shape says something only if the other nodes have a different one.
    const round = [...look.values()].every(a => SHAPE[a.shape ?? 'ellipse'] === 'terminal');
    for (const [id, a] of look) { const x = nodes.get(id)!; if (/invis/.test(a.style ?? '')) { nodes.delete(id); for (let i = edges.length - 1; i >= 0; i--) if (edges[i].from === id || edges[i].to === id) edges.splice(i, 1); if (!lost.has('invisible boxes')) lost.set('invisible boxes', 1); continue; }
      const text = a.label === undefined ? id : label(/record/i.test(a.shape ?? '') && !a['label html'] ? fields(a.label) : a.label, id); x.raw = text.trim() ? text : id; const s = a.shape ? SHAPE[a.shape] ?? 'box' : 'box'; x.shape = s === 'terminal' && round ? 'box' : s;
      if (a.color || a.fillcolor || a.fontcolor) { if (!lost.has('colours')) lost.set('colours', 1); } if (a.tooltip) { if (!lost.has('tooltips')) lost.set('tooltips', 1); } if (a.xlabel) { if (!lost.has('the texts beside a box (xlabel)')) lost.set('the texts beside a box (xlabel)', 1); } if (a.URL || a.href) { if (!lost.has('links')) lost.set('links', 1); } if (a.image) { if (!lost.has('pictures')) lost.set('pictures', 1); } }
    // An arrow to a cluster needs its name. A name that does not exist is not used.
    for (const e of edges) for (const k of ['from', 'to'] as const) if (!nodes.has(e[k]) && !groups.some(g => g.name === e[k])) throw new Stop(e.line, `there is no cluster "${e[k]}".`);
    const body = writeGraph(nodes, groups, edges, notes); for (const [what, n] of lost) notes.push({ line: n, msg: `${what} are not in the result.${what === 'colours' ? ' A style gives the colours: saydraw help styles.' : ''}` });
    return assemble('graph', body, { title: one(label(top.label ?? '', '')), about: '', first: { n: 1, s: '' } }, title, notes);
  });
}
