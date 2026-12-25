# Changes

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
