import sys
src,out=sys.argv[1:]
t=open(src,encoding='utf-8').read()
rooms=["Ships","Maps","Coins","Toys","Garden"]
data={"Friday":[120,45,18,90,60],"Saturday":[210,80,25,260,140],"Sunday":[190,75,22,310,175]}
op=lambda v:round(.07+(v-18)/(260-18)*.57,3)
X,Y,W,H,G=88,48,168,104,4
S="font-family=\"'Geist', sans-serif\""
o=[]
def tx(x,y,s,size,fill="#2d3142",anchor="middle",w=400,extra=""):
    o.append(f'<text x="{x}" y="{y}" fill="{fill}" font-size="{size}" font-weight="{w}" {S} text-anchor="{anchor}"{extra}>{s}</text>')
o.append('<rect width="100%" height="100%" fill="#f5f5f5"/>')
for c,r in enumerate(rooms): tx(X+c*(W+G)+W//2,32,r,16,w=600,extra=f' data-col="{r}"')
o.append('<!-- Ink opacity is linear, 0.07 at 18 guests to 0.64 at 260. Focal cell is outside the ramp. Value text takes the color with the better contrast. -->')
for r,(d,vs) in enumerate(data.items()):
    y=Y+r*(H+G)
    tx(X-12,y+H//2+5,d,16,anchor="end",w=600,extra=f' data-row-label="{d}"')
    for c,v in enumerate(vs):
        x=X+c*(W+G); f=v==310
        box=f'x="{x}" y="{y}" width="{W}" height="{H}"'
        o.append(f'<rect {box} fill="#f5f5f5"/>')
        style='data-focal="true" ' if f else ''
        fill='fill="rgba(191,69,32,0.85)" stroke="#bf4520" stroke-width="1.2"' if f else f'fill="rgba(45,49,66,{op(v)})"'
        o.append(f'<rect data-row="{d}" data-col="{rooms[c]}" data-value="{v}" {style}{box} {fill}/>')
        if f:
            tx(x+W//2,y+56,v,40,"#111111",w=600); tx(x+W//2,y+80,"too many guests",16,"#111111",w=500)
        else: tx(x+W//2,y+H//2+10,v,28,"#f5f5f5" if v==260 else "#2d3142",w=600)
o.append('<!-- Legend -->')
ly=400
tx(X,ly+13,"Fewer, 18",12,"#4f5d75","start")
for i in range(6):
    v=18+i*242/5; b=f'x="{X+64+i*28}" y="{ly}" width="28" height="16"'
    o.append(f'<rect {b} fill="#f5f5f5"/><rect {b} fill="rgba(45,49,66,{op(v)})"/>')
tx(X+64+168+12,ly+13,"More, 260",12,"#4f5d75","start")
fx=X+3*(W+G)
o.append(f'<rect x="{fx}" y="{ly}" width="28" height="16" fill="#f5f5f5"/><rect x="{fx}" y="{ly}" width="28" height="16" fill="rgba(191,69,32,0.85)" stroke="#bf4520" stroke-width="1"/>')
tx(fx+40,ly+13,"Toys on Sunday, 310 (not on the gray scale)",12,"#4f5d75","start")
title="Toys has too many guests on Sunday"
head,tail=t.split('<svg viewBox',1)
svg=f'''<svg viewBox="0 0 960 432" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="out-title out-desc">
        <title id="out-title">{title}</title>
        <desc id="out-desc">Heatmap of museum guests by day and room: Toys on Sunday is highest at 310 guests, ahead of Toys on Saturday at 260, while Coins stays between 18 and 25.</desc>
        '''+"\n        ".join(o)+'\n      </svg>'
h=head+svg+tail.split('</svg>',1)[1]
h=h.replace("<title>Diagram</title>",f"<title>{title}</title>").replace("[Type] · Diagram Design","Museum guests by day and room").replace("[Diagram title]",title)
h=h.replace("      <!-- Replace [diagram-slug] with a unique slug for this diagram before export. -->\n","").replace("    <!-- Replace [diagram-slug] with a unique slug for this diagram before export. -->\n","").replace("font-size: 0.66rem","font-size: 0.8rem").replace("letter-spacing: 0.18em","letter-spacing: 0.1em")
open(out,'w',encoding='utf-8').write(h)
