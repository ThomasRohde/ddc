import re
s = open("out.html", encoding="utf-8").read()
for i in range(9):
    s, n = re.subn(r'fill="#2d3142"( data-unit-cell="filled" data-unit-index="%d"/>)' % i, r'fill="#bf4520"\1', s)
    assert n == 1, i
F = "font-family=\"'Geist', system-ui, sans-serif\""
def t(x, y, size, text, fill="#2d3142", w=400):
    return f'<text x="{x}" y="{y}" fill="{fill}" font-size="{size}" font-weight="{w}" {F}>{text}</text>\n'
def sw(y, a):
    return f'<rect x="376" y="{y}" width="14" height="14" rx="2" {a}/>\n'
side = (t(374, 72, 60, "9", "#bf4520", 600)
  + sw(91, 'fill="#bf4520"') + t(398, 102.5, 13, "Solar panels and a battery", w=600)
  + sw(145, 'fill="#2d3142"') + t(398, 156.5, 13, "28 solar panels only")
  + sw(173, 'fill="rgba(45,49,66,0.03)" stroke="rgba(45,49,66,0.25)" stroke-width="0.8"') + t(398, 184.5, 13, "63 no solar panels")
  + t(376, 224, 12, "37 of 100 households in our", "#4f5d75")
  + t(376, 240, 12, "street have solar panels", "#4f5d75"))
s, n = re.subn(r'<text .*</text>\s*(?=</svg>)', lambda m: side, s, flags=re.S)
assert n == 1
s, n = re.subn(r'<p class="eyebrow">.*?</p>', '<p class="eyebrow">Our street: 1 square = 1 household</p>', s)
assert n == 1
open("out.html", "w", encoding="utf-8").write(s)
