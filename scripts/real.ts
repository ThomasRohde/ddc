// The real diagrams, and the results of Saydraw and Mermaid. `scripts/real.mjs` makes the file.
import fs from 'node:fs';
import path from 'node:path';
import type { Model } from '../src/index.ts';

export const MERMAID = '13.0.0';
/** What `mermaid.getRegisteredDiagramsMetadata()` gives, without its internal names and with one name for the forms of a type. `scripts/real.mjs` makes sure that no type is missing. */
export const MERMAID_TYPES = ['agentflow', 'architecture', 'block', 'c4', 'classDiagram', 'cynefin', 'er', 'eventmodeling', 'flowchart', 'gantt', 'gitGraph', 'ishikawa', 'journey', 'json', 'kanban', 'mindmap', 'packet', 'pie', 'quadrantChart', 'radar', 'railroad', 'requirement', 'sankey', 'sequence', 'stateDiagram', 'swimlane', 'timeline', 'treemap', 'treeView', 'usecase', 'venn', 'wardley', 'xychart', 'yaml', 'zenuml'];
/** `faults` are measured. `size` is the smallest text, in px, if the drawing is at most as wide as a README. */
export type Result = { drawn: true; faults: string[]; size: number } | { drawn: false; error: string };
export type Real = { name: string; version: string; license: string; /** 1: used to build the import. 2: Saydraw had never seen it. */ set: 1 | 2; kind: string; /** Set 2: drawn by Saydraw at the first try, before any correction. */ first?: boolean; /** The boxes and the arrows that Mermaid drew. */ parts?: [number, number]; mermaid: Result; saydraw: Result; /** Only if the license permits a copy. */ src?: string };
export const DIAGRAMS = path.join(import.meta.dirname, '../test/real/diagrams.json');
export const readReal = (): Real[] => JSON.parse(fs.readFileSync(DIAGRAMS, 'utf8'));

const BLOCKS = ['group', 'alt', 'else', 'opt', 'loop', 'par', 'and', 'note'];
/** The number of boxes and arrows in a model, to compare with `parts`. */
export function partsOf(m: Model): [number, number] {
  // In the type `state`, a start and an end are marks of a state. Mermaid draws them as boxes with arrows.
  const marks = m.type === 'state' ? (['initial', 'final'] as const).map(k => m.items.filter(x => x.flags.has(k)).length).filter(Boolean) : [];
  return [m.items.filter(x => !BLOCKS.includes(x.kind) && (!x.parent || x.parent.kind === 'group')).length + marks.length, m.links.length + marks.reduce((a, b) => a + b, 0)];
}
