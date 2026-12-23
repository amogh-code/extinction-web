"""Own drawings: fishes from a handful of measurements, plants grown by simple rules.
Every function returns an SVG string, black on nothing, like the PhyloPic silhouettes."""
import math,random
def svg(body,w=260,h=260): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -40 {w+110} {h+70}" width="{w+110}" height="{h+70}">{body}</svg>'
def P(d,**k): return f'<path d="{d}" '+' '.join(f'{a.replace("_","-")}="{b}"' for a,b in k.items())+'/>'
def poly(pts): return 'M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+'Z'

def fish(d=.32,peak=.35,stem=.09,tail='fork',t=.3,dorsal=((.3,.8,.12,'spiny'),),anal=((.62,.82,.09,'soft'),),snout=1.0,bill=0,lower=0,pelvic=.38,barb=False,spots=0,bars=0,line=0,arch=.5,chin=.5,eye=.018,big=0):
    L=210;x0=24+bill*L;L=L-bill*L;cy=130
    def half(u):  # body half-depth along the length
        if u<peak: r=math.sin(math.pi/2*(u/peak)**(.62*snout))
        else:
            q=(u-peak)/(1-peak);r=(1-stem/d)*(math.cos(math.pi*q)+1)/2+stem/d
        return r*d*L
    n=60;top=[(x0+u*L,cy-half(u)*arch) for u in [i/n for i in range(n+1)]];bot=[(x0+u*L,cy+half(u)*chin) for u in [i/n for i in range(n+1)]]
    out=[P(poly(top+bot[::-1]))]
    ex=x0+L;sh=stem*L*.5;tl=t*L*.62;th=t*L*.55
    if tail=='fork': pts=f'M{ex-4} {cy-sh} Q{ex+tl*.4} {cy-th*.6} {ex+tl} {cy-th} Q{ex+tl*.55} {cy-th*.2} {ex+tl*.45} {cy} Q{ex+tl*.55} {cy+th*.2} {ex+tl} {cy+th} Q{ex+tl*.4} {cy+th*.6} {ex-4} {cy+sh}Z'
    elif tail=='lunate': pts=f'M{ex-4} {cy-sh} Q{ex+tl*.2} {cy-th*.7} {ex+tl*.9} {cy-th*1.25} Q{ex+tl*.35} {cy-th*.3} {ex+tl*.28} {cy} Q{ex+tl*.35} {cy+th*.3} {ex+tl*.9} {cy+th*1.25} Q{ex+tl*.2} {cy+th*.7} {ex-4} {cy+sh}Z'
    elif tail=='round': pts=f'M{ex-4} {cy-sh} Q{ex+tl*.3} {cy-th*.75} {ex+tl*.7} {cy-th*.62} Q{ex+tl*1.05} {cy} {ex+tl*.7} {cy+th*.62} Q{ex+tl*.3} {cy+th*.75} {ex-4} {cy+sh}Z'
    else: pts=f'M{ex-4} {cy-sh} Q{ex+tl*.4} {cy-th*.7} {ex+tl*.85} {cy-th*.8} Q{ex+tl*.72} {cy} {ex+tl*.85} {cy+th*.8} Q{ex+tl*.4} {cy+th*.7} {ex-4} {cy+sh}Z'
    out.append(P(pts))
    rays=[]
    def fin(a,b,h,kind,side):
        k=arch if side<0 else chin;m=14;pt=[]
        for i in range(m+1):
            u=a+(b-a)*i/m;q=i/m;base=cy+side*(half(min(u,1))*k-2)
            if kind=='spiny': r=(math.sin(math.pi*min(1,q*1.15+.12))**.6)*(1 if i%2 else .8)
            elif kind=='spike': r=max(0,1-q)**1.3 if i else .1
            elif kind=='sail': r=math.sin(math.pi*(q*.8+.2))**.5*(.7+.5*q)
            else: r=math.sin(math.pi*(q*.82+.1))**.7*(1.1-.45*q)
            px=x0+(u+h*.55*(.4+q*.6))*L;pt.append((px,base+side*h*L*r))
            if i%2==0 and 0<i<m: rays.append((x0+u*L,base+side*3,px,base+side*h*L*r*.92))
        s=[(x0+a*L,cy+side*(half(a)*k-3))]+pt+[(x0+min(b,1)*L,cy+side*(half(min(b,1))*k-3))]
        out.append(P(poly(s)))
    for f in dorsal: fin(*f,-1)
    for f in anal: fin(*f,1)
    if pelvic:
        x=x0+pelvic*L;y=cy+half(pelvic)*chin-3;s=.13*L*max(.6,min(1.2,d/.3));out.append(P(f'M{x} {y} Q{x+s*.3} {y+s*.8} {x+s*.95} {y+s*.85} Q{x+s*.75} {y+s*.25} {x+s*.55} {y-2}Z'))
    if bill: out.append(P(f'M{x0-bill*230} {cy-1} L{x0+16} {cy-half(.09)*arch} L{x0+16} {cy+half(.09)*chin} L{x0-bill*(60 if lower else 225)} {cy+3}Z'))
    if lower: out.append(P(f'M{x0-lower*230} {cy+3} L{x0+16} {cy} L{x0+16} {cy+half(.09)*chin} Z'))
    if barb: out.append(P(f'M{x0+8} {cy+4} q-6 14 -12 18 M{x0+12} {cy+6} q0 14 -4 20',fill='none',stroke='#000',stroke_width=2))
    cut=[]
    for a,b,c,e in rays: cut.append(P(f'M{a:.1f} {b:.1f}L{c:.1f} {e:.1f}',stroke='#fff',stroke_width=1.1,opacity=.75))
    gx=x0+.24*L;g=half(.24);cut.append(P(f'M{gx-4} {cy-g*arch*.6} Q{gx+9} {cy} {gx-6} {cy+g*chin*.72}',fill='none',stroke='#fff',stroke_width=2))
    px=x0+.29*L;py=cy+half(.29)*chin*.22;s=.11*L;cut.append(P(f'M{px} {py} Q{px+s*.7} {py-s*.28} {px+s} {py+s*.12} Q{px+s*.6} {py+s*.42} {px} {py+4}',fill='none',stroke='#fff',stroke_width=1.6))
    cut.append(f'<circle cx="{x0+.1*L+4}" cy="{cy-half(.11)*arch*.34}" r="{max(3,eye*L)}" fill="#fff"/>')
    rnd=random.Random(int(d*1e4)+spots*7+bars)
    for _ in range(spots):
        u=rnd.uniform(.34,.92);v=rnd.uniform(-.75,.55);cut.append(f'<circle cx="{x0+u*L:.1f}" cy="{cy+v*half(u)*(arch if v<0 else chin):.1f}" r="{rnd.uniform(1.6,3.2):.1f}" fill="#fff"/>')
    for i in range(bars):
        u=.34+.58*i/max(1,bars-1);h=half(u);cut.append(P(f'M{x0+u*L} {cy-h*arch*.88} Q{x0+u*L+5} {cy} {x0+u*L} {cy+h*chin*.7}',fill='none',stroke='#fff',stroke_width=2.6,opacity=.8))
    for i in range(line):
        o=(i-(line-1)/2)*half(peak)*.32;cut.append(P(f'M{x0+.32*L} {cy+o-3} Q{x0+.6*L} {cy+o-6} {x0+.98*L} {cy+o*.25}',fill='none',stroke='#fff',stroke_width=1.7,opacity=.85))
    if big: cut.append(f'<circle cx="{x0+.86*L}" cy="{cy-half(.86)*arch*.2}" r="{big}" fill="#fff"/>')
    return svg(''.join(out+cut))
