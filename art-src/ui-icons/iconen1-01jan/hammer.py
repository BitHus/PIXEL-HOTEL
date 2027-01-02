"""The hammer after a real Science Museum cross-pein hammer: Workshop button and tab. Redraw: python hammer.py
a = along the handle (butt -> head), d = across (negative = lit side). The handle is the pickaxe's, pixel for pixel."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pickaxes import COMMON, PICKAXE
from swords import draw

FE=('3a4466','5a6988','8b9bb4','c0cbdc'); WD=('733e39','b86f50','e4a672','ead4aa')
def handle(x,y):
    if x>21 or y>29: return
    if y>=18: c=PICKAXE[y][x]; return COMMON[c] if c not in '.#1234' else None
    if abs(x+y-31)<=3: return COMMON['hhhooww'[x+y-28]]
def hammer(x,y):                       # Science Museum cross-pein hammer: bright round face, pinched neck, flat cheeks, wedge down to the peen
    a,d=x-y+31,x+y-31; p=a-42          # p: across the head, + = the side away from the hand
    h=4 if d<=-13 else 4.9 if d<=-10 else 3 if d<=-8 else 4.6 if d<=3 else 4.6-(d-3)*.36
    if -13<=d<=14 and abs(p)<=h:
        if d<=-13: return FE[3]                                    # the worn striking face catches the light
        if d<=-10: return FE[3] if p>1 or d==-12 and p>-3 else FE[2] if p>-3 else FE[1]
        if d<=-8: return FE[1] if p>0 else FE[0]                   # neck behind the face
        if d>3:                                                    # wedge: lit upper slope, dark lower slope, bright peen
            if d>=13: return FE[3]
            return FE[3] if p>h-1.2 else FE[2] if p>.4 else FE[0] if p<-h+1.3 else FE[1]
        if p>3: return FE[3]
        if p<-3: return FE[0]
        return FE[2] if d<-5 or p>1.5 else FE[1]
    if 46<a<=49 and abs(d)<=2: return WD[3] if d<0 else WD[2] if d<2 else WD[1]   # end of the handle through the eye
    if a<42: return handle(x,y)


if __name__ == '__main__':
    ui = Path(__file__).resolve().parents[3] / 'client/src/assets/ui'
    for folder in ('pixel/icons', 'pixel/tabs'):
        draw(hammer).save(ui / folder / 'hammer.png')
    draw(hammer, 2).save(ui / 'icons/hammer.png')
