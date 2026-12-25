# Closes the vertical gaps in out.html as drawn by ddc. Only y positions change.
import re
GAP=40; TOP=25
s=open('out.html',encoding='utf-8').read()
parts=re.findall(r'<g data-part=.*?</g>\n</g>',s,re.S)
assert len(parts)==6
def shift(g,d):
    f=lambda v:f'{float(v)+d:g}'
    g=re.sub(r'([ML]) ([\d.]+) ([\d.]+)',lambda m:f'{m[1]} {m[2]} {f(m[3])}',g)
    return re.sub(r' (y|y1|y2|cy)="([^"]+)"',lambda m:f' {m[1]}="{f(m[2])}"',g)
y=TOP; d={}
for g in reversed(parts):               # top part first
    sil=re.search(r'<path d="([^"]+)"',g)[1]
    ys=[float(v) for v in re.findall(r'[ML] [\d.]+ ([\d.]+)',sil)]
    k=y-min(ys); d[re.search(r'data-part="([^"]+)',g)[1]]=k
    s=s.replace(g,re.sub(r' data-z="[^"]*"','',shift(g,k)))
    y+=max(ys)-min(ys)+GAP
H=round(y-GAP+TOP)
s=re.sub(r'(<line [^>]*y1=")([\d.]+)("[^>]*y2=")([\d.]+)("[^>]*data-role="trace")',
  lambda m:f'{m[1]}{float(m[2])+d["base"]:g}{m[3]}{float(m[4])+d["shade"]:g}{m[5]}',s)
s=re.sub(r'viewBox="0 0 568 \d+"',f'viewBox="0 0 568 {H}"',s)
s=re.sub(r' data-gap="[^"]*" data-origin="[^"]*"','',s)
open('out.html','w',encoding='utf-8').write(s); print(H,d)
