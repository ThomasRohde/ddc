import { check, compile, type Problem } from '../src/index.ts';

export type Drawing = { svg: string; error?: undefined; warning?: Problem } | { svg?: undefined; error: Problem };

/** Draws a text for the page. The page loads the fonts itself and gives the drawing its size. */
export function draw(text: string, style: string, slug: string): Drawing {
  const r = compile(text, { style, slug, webFonts: false, legend: false });
  if (!r.ok) return { error: r.errors[0] };
  return { svg: r.svg.replace(/^(<svg [^>]*?) width="[\d.]+" height="[\d.]+"/, '$1'), warning: r.warnings[0] };
}

/** Makes the same file as the command, with the legend and the address of the fonts. */
export function file(text: string, style: string, kind: 'svg' | 'pptx'): { name: string; data: Blob } | undefined {
  const r = compile(text, { style }), title = check(text).model?.title ?? '';
  if (!r.ok) return undefined;
  const name = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'diagram';
  return kind === 'svg' ? { name: `${name}.svg`, data: new Blob([r.svg], { type: 'image/svg+xml' }) }
    : { name: `${name}.pptx`, data: new Blob([r.pptx()], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }) };
}
