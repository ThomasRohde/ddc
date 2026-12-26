<div align="center">

# Saydraw

**Write what a diagram means. Get a drawing that you can show.**

101 types of diagrams and charts, from a short text to SVG, HTML, PNG or PowerPoint shapes that you can edit.<br>
For people and for AI agents.

[![npm](https://img.shields.io/npm/v/saydraw?label=npm&color=bf4520)](https://www.npmjs.com/package/saydraw)
[![Tests](https://img.shields.io/github/actions/workflow/status/ThomasRohde/saydraw/test.yml?branch=main&label=tests)](https://github.com/ThomasRohde/saydraw/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-555555)](LICENSE)

**[Try it in your browser](https://thomasrohde.github.io/saydraw/)** · [Gallery](https://thomasrohde.github.io/saydraw/gallery/) · [Language](docs/REFERENCE.md) · [Styles](docs/STYLES.md)

<img src="docs/hero/demo.gif" width="900" alt="A person types a text of 14 lines. An architecture diagram grows below it, and then changes its look five times, while the text stays the same.">

</div>

## Start

**With an agent** (Claude Code, Codex, Cursor, Copilot, Gemini CLI and others):

```sh
npx skills add ThomasRohde/saydraw
```

Then ask for a diagram in your own words: *"Draw how an order goes from the web shop to the warehouse, as a slide that I can edit."* Claude Code can also install it [as a plugin](#use-with-an-agent).

**In a terminal**, with [Node](https://nodejs.org) 20 or later:

```sh
npm install -g saydraw
saydraw example architecture > payments.dd
saydraw payments.dd
```

The second line writes an example file, so that you have something to change. The third line writes `payments.svg`.

Without an installation, write `npx saydraw` in place of `saydraw`.

Before version 1.3, this project had the name ddc, and its package was `diagram-design-compiler`. The command `ddc`, blocks with the word `ddc` and `.dd` files still work.

## Why Saydraw

- **You write the meaning, not the look.** The text has no colours, sizes or positions. It says which part is most important, and the drawing shows it.
- **One text, many looks.** A [style](docs/STYLES.md) is a separate file. Five are built in, and ten lines of JSON give you the colours of your company.
- **PowerPoint that you can edit.** Each box is a shape and each arrow is a connector. There is no picture on the slide.
- **More than boxes and arrows.** There are also charts, plans, roadmaps, maps and tables. For many types, the program calculates the numbers from your facts.
- **Errors that tell you what to do.** Each one has a line number and a correction, so an agent can correct its own text.
- **The same drawing each time.** The same text gives the same file, so a change in Git shows only what you changed. From version 1.0.0, [a correct text stays correct](docs/PROMISE.md).

<table>
  <tr>
    <td width="33%"><a href="examples/combo.dd"><img src="docs/gallery/signal/combo.svg" alt="Bars with a line, in the signal style"></a></td>
    <td width="33%"><a href="examples/trace.dd"><img src="docs/gallery/editorial-dark/trace.svg" alt="Trace of a request, in the editorial-dark style"></a></td>
    <td width="33%"><a href="examples/axonometric-plan.dd"><img src="docs/gallery/blueprint/axonometric-plan.svg" alt="Plan of a room, in the blueprint style"></a></td>
  </tr>
  <tr>
    <td width="33%"><a href="examples/driver-tree.dd"><img src="docs/gallery/nordic/driver-tree.svg" alt="Driver tree, in the nordic style"></a></td>
    <td width="33%"><a href="examples/waterfall.dd"><img src="docs/gallery/signal/waterfall.svg" alt="Waterfall, in the signal style"></a></td>
    <td width="33%"><a href="examples/sankey.dd"><img src="docs/gallery/editorial/sankey.svg" alt="Sankey, in the editorial style"></a></td>
  </tr>
  <tr>
    <td width="33%"><a href="examples/swimlane.dd"><img src="docs/gallery/signal/swimlane.svg" alt="Swimlane, in the signal style"></a></td>
    <td width="33%"><a href="examples/capability-map.dd"><img src="docs/gallery/editorial/capability-map.svg" alt="Capability map, in the editorial style"></a></td>
    <td width="33%"><a href="examples/scorecard.dd"><img src="docs/gallery/nordic/scorecard.svg" alt="Scorecard, in the nordic style"></a></td>
  </tr>
</table>

Click a drawing to see its text. The [gallery](docs/gallery/README.md) has all types in all styles.

## The text

```saydraw
architecture "Payments"
about "A web client pays through one service."

input web "Web client"
service pay "Payment service" focal
store db "Ledger" "postgres"

web -> pay "HTTPS"
pay -> db "WRITE"
```

![A web client pays through one service.](docs/payments.svg)

```sh
saydraw payments.dd -o payments.html --style blueprint
saydraw payments.dd -o payments.pptx --style signal
saydraw check payments.dd
```

An error has a file name, a line number and a correction that a person or an agent can make:

```
orders.dd:10: these arrows make a loop: queue -> worker -> queue (lines 9, 10). Add "return" to the arrow that goes back.
```

The exit code is 0 for a correct diagram, 1 for an error in the diagram, 2 for wrong use, 3 for a correct text that this version cannot draw, and 4 for a fault in the program itself.

`dist/saydraw.mjs` in the package is the full command in one file. It has the language, the help, the examples and the styles in it. You can copy it to a computer that has only Node.

## Use in a Markdown file

Write the text of a diagram in a Markdown file, and `saydraw README.md` puts the drawing below it. Run it again after a change. The Payments drawing [above](#the-text) is made in this way.

Use a fence that starts with ` ```saydraw ` if the reader must see the text, or a comment if the reader must see only the drawing:

```markdown
<!-- saydraw
sequence "Login"
about "A user signs in."

input user "User"
service app "App"

user -> app "Password"
app -> user "Session" return
-->
```

The drawing is an SVG file with its fonts in it, so it looks the same on GitHub as on your computer. `saydraw help markdown` tells more.

## Use the diagrams that you have, in your own style

`saydraw` reads Mermaid, PlantUML, Graphviz and D2. It draws a file as it is, or gives you the text so that you can say more with it:

```sh
saydraw orders.mmd                                      # draws a Mermaid file. Also .puml, .dot and .d2
saydraw import README.md -o diagrams                    # changes each such diagram of a file into a Saydraw text
saydraw orders.mmd --style "#005f73 round dark large"   # a style from a colour and a few words
```

We tried it with 584 real Mermaid diagrams from the README files of npm packages. [See them all](https://thomasrohde.github.io/saydraw/real/), also the ones with a problem, and [read the method](test/real/README.md). The other three are newer: of 84 PlantUML, Graphviz and D2 texts that Saydraw had not seen, and that their own programs accept, 76 came out complete at the first try, and 80 do now. [All the words for a style](docs/STYLES.md#write-your-taste) are in the style guide.

## Draw many files

```sh
saydraw docs                          # all .dd files and Markdown files in the folder
saydraw a.dd b.dd -o drawings -f png  # in a different folder, as pictures
saydraw docs --watch                  # again, each time that you save a file
saydraw check docs                    # only finds the errors
```

A PNG picture needs one more package: `npm install -g @resvg/resvg-js`. All other formats work without it.

`--embed-fonts` puts the fonts in an SVG or HTML file. Without it, the file gets the fonts from the web.

## Keep the drawings up to date

This GitHub Action fails if a text has an error, or if a person changed a text and did not draw it again:

```yaml
name: Diagrams
on: [pull_request]
permissions: { contents: read }
jobs:
  diagrams:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: ThomasRohde/saydraw@main
        with:
          files: docs
```

`files` can have more than one file or folder, one on each line. Use the same `style` as on your computer. With `mode: draw`, the action writes the drawings and does not fail, and a later step can commit them.

## Use with an agent

`npx skills add ThomasRohde/saydraw` puts a short [skill](skills/saydraw/SKILL.md) in the agents that you select. For Claude Code, you can also install it as a plugin:

```text
/plugin install saydraw --marketplace ThomasRohde/saydraw
```

The agent needs Node, and gets the program with `npx`. For an agent without skills, install the command and give the agent this instruction:

> To draw a diagram, run `saydraw help` and follow the steps.

The help has levels, so that the agent reads only what it needs:

| Command | Shows |
| --- | --- |
| `saydraw help` | The steps, the commands and the options |
| `saydraw help types` | One line for each diagram type |
| `saydraw help sequence` | The lines, the limits and an example of one type |
| `saydraw example sequence` | Only the example, to start a file |
| `saydraw help language`, `icons`, `styles`, `markdown`, `json` | More about one subject |
| `saydraw help all` | All the pages. This is long. |

Each error names the help page that applies. `--json` gives the result as one JSON object, and `saydraw help json` describes it.

## Edit a diagram in PowerPoint

A `.pptx` file has one slide with the diagram on it. There is no picture: a person can edit each part.

- A node is one shape with its text in it. An arrow is a connector. If you move a node, its arrows follow.
- A database table moves as one group with its rows.
- The style is the theme of the file. If you copy the slide to a different presentation, you can use the colours and the fonts of that presentation. Light tints and small code texts keep their own look.
- The fonts are usual Office fonts, not the web fonts. `officeFonts` in a [style](docs/STYLES.md) changes them.

PowerPoint has its own rules for connectors, so some details are different from the SVG:

- Arrows have square corners, and there is no small arc where they cross.
- After you move a node, its arrows go to the middle of its sides. Two arrows on one side can then be on top of each other.
- LibreOffice draws bent arrows again when it opens the file, and can put them in a wrong position.
- A change in PowerPoint does not go back to the text file.

## Use from code

From TypeScript or JavaScript:

```ts
import { compile } from 'saydraw';

const text = 'architecture "Payments"\n...'; // the text of a diagram
const result = compile(text, { style: 'signal' });
if (result.ok) console.log(result.svg); // also result.html, and result.pptx() for the bytes of a PowerPoint file
else console.log(result.errors); // [{ line, msg }]
```

`style` can also be a small change, as in a [style file](docs/STYLES.md): `{ extends: 'signal', palette: { accent: '#005f73' } }`.

Two more functions need Node and do not work in a browser. `embedFonts(result.svg).text` from `saydraw/fonts` puts the fonts in the drawing. `await toPng(result.svg)` from `saydraw/png` makes a picture, if `@resvg/resvg-js` is installed.

## Types

<details>
<summary>All types, with one line for each new one</summary>

The [language](docs/REFERENCE.md) has all 54 types of [diagram-design](https://github.com/cathrynlavery/diagram-design), and this version draws all of them:

- Systems: `architecture`, `architecture-delta`, `it-state`, `high-level`, `dp-integration`, `medallion`, `deployment`, `dependency`, `arc-diagram`, `wardley`
- Data and code: `er`, `db-schema`, `uml-class`, `sbgn`
- Behaviour: `flowchart`, `process`, `data-flow`, `sequence`, `swimlane`, `state`, `loop`
- Time and order: `timeline`, `gantt`, `schedule-network`, `route-strip`, `steps`, `git-graph`, `procedure-chart`, `event-modeling`
- Quantities: `waterfall`, `sankey`, `streamgraph`
- Hierarchy and sets: `tree`, `org-chart`, `nested`, `venn`, `pyramid`, `funnel`, `layers`
- Boards: `kanban`, `journey`, `service-blueprint`, `story-map`, `requirement-traceability`, `dp-security-matrix`, `fishbone`, `packet-structure`
- Charts: `bar`, `stacked-bar`, `dumbbell`, `line`, `slopegraph`, `ridgeline`, `bump`, `scatter`, `bubble`, `beeswarm`, `box-plot`, `heatmap`, `treemap`, `marimekko`, `radar`, `polar`, `unit-grid`
- Positions: `quadrant`, `scenarios`
- Space: `axonometric-plan`, `exploded`

It also has types that are not in diagram-design:

- `capability-map`: what an organisation must be able to do. The layout is CapViz Flush, from [CapViz](https://github.com/ThomasRohde/CapViz): all capabilities have the same size, and the outer edges are in line.
- `raci`: who does each task, and who answers for it
- `comparison`: options, compared on some criteria
- `mindmap`: ideas around one subject
- `decision-tree`: the program calculates the expected value of each option
- `causal-loop`: the program finds which loops grow and which loops limit
- `use-case`: who uses a system, and what they can do with it
- `network`: networks, the machines in them, and their addresses. The program checks each address.
- `file-tree`: folders and files, with a comment for each one
- `decision-table`: rules that give one result for each case. The program finds rules that overlap, and cases with no rule.
- `driver-tree`: a number, and the numbers that it comes from
- `value-stream`: the time for work and for waiting, from an order to a delivery
- `trace`: one request, and the operations that it waits for. The program finds the critical path.
- `tornado`: which uncertain factor changes the result the most
- `calendar`: one number for each day
- `railroad`: the syntax of a command or a language
- `transit-map`: teams as lines of a metro map, with the stops where they meet
- `train-graph`: trains on one route: where each one is at each time
- `recipe`: what you need, and what you do with it, in one table. The program finds the shortest time.
- `roadmap`: work in streams, from quarter to quarter
- `scorecard`: each measure with its line, its change and its target. The program says which targets are reached.
- `combo`: bars, with a line of a different unit above them
- `forecast`: the past, and a low, a base and a high forecast
- `cost-curve`: options in the order of their cost. The program finds which ones you need for the target.
- `range`: the lowest and the highest value from each method. The program finds the part that all methods have.
- `issue-tree`: a question, and the smaller questions that answer it
- `risk-matrix`: risks by likelihood and impact, before and after a measure
- `maturity`: the level now, the target, and the gap between them
- `tech-radar`: technologies in rings, from "use" to "stop"
- `survey`: answers from "not at all" to "fully", around a middle line
- `pareto`: the few causes that make 80% of the total
- `expectation-curve`: new ideas, from the first hopes to normal use

</details>

Charts can also have marks that say what the reader must see: `growth` (an arrow with the growth for each year), `difference` (a bracket between two bars), `limit` (a line for a target) and `share` (percentages). The program calculates the numbers. All types can have a `source` line.

## Benchmark against diagram-design

Claude Opus 5.6 made the same diagrams with the [diagram-design](https://github.com/cathrynlavery/diagram-design) skill and with `saydraw`. `saydraw` costs about a quarter as much and takes about a third of the time for a new diagram.

The test has 55 requests: one for each of the 54 types of diagram-design, and one for the streamgraph. Each request was drawn 3 times on each side, with `saydraw` at [commit 72cf383](https://github.com/ThomasRohde/saydraw/commit/72cf383). All 330 runs made a drawing.

| Median for a new diagram | diagram-design | Saydraw |
| --- | --- | --- |
| API price | $0.55 | $0.15 |
| Time | 56 s | 20 s |
| Output tokens | 5,780 | 1,103 |

For a change to a diagram, the difference is smaller. An earlier test had 7 changes, with `saydraw` at [commit 7cbf32b](https://github.com/ThomasRohde/saydraw/commit/7cbf32b):

| Median for a change | diagram-design | Saydraw |
| --- | --- | --- |
| API price | $0.34 | $0.19 |
| Time | 30 s | 23 s |

This benchmark does not compare how good the drawings look. The [method, its limits and all results](bench/README.md) are in `bench`.

### Can an agent write the language?

Twelve new agents (Claude Sonnet) each got only the command `saydraw` and a list of diagrams to make: 74 texts, one for each type. With version 0.5.0, 73 of the 74 texts were correct at the first try, and all 74 after one correction. With version 0.4.0, 67 were correct at the first try. This test tells only that the text is correct, not that the drawing is good.

## What stays the same

From version 1.0.0, a correct text stays correct in all versions 1.x. The options, the exit codes, the JSON fields and the functions stay too. [What stays the same](docs/PROMISE.md) has the details, and tests check them.

## Limits of this version

- The fonts of the built-in styles come from Google Fonts. An SVG contains them only if you use `--embed-fonts`. If the reader does not have the fonts, the text has a different look, but it still has sufficient space. An HTML page loads them, unless you use `--no-web-fonts`.
- More than 9 nodes, or many arrows, give a warning: such a drawing is correct, but slower to read. There is an error only when the drawing becomes difficult to read, for example above 16 nodes. `saydraw help <type>` shows both numbers.
- `axonometric-plan` uses real heights. If something high hides a room, the program looks from a different corner. If each view hides something, it gives a warning.

Some limits stay, because a larger drawing does not read well:

- One or two `focal` items. If all is important, nothing is.
- `venn` has two or three sets, and `scenarios` has four cards.
- `sankey` has two to five stages.

## Work on the code

You need Node 22.18 or later:

```sh
npm install
npm run build
node dist/saydraw.mjs examples/architecture.dd -o architecture.svg
```

See [CONTRIBUTING.md](CONTRIBUTING.md) to help, and [CLAUDE.md](CLAUDE.md) for the structure, the steps to add a diagram type and the steps to make a release.

## Thanks

Thank you to Cathryn Lavery for [diagram-design](https://github.com/cathrynlavery/diagram-design). This project started from it. The diagram types, the drawing rules, the taste of the `editorial` style and many of the tests come from that work. If you want the agent itself to make each drawing by hand, use the original.

## License

MIT. [NOTICE.md](NOTICE.md) has the license of diagram-design, and the sources and the licenses of the icons.
