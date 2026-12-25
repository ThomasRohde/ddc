# ddc's "focal N" colours only square N. This colours squares 1-9 and labels all three groups.
import re
s = open('out.html', encoding='utf-8').read()
for i in range(9):
    s, n = re.subn(r'fill="#[0-9a-f]{6}"( data-unit-cell="filled" data-unit-index="%d")' % i, r'fill="#bf4520"\1', s)
    assert n == 1
F = '''font-family="'Geist', system-ui, sans-serif"'''
def group(y, size, num, head, sub, color, swatch):
    return (f'<rect x="388" y="{y-12}" width="12" height="12" rx="2" {swatch}/>\n'
            f'<text x="410" y="{y}" fill="{color}" font-size="{size}" font-weight="600" {F}>{num}</text>\n'
            f'<text x="410" y="{y+22}" fill="#2d3142" font-size="14" font-weight="600" {F}>{head}</text>\n'
            + (f'<text x="410" y="{y+39}" fill="#4f5d75" font-size="12" {F}>{sub}</text>\n' if sub else ''))
new = (group(106, 56, 9, 'Solar panels and a battery', '9 of the 37 with solar panels', '#bf4520', 'fill="#bf4520"')
     + group(202, 28, 28, 'Solar panels, no battery', '37 with solar panels in total', '#2d3142', 'fill="#2d3142"')
     + group(290, 28, 63, 'No solar panels', '', '#4f5d75', 'fill="#edeeee" stroke="#a9acb5" stroke-width="0.8"'))
a = s.index('<text x="385"'); b = s.index('</svg>', a)
s = s[:a] + new + s[b:]
open('out.html', 'w', encoding='utf-8').write(s)
