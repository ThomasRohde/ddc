import { byText } from '../src/foreign.ts';
import { check, compile, type Problem } from '../src/index.ts';

export type Drawing = { svg: string; error?: undefined; warning?: Problem; /** The Saydraw text and the name of the other language, if the reader wrote one, such as Mermaid. */ text?: string; from?: string } | { svg?: undefined; error: Problem };

/** Draws a text for the page. The page loads the fonts itself and gives the drawing its size. */
export function draw(text: string, style: string, slug: string): Drawing {
  const other = byText(text), from = other?.read(text); if (from && !from.ok) return { error: from.errors[0] };
  const r = compile(from?.text ?? text, { style, slug, webFonts: false, legend: false });
  if (!r.ok) return { error: from ? { line: 1, msg: r.errors[0].msg } : r.errors[0] };
  return { svg: r.svg.replace(/^(<svg [^>]*?) width="[\d.]+" height="[\d.]+"/, '$1'), warning: from ? undefined : r.warnings[0], text: from?.text, from: other?.name };
}

/** Makes the same file as the command, with the legend and the address of the fonts. */
export function file(source: string, style: string, kind: 'svg' | 'pptx'): { name: string; data: Blob } | undefined {
  const from = byText(source)?.read(source), text = from?.ok ? from.text : source;
  const r = compile(text, { style }), title = check(text).model?.title ?? '';
  if (!r.ok) return undefined;
  const name = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'diagram';
  return kind === 'svg' ? { name: `${name}.svg`, data: new Blob([r.svg], { type: 'image/svg+xml' }) }
    : { name: `${name}.pptx`, data: new Blob([r.pptx()], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }) };
}
