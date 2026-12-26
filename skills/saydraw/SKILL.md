---
name: saydraw
description: Draws diagrams and charts from a short text, as SVG, HTML, PNG or editable PowerPoint. Use it when someone asks for a diagram of a system, a process, data, a plan or numbers (architecture, sequence, flowchart, swimlane, ER, state, network, Gantt, roadmap, org chart, Sankey, waterfall and about 90 more), wants a diagram in a README or in slides, or wants to change a .dd file.
license: MIT
---

# Draw a diagram with Saydraw

You write what the diagram means. The program calculates the layout, so do not write SVG or positions yourself.

The program needs Node 20 or later, and no installation. In all commands below, `saydraw` is:

```sh
npx -y saydraw@1
```

Its first name was `ddc`. A file or a block with that name still works.

## Steps

1. If you do not know which type fits, run `saydraw help types`. It has one line for each type.
2. Run `saydraw help <type>`, such as `saydraw help sequence`. It has the lines, the limits and an example. Do not write from memory: this language is not Mermaid.
3. Write the text in a file, such as `orders.dd`. Use only facts that you know. If a fact is missing, leave it out or ask.
4. Run `saydraw orders.dd`. This writes `orders.svg`. An error has a line number and a correction: make the correction and run it again.
5. Look at the drawing. For a picture that you can open, run:

   ```sh
   npx -y -p saydraw@1 -p @resvg/resvg-js saydraw orders.dd -o orders.png
   ```

   If the drawing is not clear, change the text: remove what the reader does not need, mark the most important part with `focal`, or select a different type.
6. Give the person the drawing and the `.dd` file. They can change the text later.

## What the person wants

| They want | Do this |
| --- | --- |
| A slide that they can edit | `saydraw orders.dd -o orders.pptx` |
| A page to open or to send | `saydraw orders.dd -o orders.html` |
| A diagram in a README or in documentation | Put the text in the Markdown file, then run `saydraw README.md`. See `saydraw help markdown` |
| A different look | `saydraw orders.dd --style signal`. `saydraw styles` shows all styles |
| The colours of their company, or a certain taste | Give a colour and a few words: `saydraw orders.dd --style "#005f73 round dark"`. For full control, write a style file. See `saydraw help styles` |
| Their Mermaid, PlantUML, Graphviz or D2 diagram in a different look, or as a slide | `saydraw import old.mmd -o orders.dd` changes it into a text for this program. See `saydraw help import` |
| A different language in the legend | The style file has `words`. See `saydraw help styles` |
| A change to a diagram | Change the `.dd` file and draw it again. Do not edit the SVG |

`saydraw help language` has the rules for all types, and `saydraw help` has all the options.
