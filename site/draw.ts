import { compile, type Problem } from '../src/index.ts';

export type Drawing = { svg: string; error?: undefined; warning?: Problem } | { svg?: undefined; error: Problem };

/** Draws a text for the page. The page loads the fonts itself and gives the drawing its size. */
export function draw(text: string, style: string, slug: string): Drawing {
  const r = compile(text, { style, slug, webFonts: false, legend: false });
  if (!r.ok) return { error: r.errors[0] };
  return { svg: r.svg.replace(/^(<svg [^>]*?) width="[\d.]+" height="[\d.]+"/, '$1'), warning: r.warnings[0] };
}
