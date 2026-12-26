# Notes for people and agents who change this code

```sh
npm run typecheck
npm test            # needs Python 3 for the scripts in test/vendor
npm run gallery     # after a change to a drawing: look at docs/gallery, then commit it
npm run reference   # after a change to src/language/grammar.ts or src/help.ts
npm run promise     # for a release: saves the language that the next versions must keep
npm run try-package # packs the package, installs it in an empty folder and uses it
npm run site        # makes site-dist: the landing page, from the files in site
npm run vscode      # makes the VS Code extension in editors/vscode
npm run real        # tries saydraw and Mermaid with the real diagrams: see test/real/README.md
npm run build       # makes dist: the library, and the command as one file (dist/saydraw.mjs)
```

`npm test` also tries 1,200 random changes of the examples (`test/changes.ts`). Before a release, try more: `DDC_CHANGES=10000 node --test test/changes.test.ts`.

## Structure

The text goes through four steps. Each step knows nothing about the next one.

1. `src/language`: `grammar.ts` is the language as data. `check.ts` reads the text, finds errors and makes a model.
2. `src/layout`: one file for each diagram type. It changes the model into marks: boxes, lines and texts. Other marks are areas, circles and groups. A mark has a role, such as `store` or `return`. It never has a colour.
3. `src/style.ts` and `src/styles`: a style is data. It gives each role its look. Layouts read only sizes from it.
4. `src/paint.ts`: writes the marks as SVG or HTML with the style. `src/pptx.ts` writes them as PowerPoint shapes. If you add a kind of mark, or a field, change both files.

`src/cli.ts` is the command and `src/help.ts` has its help pages. A type page comes from `grammar.ts` and `examples`, so a new type has help automatically. The command must work as one file: get package files only through `src/package.ts`.

Architecture and swimlane use the same three parts: `place.ts` tries positions for the nodes, `route.ts` finds the arrows and `labels.ts` finds clear space for the labels. `graph.ts` connects them. State, SBGN and db-schema use them too: a node can have its own size, an arrow can have its own start and end points (`out` and `in`), and a group can be closed. If a drawing without areas is wider than a page, `graph.ts` also tries drawings that turn into a new row. For areas and lanes, `layoutPage` also tries a drawing that goes down, and keeps the one that fits a page best. `graph` gives it a smaller page: the width of a README on GitHub.

Most types with boxes and arrows use the same parts too. If the text gives the column of a node (a zone, a phase or a stage), give `cols` to `graph.ts`. With `even`, an arrow goes around a zone that it does not stop in. `arrowMarks` and `arrowLegend` draw the arrows, `bands` in `common.ts` draws the wide bars below a drawing, `lineEnd` draws the ends of an ER or UML line, and `laneMarks` in `swimlane.ts` draws lanes.

A long label of an arrow has two lines: get its size from `labelBox`, not from `labelSize`, and draw it with `labelMark`.

In `graph.ts`, arrows with the same `bundle` can share a line: these are the arrows of a node with 8 or more. With more than 24 nodes, `place.ts` starts from `layered`, and `route.ts` searches with `quick`.

In `graph.ts`, a `tall` node becomes as high as the rows of its neighbours, so that the arrows are straight. A node with `side` on its only arrow can be above or below its neighbour.

Draw a graph that has groups with names through `fitTitles`, and the names with `titleMarks`: a long name then has more lines. `outside` in `common.ts` finds the texts that a side of the drawing cuts, and `compile` gives a warning for them.

`src/language/address.ts` reads the addresses of a `network`, and `cases.ts` finds the cases with no rule in a `decision-table`. `driver-tree`, `trace`, `value-stream`, `recipe`, `scorecard`, `forecast`, `cost-curve`, `issue-tree`, `risk-matrix`, `survey` and `pareto` calculate their numbers in the layout: the text has only the facts.

`chart.ts` has the scale, the axis and the marks on a chart: `growthArrow` with `growthText`, and `bracket` for a difference. `extras` in `bar.ts` puts them on bars. The line `source` is `Model.source`, and `finish` in `common.ts` draws it.

`note.ts` puts the reason of `focal "why"` near its item, or in the legend. It finds a box with the name of the item. If your type has no such box, give the position in `notes`, or leave out `at` if the layout shows the reason itself. `strip.ts` has the scale with breaks and the texts on poles, for `timeline` and `route-strip`. The entry of the legend is the one with `focal`.

Each word that a layout writes itself, such as "Not shown", comes from `word(style, ...)` and is in the list in `src/words.ts`. A new word also goes in `docs/danish.json`. A name from the file never goes through `word`.

`src/fonts.ts` puts the fonts in an SVG. `src/fonts.ts`, `src/png.ts` and `src/cli.ts` need Node, so `src/index.ts` must not import them. `src/markdown.ts` finds the diagrams in a Markdown file. After a change that changes the first drawing in the README, run `node src/cli.ts README.md`.

`scripts/hero.ts` makes the moving picture at the top of the README (it needs `ffmpeg`). Run it after a change to a built-in style. `skills/saydraw` and `.claude-plugin` give the program to agents, and `action.yml` with `scripts/action.sh` is the GitHub Action. All three get the program from npm as version 1, so they must not name something that is only on main.

