// The first step for a person who has never seen the language: a small example, a key for its lines, and a drawing for arrows alone.
import { naming, quote } from '../src/mermaid.ts';

/** The text in the editor when the page opens. */
export const START = `graph "A birthday cake"
about "How a customer gets a cake."

box customer "Customer"
box shop "Cake shop"
box baker "Baker" focal
box driver "Driver"

customer -> shop "orders a cake"
shop -> baker "asks for the cake"
baker -> driver "gives the cake"
driver -> customer "brings the cake"
`;

export type Key = { line: string; says: string }[];
/** Explains one item, one arrow and `focal`, with lines of the example. A type without arrows between items has only what it uses. */
export function keyOf(example: string, box = 'An item'): Key {
  const lines = example.split('\n').map(l => l.trim()), key: Key = [];
  const items = lines.flatMap(l => { const m = l.match(/^([a-z][\w-]*) ([A-Za-z]\w*) ("(?:[^"\\]|\\.)*")/); return m ? [{ id: m[2], line: `${m[1]} ${m[2]} ${m[3]}` }] : []; });
  const arrow = lines.flatMap(l => { const m = l.match(/^(\w+) -> (\w+)(?: "(?:[^"\\]|\\.)*")?/); return m && [m[1], m[2]].every(id => items.some(i => i.id === id)) ? [{ to: m[2], line: m[0] }] : []; })[0];
  if (arrow) key.push({ line: items.find(i => i.id === arrow.to)!.line, says: `${box}. Its short name is ${arrow.to}.` }, { line: arrow.line, says: 'An arrow, from one short name to another.' });
  if (lines.some(l => / focal\b/.test(l.replace(/"(?:[^"\\]|\\.)*"/g, '""')))) key.push({ line: 'focal', says: 'At the end of a line: the most important part.' });
  return key;
}

/** Makes a full text from arrows alone, such as `Customer -> Web shop: order`. The page tells the reader that it did this. */
export function fromArrows(text: string): string | undefined {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean), id = naming(), names = new Map<string, string>(), arrows: string[] = [];
  const name = (s: string) => { const n = s.trim().replace(/^"(.*)"$/, '$1').trim(); if (!n || /["<>{}[\]]/.test(n)) return undefined; const i = id(n); names.set(i, n); return i; };
  for (const l of lines) {
    const m = l.match(/^(.+?)\s*-+>\s*("[^"]*"|[^":]+?)\s*(?::\s*(.+)|"([^"]*)")?$/), from = m && name(m[1]), to = m && name(m[2]); if (!m || !from || !to) return undefined;
    const label = (m[3] ?? m[4] ?? '').trim().replace(/^"(.*)"$/, '$1'); arrows.push(`${from} -> ${to}${label ? ` ${quote(label)}` : ''}`);
  }
  if (!arrows.length) return undefined;
  return ['graph "My diagram"', 'about "Write here what the diagram shows."', '', ...[...names].map(([i, n]) => `box ${i} ${quote(n)}`), '', ...arrows, ''].join('\n');
}

/** Ordinary sentences, and not a Saydraw text with an error: no line has the form of a statement, and the text has words and no signs of a language. */
export function isProse(text: string): boolean {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean); if (!lines.length) return false;
  if (lines.some(l => /^[a-z][\w-]*(?: [\w-]+)? "[^"]*"(?: [\w-]+)*$/.test(l) || /-+>|=>|[{}<>=|]/.test(l))) return false;
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
  return words.length >= 3 && (words.length >= 5 || /[.!?。]\s*$/.test(text)) || /[。！？]/.test(text);
}

/** An answer of an AI assistant often has ``` around the text. The lines become empty, so that the line numbers stay correct. */
export const noFence = (text: string) => /^\s*```/.test(text) ? text.replace(/^[ \t]*```.*$/gm, '') : text;

/** The request that a reader gives to an AI assistant. The page copies it and sends nothing. `rules` comes from the help of the command. */
export const requestOf = (story: string, rules: string) => `Write a Saydraw text for the description below. Saydraw is a program that draws a diagram from a short text. It does not understand ordinary sentences, so you must write the text in its language.

Use only facts from the description. Give a box to each part, and an arrow to each action. If the description names the most important part, put \`focal\` on it. Answer with the Saydraw text only, in one code block. I will paste it at https://thomasrohde.github.io/saydraw/ and give you the error if there is one.

# Description

${story.trim()}

# The language

${rules}
`;
