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

The package is not on npm yet. To use it from this repository, you need Node 22.18 or later:

```sh
npm install
npm run build
node dist/cli.js examples/architecture.dd -o architecture.svg
node dist/cli.js examples/architecture.dd -o architecture.html --style blueprint
node dist/cli.js check examples/architecture.dd
```

An error has a file name, a line number and a correction that a person or an agent can make:

```
orders.dd:10: these arrows make a loop: queue -> worker -> queue (lines 9, 10). Add "return" to the arrow that goes back.
```

`--json` gives the same errors as JSON. The exit code is 0 for a correct diagram, 1 for an error in the diagram and 2 for wrong use.

From TypeScript or JavaScript:

```ts
import { compile } from 'diagram-design-compiler';

const result = compile(text, { style: 'signal' });
if (result.ok) console.log(result.svg);
else console.log(result.errors); // [{ line, msg }]
```

## Types

The [language](docs/REFERENCE.md) has all 54 types of [diagram-design](https://github.com/cathrynlavery/diagram-design), and `ddc check` examines all of them. This version draws five: architecture, sequence, swimlane, waterfall and Gantt.

## Limits of this version

- It does not draw icons. It gives a warning for each one.
- The fonts of the built-in styles come from Google Fonts. An SVG does not contain them. If the reader does not have the fonts, the text has a different look, but it still has sufficient space. An HTML page loads them, unless you use `--no-web-fonts`.
- A long chain of nodes makes a wide drawing.

## Work on the code

See [CLAUDE.md](CLAUDE.md) for the structure and for the steps to add a diagram type.

## Thanks

Thank you to Cathryn Lavery for [diagram-design](https://github.com/cathrynlavery/diagram-design). This project started from it. The diagram types, the drawing rules, the taste of the `editorial` style and many of the tests come from that work. If you want an agent to draw the diagram, use the original.

## License

MIT. [NOTICE.md](NOTICE.md) has the license of diagram-design.