`editors/vscode` is the VS Code extension. `render.ts` has the part that does not need VS Code. To make the package: `npm run vscode`, then `npx @vscode/vsce package --no-dependencies` in that folder. It has its own version number, and a person publishes it by hand.

A style can write a text in capitals. Use `upper` for this, because a unit such as kWh or m² keeps its form.

`src/icons.ts` has the icons. `scripts/icons.ts` makes them from the files of the icon projects. Add only an icon with a clear license, and write it in `NOTICE.md`.

`src/capviz` is a copy of the layout engine of CapViz. Only `capability-map` uses it. Do not change it here: see its README. `causal-loop.ts` has its own search, because its arrows are curves.

`src/mermaid.ts` changes a Mermaid diagram into a Saydraw text: `fromMermaid`. It writes only text, so `check.ts` still finds the errors. What the text does not keep, it says in `notes`. `test/real/diagrams.json` has the real diagrams and the results of both programs. The site and `test/real.test.ts` use it.

`src/plantuml.ts`, `src/graphviz.ts` and `src/d2.ts` do the same for three more languages. They use the parts of `mermaid.ts`: `writeGraph` for boxes and arrows, and `sequence`, `classes`, `er` and `state`. `src/foreign.ts` has the list of the languages: the names of their files and blocks, and how Saydraw knows a text without a name. The command, the help and the site use it. Nothing may go away silently: call `tell` or add a note. To check a change, compare the result with the program itself (`@viz-js/viz`, `@terrastruct/d2`, `plantuml.jar -syntax`).

`src/taste.ts` makes a style from words: `TASTE` has the words, and the help and the site use this list. Its last step corrects each colour that is not clear. `test/taste.test.ts` tries random tastes with all examples.

`boxes.ts` draws the type `graph`. In it, an arrow can start or end at a group, also from an item in the same group.

`site` has the landing page (https://thomasrohde.github.io/saydraw/). `scripts/site.ts` puts the first drawings in the HTML and bundles the program, so `src/index.ts` must also work in a browser. `site/worker.ts` draws in the background. `site/subjects.ts` has the six tasks with a mistake: the error on the page comes from the program. If a new version of Mermaid gets a type for one of them, take a different task. `site/first.ts` has the first step of a new user: the example `START`, the key, arrows alone, and the request for an AI assistant when the text is ordinary sentences. The colours come from the styles. The gallery page of the site shows the files of `docs/gallery`, and `site/real.ts` draws the real diagrams in the browser. `.github/workflows/pages.yml` publishes it at the end of each release, so the site shows the version that npm has. To publish main without a release, start that workflow by hand. The page repeats some numbers of the benchmark: if the README changes, change them there too.

## Rules

- The same text must give the same drawing on all computers. Do not use `Math.random`, the date, the locale or measured text. Use `textWidth`.
- A correct text stays correct: see `docs/PROMISE.md`. If `test/promise.test.ts` fails, change the code, not the test. A new line, option or JSON field is permitted. A new necessary line, a lower limit or a new error is not.
- Each rule of `check.ts` that can give an error is in the help of the type: as a number in `grammar.ts` (`limits`, `columns`, `each`, `depth`), or as a sentence in `rules` or `note`.
- A broken limit is an error with a line number and a correction. Do not repair the text silently.
- A limit can have two numbers, such as `[9, 16]`: above the first number there is a warning, and above the second number there is an error. Before you make a number larger, draw a text of that size and look at it in all styles.
- No dependencies at run time. `@resvg/resvg-js` is optional: only PNG needs it, and the user installs it.
- An agent must be able to use the command with no other source of information. Each error says what to do next. Keep each help page short.
- LibreOffice moves the bent arrows of a PowerPoint file when it opens the file. Do not use it to examine arrows: `test/pptx.test.ts` calculates their positions.
- A drawing can pass all tests and still read badly. Look at it.

## Add a diagram type

The language already has all types of diagram-design. For a different type, first add it to `grammar.ts` (with an empty `from`), add its rules to `check.ts` and write an example. Then write `src/layout/<type>.ts` and add it to `src/layout/index.ts`. Use roles that exist, if they fit. If you add a role in `src/scene.ts`, TypeScript shows each place in the base style that needs it. Then run `npm run gallery` and look at the result in all styles.

If diagram-design has a `verify-*` script for the type, copy it to `test/vendor` and add it to `test/original.test.ts`.

## Make a release

1. Change the version with `npm version <version> --no-git-tag-version`, run `npm run promise`, write the changes in `CHANGELOG.md`, and merge that to main. npm shows the README of the published version, so correct the README too.
2. The owner of the repository makes the tag, such as `v0.2.0`, on main. The easiest way is a new release on GitHub.

The tag starts `.github/workflows/release.yml`. It tests the package on Linux, macOS and Windows, publishes it on npm, and puts the notes and the file in the GitHub release. Then `pages.yml` publishes the site from the same commit.

A version with a hyphen, such as `1.0.0-rc.1`, is a test version: npm gives it only for `saydraw@next`, and GitHub marks it as a pre-release.

There is no npm token. npm trusts `release.yml` in this repository, so do not rename that file. If a step fails, run its failed jobs again. npm does not permit a second file for the same version.

## Why there is no layout library

`beautiful-mermaid` uses ELK. ELK is 1.6 MB, and neither has a main path, swimlanes, Gantt or waterfall. A diagram here has about 16 nodes at most, so a program can try many positions and keep the best one.