S='spiny';F='soft';K='spike'
sun=dict(d=.5,peak=.4,stem=.13,tail='',t=.27,dorsal=((.3,.62,.11,S),(.6,.86,.15,F)),anal=((.62,.86,.14,F),),snout=1.1)
FISH=dict(
 sunfish=dict(sun,spots=16),sunfish2=dict(sun,d=.46,spots=30),sunfish3=dict(sun,d=.52,bars=4),sunfish4=dict(sun,d=.47,line=5),pygmy=dict(sun,d=.4,tail='round',bars=6,eye=.028),
 warmouth=dict(sun,d=.42,bars=3,spots=12,snout=1.0),bass=dict(d=.29,peak=.36,stem=.11,tail='',t=.27,dorsal=((.36,.58,.09,S),(.6,.82,.12,F)),anal=((.66,.84,.1,F),),line=1),
 cichlid=dict(d=.48,peak=.38,stem=.13,tail='round',t=.27,dorsal=((.26,.92,.13,S),),anal=((.58,.9,.14,F),),bars=7),
 flagfish=dict(d=.44,peak=.44,stem=.17,tail='round',t=.25,dorsal=((.46,.86,.13,F),),anal=((.6,.86,.12,F),),line=6,big=0),
 killi=dict(d=.25,peak=.42,stem=.12,tail='round',t=.25,dorsal=((.6,.8,.11,F),),anal=((.6,.8,.12,F),),spots=20,snout=1.2),killi2=dict(d=.27,peak=.4,stem=.13,tail='round',t=.26,dorsal=((.58,.8,.1,F),),anal=((.62,.8,.1,F),),bars=9,snout=1.2),
 topminnow=dict(d=.21,peak=.38,stem=.11,tail='round',t=.24,dorsal=((.68,.83,.09,F),),anal=((.62,.82,.1,F),),line=5,snout=1.3),mosquitofish=dict(d=.3,peak=.4,stem=.11,tail='round',t=.26,dorsal=((.6,.74,.12,F),),anal=((.5,.62,.13,K),),spots=10,chin=.68,arch=.42,eye=.03),
 molly=dict(d=.36,peak=.44,stem=.17,tail='round',t=.31,dorsal=((.36,.76,.24,'sail'),),anal=((.58,.7,.12,F),),line=6),minnow=dict(d=.2,peak=.4,stem=.07,tail='fork',t=.25,dorsal=((.48,.62,.12,K),),anal=((.62,.78,.09,K),),line=1,eye=.026),
 chub=dict(d=.29,peak=.4,stem=.11,tail='fork',t=.26,dorsal=((.44,.62,.12,F),),anal=((.74,.84,.11,F),),line=8),gar=dict(d=.13,peak=.45,stem=.07,tail='round',t=.2,dorsal=((.82,.93,.08,F),),anal=((.8,.91,.08,F),),bill=.2,spots=14,snout=.8),
 fry=dict(d=.18,peak=.3,stem=.05,tail='round',t=.2,dorsal=((.45,.9,.05,F),),anal=((.5,.9,.05,F),),eye=.045,pelvic=0),
 tarpon=dict(d=.29,peak=.42,stem=.09,tail='lunate',t=.34,dorsal=((.46,.58,.17,K),),anal=((.68,.86,.12,K),),line=9,chin=.6,arch=.42),bonefish=dict(d=.23,peak=.38,stem=.08,tail='fork',t=.33,dorsal=((.42,.58,.14,K),),anal=((.76,.84,.07,K),),line=5,snout=1.3),
 sardine=dict(d=.25,peak=.42,stem=.08,tail='fork',t=.28,dorsal=((.45,.6,.1,F),),anal=((.72,.86,.05,F),),chin=.62,arch=.4,line=3),anchovy=dict(d=.18,peak=.36,stem=.06,tail='fork',t=.25,dorsal=((.5,.64,.1,K),),anal=((.6,.8,.09,K),),chin=.62,arch=.42,line=1,eye=.03),
 menhaden=dict(d=.36,peak=.36,stem=.09,tail='fork',t=.32,dorsal=((.46,.62,.1,F),),anal=((.7,.86,.06,F),),chin=.62,arch=.42,spots=9),shad=dict(d=.33,peak=.4,stem=.08,tail='fork',t=.31,dorsal=((.42,.56,.12,K),),anal=((.7,.86,.06,F),),chin=.62,arch=.42,line=4),
 lizardfish=dict(d=.14,peak=.3,stem=.06,tail='fork',t=.2,dorsal=((.44,.58,.11,F),),anal=((.74,.84,.06,F),),bars=8),brotula=dict(d=.18,peak=.24,stem=.02,tail='round',t=.06,dorsal=((.3,.99,.06,F),),anal=((.46,.99,.06,F),),pelvic=.2),
 halfbeak=dict(d=.12,peak=.45,stem=.06,tail='fork',t=.2,dorsal=((.74,.88,.07,K),),anal=((.76,.88,.07,K),),lower=.17,bill=.001,line=1),needlefish=dict(d=.09,peak=.45,stem=.04,tail='fork',t=.17,dorsal=((.78,.93,.08,K),),anal=((.76,.93,.08,K),),bill=.2,line=1,snout=.8),
 snook=dict(d=.24,peak=.4,stem=.1,tail='fork',t=.28,dorsal=((.38,.52,.13,K),(.6,.76,.12,K)),anal=((.68,.8,.1,K),),line=1,snout=1.7),grouper=dict(d=.36,peak=.34,stem=.13,tail='round',t=.27,dorsal=((.3,.6,.09,S),(.58,.86,.12,F)),anal=((.66,.84,.11,F),),spots=26),
 jack=dict(d=.36,peak=.34,stem=.05,tail='lunate',t=.34,dorsal=((.34,.46,.07,S),(.5,.92,.13,K)),anal=((.56,.92,.12,K),),snout=.7,line=1),pompano=dict(d=.44,peak=.36,stem=.05,tail='lunate',t=.36,dorsal=((.46,.92,.18,K),),anal=((.52,.92,.17,K),),snout=.6),
 snapper=dict(d=.34,peak=.36,stem=.11,tail='',t=.29,dorsal=((.32,.6,.1,S),(.58,.84,.1,F)),anal=((.68,.83,.11,F),),line=6,snout=1.35),mojarra=dict(d=.38,peak=.38,stem=.1,tail='fork',t=.31,dorsal=((.34,.58,.15,K),(.58,.86,.07,F)),anal=((.68,.84,.08,F),),bars=6),
 grunt=dict(d=.36,peak=.34,stem=.1,tail='fork',t=.29,dorsal=((.32,.6,.12,S),(.58,.88,.08,F)),anal=((.68,.82,.1,F),),line=8),porgy=dict(d=.45,peak=.32,stem=.1,tail='fork',t=.3,dorsal=((.3,.62,.11,S),(.6,.88,.08,F)),anal=((.66,.86,.08,F),),bars=4,snout=.85),
 pinfish=dict(d=.39,peak=.36,stem=.1,tail='fork',t=.29,dorsal=((.32,.62,.12,S),(.6,.88,.08,F)),anal=((.64,.86,.08,F),),bars=6,line=5),drum=dict(d=.29,peak=.34,stem=.1,tail='',t=.25,dorsal=((.33,.5,.13,S),(.52,.9,.08,F)),anal=((.68,.79,.1,F),),chin=.42,arch=.58,barb=True,big=6),
 spot=dict(d=.35,peak=.34,stem=.1,tail='fork',t=.27,dorsal=((.33,.5,.14,S),(.52,.9,.08,F)),anal=((.68,.8,.1,F),),chin=.42,arch=.58,bars=9),seatrout=dict(d=.22,peak=.38,stem=.09,tail='',t=.25,dorsal=((.36,.54,.11,S),(.56,.88,.07,F)),anal=((.7,.8,.09,F),),spots=30),
 spadefish=dict(d=.68,peak=.42,stem=.12,tail='fork',t=.36,dorsal=((.4,.9,.28,K),),anal=((.5,.9,.27,K),),bars=5,snout=.75),parrotfish=dict(d=.36,peak=.36,stem=.14,tail='',t=.3,dorsal=((.28,.88,.08,F),),anal=((.56,.86,.08,F),),line=9,snout=.65),
 mullet=dict(d=.23,peak=.38,stem=.1,tail='fork',t=.28,dorsal=((.42,.5,.12,K),(.68,.8,.1,K)),anal=((.68,.8,.1,K),),line=7,snout=.75),barracuda=dict(d=.14,peak=.42,stem=.07,tail='fork',t=.25,dorsal=((.42,.5,.09,K),(.7,.82,.09,K)),anal=((.72,.82,.09,K),),bars=12,snout=1.5),
 blenny=dict(d=.2,peak=.2,stem=.07,tail='round',t=.19,dorsal=((.2,.94,.09,S),),anal=((.42,.94,.06,F),),snout=.55,bars=7,pelvic=.17),goby=dict(d=.2,peak=.28,stem=.1,tail='round',t=.22,dorsal=((.32,.46,.13,S),(.5,.86,.1,F)),anal=((.54,.84,.08,F),),bars=9,pelvic=.26,snout=.7),
 filefish=dict(d=.52,peak=.42,stem=.12,tail='round',t=.32,dorsal=((.27,.36,.24,K),(.56,.92,.1,F)),anal=((.58,.92,.1,F),),snout=1.6,pelvic=0,spots=24),puffer=dict(d=.42,peak=.4,stem=.12,tail='round',t=.24,dorsal=((.74,.84,.13,F),),anal=((.75,.84,.12,F),),chin=.66,arch=.46,pelvic=0,spots=34,snout=.8,eye=.03),
 perch=dict(d=.36,peak=.4,stem=.1,tail='fork',t=.27,dorsal=((.34,.54,.15,S),(.58,.8,.11,F)),anal=((.66,.82,.12,F),)),bluefish=dict(d=.26,peak=.38,stem=.08,tail='fork',t=.31,dorsal=((.38,.52,.05,S),(.54,.88,.1,K)),anal=((.58,.88,.1,K),),line=1),
 striper=dict(d=.27,peak=.38,stem=.1,tail='fork',t=.28,dorsal=((.38,.55,.12,S),(.6,.8,.1,K)),anal=((.68,.82,.1,K),),line=8))

