# Real diagrams

`diagrams.json` has 584 Mermaid diagrams that other people wrote, and what Saydraw and Mermaid 13.0.0 did with them. [The website](https://thomasrohde.github.io/saydraw/real/) draws them in your browser.

## Where they come from

- We searched npm for many different subjects, such as "payment" and "home automation", and read the README of each package that we found.
- We took the blocks with the language `mermaid`. We left out packages for Mermaid and for Markdown tools, because their diagrams are examples of syntax.
- We did not select diagrams by hand, and we did not leave out one that Saydraw cannot draw.

| Set | Diagrams | Use |
| --- | --- | --- |
| 1 | 203 | At most 3 from each package. We used them to build the import, so a good result here proves little. |
| 2 | 381 | At most 2 from each package and 4 from each owner. No package and no owner is in set 1. All kinds of Mermaid. |

**The honest number is the first try with set 2: Saydraw drew 363 of 381.** `first` in the file has this result, from commit `a8cf1fb`. Then we corrected what we found, so the results in the file are better than the first try.

A copy of a text is in the file only if the license of its package is MIT, Apache 2.0, ISC, BSD, Unlicense, 0BSD or CC0. The others have a name, a version and a result. The texts belong to their authors, with the license in the line.

## What we measure

The script draws each diagram with both programs, and measures the drawings in Chromium with the same rules:

- a line goes through a box that it does not connect;
- a line goes through the text of a different arrow;
- a box is on a box, or the text of an arrow is on a box or on a different text;
- two arrows that do not start or end at the same box are on one line for more than 30 px;
- a text is outside its box or outside the drawing.

`size` is the smallest text in px, if the drawing is at most 830 px wide, as in a README on GitHub. `parts` has the number of boxes and arrows that Mermaid drew. `test/real.test.ts` compares them with Saydraw.

Nobody judged which drawing looks better.

## What Saydraw does in a different way

- The style gives the colours, so Saydraw does not keep the colours of single boxes. It also leaves out links and invisible arrows, and tells you.
- Mermaid can draw a start `[*]` two times. Saydraw draws it once for each block.
- A pie becomes a bar chart.
- A note in a state diagram is a box with a dotted line. A note in a class diagram is left out, and Saydraw tells you.
- A group with nothing in it is a box.

## Run it again

```sh
npm install --no-save mermaid@13.0.0 playwright
npx playwright install chromium
npm run real
```
