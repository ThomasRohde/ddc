# Styles

A style controls the look of a diagram. The text of the diagram does not name a style. You select it when you run the program:

```sh
saydraw diagram.dd --style blueprint
saydraw diagram.dd --style our-brand.json
```

| Style | Look |
| --- | --- |
| `editorial` | The original diagram-design look: quiet paper, thin lines and one orange accent. |
| `editorial-dark` | The original look on dark paper. |
| `blueprint` | A technical drawing: white lines on blue grid paper, square corners and capitals. |
| `signal` | A bold look for slides: solid colours, thick lines, round corners and large text. |
| `nordic` | A calm look: white cards, warm grey areas, deep blue and one bright blue focus. |

## Write your taste

A style can also be a colour and a few words. `saydraw` makes a complete style from them, for all types of diagram:

```sh
saydraw diagram.dd --style "#005f73 round dark"
saydraw diagram.dd --style "nordic #c2185b large"
saydraw styles "#005f73 round dark" > our-style.json
```

| Choice | Words |
| --- | --- |
| Colours | `#005f73` for the most important things, a second colour for the other boxes, `paper #fffaf0` and `ink #1b2a41` |
| Boxes | `outline`, `tint`, `solid` |
| Light | `light`, `dark` |
| Paper | `warm`, `cool` |
| Font | `sans`, `serif`, `mono`, `rounded`, `hand`, or `font "Avenir Next"` for a font on your computer |
| Corners | `sharp`, `soft`, `round` |
| Lines | `thin`, `medium`, `thick` |
| Text size | `small`, `large` |
| Small texts | `capitals`, `plain` |
| Background | `blank`, `grid`, `dots` |
| Space | `compact`, `roomy` |

You can start from a built-in style: write its name with the words. If a colour is not clear for text, `saydraw` changes it a little and tells you. `saydraw styles "..."` writes the full style as JSON. Save it and change each part.

You can try all this on [the website](https://thomasrohde.github.io/saydraw/).

## Make a style

Write a JSON file. `extends` names the style that you start from. Then write only the parts that change:

```json
{
  "extends": "signal",
  "name": "our-brand",
  "palette": { "accent": "#005f73", "link": "#5b3f8c" },
  "fonts": { "title": "Georgia, serif" },
  "shape": { "radius": 2 },
  "boxes": { "store": { "shape": "cylinder" } }
}
```

`saydraw` examines the style first. An unknown name, a wrong colour and text that is too weak to read are errors.

## Your own words

The program writes some words in a drawing, such as "Most important" in the legend or "Jan" on a time scale. `words` changes them:

```json
{ "extends": "signal", "words": { "Legend": "Forklaring", "Most important": "Vigtigst", "{day} {month}": "{day}. {month}" } }
```

A name in braces is a place for a number or a name. Keep it, but you can move it. `saydraw styles words` shows all the words. [danish.json](danish.json) has all of them in Danish: use it with `--style docs/danish.json`, or copy its `words` to your own style.

## Parts

| Part | Controls |
| --- | --- |
| `palette` | Seven colours: `paper`, `surface`, `ink`, `muted`, `soft`, `accent`, `link`. Write each one as a hex value with 6 digits. |
| `fonts` | Font lists for `title`, `sans` and `mono`. |
| `officeFonts` | One font for each of `title`, `sans` and `mono` in a PowerPoint file. PowerPoint cannot load web fonts, so use fonts that your readers have. |
| `em` | Average width of a character for each font, in em. Change it if your font is wide or narrow. |
| `webFonts` | Address of the web fonts for HTML pages. It can be empty. |
| `words` | Your own words in place of the words of the program. See below. |
| `background` | `plain`, `grid` or `dots`. |
| `text` | Font, size, weight, tracking, capitals and colour of each text role. `note` is the reason for the focus. |
| `boxes` | Fill, stroke, width, dash, radius and shape of each box role. In a chart, `deep` is the fill of the highest value: the same colour as `fill`, with a different opacity. `focal` is the look of the most important one. |
| `lines` | Stroke, width, dash and arrowhead of each line role. `focalWidth` is the width of the most important line. |
| `areas` | Fill, stroke and width of the shapes that are not boxes: bands, layers, the sides of a solid, and dots. `focal` and `focalStroke` are the colours of the most important one. |
| `tones` | At least six colours for the layers of a streamgraph. The largest layer gets the first one. |
| `series` | At least five colours for the lines of a chart with many series. The focal series always has the accent. |
| `focal` | What changes on the most important items. |
| `optional` | What changes on optional nodes. |
| `shape` | Corner radius of boxes, corner radius of arrows, and arrowhead length. |
| `node` | Smallest size of a node, the space around its text, and the alignment. With `tags`, each node in an architecture or a sequence has its kind in the corner, such as DATA. Without `tags`, the legend has the kinds. |

A colour is a palette name (`"ink"`), a palette name with an opacity (`"ink@0.05"`), a hex value or `"none"`. A shape is `rect`, `pill`, `cylinder` or `cut`.

The names of all roles are at the top of `src/scene.ts`. The full base style is in `src/styles/index.ts`.