def blades(seed,n,h,w,spread,bend,base=250,tips=None,taper=1,width=260):
    r=random.Random(seed);o=[]
    for i in range(n):
        x=130+(i-(n-1)/2)*spread/n*2+r.uniform(-4,4);H=h*r.uniform(.62,1);b=bend*r.uniform(-1,1)+(x-130)*.35;W=w*r.uniform(.8,1.15)
        t=0 if taper else W*.45
        o.append(P(f'M{x-W/2:.1f} {base} Q{x+b*.15-W/2:.1f} {base-H*.55:.1f} {x+b-t:.1f} {base-H:.1f} L{x+b+t:.1f} {base-H-(3 if t else 0):.1f} Q{x+b*.15+W/2:.1f} {base-H*.55:.1f} {x+W/2:.1f} {base}Z'))
        if tips: o.append(tips(r,x+b,base-H,b))
    return ''.join(o)
def frond(seed,depth,L,ang,shrink=.76,w=5,x=130,y=250,a0=-90,jit=9,alt=False,blob=0):
    r=random.Random(seed);o=[]
    def go(x,y,a,L,w,d):
        if d<0 or L<3: 
            if blob:o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{blob*r.uniform(.6,1.3):.1f}"/>')
            return
        a+=r.uniform(-jit,jit);X=x+math.cos(math.radians(a))*L;Y=y+math.sin(math.radians(a))*L
        o.append(P(f'M{x:.1f} {y:.1f} L{X:.1f} {Y:.1f}',stroke='#000',stroke_width=f'{max(.9,w):.1f}',stroke_linecap='round'))
        if alt:
            go(X,Y,a,L*.88,w*.88,d-1);s=1 if d%2 else -1;go(X,Y,a+s*ang,L*shrink,w*.7,d-2)
        else:
            go(X,Y,a-ang,L*shrink,w*.74,d-1);go(X,Y,a+ang,L*shrink,w*.74,d-1)
    go(x,y,a0,L,w,depth);return ''.join(o)
