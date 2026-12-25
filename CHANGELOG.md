# Changes

## 0.3.0

This version is about reliability and speed. Some flowcharts, swimlanes and sequences look a little different.

- **Speed**: the largest architecture diagrams took about 20 seconds. Now they take about 1 second.
- **No stops**: some texts stopped the program with a stack trace. Now each one gives an error with a line number: an arrow between two networks without `peering`, an arrow to a stage, a copy to a document that does not exist yet, an empty name, and a treemap part that is too small to see.
- **A fault in the program** has its own message and exit code 4, and `"fault": true` in JSON. Thus an agent knows that its text is not the cause.
- **`flowchart` and `swimlane`**: the answer to a question, such as "No", is near the question, also on a long line.
- **`sequence`**: a `store` and a `security` item have their own look, and the legend explains them.
- The editor on the [website](https://thomasrohde.github.io/ddc/) draws in the background, so the page always reacts.
- The tests change the examples at random, to find texts that stop the program.

## 0.2.0

A file from version 0.1.0 is still correct, but its drawing can look different.

- **Arrow labels** can be complete phrases, such as "sends the invoice". Most types permit 24 characters without a warning, and 32 at most.
- **`timeline`** has clock times, such as `06:10`.
- **`scatter`** has `trend`. It draws the line that fits the points, and calculates how far the focal point is from it.
- **`layers`** has `size` and `unit`. The heights are then to scale.
- **`it-state`** has `manual`, for an arrow that a person does by hand.
- **`radar`** can have 8 criteria.
- **`deployment`**: two programs on the same host can have an arrow between them.
- Flowchart, architecture, ER and plan drawings are easier to read.
- The [website](https://thomasrohde.github.io/ddc/) has an editor and a gallery. You can try `ddc` there without an installation.

## 0.1.0

The first version. It draws all 54 types of diagram-design and 6 other types, as SVG, HTML or PowerPoint, in 4 styles.
