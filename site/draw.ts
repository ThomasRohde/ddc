import { check, compile, fromMermaid, type Problem } from '../src/index.ts';

export type Drawing = { svg: string; error?: undefined; warning?: Problem; /** The Saydraw text, if the reader wrote Mermaid. */ text?: string } | { svg?: undefined; error: Problem };

/** The first word of a Mermaid diagram. In Saydraw a title in quotes comes after the type, so `graph TD` is Mermaid. */
const MERMAID = /^\s*(?:---\n[^]*?\n---\s*\n)?(?:\s*%%[^\n]*\n)*\s*(?:(?:flowchart|graph)(?:\s+(?:TD|TB|BT|RL|LR)\b|\s*(?:;|\n))|(?:sequenceDiagram|stateDiagram(?:-v2)?|classDiagram(?:-v2)?|erDiagram|quadrantChart|gitGraph|pie\s+(?:showData|title))\b|(?:mindmap|gantt|pie)[ \t]*\n)/;

/** Draws a text for the page. The page loads the fonts itself and gives the drawing its size. */
export function draw(text: string, style: string, slug: string): Drawing {
  const from = MERMAID.test(text) ? fromMermaid(text) : undefined; if (from && !from.ok) return { error: from.errors[0] };
  const r = compile(from?.text ?? text, { style, slug, webFonts: false, legend: false });
  if (!r.ok) return { error: from ? { line: 1, msg: r.errors[0].msg } : r.errors[0] };
  return { svg: r.svg.replace(/^(<svg [^>]*?) width="[\d.]+" height="[\d.]+"/, '$1'), warning: from ? undefined : r.warnings[0], text: from?.text };
}

/** Makes the same file as the command, with the legend and the address of the fonts. */
export function file(source: string, style: string, kind: 'svg' | 'pptx'): { name: string; data: Blob } | undefined {
  const from = MERMAID.test(source) ? fromMermaid(source) : undefined, text = from?.ok ? from.text : source;
  const r = compile(text, { style }), title = check(text).model?.title ?? '';
  if (!r.ok) return undefined;
  const name = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'diagram';
  return kind === 'svg' ? { name: `${name}.svg`, data: new Blob([r.svg], { type: 'image/svg+xml' }) }
    : { name: `${name}.pptx`, data: new Blob([r.pptx()], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }) };
}
