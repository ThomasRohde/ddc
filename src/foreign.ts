import { fromD2 } from './d2.ts';
import { fromGraphviz } from './graphviz.ts';
import { fromMermaid, type Imported } from './mermaid.ts';
import { fromPlantuml } from './plantuml.ts';

/** A language of a different program that saydraw can read. */
export type Foreign = {
  name: string; read: (source: string, title?: string) => Imported;
  /** The names of its files. */ files: string[];
  /** The words at the start of its blocks in Markdown. */ fences: string[];
  /** Finds a text of this language when there is no name of a file. No Saydraw text looks like this: a Saydraw text has a title in quotes after its type, and then a new line. */ starts?: RegExp;
};

export const FOREIGN: Foreign[] = [
  { name: 'Mermaid', read: fromMermaid, files: ['mmd', 'mermaid'], fences: ['mermaid'],
    starts: /^\s*(?:---\n[^]*?\n---\s*\n)?(?:\s*%%[^\n]*\n)*\s*(?:(?:flowchart|graph)(?:\s+(?:TD|TB|BT|RL|LR)\b|\s*(?:;|\n))|(?:sequenceDiagram|stateDiagram(?:-v2)?|classDiagram(?:-v2)?|erDiagram|quadrantChart|gitGraph|pie\s+(?:showData|title))\b|(?:mindmap|gantt|pie)[ \t]*\n)/ },
  { name: 'PlantUML', read: fromPlantuml, files: ['puml', 'plantuml', 'pu', 'iuml', 'wsd'], fences: ['plantuml', 'puml'], starts: /^(?:\s*'[^\n]*\n)*\s*@start\w+/ },
  { name: 'Graphviz', read: fromGraphviz, files: ['dot', 'gv'], fences: ['dot', 'graphviz', 'gv'], starts: /^(?:\s*(?:\/\/|#)[^\n]*\n|\s*\/\*[^]*?\*\/)*\s*(?:strict\s+)?(?:di)?graph\s*(?:"[^"]*"|[\w.]+)?\s*\{/i },
  // A D2 text can look like any text, so only the name of the file or of the block tells it.
  { name: 'D2', read: fromD2, files: ['d2'], fences: ['d2'] },
];

export const byFile = (file: string) => { const end = /\.([^./\\]+)$/.exec(file)?.[1].toLowerCase(); return FOREIGN.find(f => end !== undefined && f.files.includes(end)); };
export const byFence = (word: string) => FOREIGN.find(f => f.fences.includes(word.toLowerCase()));
export const byText = (text: string) => { const t = text.replace(/\r\n/g, '\n'); return FOREIGN.find(f => f.starts?.test(t)); };
