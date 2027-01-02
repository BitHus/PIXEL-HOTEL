"""Swords after real originals: wooden waster, bronze leaf blade, knightly arming sword (steel: the attack button, iron in the bag),
Scottish claymore (mithril), falchion (tavern) and ship's cutlass. Redraw: python swords.py
a = along (pommel -> tip), d = across (negative = lit side). The cutlass is corrected by hand: harbour_cutlass.txt is its source."""
from pathlib import Path
import math
import sys
from PIL import Image

INK=(24,20,37,255)
WD=('733e39','b86f50','e4a672','ead4aa'); CU=('733e39','be4a2f','d77643','e8b796'); FE=('3a4466','5a6988','8b9bb4','c0cbdc'); ST=('5a6988','8b9bb4','c0cbdc','ffffff'); AU=('be4a2f','f77622','feae34','fee761')
def disc(x,y,cx,cy,r,R):
    if math.hypot(x-cx,y-cy)>r: return
    l=(-(x-cx)*.6-(y-cy)*.8)/r; return R[3] if l>.5 else R[2] if l>-.3 else R[1] if l>-.8 else R[0]
def wrap(a,d,w,a0,a1,R):                                   # thin windings across the grip, light from the left
    if a0<=a<=a1 and abs(d)<=w: k=2 if d<0 else 1 if d<w else 0; return R[max(0,k-(1 if a//2%2 else 0))] if k else R[0]
def bar(t,d,GD,R): i=t+1+(0 if d<GD*.45 else -1); return R[max(0,min(3,i))]     # t 0..2 from grip side to blade side
def blade(a,d,lo,hi,b,R,fend=0,fw=(-1,0),F=None):
    if a<b+2: return R[0]
    if a<=fend and d>=fw[0]:
        if d<=fw[1]: return F[0] if F else R[0]
        if d==fw[1]+1 and F: return F[1]
        return R[1] if d>=hi-.5 else R[2]
    if d<=lo+1.4 and d<0: return R[3]
    if d<=0: return R[2]
    return R[0] if d>hi-.9 else R[1]
def waster(x,y):
    a,d=x-y+31,x+y-31; ad=abs(d); R=WD
    c=disc(x,y,4,27,2.3,R)
    if c: return c
    if 18<=a<=20 and ad<=7: return bar(a-18,d,7,R)
    g=wrap(a,d,2,9,17,('733e39','a22633','e43b44'))
    if g: return g
    h=3 if a<40 else 2
    if 21<=a<=56 and ad<=(h if a<55 else 1):
        if a<23: return R[0]
        if d in(0,1) and (26<=a<=35 or 44<=a<=49): return R[1]     # fine grain
        if d==1 and a<54: return R[2]
        return R[3] if d<=-h+1 else R[2] if d<=0 else R[1] if d<h or a>53 else R[0]
def bronze(x,y):
    a,d=x-y+31,x+y-31; ad=abs(d); R=CU
    c=disc(x,y,3,28,2.3,R)
    if c: return c
    m=17+ad*.5                                               # sloping shoulders of the cast hilt
    if m<=a<=m+2.6 and ad<=5: return bar(min(2,int(a-m)),d,5,R)
    g=wrap(a,d,2,8,18,('265c42','3e8948','63c74d')) if 0 else wrap(a,d,2,8,18,('3e2731','733e39','b86f50'))
    if g: return g
    h=3 if a<32 else 4 if a<38 else 5 if a<48 else min(5,(63-a)/3)
    if 18<a<=60 and ad<=int(h):
        h=int(h)
        if a<=m+4: return R[0]
        if d in(-1,0) and a<54: return R[3] if d==0 or 1 else 0   # raised midrib
        if d==1 and a<54: return R[0]
        return R[3] if d==-h else R[2] if d<=0 else R[0] if d==h else R[1]
def longsword(x,y):
    a,d=x-y+31,x+y-31; ad=abs(d); R=ST
    c=disc(x,y,3,28,2.3,R)
    if c: return c
    for cx,cy in((7,11),(20,24)):
        c=disc(x,y,cx,cy,1.5,R)
        if c: return c
    m=19+max(0,ad-2)*.55
    if m<=a<=m+2.9 and ad<=11: return bar(min(2,int(a-m)),d,11,R)
    g=wrap(a,d,2,8,20,('262b44','124e89','0099db'))
    if g: return g
    h=4 if a<34 else 3 if a<50 else int(min(3,(62-a)/3))
    if 20<a<=60 and ad<=h:
        if a<=m+4.5: return '5a6988'
        return blade(a,d,-h,h,20,R,54,(-1,0),('0099db','2ce8f5'))
def falchion(x,y):
    a,d=x-y+31,x+y-31; ad=abs(d); R=FE
    c=disc(x,y,3,28,2.3,CU)
    if c: return c
    if 16<=a<=18 and ad<=8: return bar(a-16,d,8,CU)
    g=wrap(a,d,2,8,15,('733e39','a22633','e43b44'))
    if g: return g
    lo=-3; hi=3 if a<26 else 3+(a-26)*.2 if a<46 else 7-(a-46)**2*.072
    if 19<=a<=57 and lo<=d<=hi:
        if a<21: return R[0]
        if d>=hi-1.9: return R[3]
        if d>=hi-2.9: return R[2]
        if d==lo: return R[3]
        if d==lo+1: return R[2]
        if d in(0,1) and a<46: return R[0]
        return R[1] if a<50 or d>-1 else R[2]
def bow(x,y):
    for i in range(90):
        s=i/89; u=1-s; bx=u**3*15+3*u*u*s*20.5+3*u*s*s*18+s**3*6; by=u**3*24+3*u*u*s*25+3*u*s*s*30.2+s**3*28.4
        if math.hypot(x-bx,y-by)<=.72: return AU[3] if s<.3 else AU[2] if s<.7 else AU[1]
def cutlass(x,y):
    a,d=x-y+31,x+y-31; ad=abs(d); R=ST
    c=disc(x,y,4,27,2.3,('124e89','0099db','2ce8f5','ffffff'))
    if c: return c
    if 20<=a<=22 and -6<=d<=8: return bar(a-20,d,8,AU)
    c=bow(x,y)
    if c: return c
    g=wrap(a,d,2,9,19,('262b44','124e89','0099db'))
    if g: return g
    m=3.8*(1-((a-41)/18)**2); lo=round(m-3.3); hi=round(m+3.3) if a<47 else round(m+3.3-(a-47)*.55)
    if 23<=a<=57 and lo<=d<=hi:
        if a<25: return R[0]
        if a>=55: return R[3] if d<=lo+1 else R[2]
        if d==lo: return AU[3]
        if d==lo+1: return AU[2]
        if d>=hi-1: return R[3]
        if d==hi-2: return R[2]
        return R[1] if d>lo+2 or a>50 else R[0]
def arming(x,y,o):
    a,d=x-y+31,x+y-31; ad=abs(d); cx,cy,r=o['pom']; q=math.hypot(x-cx,y-cy); g=o['g']
    if q<=r:
        l=-(x-cx)*.6-(y-cy)*.8
        return 'fee761' if l>1.2 else 'feae34' if l>-.7 else 'f77622' if l>-1.9 else 'be4a2f'
    if g<=a<=g+2 and ad<=o['GD']: return ('f77622','feae34','fee761')[a-g]
    if 6<=a<g and ad<=2: return '3e2731' if (a+d)//2%3==0 and a>11 else 'b86f50' if d<0 else '733e39'
    b=g+3; h=int(min(o['w'](a),(62-a)/o['pt']))
    if b<=a<=60 and ad<=h:
        if a<b+2: return '5a6988'
        if a<=b+(60-b)*.66 and d>=-1:                   # fuller, two thirds of the blade: dark wall, lit wall
            return '5a6988' if d<=0 else '8b9bb4' if d==h else 'c0cbdc'
        if d<=-h+1 and d<0: return 'ffffff'
        if d<=0: return 'c0cbdc'
        return '5a6988' if d==h and h>2 else '8b9bb4'

STEEL = dict(pom=(3, 28, 2.3), g=16, GD=9, w=lambda a: 4 if a < 40 else 3, pt=3)
SWORDS = dict(starter=waster, copper=bronze, mithril=longsword, tavern=falchion)
KEY = {'1': ST[0], '2': ST[1], '3': ST[2], '4': ST[3], 'a': AU[0], 'b': AU[1], 'c': AU[2], 'd': AU[3], 'n': '262b44', 'm': '124e89', 'x': '0099db', 'y': '2ce8f5'}


# The same arming sword in iron: every steel colour one shade down, the gilding turned to iron.
IRON = {'ffffff': 'c0cbdc', 'c0cbdc': '8b9bb4', '8b9bb4': '5a6988', '5a6988': '3a4466', 'fee761': '8b9bb4', 'feae34': '5a6988', 'f77622': '3a4466', 'be4a2f': '3a4466'}


def draw(cell, scale=1):
    """One colour per cell, then the ink outline around it."""
    g = [[cell(x, y) for x in range(32)] for y in range(32)]
    icon = Image.new('RGBA', (32, 32))
    for y in range(32):
        for x in range(32):
            if g[y][x]:
                icon.putpixel((x, y), (*bytes.fromhex(g[y][x]), 255))
            elif any(0 <= x + i < 32 and 0 <= y + j < 32 and g[y + j][x + i] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                icon.putpixel((x, y), INK)
    return icon.resize((32 * scale, 32 * scale), Image.NEAREST)


def cells():
    rows = Path(__file__).with_name('harbour_cutlass.txt').read_text().split()
    out = {f'{name}_sword': f for name, f in SWORDS.items() if name != 'tavern'}
    out['tavern_sword'] = falchion
    out['iron_sword'] = lambda x, y: IRON.get(c := arming(x, y, STEEL), c)
    out['harbour_cutlass'] = lambda x, y: KEY.get(rows[y][x])
    return out


if __name__ == '__main__':
    assets = Path(__file__).resolve().parents[3] / 'client/src/assets'
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else assets / 'sprites/icons'
    for name, cell in cells().items():
        draw(cell).save(out / f'{name}.png')
        if len(sys.argv) == 1:
            draw(cell, 2).save(assets / 'sprites/icons64' / f'{name}.png')
    if len(sys.argv) == 1:
        draw(lambda x, y: arming(x, y, STEEL)).save(assets / 'ui/pixel/icons/sword.png')
