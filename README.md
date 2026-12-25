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

The text says what the diagram means. It has no colours, sizes or positions. A separate [style](docs/STYLES.md) controls the look. See the [gallery](docs/gallery/README.md) for the drawings in each style, or [try it in your browser](https://thomasrohde.github.io/ddc/).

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

Claude Opus 5.6 made the same diagrams with the [diagram-design](https://github.com/cathrynlavery/diagram-design) skill and with `ddc`. `ddc` costs about a quarter as much and takes about a third of the time. The skill still makes better drawings for more than half of the types.

The large test has 55 new requests: one for each of the 54 types of diagram-design, and one for the streamgraph. Each request was drawn 3 times on each side. The version of `ddc` is [commit 72cf383](https://github.com/ThomasRohde/ddc/commit/72cf383).

| Median for a new diagram | diagram-design | ddc |
| --- | --- | --- |
| API price | $0.55 | $0.15 |
| Time | 56 s | 20 s |
| Output tokens | 5,780 | 1,103 |

All 330 runs made a drawing. A judge, which is also a Claude model, compared the drawings and did not know which tool made them:

| Requests | Judge preferred diagram-design | Judge preferred ddc |
| --- | --- | --- |
| 25 requests, types that we tested and corrected before | 74 | 76 |
| 30 requests, types that we never tested before | 121 | 59 |
| All 55 requests | 195 | 135 |

The mean scores, from 1 to 5, are 4.67 and 4.61 for correct, 4.23 and 4.15 for readable, and 4.10 and 3.85 for the look. The first number is for diagram-design.

- **`ddc` won all 6 verdicts** for `db-schema`, `dp-security-matrix`, `fishbone`, `nested`, `packet-structure`, `service-blueprint`, `story-map`, `streamgraph` and `waterfall`.
- **`ddc` won 4 or 5** for `event-modeling`, `kanban`, `polar`, `procedure-chart`, `sankey`, `steps` and `wardley`.
- **Equal, 3 and 3:** `gantt`, `journey`, `org-chart`, `requirement-traceability`, `sequence`, `state`, `treemap` and `uml-class`.
- **diagram-design won 4 or 5** for `bar`, `loop`, `process`, `pyramid`, `quadrant`, `schedule-network`, `swimlane` and `tree`.
- **diagram-design won all 6** for `architecture`, `architecture-delta`, `axonometric-plan`, `data-flow`, `dependency`, `deployment`, `dp-integration`, `er`, `flowchart`, `git-graph`, `heatmap`, `high-level`, `it-state`, `layers`, `line`, `medallion`, `radar`, `sbgn`, `scatter`, `timeline` and `venn`.

`exploded` and `unit-grid` are not in this list. The judge gave them to `ddc` with 6 and 5 of 6, but the agent had changed the drawings of `ddc` with its own script, because the language could not do what the request needed. Without these two types, the total is 194 to 124.

We then corrected `ddc`, and made a small test with new requests for 15 of the 21 types where diagram-design won all 6. For [commit 609b5dc](https://github.com/ThomasRohde/ddc/commit/609b5dc), with one drawing on each side, diagram-design won 27 of 30 verdicts and `ddc` won 3. Two of the 3 are for a radar chart that the agent drew with its own script, because `ddc` has a limit of 5 criteria. Thus the corrections did not change the result for these types.

The large test has no changes to a diagram. In an earlier test, a change cost $0.33 with diagram-design and $0.20 with `ddc` (31 s and 27 s). The [method, its limits and all results](bench/README.md) are in `bench`, with the earlier tests.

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
