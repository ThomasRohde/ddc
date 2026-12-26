// The part of the extension that does not need VS Code, so that the tests can use it.
import { isOurs } from '../../src/markdown.ts';
import { compile, type Options, type Problem } from '../../src/index.ts';

type Style = Options['style'];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Like `compile`, but a wrong style is an error of the diagram too, not a stop. */
export function draw(text: string, style: Style, slug?: string): { svg?: string; errors: Problem[]; warnings: Problem[] } {
  try { const r = compile(text, { style, slug }); return { svg: r.ok ? r.svg : undefined, errors: r.errors, warnings: r.warnings }; }
  catch (e) { return { errors: [{ line: 1, msg: (e as Error).message }], warnings: [] }; }
}

const list = (errors: Problem[]) => `<ul class="saydraw-errors">${errors.map(e => `<li><b>Line ${e.line}:</b> ${esc(e.msg)}</li>`).join('')}</ul>`;
/** The page next to the text. After an error it keeps the last correct drawing, so that the page does not jump while a person types. */
export const page = (svg: string | undefined, errors: Problem[]) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com">
<style>body { margin: 0; padding: 16px; } svg { display: block; max-width: 100%; height: auto; margin: 0 auto; } .old svg { opacity: .35; }
.saydraw-errors { margin: 0 0 16px; padding: 12px 12px 12px 28px; color: var(--vscode-editor-foreground); background: var(--vscode-inputValidation-errorBackground); border: 1px solid var(--vscode-inputValidation-errorBorder); }</style></head>
<body>${errors.length ? list(errors) : ''}<div${errors.length ? ' class="old"' : ''}>${svg ?? ''}</div></body></html>`;

/** Draws the ```saydraw blocks in the Markdown preview. */
export function markdown(md: any, style: () => Style): any {
  const usual = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens: any[], i: number, options: unknown, env: unknown, self: any) => {
    const token = tokens[i]; if (!isOurs(token.info)) return usual ? usual(tokens, i, options, env, self) : self.renderToken(tokens, i, options);
    // Two drawings on one page must have different ids.
    const { svg, errors } = draw(token.content, style(), `saydraw-${token.map?.[0] ?? i}`);
    return svg ? `<div class="saydraw" style="overflow-x:auto">${svg}</div>\n` : `<div class="saydraw">${list(errors)}<pre><code>${esc(token.content)}</code></pre></div>\n`;
  };
  return md;
}