def scatter(seed,n,shape,R=100,ry=.75,cy=130):
    r=random.Random(seed);o=[]
    for _ in range(n):
        a=r.uniform(0,6.283);q=R*math.sqrt(r.random());o.append(shape(r,130+q*math.cos(a),cy+q*ry*math.sin(a)))
    return ''.join(o)
def fleck(r,x,y):
    s=r.uniform(3,13);k=[(x+s*r.uniform(.5,1)*math.cos(i*1.05),y+s*r.uniform(.35,.8)*math.sin(i*1.05)) for i in range(6)];return P(poly(k),opacity=round(r.uniform(.45,1),2))
def spike(r,x,y,b):
    return ''.join(f'<ellipse cx="{x+r.uniform(-7,7):.1f}" cy="{y+k*5:.1f}" rx="2.2" ry="4.2" transform="rotate({r.uniform(-40,40):.0f} {x:.0f} {y+k*5:.0f})"/>' for k in range(9))
def slime():
    r=random.Random(3);o=[]
    for i in range(150):  # felted green threads, the thing the whole marsh stands on
        x=130+r.gauss(0,44);y=140+r.gauss(0,26);a=r.uniform(0,6.28);L=r.uniform(26,70)
        o.append(P(f'M{x:.0f} {y:.0f} q{L*math.cos(a):.0f} {L*.6*math.sin(a):.0f} {L*math.cos(a+.8):.0f} {L*.8*math.sin(a+.8):.0f} t{L*.7*math.cos(a-.5):.0f} {L*.4*math.sin(a-.5):.0f}',fill='none',stroke='#000',stroke_width=round(r.uniform(1.4,3.4),1),opacity=round(r.uniform(.55,1),2),stroke_linecap='round'))
    for i in range(26): o.append(f'<circle cx="{130+r.gauss(0,50):.0f}" cy="{140+r.gauss(0,30):.0f}" r="{r.uniform(2,6):.1f}" />')
    return svg(''.join(o))
