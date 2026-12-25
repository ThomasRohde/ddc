# Moves the parts of ddc's exploded drawing closer together. Shapes and scale do not change.
import re
CLEAR = 30  # empty space between two parts on the page
s = open('out.html', encoding='utf-8').read()
parts = re.findall(r'<g data-part="([^"]+)".*?<path d="([^"]+)"', s, re.S)
ext = {p: [float(y) for _, y in re.findall(r'[ML] (\S+) (\S+)', d)] for p, d in parts}
y, dy = 25, {}
for p, _ in reversed(parts):          # top to bottom
    dy[p] = y - min(ext[p]); y += max(ext[p]) - min(ext[p]) + CLEAR
for p in dy:
    s = s.replace(f'<g data-part="{p}"', f'<g transform="translate(0 {dy[p]:g})" data-part="{p}"')
top, base = parts[-1][0], parts[0][0]
s = re.sub(r'(<line x1="\S+" y1=")([\d.]+)(" x2="\S+" y2=")([\d.]+)("[^>]*data-role="trace")',
    lambda m: f'{m[1]}{float(m[2])+dy[base]:g}{m[3]}{float(m[4])+dy[top]:g}{m[5]}', s)
s = re.sub(r' data-(gap|origin|z)="[^"]*"', '', s)
s = re.sub(r'viewBox="0 0 (\d+) \d+"', lambda m: f'viewBox="0 0 {m[1]} {y-CLEAR+25:g}"', s)
open('out.html', 'w', encoding='utf-8', newline='\n').write(s)
