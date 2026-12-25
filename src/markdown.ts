// Finds the diagrams in a Markdown file, and puts the drawings below them.
//
// The text of a diagram is in a block with the word `saydraw`, or `ddc`, the name of the program before version 1.3. A reader sees the text if it is in a fence, and does not see it if it is in a comment:
//
//   ```saydraw              <!-- saydraw
//   sequence "Login"        sequence "Login"
//   ...                     ...
//   ```                     -->
//
// The image is on the next line with text after the block. It is one line, so a person can move or change the text around it.

export type Block = { /** The line of the fence or the comment, from 1. */ line: number; /** The last line of the block. */ end: number; /** The text of the diagram. Its lines have the same numbers as in the Markdown file. */ source: string; /** The spaces before it, if it is in a list. */ indent: string; /** The image that is below the block now. */ image?: { line: number; file: string } };
export type Blocks = { blocks: Block[]; errors: { line: number; msg: string }[] };

/** True for the text after the sign of a fence, if the fence has a diagram. */
export const isOurs = (info: string) => /^\s*(?:saydraw|ddc)(?:\s|$)/.test(info);
const IMAGE = [/^ *!\[(?:\\.|[^\]\\])*\]\(<?([^()<>\s]+)>?\)\s*$/, /^ *<img\s[^>]*?src="([^"]+)"[^>]*>\s*$/i];
/** The diagrams of a Markdown file. */
export function findBlocks(text: string): Blocks {
  const lines = text.split(/\r?\n/), blocks: Block[] = [], errors: Blocks['errors'] = [];
  const add = (start: number, stop: number, indent: number) => {
    const source = '\n'.repeat(start + 1) + lines.slice(start + 1, stop).map(l => l.slice(Math.min(indent, l.length - l.trimStart().length))).join('\n') + '\n';
    let next = stop + 1; while (next < lines.length && !lines[next].trim()) next++;
    const file = IMAGE.map(r => (lines[next] ?? '').match(r)?.[1]).find(Boolean);
    blocks.push({ line: start + 1, end: stop + 1, source, indent: ' '.repeat(indent), ...(file && !/^[a-z][a-z+.-]*:|^[/#]/i.test(file) ? { image: { line: next + 1, file } } : {}) });
  };
  for (let i = 0; i < lines.length; i++) {
    const fence = lines[i].match(/^( *)(`{3,}|~{3,})\s*([^`]*)$/), comment = /^ {0,3}<!--\s*(?:saydraw|ddc)\s*$/.test(lines[i]), start = i;
    if (fence) {
      // A fence ends with the same sign, as many times or more. All between is only text, also a different fence.
      const [, indent, sign, info] = fence, own = isOurs(info), end = new RegExp(`^ *\\${sign[0]}{${sign.length},}\\s*$`); do i++; while (i < lines.length && !end.test(lines[i]));
      if (own) { if (i >= lines.length) errors.push({ line: start + 1, msg: `this block has no end. Write a line with ${sign} after the diagram.` }); else add(start, i, indent.length); }
    } else if (comment) {
      do i++; while (i < lines.length && !lines[i].includes('-->'));
      if (i >= lines.length) errors.push({ line: start + 1, msg: 'this comment has no end. Write a line with --> after the diagram.' });
      else if (lines[i].trim() !== '-->') errors.push({ line: i + 1, msg: 'the characters --> end the comment here. An arrow has only one hyphen: ->. After the diagram, write --> alone on a line.' });
      else add(start, i, 0);
    } else if (/^ {0,3}<!--/.test(lines[i])) while (i < lines.length && !lines[i].includes('-->')) i++;
  }
  return { blocks, errors };
}

/** Writes the image of each block below it. An image that is already there gets the new description only if it is in the usual Markdown form. */
export function putImages(text: string, images: { block: Block; file: string; about: string }[]): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n', lines = text.split(/\r?\n/);
  for (const { block, file, about } of [...images].sort((a, b) => b.block.line - a.block.line)) {
    const line = `${block.indent}![${about.replace(/[\\[\]]/g, '\\$&')}](${file})`, now = block.image?.file === file ? block.image.line - 1 : -1;
    if (now < 0) lines.splice(block.end, 0, '', line, ...(lines[block.end]?.trim() ? [''] : [])); else if (lines[now].trimStart().startsWith('!')) lines[now] = line;
  }
  return lines.join(eol);
}
