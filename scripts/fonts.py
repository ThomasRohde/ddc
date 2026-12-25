# Makes src/fonts-data.ts: the fonts of the styles, for `--embed-fonts` and PNG. It needs `pip install fonttools`.
# python3 scripts/fonts.py <folder>     The folder has the files from https://github.com/google/fonts/tree/main/ofl:
#                                       Geist[wght].ttf, GeistMono[wght].ttf, Inter[opsz,wght].ttf, InstrumentSerif-Regular.ttf,
#                                       Literata[opsz,wght].ttf, Nunito[wght].ttf and PatrickHand-Regular.ttf
import base64, io, os, sys, zlib
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONTS = [('Geist', 'Geist[wght].ttf', [400, 500, 600, 700]), ('Geist Mono', 'GeistMono[wght].ttf', [400, 500, 600, 700]), ('Inter', 'Inter[opsz,wght].ttf', [400, 500, 600, 700]), ('Instrument Serif', 'InstrumentSerif-Regular.ttf', [400]),
         ('Literata', 'Literata[opsz,wght].ttf', [400, 600]), ('Nunito', 'Nunito[wght].ttf', [400, 600, 700]), ('Patrick Hand', 'PatrickHand-Regular.ttf', [400])]
# Latin, Greek and Cyrillic letters, and the signs that the layouts write.
CHARS = [*range(0x20, 0x7f), *range(0xa0, 0x250), *range(0x370, 0x530), *range(0x1e00, 0x1f00), *range(0x2010, 0x20d0), *range(0x2100, 0x2300), *range(0x25a0, 0x2600)]
KEEP = {'head', 'hhea', 'maxp', 'OS/2', 'hmtx', 'cmap', 'loca', 'glyf', 'name', 'post', 'GPOS'}

lines = []
for family, file, weights in FONTS:
    for weight in weights:
        font = TTFont(os.path.join(sys.argv[1], file), recalcTimestamp=False)
        if 'fvar' in font: font = instantiateVariableFont(font, {'wght': weight, **({'opsz': 14} if any(a.axisTag == 'opsz' for a in font['fvar'].axes) else {})})
        o = Options(); o.layout_features = ['kern']; o.hinting = False; o.name_IDs = [0, 1, 2, 4, 6, 13, 14]; o.notdef_outline = True; o.drop_tables += ['STAT', 'GSUB', 'GDEF', 'DSIG', 'meta', 'gasp', 'prep', 'fpgm', 'cvt ']
        s = Subsetter(o); s.populate(unicodes=CHARS); s.subset(font)
        for t in [t for t in font.keys() if t not in KEEP and t != 'GlyphOrder']: del font[t]
        for n in list(font['name'].names):
            if n.nameID == 1: n.string = family
            if n.nameID == 2: n.string = 'Regular'
        font['OS/2'].usWeightClass = weight; font['post'].formatType = 3.0
        out = io.BytesIO(); font.save(out); raw = out.getvalue()
        c = zlib.compressobj(9, zlib.DEFLATED, -15); data = c.compress(raw) + c.flush()
        print(family, weight, len(raw), len(data), file=sys.stderr)
        lines.append("  { family: '%s', weight: %d, data: '%s' }," % (family, weight, base64.b64encode(data).decode()))
print("// Made by scripts/fonts.py. TrueType fonts, compressed with deflate. Their license is the SIL Open Font License: see NOTICE.md.")
print("export const FONTS: { family: string; weight: number; data: string }[] = [\n%s\n];" % '\n'.join(lines))