def lily():
    o=''
    for x,y,rx,ry,a in((85,150,58,34,25),(178,128,62,38,160),(140,200,54,28,60)): o+=f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}"/>'+P(f'M{x} {y} L{x+rx*1.2*math.cos(math.radians(a-9))} {y+ry*1.2*math.sin(math.radians(a-9))} L{x+rx*1.2*math.cos(math.radians(a+9))} {y+ry*1.2*math.sin(math.radians(a+9))}Z',fill='#fff')+''.join(P(f'M{x} {y} L{x+rx*.85*math.cos(k*.63)} {y+ry*.85*math.sin(k*.63)}',stroke='#fff',stroke_width=1.3,opacity=.7) for k in range(10))
    return svg(o+''.join(f'<ellipse cx="135" cy="88" rx="8" ry="30" transform="rotate({k*24-72} 135 112)"/>' for k in range(7)))
def shell(kind):
    o='';
    if kind=='clam':
        o=P('M30 150 Q50 70 128 70 Q214 74 232 146 Q220 200 132 204 Q48 202 30 150Z')
        for k in range(1,7): s=k/7;o+=P(f'M{128-98*s} {82+68*s} Q{128} {82+140*s} {128+103*s} {82+64*s}',fill='none',stroke='#fff',stroke_width=2,opacity=.8)
    if kind=='oyster':
        o=P('M92 34 Q60 60 52 110 Q36 160 66 206 Q100 244 150 226 Q206 206 204 146 Q212 100 176 74 Q160 40 128 30Z')
        for k in range(1,7): s=k/7;o+=P(f'M{110-60*s} {40+60*s} Q{100-20*s} {60+190*s} {135+40*s} {60+158*s} Q{120+88*s} {60+80*s} {118+62*s} {40+36*s}',fill='none',stroke='#fff',stroke_width=2.2,opacity=.75)
    if kind=='whelk':
        o=P('M34 128 Q60 92 96 88 Q140 60 186 92 Q222 118 196 150 Q170 176 120 168 Q70 172 34 128Z')+P('M150 160 Q200 190 246 206 Q206 168 196 140Z')
        for x in(70,98,128): o+=P(f'M{x} {92 if x>80 else 102} Q{x+20} 130 {x+4} 166',fill='none',stroke='#fff',stroke_width=2.4)
        o+=P('M150 150 Q178 128 196 128',fill='none',stroke='#fff',stroke_width=5)
    return svg(o)
