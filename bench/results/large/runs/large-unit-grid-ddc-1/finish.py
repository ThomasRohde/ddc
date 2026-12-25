# ddc can highlight one square only: colour the first 9 and label them.
import re
s=open('out.html',encoding='utf-8').read()
def sub(p,r,s,n=1):
    s,c=re.subn(p,r,s,flags=re.S); assert c==n,(p,c); return s
for i in range(9):
    s=sub(r'fill="#2d3142"( data-unit-cell="filled" data-unit-index="%d")'%i,r'fill="#bf4520"\1',s)
m=re.search(r'<text [^>]*data-unit-percent.*?63 remaining</text>',s,re.S); b=m[0]
solar=b.replace('37%','37').replace('63 remaining','63 have no solar panels').replace(' data-unit-percent="true"','')
bat=b.replace('37%','9').replace(' data-unit-percent="true"','').replace('Have solar panels','Also have a battery').replace('37 of 100 households','9 of the 37 with solar panels')
bat=sub(r'\s*<text [^>]*>63 remaining</text>','',bat).replace('#2d3142','#bf4520')
s=s.replace(b,'<g transform="translate(0 -78)">'+bat+'</g>\n<g transform="translate(0 70)">'+solar+'</g>')
open('out.html','w',encoding='utf-8').write(s)
