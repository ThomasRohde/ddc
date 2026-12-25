import re
s=open('out.html',encoding='utf-8').read()
a=s.index('<svg viewBox'); b=s.index('</svg>',a)
v=s[a:b]
GAP=48
parts=list(re.finditer(r'<g data-part="([^"]+)".*?</g>\s*</g>',v,re.S))
info=[]
for m in parts:
    d=re.search(r'<path d="([^"]+)"[^>]*silhouette',m[0])[1]
    ys=[float(y) for y in re.findall(r'[ML] [-\d.]+ ([-\d.]+)',d)]
    info.append((m,min(ys),max(ys)))
shift={}; y=None
for m,t,bm in sorted(info,key=lambda i:i[1]):
    nt=t if y is None else y+GAP
    shift[m[1]]=nt-t; y=nt+bm-t
base=shift['base']
print(shift, v[:parts[0].start()][-1500:])
head=v[:parts[0].start()]
# guide lines end at the base: move their lower ends with it
def g(m):
    return m[0] if float(m[2])<1000 else f'{m[1]}{float(m[2])+base:g}"'
head=re.sub(r'(<line [^>]*?y1=")([\d.]+)"',g,head)
h=float(re.search(r'viewBox="0 0 \S+ ([\d.]+)"',head)[1])
head=re.sub(r'(viewBox="0 0 \S+ )[\d.]+',lambda m:f'{m[1]}{h+base:g}',head)
out=head; pos=parts[0].start()
for m,_,_ in info:
    def mv(t,dy=shift[m[1]]):
        t=re.sub(r'([ML] [-\d.]+ )([-\d.]+)',lambda k:f'{k[1]}{float(k[2])+dy:g}',t)
        return re.sub(r'\b(y|y1|y2|cy)="([-\d.]+)"',lambda k:f'{k[1]}="{float(k[2])+dy:g}"',t)
    out+=v[pos:m.start()]+mv(m[0]); pos=m.end()
out+=v[pos:]
open('out.html','w',encoding='utf-8').write(s[:a]+out+s[b:])
