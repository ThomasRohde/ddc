# Changes

## 1.3.3

This version corrects the faults that a second test from the outside found.

- **PlantUML**: a description of a state, such as `Idle : waits here`, is below the name. Before, it took the place of the name. The half circle in `[Web] --( HTTP` does not make a second box.
- **Parallel work** (`fork`) after a decision starts from its own box, so it does not look like a choice.
- **Import tells you more.** There is a note for the types, `UK` and the comments of columns, `{static}` and `{abstract}`, `critical` and `break`, types in `<< >>`, icons, links, create and destroy, and more. A `cherry-pick` does not stop the import of a git graph.
- **Import keeps your work.** If the `.dd` file is there with a different text, `saydraw import -o` keeps the old text in a second file, such as `orders.dd.old`.
- **PowerPoint**: a host with software in it has its kind and its number of copies. The text of a note in a `sequence` is in the middle of its box.
- **bar, stacked-bar and waterfall**: long words below the bars do not touch.
- **loop**: a station at the side with `writes` does not make the drawing very large.
- **treemap**: with the unit `%`, each number shows one time.
- **git-graph** can have one branch and two commits, and **er** can have one entity.
- **Messages**: clear corrections for `50%`, `.5`, `01/02/2027`, `b <- a` and a backslash in a text. One mistake in an indent or one weak colour gives one message. A warning about a text is on the line of that text.
- **Command**: clear messages for a command after the file, a wrong style name and an option without a value. A Markdown file with diagrams in other languages gives a note about them. A very large drawing says that it takes time. `saydraw help check` is a new page.
- **D2**: a table keeps its keys if they are in a list, or if a class is in the same drawing.

## 1.3.2

This version corrects the faults that a test from the outside found.

- **architecture, deployment and db-schema**: a long name of a zone, an administrative area, a network or a schema has more lines. Before, it went out of its box.
- **transit-map**: a long name of a line does not touch the name of its first stop.
- **treemap and marimekko**: a very small part shows `<0.1%`, and a part that is almost everything shows `99.7%`, not `100%`.
- A text that a side of the drawing cuts now gives a warning.
- **mindmap**: two branches are sufficient. A PlantUML or Mermaid source with one branch becomes a `tree`.
- **`saydraw import file.md -o folder`** also works for a file with one diagram.
- **PNG**: the help says that a PNG needs one more package, and how to install it. See `saydraw help output`.
- **Styles**: a part of a style file with an unknown name or value gives a warning. A file with no JSON object gives a clear error.
- **Files**: a file with letters that are not UTF-8 gives an error with the line. Before, these letters were lost, and in a Markdown file `saydraw` wrote the loss back to the file. UTF-16 of both kinds and the line ends of old Mac files work.
- **More than one file**: `saydraw` finds a missing file, or one name for two drawings, before it writes the first drawing.
- **Messages**: clear corrections for curly quotes and for numbers such as `1,000` and `1e3`. A typing error in a keyword does not give a second error about a missing item. `--format` can agree with the end of the name in `-o`.
- **Import**: the hidden description has the names of the first parts. A note tells you that the numbers of messages and the marks for static and abstract are not in the result.
- A file that is far over the limits is refused in less than a second.

## 1.3.1

- **An easier first step on the website.** The editor starts with a small example in common words. A key below the text shows how to write a box, an arrow and the most important part.
- The editor draws arrows alone, such as `Customer -> Web shop`, and shows the full Saydraw text.
- If you paste ordinary sentences, the page says that Saydraw does not read them. It gives you a request for your AI assistant, with your sentences and the rules of the language. The page sends your text nowhere.
- The command and the drawings are the same as in 1.3.0.

## 1.3.0

- **A new name: Saydraw.** The package on npm is now `saydraw`, and the command is `saydraw`. The package `diagram-design-compiler` stops at version 1.2.0: install `saydraw` in its place. The command `ddc`, blocks with the word `ddc` in Markdown and all `.dd` files still work. The website is https://thomasrohde.github.io/saydraw/.
- **Saydraw reads Mermaid.** `saydraw orders.mmd` draws it, and `saydraw import` changes it into a Saydraw text. It reads flowcharts, sequence, state, class and entity diagrams, mindmaps, pies, Gantt charts, quadrants and git graphs. We tried it with 584 real diagrams from npm packages: Saydraw draws 579. See `test/real/README.md`.
- **Saydraw also reads PlantUML, Graphviz and D2.** `saydraw plan.puml`, `saydraw graph.dot` and `saydraw cloud.d2` draw the file, and `saydraw import` gives the Saydraw text. From PlantUML it reads sequence, class, entity, state, activity, component, deployment and use case diagrams, mindmaps, WBS and C4. A note tells you what is not in the result. See `saydraw help import`.
- **Large drawings are better and faster.** A node with 8 or more arrows in one direction gets one line with branches. A `graph` with more than 24 boxes takes less than half of the time.
- **A style from your taste.** Write a colour and a few words, such as `--style "#005f73 round dark"`. `saydraw` makes a complete style for all types, and corrects a colour that is not clear. The word `large` gives larger texts. See `docs/STYLES.md`.
- **A new type, `graph`**, for boxes, arrows and groups of any kind. A drawing that is wider than a README on GitHub turns, so that its texts keep their size there. `saydraw` now draws 101 types.
- **sequence**: a `note` on one or two lifelines, `par` with `and` for things that happen at the same time, blocks in blocks, and more messages. The text of a message is optional.
- **uml-class** and **er**: two items can have more than one arrow, if the arrows have different texts. A class diagram can have 36 classes.
- **The website** has your own style, the real diagrams, six tasks with a mistake that Saydraw finds, and an editor that also reads Mermaid, PlantUML and Graphviz.

