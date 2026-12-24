# Diagram Design Compiler

`ddc` makes a diagram from a short text file. The same text always gives the same drawing.

```
architecture "Payments"
about "A web client pays through one service."

input web "Web client"
service pay "Payment service" focal
store db "Ledger" "postgres"

web -> pay "HTTPS"
pay -> db "WRITE"
```

The text says what the diagram means. It has no colours, sizes or positions. A separate [style](docs/STYLES.md) controls the look. See the [gallery](docs/gallery/README.md) for the drawings in each style.

![The architecture example in the editorial style](docs/gallery/editorial/architecture.svg)

![The same file in the signal style](docs/gallery/signal/architecture.svg)

## Use

You need [Node](https://nodejs.org) 20 or later.

```sh
npm install -g diagram-design-compiler
ddc example architecture > payments.dd
ddc payments.dd
ddc payments.dd -o payments.html --style blueprint
ddc payments.dd -o payments.pptx --style signal
ddc check payments.dd
```

The second line writes an example file, so that you have something to change. The third line writes `payments.svg`.

To use it without an installation, write `npx diagram-design-compiler` in place of `ddc`. Do not write `npx ddc` if it is not installed: on npm, the name `ddc` is a different package.

An error has a file name, a line number and a correction that a person or an agent can make:

```
orders.dd:10: these arrows make a loop: queue -> worker -> queue (lines 9, 10). Add "return" to the arrow that goes back.
```

The exit code is 0 for a correct diagram, 1 for an error in the diagram, 2 for wrong use and 3 for a correct text that this version cannot draw.

`dist/ddc.mjs` in the package is the full command in one file. It has the language, the help, the examples and the styles in it. You can copy it to a computer that has only Node.

## Use with an agent

An agent needs only the command. Install it, and give the agent this instruction:

> To draw a diagram, run `ddc help` and follow the steps.

The help has levels, so that the agent reads only what it needs:

| Command | Shows |
| --- | --- |
| `ddc help` | The steps, the commands and the options |
| `ddc help types` | One line for each diagram type |
| `ddc help sequence` | The lines, the limits and an example of one type |
| `ddc example sequence` | Only the example, to start a file |
| `ddc help language`, `icons`, `styles`, `json` | More about one subject |
| `ddc help all` | All the pages. This is long. |

Each error names the help page that applies. `--json` gives the result as one JSON object, and `ddc help json` describes it.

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
import { compile } from 'diagram-design-compiler';

const text = 'architecture "Payments"\n...'; // the text of a diagram
const result = compile(text, { style: 'signal' });
if (result.ok) console.log(result.svg); // also result.html, and result.pptx() for the bytes of a PowerPoint file
else console.log(result.errors); // [{ line, msg }]
```

## Types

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

## Benchmark against diagram-design

Claude Opus 5.6 made the same diagrams with the [diagram-design](https://github.com/cathrynlavery/diagram-design) skill and with `ddc`. `ddc` is much cheaper and faster. The skill still makes better drawings for many types.

The numbers are for [commit 7cbf32b](https://github.com/ThomasRohde/ddc/commit/7cbf32b), just before version 0.1.0. Version 0.1.0 has later corrections to some drawings, such as `process`, `journey` and `state`. The small tests below are for those corrections.

In the 25 new requests and 2 changes, each drawn 3 times on each side:

| Median | diagram-design | ddc |
| --- | --- | --- |
| API price, new diagram | $0.55 | $0.15 |
| API price, change to a diagram | $0.33 | $0.20 |
| Time, new diagram | 55 s | 20 s |
| Time, change to a diagram | 31 s | 27 s |
| Output tokens, new diagram | 5,624 | 1,222 |

A judge, which is also a Claude model, compared the drawings and did not know which tool made them:

| Requests | Judge preferred diagram-design | Judge preferred ddc |
| --- | --- | --- |
| First version of `ddc`: 12 diagrams, 5 changes | 90 | 12 |
| Commit 7cbf32b, the same requests | 18 | 84 |
| Commit 7cbf32b, new requests, same types | 31 | 47 |
| Commit 7cbf32b, new requests, other types | 60 | 24 |

We improved `ddc` with the results of the first requests, so the new requests are the fair test. There, diagram-design won 91 of 162 verdicts.

- `ddc` won all 6 verdicts of the new requests for `architecture`, `waterfall`, `gantt`, `db-schema`, `streamgraph`, `sbgn`, `nested` and `procedure-chart`.
- diagram-design won all 6 for `sequence`, `state`, `sankey`, `journey`, `process`, `service-blueprint`, `heatmap`, `high-level`, `requirement-traceability` and `story-map`.

We then corrected the types that lost, and made two small tests. Each one has 15 other new requests: one for each of 14 corrected types, and one for `sequence`. Each request was drawn once on each side, so the numbers show a direction only.

| The same 15 types, new requests each time | Judge preferred diagram-design | Judge preferred ddc |
| --- | --- | --- |
| Commit 7cbf32b, 3 drawings for each request | 82 | 8 |
| Commit 23c3a10, 1 drawing | 23 | 7 |
| Commit aef764c, 1 drawing | 17 | 13 |

In the last test, `ddc` won both verdicts for `requirement-traceability`, `service-blueprint`, `high-level`, `process`, `kanban` and `treemap`. diagram-design won both for `state`, `journey`, `sankey`, `story-map`, `deployment`, `git-graph`, `axonometric-plan` and `sequence`.

The benchmark has 25 of the 54 types. The [method, its limits and all results](bench/README.md) are in `bench`.

## Limits of this version

- The fonts of the built-in styles come from Google Fonts. An SVG does not contain them. If the reader does not have the fonts, the text has a different look, but it still has sufficient space. An HTML page loads them, unless you use `--no-web-fonts`.
- More than 9 nodes, or many arrows, give a warning: such a drawing is correct, but slower to read. There is an error only when the drawing becomes difficult to read, for example above 16 nodes. `ddc help <type>` shows both numbers.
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
node dist/ddc.mjs examples/architecture.dd -o architecture.svg
```

See [CLAUDE.md](CLAUDE.md) for the structure, for the steps to add a diagram type and for the steps to make a release.

## Thanks

Thank you to Cathryn Lavery for [diagram-design](https://github.com/cathrynlavery/diagram-design). This project started from it. The diagram types, the drawing rules, the taste of the `editorial` style and many of the tests come from that work. If you want an agent to draw the diagram, use the original.

## License

MIT. [NOTICE.md](NOTICE.md) has the license of diagram-design, and the sources and the licenses of the icons.
