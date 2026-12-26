# What stays the same

From version 1.0.0, these things stay in all versions 1.x. Before version 1.3.0, the package had the name `diagram-design-compiler` and the command `ddc`. The command `ddc` and blocks with the word `ddc` stay too.

| Part | What we promise |
| --- | --- |
| **Language** | A text that is correct stays correct. A new version can have more types, more lines and higher limits. It can also have new warnings: they do not stop a drawing. |
| **Command** | The commands, the options, the exit codes and the fields of `--json` stay. New ones can come. |
| **Code** | `compile`, `check`, `checkStyle`, `extend`, `resolveStyle`, `STYLES` and `DRAWN` stay, and also `embedFonts` and `fontFiles` in `/fonts`, and `toPng` in `/png`. |
| **Styles** | A style file that is correct stays correct. A part that is new gets its value from the style in `extends`. |
| **Drawings** | One version always gives the same drawing for the same text, on each computer. |

## When a drawing can change

- A version such as 1.2.**1** changes a drawing only to correct a fault.
- A version such as 1.**3**.0 can improve drawings. [CHANGELOG.md](../CHANGELOG.md) then names the diagram types.

If a drawing must never change, keep the SVG file, or use one exact version: `npx saydraw@1.3.0`.

## What can change at any time

- The words of the messages, and the help pages. A script must use the exit code, `level` and `line`, not the words.
- `scene` in the result of `compile`, and the elements in the SVG and HTML.
- The files in the package that `exports` in `package.json` does not name.

A text that was accepted because of a fault in the program can get an error, if there was no usable drawing for it. The change list then names it.

## How we keep it

`test/promise.test.ts` checks each change:

- It compares the language with `test/promise/language.json`, the language of the last release.
- It draws the 74 texts in `test/promise/texts`. Agents wrote them for version 0.4.0, one for each type.
- It uses each option, exit code, JSON field and function in the table.
- It uses a style file of version 0.5.0.
