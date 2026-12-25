# ddc 0.1.0 limits radar to 5 criteria. This keeps the page and look of its
# 5-axis output (five-axes.html) and redraws the SVG content with 6 axes.
import math, re
C=["Sweet","Sour","Firm","Juicy","Storage","Colour"]
S={"Elstar":[7,6,6,8,4,7],"Granny":[3,9,9,6,9,5],"Aroma":[6,7,5,7,6,8]}
ST={"Elstar":("rgba(94,122,155,0.08)","#5e7a9b",1.6),"Aroma":("rgba(124,143,111,0.08)","#7c8f6f",1.6),"Granny":("rgba(191,69,32,0.18)","#bf4520",2.4)}
SANS="'Geist', system-ui, sans-serif"; MONO="'Geist Mono', ui-monospace, monospace"
cx,cy,R=280,248,200
def pt(i,v):
    a=math.radians(-90+60*i); return round(cx+R*v/10*math.cos(a),2),round(cy+R*v/10*math.sin(a),2)
def poly(vs): return "M "+" L ".join("%g %g"%pt(i,v) for i,v in enumerate(vs))+" Z"
o=[]
def text(x,y,t,fill="#2d3142",size=12,w=600,f=SANS,a="start"):
    o.append(f'<text x="{x:g}" y="{y:g}" fill="{fill}" font-size="{size}" font-weight="{w}" font-family="{f}" text-anchor="{a}">{t}</text>')
def path(d,s,extra=""):
    o.append(f'<path d="{d}" fill="{s[0]}" stroke="{s[1]}" stroke-width="{s[2]}" stroke-linejoin="round"{extra}/>')
def line(x1,y1,x2,y2,op): o.append(f'<line x1="{x1:g}" y1="{y1:g}" x2="{x2:g}" y2="{y2:g}" stroke="rgba(45,49,66,{op})" stroke-width="0.8"/>')
for v in (2,4,6,8,10): path(poly([v]*6),("none","rgba(45,49,66,0.14)",0.8))
for i in range(6): line(cx,cy,*pt(i,10),0.16)
for n in ("Aroma","Elstar","Granny"): path(poly(S[n]),ST[n],f' data-name="{n}"')
for i,v in enumerate(S["Granny"]):
    x,y=pt(i,v); o.append(f'<circle cx="{x:g}" cy="{y:g}" r="4" fill="#bf4520"/>')
for v in (2,4,8,10): text(273,cy-R*v/10+12,v,"#4f5d75",9.5,400,MONO,"end")  # 6 would sit on the lines
for i,c in enumerate(C):
    x,y=pt(i,10.8)
    text(x,{0:34.7,3:470}.get(i,y+4),c,a=("middle","start","start","middle","end","end")[i])
X=[699,741,783,831,891,945]
for x,c in zip(X,C): text(x,165.88,c,"#4f5d75",9.5,400,MONO,"end")
line(563,178.88,945,178.88,0.12)
for n,y in (("Elstar",202),("Granny",240),("Aroma",292)):
    col="#bf4520" if n=="Granny" else "#2d3142"
    path(f"M 563 {y-10} h 22 v 12 h -22 Z",ST[n])
    text(599,y,n,col)
    for x,v in zip(X,S[n]): text(x,y,v,col,11,600,MONO,"end")
text(599,260,"The one we want to plant","#bf4520",11.5,500)
line(563,216.88,945,216.88,0.12); line(563,269.25,945,269.25,0.12)
h=open("five-axes.html",encoding="utf-8").read()
bg='<rect width="100%" height="100%" fill="#f5f5f5"/>'
a=h.index(bg)+len(bg); b=h.index("</svg>")
h=h[:a]+"\n"+"\n".join(o)+"\n"+h[b:]
h=h.replace('viewBox="0 0 916 476"','viewBox="0 0 970 500"').replace("min-width: 916px","min-width: 970px").replace("five-title","apples-title").replace("five-desc","apples-desc")
open("out.html","w",encoding="utf-8").write(h)