An arrow with two heads is now also correct in a PNG file. A text in capitals now keeps a name from a program, such as `getUser()`, as it is. Other drawings of older texts are the same as in 1.2.0.

## 1.2.0

- **Thirteen new types** for plans and decisions: `roadmap`, `scorecard`, `combo`, `forecast`, `cost-curve`, `range`, `issue-tree`, `risk-matrix`, `maturity`, `tech-radar`, `survey`, `pareto` and `expectation-curve`. `ddc` now draws 100 types.
- **New marks on charts.** You write the names, and the program calculates the numbers:
  - `growth "2021" to "2026"` in `bar`, `stacked-bar`, `line` and `combo`: the growth for each year, or the total growth if the names are not years. If the values are percentages, it shows percentage points.
  - `difference "2025" to "2026"` in `bar`, `stacked-bar` and `waterfall`: a bracket with the difference, and the two names that it compares.
  - `limit 95 "Target"` in `bar` and `line`: a line for a target or an average.
  - `share` in `stacked-bar`: all bars have the same height, and show percentages.
- **quadrant**: `size` gives each item a circle with an area, and a line such as `size "Revenue, DKK million"` says what it is. `grid 3` makes nine equal squares.
- **comparison**: `weight` gives each criterion a weight, and the drawing shows the average of each option with the weights, from 0 to 4.
- **All types** can have the line `source "Annual report 2026"`. The drawing shows it at the bottom.

The drawings of older texts are the same as in 1.1.0, with one correction: in a **sankey**, a quantity does not touch the name of a node.

## 1.1.0

- **Thirteen new types**: `use-case`, `network`, `file-tree`, `decision-table`, `driver-tree`, `value-stream`, `trace`, `tornado`, `calendar`, `railroad`, `transit-map`, `train-graph` and `recipe`. `ddc` now draws 87 types.
- **The program does more of the work.** It checks that each address is in its network, finds the cases that a decision table does not have, calculates the parents of a driver tree, and finds the critical path of a trace and the shortest time of a recipe.
- **A new style**, `nordic`: a calm look with white cards, warm grey areas, deep blue and one bright blue focus. Its font is Inter, and the program has it for `--embed-fonts` and PNG.
- **Four new icons** for networks: `switch`, `nat`, `proxy` and `jump-host`.
- **The website** now changes with a release, so it always shows the version that npm has.

Two inspections of all example drawings found small faults, and this version corrects them. These drawings of older types are different from 1.0.0:

- **sequence**: after an `alt` in which an item answers in both cases, the item is not active until its next message.
- **loop**, **tree**, **org-chart**, **high-level**, **process**, **data-flow**, **event-modeling** and **nested**: the reason of `focal` in a box has the colour of the focus.
- **marimekko**: the last group has the names in its parts, if they have space.
- **radar**: all numbers of the scale are beside one line, if they have space.
- **arc-diagram**: two arrowheads at the same item do not cover each other.

## 1.0.0

This is the first stable version. The program and the drawings are the same as in the test version 1.0.0-rc.1.