def tadpole(legs):
    o=P('M30 130 Q34 96 74 94 Q106 94 118 112 Q150 82 196 100 Q232 112 258 132 Q226 146 190 158 Q150 172 116 148 Q104 168 74 166 Q34 164 30 130Z')+'<circle cx="54" cy="118" r="5" fill="#fff"/>'+P('M106 130 Q180 122 240 132',fill='none',stroke='#fff',stroke_width=3)
    if legs: o+=P('M92 160 l-10 26 l-10 4 M112 152 l8 28 l12 4 M70 164 l-14 18',fill='none',stroke='#000',stroke_width=6,stroke_linecap='round')+''.join(P(f'M{98+k*5} 98 q6 -18 {14+k*3} -24',fill='none',stroke='#000',stroke_width=3) for k in range(4))
    return svg(o)
def cypress():
    o=P('M108 250 Q122 210 122 60 L132 24 L142 60 Q142 210 160 250 L146 240 L136 252 L124 240Z');r=random.Random(5)
    for i in range(34):
        y=36+i*4.6;s=1 if i%2 else -1;L=(16+i*2.3)*r.uniform(.7,1.05)
        o+=f'<ellipse cx="{132+s*L*.6:.0f}" cy="{y:.0f}" rx="{L*.62:.0f}" ry="{5+i*.11:.1f}" transform="rotate({s*-9} 132 {y:.0f})"/>'
    for i in range(9): x=132+r.uniform(-60,60);y=r.uniform(110,170);o+=P(f'M{x} {y} q4 14 -2 30',fill='none',stroke='#000',stroke_width=3)
    for x in(74,88,176,190): o+=P(f'M{x-6} 252 Q{x} {218+x%9} {x+6} 252Z')
    return svg(o)
