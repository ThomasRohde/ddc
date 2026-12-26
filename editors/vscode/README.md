# Saydraw: diagrams from text

Write what a diagram means, and see the drawing next to the text.

![A person types a text, and an architecture diagram grows below it](https://raw.githubusercontent.com/ThomasRohde/saydraw/main/docs/hero/demo.gif)

1. Make a file with a name that ends in `.dd`.
2. Write a diagram, such as this one:

   ```
   architecture "Payments"
   about "A web client pays through one service."

   input web "Web client"
   service pay "Payment service" focal
   store db "Ledger" "postgres"

   web -> pay "HTTPS"
   pay -> db "WRITE"
   ```

3. Select the preview button at the top right, or run **Saydraw: Show the drawing**.

The extension also does this:

- It shows errors in the text while you type. Each error has a correction.
- It draws the ` ```Saydraw ` blocks in the usual Markdown preview of VS Code.
- **Saydraw: Select a style** changes the look. You can also give the path of your own style file in the setting `saydraw.style`.
- **Saydraw: Save the drawing** writes SVG, HTML, or a PowerPoint slide with shapes that you can edit.

You need no other program. The drawing is made on your computer. The preview gets its fonts from Google Fonts.

See all [101 types](https://thomasrohde.github.io/saydraw/gallery/) and the [language](https://github.com/ThomasRohde/saydraw/blob/main/docs/REFERENCE.md).