- **A correct text stays correct** in all versions 1.x. The options, the exit codes, the JSON fields, the functions and the style files stay too: see [What stays the same](https://github.com/ThomasRohde/ddc/blob/main/docs/PROMISE.md).
- **It draws 74 types of diagrams**, in four styles, as SVG, HTML, PowerPoint or PNG.
- **If you come from 0.5.0**: your texts are still correct, but some drawings are different. The list is below, at 1.0.0-rc.1.

## 1.0.0-rc.1

This was a test version of 1.0.0.

Two inspections of all example drawings found faults, and this version corrects them. The language is the same, with three new optional parts. A correct text from version 0.5.0 is still correct, but these drawings are different:

- **Tables** (`db-schema`, `er`, `uml-class`, `medallion`): the title of a table has round corners only at the top.
- **marimekko**: each part has its name, so the reader does not need to compare colours.
- **bar** with two series: the focal bar keeps the colour of its series, and gets an outline.
- **sequence**: in an `alt`, an item is not active between its answer and the start of the second case.
- **architecture**: a private endpoint looks different from a service. **architecture-delta**: a new arrow is thicker.
- **arc-diagram**: each arc has an arrowhead. **sbgn**: the sign for a process in the legend is neutral.
- **Legends**: `comparison` shows the five circles, `box-plot` says that its line is without the outliers, and `schedule-network` explains its numbers.
- **The reason of `focal`** stays away from an arrow that leaves the box. In `mindmap`, `scatter` and `beeswarm` it is not on the same line as the name.
- **axonometric-plan**: the name of a room stays in the room, if there is space. **radar**: fewer numbers of the scale are missing.
- **Numbers**: `box-plot` shows all its numbers, also those of a small box. `streamgraph` gives a warning if a number does not fit. A new test makes sure that no number of a chart disappears silently.
- **loop**: only a station with `writes` has a line to the centre. The lowest arrow does not go through the legend.
- **The reason of `focal`** starts on a new line in `loop`, `tree`, `org-chart`, `process`, `high-level` and `event-modeling`.
- **Labels**: the label of an arrow is not between two arrows that are near each other, if there is a different place. In `wardley`, a name is in the column of its component.
- **procedure-chart**: the arrow for copied data goes to the new document. **architecture-delta**: only the new version has the sign CHANGED.
- **Legends**: `schedule-network` explains the dashed border, `decision-tree` the triangle, and `architecture` the usual arrow. The letters of `raci` look the same as in the table. In `service-blueprint`, each line between the rows has its name.
- **New**: `hollow` for a part in `exploded`, `x "minutes"` in `ridgeline`, and a third text for the name of an axis in `quadrant`.
- **Examples**: some texts said something that the drawing did not show. They are correct now.

Please [report a fault](https://github.com/ThomasRohde/ddc/issues/new/choose), also a small one.

## 0.5.0

This version has the last changes to the language before 1.0.0. A correct text from version 0.4.0 is still correct, and all drawings are the same.

- **What stays the same**: [docs/PROMISE.md](https://github.com/ThomasRohde/ddc/blob/main/docs/PROMISE.md) says what does not change after version 1.0.0. New tests check it for each change.
- **Help**: each rule that can give an error is now in the help of the type, such as the number of columns and levels. Many words have an explanation that was missing, and the examples of numbers are correct: `visible 0.8`, not `visible 10`.
- **Agents**: new agents that had only the command wrote 73 of 74 texts correctly at the first try. With version 0.4.0, it was 67.
- **Code**: `compile` also accepts a full style of an older version, if the style has no value for a new part.
- There is a [guide](https://github.com/ThomasRohde/ddc/blob/main/CONTRIBUTING.md) for people who want to help, and a form for faults.

## 0.4.0

This version is for daily work. All drawings are the same as in 0.3.0.

- **Markdown**: `ddc README.md` finds the diagrams in a Markdown file, and puts each drawing below its text. Run it again after a change. See `ddc help markdown`.
- **Many files**: `ddc docs` draws a folder, and `ddc a.dd b.dd -o drawings` puts the drawings in a different folder. `--format` selects SVG, HTML, PowerPoint or PNG. `ddc check` also reads folders and Markdown files.
- **`--watch`** draws again each time that you save a file.
- **`--embed-fonts`** puts the fonts in the SVG or HTML file, so that it looks the same everywhere. A drawing for Markdown always has them.
- **PNG**: `-o diagram.png` makes a picture, if the package `@resvg/resvg-js` is installed.
- **Your own words**: `words` in a style changes the words of the program, such as those in the legend. `docs/danish.json` has all of them in Danish.
- **Code**: `compile` accepts a small change of a style. `diagram-design-compiler/fonts` has `embedFonts`, and `diagram-design-compiler/png` has `toPng`.

## 0.3.0

This version is about reliability and speed. Some flowcharts, swimlanes and sequences look a little different.

- **Speed**: the largest architecture diagrams took about 20 seconds. Now they take about 1 second.
- **No stops**: some texts stopped the program with a stack trace. Now each one gives an error with a line number: an arrow between two networks without `peering`, an arrow to a stage, a copy to a document that does not exist yet, an empty name, and a treemap part that is too small to see.
- **A fault in the program** has its own message and exit code 4, and `"fault": true` in JSON. Thus an agent knows that its text is not the cause.
- **`flowchart` and `swimlane`**: the answer to a question, such as "No", is near the question, also on a long line.
- **`sequence`**: a `store` and a `security` item have their own look, and the legend explains them.
- The editor on the [website](https://thomasrohde.github.io/saydraw/) draws in the background, so the page always reacts.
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
- The [website](https://thomasrohde.github.io/saydraw/) has an editor and a gallery. You can try `ddc` there without an installation.

## 0.1.0

The first version. It draws all 54 types of diagram-design and 6 other types, as SVG, HTML or PowerPoint, in 4 styles.