def leafspray():
    o=P('M40 220 Q120 150 226 40',fill='none',stroke='#000',stroke_width=4)
    for i in range(24):
        t=i/24;x=40*(1-t)**2+2*120*t*(1-t)+226*t*t;y=220*(1-t)**2+2*150*t*(1-t)+40*t*t;L=20+34*math.sin(math.pi*(t*.9+.08))
        for s in(-1,1): a=math.radians(-43+s*58);o+=f'<ellipse cx="{x+math.cos(a)*L/2:.0f}" cy="{y+math.sin(a)*L/2:.0f}" rx="{L/2:.0f}" ry="2.6" transform="rotate({math.degrees(a):.0f} {x+math.cos(a)*L/2:.0f} {y+math.sin(a)*L/2:.0f})"/>'
    return svg(o)
def sponge():
    o=''
    for x,h,w in((76,120,44),(128,186,56),(184,142,46)): o+=P(f'M{x-w*.36} 246 Q{x-w*.62} {246-h*.5} {x-w*.5} {246-h} Q{x} {246-h-14} {x+w*.5} {246-h} Q{x+w*.62} {246-h*.5} {x+w*.36} 246Z')+f'<ellipse cx="{x}" cy="{246-h}" rx="{w*.33}" ry="7" fill="#fff"/>'
    r=random.Random(4)
    for _ in range(60): o+=f'<circle cx="{r.uniform(58,202):.0f}" cy="{r.uniform(120,240):.0f}" r="{r.uniform(1.2,3):.1f}" fill="#fff" opacity=".8"/>'
    return svg(o)
def bones():
    o=P('M40 130 Q130 104 214 126',fill='none',stroke='#000',stroke_width=7)
    for i in range(11): x=66+i*12;L=44-abs(i-4)*3.6;o+=P(f'M{x} {124-i*.3} q-14 {L*.6} -4 {L} M{x} {120} q-12 -{L*.4} -2 -{L*.62}',fill='none',stroke='#000',stroke_width=3.6,stroke_linecap='round')
    return svg(o+P('M10 130 Q22 100 58 108 Q62 130 54 146 Q28 154 10 130Z')+'<circle cx="34" cy="122" r="6" fill="#fff"/>'+P('M208 126 L246 98 L234 128 L250 158Z'))
def roots():
    o=''
    for k,x in enumerate((60,100,140,180,212)): o+=frond(20+k,5,30,22,.8,4,x,70,90+(k-2)*-7,12)
    return svg(P('M14 66 Q80 54 130 64 T248 62',fill='none',stroke='#000',stroke_width=10,stroke_linecap='round')+o)
OTHER=dict(slime=slime,lily=lily,cypress=cypress,cypressleaf=leafspray,sponge=sponge,bones=bones,roots=roots,
 sawgrass=lambda:svg(blades(2,15,225,9,70,70,tips=lambda r,x,y,b:spike(r,x,y,b) if r.random()<.4 else '')),
 bladderwort=lambda:svg(frond(8,9,30,34,.6,3.4,130,252,-90,7,True,3.6)),
 epiphyte=lambda:svg(frond(5,7,44,23,.77,4.6)),epiphyte2=lambda:svg(frond(12,10,27,40,.66,3.4,130,252,-90,6,True)),
 coral=lambda:svg(frond(31,6,52,27,.78,17,jit=12)),
 turtlegrass=lambda:svg(blades(4,9,200,17,60,34,taper=0)),shoalgrass=lambda:svg(blades(9,24,190,4,90,50,taper=0)),manateegrass=lambda:svg(blades(14,14,235,6,46,60)),
 litter=lambda:svg(scatter(6,60,fleck,100,.8)),litter2=lambda:svg(scatter(7,120,lambda r,x,y:f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.uniform(1.5,5.5):.1f}" opacity="{r.uniform(.4,1):.2f}"/>',100,.8)),
 mud=lambda:svg(P('M8 214 Q60 140 128 150 Q200 128 252 214 Q130 236 8 214Z')+''.join(f'<ellipse cx="{random.Random(k).uniform(50,210):.0f}" cy="{random.Random(k+99).uniform(170,214):.0f}" rx="{3+k%5}" ry="2" fill="#fff" opacity=".8"/>' for k in range(34))),
 clam=lambda:shell('clam'),oyster=lambda:shell('oyster'),whelk=lambda:shell('whelk'),tadpole=lambda:tadpole(0),tadpole2=lambda:tadpole(1))
def draw(k): return fish(**FISH[k]) if k in FISH else OTHER[k]()
