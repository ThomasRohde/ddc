"""Build out.html. 1 model unit = 2 cm. Run: python -B build.py"""
import importlib.util, math, sys
from pathlib import Path
R = Path(__file__).resolve().parents[3] / "diagram-design"
sys.path.insert(0, str(R / "scripts"))
s = importlib.util.spec_from_file_location("b", R / "scripts/build-axonometric-plan-examples.py")
b = importlib.util.module_from_spec(s); sys.modules["b"] = b; s.loader.exec_module(b)
from axonometry import *
sk = SKINS["light"]; T = 6
plate = Rect(0, 0, 400, 250)
rooms = [b.Room("Work area", "500 × 500 cm", Rect(0, 0, 250, 250), (60, 170)),
         b.Room("Paint room", "288 × 500 cm", Rect(256, 0, 400, 250), (328, 144), True)]
# name, size, rect, height, kind, label floor point
items = [("Workbench", "240 × 80 cm", Rect(16, 8, 136, 48), 14, "furniture", (76, 86)),
         ("Cupboard", "100 × 50 cm", Rect(174, 8, 224, 33), 32, "furniture", (197, 71)),
         ("Saw", "120 × 90 cm", Rect(150, 132, 210, 177), 14, "furniture", (180, 213)),
         ("Drying rack", "200 × 60 cm", Rect(278, 10, 378, 40), 30, "rack", (328, 78)),
         ("Sink", "60 × 50 cm", Rect(362, 212, 392, 237), 14, "furniture", (306, 214))]
boxes = [b.Box(r, h, k) for _, _, r, h, k, _ in items] + [b.Box(Rect(250, 0, 256, 250), 22, "wall")]
sink = boxes[4]
P0 = Proj(0, 0); pts = prism(P0, plate, 0, T)["poly"]
for x in boxes: pts += prism(P0, x.rect, T, T + x.h)["poly"]
xs, ys = zip(*pts)
ox = round((500 - (min(xs) + max(xs)) / 2) / 4) * 4
oy = math.ceil((48 - min(ys)) / 4) * 4
P = Proj(ox, oy); vh = math.ceil((oy + max(ys) + 72) / 4) * 4
o = [f'<rect width="100%" height="100%" fill="{sk["paper"]}"/>', f'<g data-axo-plan data-origin="{ox} {oy}">']
pr, body = solid(P, plate, 0, T, sk, sk["shade"], sk["sil"], sk["inner"])
o.append(f'<g data-plate data-rect="{plate.attr()}" data-z="0" data-t="{T}">' + "".join(body + finish(pr, sk["sil"], sk["inner"])) + "</g>")
for r in rooms:
    t = f'<path d="{outline(P, r.rect, T)}" fill="rgba({sk["acc_rgb"]},0.12)"/>' if r.focal else ""
    o.append(f'<g data-room data-name="{r.name}" data-rect="{r.rect.attr()}"{" data-focal" if r.focal else ""}>{t}</g>')
for x in b.depth_sort(P, boxes, T):
    g = b.draw_box(P, x, T, sk, "light")
    if x is sink:  # basin
        g = g[:-4] + f'<path d="{outline(P, x.rect.inset(4), T + x.h)}" fill="{sk["well"]}" stroke="{sk["inner"]}" stroke-width="0.6"/></g>'
    o.append(g)
def label(x, y, name, size):
    return (f'<text x="{f(x)}" y="{f(y - 1)}" text-anchor="middle" fill="{sk["ink"]}" font-size="12" font-weight="600" font-family="\'Geist\', sans-serif">{name}</text>'
            f'<text x="{f(x)}" y="{f(y + 11)}" text-anchor="middle" fill="{sk["muted"]}" font-size="9" font-family="\'Geist Mono\', monospace">{size}</text>')
for n, d, *_, at in items: o.append(label(*P.iso(*at, T), n, d))
for r in rooms: o.append(b.tag(P, sk, r.name, r.sub, r.tag_at, T, r.focal))
x, y = P.iso(253, 0, T + 22)
o.append(label(x + 12, y - 20, "Wall", "12 cm thick"))
o.append("</g>")
o.append(f'<text x="{f(ox + min(xs))}" y="{vh - 28}" fill="{sk["muted"]}" font-size="9" font-family="\'Geist Mono\', monospace">Floor 800 × 500 cm. Footprints to scale; positions and heights assumed. Outer walls and doors not drawn.</text>')
Path(__file__).with_name("out.html").write_text(MINIMAL.format(font=FONT_LINK, slug="out", vh=vh, eyebrow="Axonometric plan",
    title="Small workshop · The paint room", desc="Axonometric plan of a workshop with a workbench, cupboard and saw in the work area, and a drying rack and sink in the paint room, the focal room behind a dividing wall.",
    body="\n        ".join(o), **{k: sk[k] for k in ("paper", "ink", "muted", "accent")}), encoding="utf-8")
