# Notice

The diagram types, the drawing rules and the look of the `editorial` and `editorial-dark` styles come from [diagram-design](https://github.com/cathrynlavery/diagram-design) by Cathryn Lavery. The tests also use some of its scripts, without changes. They are in `test/vendor` in the repository.

diagram-design has this license:

    MIT License

    Copyright (c) 2025 Cathryn Lavery

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

The layout of `capability-map` is CapViz Flush, from [CapViz](https://github.com/ThomasRohde/CapViz) by Thomas Klok Rohde. A copy of its engine is in `src/capviz` in the repository. CapViz has this license:

    MIT License

    Copyright (c) 2026 Thomas Klok Rohde

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

## Fonts

`src/fonts-data.ts` has parts of these fonts, so that a drawing can have them in it. `scripts/fonts.py` made them from the files in [Google Fonts](https://github.com/google/fonts): one file for each weight, with the Latin and Cyrillic letters. Their license is the SIL Open Font License 1.1, in [LICENSE-OFL.txt](LICENSE-OFL.txt).

| Font | Copyright |
|---|---|
| Geist | Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font.git) |
| Geist Mono | Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font.git) |
| Inter | Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter) |
| Instrument Serif | Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif) |
| Literata | Copyright 2017 The Literata Project Authors (https://github.com/googlefonts/literata) |
| Nunito | Copyright 2014 The Nunito Project Authors (https://github.com/googlefonts/nunito) |
| Patrick Hand | Copyright (c) 2012 Patrick Wagesreiter (mail@patrickwagesreiter.at) |

## Icons

`src/icons.ts` has the shapes of 243 icons. `scripts/icons.ts` made them from the files of these projects. The colours are removed, and each shape has the same size.

| Source | License | Icons |
|---|---|---|
| [Tabler Icons](https://github.com/tabler/tabler-icons), Copyright (c) 2020-2026 Paweł Kuna | MIT | All icons that are lines |
| [Simple Icons](https://github.com/simple-icons/simple-icons) | CC0 1.0 | The product logos that are not in the lines below |
| [Apache Software Foundation](https://www.apache.org/), from Simple Icons | Apache 2.0 | `cassandra`, `kafka`, `spark`, `flink`, `airflow`, `nifi`, `superset`, `hive` |
| [Apache Hop](https://github.com/apache/hop) | Apache 2.0 | `hop` |
| [Devicon](https://github.com/devicons/devicon), Copyright (c) 2015 konpa | MIT | `spss`, `rstudio` |
| [log-z/logos](https://github.com/log-z/logos) | MIT | `redis`, `starrocks` |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:SAS_logo_horiz.svg) | Public domain | `sas` |

diagram-design collected many of these icons first, and gave the idea for the list. Some of its icons are not here, because their license is not clear.

The MIT license above also applies to the files from Tabler Icons, Devicon and log-z/logos, with the copyright of each project. The Apache license is at https://www.apache.org/licenses/LICENSE-2.0, and its text is in [LICENSE-APACHE.txt](LICENSE-APACHE.txt).

The logos are trademarks of their owners. They are here only to name a product in a diagram. This does not mean that the owner supports Saydraw.
