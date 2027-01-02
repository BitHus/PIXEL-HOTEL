"""Axes, maces and spears after real originals (wapen-02jan/ref): the other 8 weapons beside swords.py. Redraw: python weapons.py
a = along (butt -> head), d = across (negative = lit side)."""
from pathlib import Path
import math
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))   # build.sh runs python -I
from swords import AU, FE, ST, WD, draw

CO=('733e39','be4a2f','d77643','e8b796'); GR=('193c3e','265c42','3e8948','63c74d'); BL=('262b44','124e89','0099db','2ce8f5'); PU=('3e2731','68386c','b55088','f6757a')
OAK=('733e39','b86f50','e4a672','ead4aa'); BONE=('b86f50','e4a672','ead4aa','ffffff'); BK=('181425','262b44','3a4466','5a6988'); EB=('181425','3e2731','733e39','b86f50')
def ad_(x,y): return x-y+31,x+y-31
def haft(a,d,a0,a1,R,grip=None,g0=0,g1=0,butt=FE):              # 3 wide, butt cap, wrapped grip with diagonal windings
    if not(a0<=a<=a1 and abs(d)<=1): return
    if a<=a0+3: return butt[3] if d<0 else butt[2] if d==0 else butt[1]
    if grip and g0<=a<=g1: k=3 if d<0 else 2 if d==0 else 1; return grip[max(0,k-(1 if (a+d)//2%3==0 else 0))]
    return R[3] if d<0 and a%10<3 else R[2] if d<0 else R[1] if d==0 else R[0]
def boar(x,y):                                                # HJRK A 32, c. 1430: triangular blade, broad lugs on the socket
    a,d=ad_(x,y); ad=abs(d)
    if 2<ad<=8 and (25 if ad<4 else 27.5 if ad<6 else 29)<=a<=31+(ad>6): return FE[3] if a>=31 else FE[2] if d<0 else FE[1]
    if 23<=a<=40 and ad<=2:
        if a<=24: return FE[0]
        return FE[3] if d<=-1 else FE[2] if d==0 else FE[1] if d==1 else FE[0]
    h=int((a-37)*1.2 if a<42 else (62-a)*.29+.3)
    if 38<a<=60 and ad<=h: return ('ffffff' if a<52 else FE[3]) if d<0 and d<=-h+1 else FE[2] if d<=0 else FE[0] if d==1 else FE[1]
    return haft(a,d,3,23,WD,GR,9,20)
def axe(a,d,lo,hi,d1,cut,poll,R=FE):                          # head: lo/hi = lower and upper border as function of d, cut(a) = curved cutting edge
    if not(-poll<=d<=d1): return
    l,h=lo(d),hi(d)
    e=cut(a)
    if l<=a<=h and d<=e:
        if d>=e-1: return 'ffffff'
        if d>=e-2.9: return R[3]
        if d<-1: return R[3] if a>h-2 else R[1]
        if a>h-2: return R[3]
        if a<l+2: return R[0]
        return R[2] if d>3 and a>(l+h)/2 else R[1]
def woodland(x,y):                                            # medieval woodman's axe, FindID 267451: square poll, pinched neck, flared wedge
    a,d=ad_(x,y)
    c=axe(a,d,lambda d:41 if d<3 else 41-(d-3)*.85,lambda d:48 if d<3 else 46.5+max(0,d-7)*.2,15,lambda a:14.6-((a-40)/8)**2*2,4)
    return c or haft(a,d,3,53,WD,GR,7,21)
def bearded(x,y):                                             # Viking bearded axe c. 1000: straight top, long hooked beard
    a,d=ad_(x,y)
    c=axe(a,d,lambda d:43 if d<3 else 40-((d-3)/11.5)**1.35*25,lambda d:50 if d<3 else 49-max(0,d-5)*.25,15,lambda a:14.9-max(0,a-40)*.12-max(0,24-a)*.12,3)
    return c or haft(a,d,3,54,WD,BL,7,23)
def moon(x,y):                                                # double-bladed processional axe, MET 36.25.1844: two crescents on a cross bar
    a,d=ad_(x,y); ad=abs(d); r=math.hypot(a-40,d); M=('262b44','3e2731','68386c','9a4fd4')
    if r<=14.2 and ad>=5 and ((a-40)/13.2)**2+((ad-5)/2.9)**2>1:
        if r>13.1: return 'ffffff' if (d<0 and 38<a<48) or (d>0 and 42<a<46) else '2ce8f5'
        if r>11.8: return '0099db' if d>0 else '2ce8f5' if a>40 else '0099db'
        return M[3] if d<0 and a>42 else M[2] if r>9.3 else M[1]
    if 38<=a<=42 and ad<=2: return ('ffffff','2ce8f5','0099db')[0 if d<0 and a>40 else 1 if d<=0 else 2]
    if 39<=a<=41 and ad<8: return ST[2] if a==41 else ST[1] if a==40 else ST[0]
    if 46<=a<=48 and ad<=1: return ST[3] if d<0 else ST[2] if d==0 else ST[1]
    return haft(a,d,3,46,('262b44','3a4466','5a6988','8b9bb4'),('262b44','3e2731','68386c','9a4fd4'),8,22,ST)
def cudgel(x,y):                                              # club YORCM1960.145.8: slim grip swelling to a heavy head
    a,d=ad_(x,y); ad=abs(d)
    h=2 if a<=5 else 1 if a<24 else 1+(a-24)/18*5 if a<42 else 6 if a<52 else 6-(a-51)**2*.12
    if (a,ad) in((45,7),(45,8),(45,9),(44,7),(44,8),(54,6),(54,7),(53,7)): return FE[3] if d<0 else FE[2]    # iron nails sticking out at the sides
    if not(3<=a<=56 and ad<=h): return
    for i,j in((46,-2),(44,2)):                 # nail heads on the front, each with a small shadow
        if (a,d)==(i,j): return 'ffffff'
        if (a,d)==(i+1,j+1): return FE[2]
        if (a,d) in((i-1,j+1),(i,j+2)): return FE[0]
    t=d/max(h,1); k=3 if t<-.55 else 2 if t<.1 else 1 if t<.75 else 0
    if 38<=a<=40 or 49<=a<=51: return ('733e39','be4a2f','d77643','e8b796')[k] if a not in(38,49) else CO[max(0,k-1)]
    if a in(37,41,48,52): return OAK[0]
    if 8<=a<=19: return EB[max(1,k-(a//2%2))]
    if h>=3 and d in(-3,3) and a%12<7 and k: k-=1                     # long grain
    return OAK[k]
def flanged(x,y):                                             # Ottoman flanged mace, 16th c.: pointed ribs round a core, small finial
    a,d=ad_(x,y); ad=abs(d)
    h=min(7.6,2.2+(a-37)*.7,7.6-(a-51)*.95)
    if 37<=a<=57 and ad<=h:
        t=d/h; u=abs(t)
        if u<=.14: return 'ffffff' if 41<a<53 else ST[2]
        if t<0: return ('ffffff' if 44<=a<=52 else ST[2]) if t<-.84 else ST[2] if t<-.58 else FE[0] if t<-.42 else ST[1]
        return FE[1] if t>.84 else ST[1] if t>.58 else FE[0] if t>.3 else FE[1]
    if 57<a<=60 and ad<=1: return ST[3] if d<0 else ST[1]
    if 33<=a<=36 and ad<=(3 if a in(34,35) else 2): return ST[3] if d<-1 else ST[2] if d<1 else ST[0]
    if 21<=a<=23 and ad<=2: return ST[3] if d<0 else ST[2] if d==0 else ST[0]
    return haft(a,d,3,34,ST,('262b44','3e2731','68386c','9a4fd4'),7,20,ST)
def thorn(x,y):                                               # morning star, Freiburg: ball on a staff, long thorns all round
    a,d=ad_(x,y); ad=abs(d); p,q=a-44,d; r=math.hypot(p,q)
    c=next((BONE[3 if r>L-2 else 2 if s<=0 and u>7.5 else 1] for th,L in((0,16),(45,12),(-45,12),(90,14.5),(-90,14.5),(135,13.5),(-135,13.5))
        for u,s in[(p*math.cos(math.radians(th))+q*math.sin(math.radians(th)),-p*math.sin(math.radians(th))+q*math.cos(math.radians(th)))] if 5<u<=L and abs(s)<=(1.1 if u<(9 if th%90 else 9.5) else .35)),None)
    if r<=6.5:
        for i,j in((1,-1),):                     # thorns that point at you
            if (p,q)==(i,j): return BONE[3]
            if (p,q)==(i+1,j+1): return BONE[2]
            if (p,q) in((i-1,j+1),(i,j+2)): return BONE[1]
        l=(p*.25-q*.8)/6.3                                      # light from the upper left
        return 'c0cbdc' if (p,q) in((1,-5),(2,-4)) else '8b9bb4' if l>.62 else BK[3] if l>.3 else BK[2] if l>-.25 else BK[1]
    if c: return c
    if math.hypot(x-4,y-27)<=2.4: l=(-(x-4)*.6-(y-27)*.8)/2.4; return 'ffffff' if l>.75 else 'b55088' if l>.3 else '9a4fd4' if l>-.5 else '68386c'
    if 32<=a<=35 and ad<=2: return BK[3] if d<0 else BK[2] if d<2 else BK[1]
    if 9<=a<=11 and ad<=2: return BK[3] if d<0 else BK[2]
    return haft(a,d,8,34,('262b44','3a4466','5a6988','8b9bb4'),EB,12,30)
RED=('a22633','e43b44','f6757a')
def spear(x,y):
    a,d=x-y+31,x+y-31; ad=abs(d)
    if a in(34,35) and ad<=1: return RED[2] if d<0 else RED[1] if (a,d)!=(35,1) else RED[0]   # stone at the neck
    if 2<ad<=9:                                                 # wings: straight front edge, hollow curved back
        back=27.5 if ad<4 else 29.5 if ad<6 else 31
        if back<=a<=33+(ad>7): return AU[3] if a>=33 else AU[2] if a>=31 else AU[1]
    if 24<=a<=38 and ad<=2:                                     # faceted socket, gilded rim at the mouth
        if a<=26: return AU[3] if d<0 else AU[2] if d==0 else AU[1]
        return FE[3] if d<=-1 else FE[2] if d==0 else FE[1] if d==1 else FE[0]
    if 3<=a<24 and ad<=1:                                       # ash shaft with iron butt
        if a<=6: return FE[3] if d<0 else FE[2] if d==0 else FE[1]
        if a>=23: return WD[0]
        return WD[3] if d<0 and a%8<3 else WD[2] if d<0 else WD[1] if d==0 else WD[0]
    h=int(2+(a-38)*.5 if a<42 else 4 if a<49 else (62-a)/3.2)
    if 38<a<=60 and ad<=h:                                      # long leaf blade with a mid ridge
        if d<0 and d<=-h+1: return 'ffffff' if 44<=a<=53 else FE[3]
        if d<=0: return FE[2]
        if d==1: return FE[0]
        return FE[1]

WEAPONS = dict(winged_spear=spear, boar_spear=boar, woodland_axe=woodland, bearded_axe=bearded,
               gravemoon_axe=moon, oak_cudgel=cudgel, flanged_mace=flanged, thorn_mace=thorn)


if __name__ == '__main__':
    assets = Path(__file__).resolve().parents[3] / 'client/src/assets'
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else assets / 'sprites/icons'
    for name, cell in WEAPONS.items():
        draw(cell).save(out / f'{name}.png')
        if len(sys.argv) == 1:
            draw(cell, 2).save(assets / 'sprites/icons64' / f'{name}.png')
