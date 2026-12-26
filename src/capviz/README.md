# CapViz Flush

This folder is a copy of the layout engine of [CapViz](https://github.com/ThomasRohde/CapViz) 1.2.0 (commit `08deb61`), by Thomas Klok Rohde. The license is MIT: see [NOTICE.md](../../NOTICE.md). `docs/algorithm.md` in CapViz describes the algorithm.

Saydraw has no dependencies at run time, so the engine is here as source. These are the only changes:

- The files are in one folder, and the imports end in `.ts`.
- `LayoutError` declares its fields in the class, because Node cannot run the short form.
- The `auto` revision and the `matched` algorithm are not here. `capability-map` uses only `flush`.

Do not improve the algorithm here. Change CapViz, and then copy the files again.
