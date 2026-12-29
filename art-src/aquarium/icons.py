# The five bag pictures of the aquariums: 32 px, Endesga 32, dark rim, 1 px clear all round, drawn point by point (30 Dec).
# Run: python art-src/aquarium/icons.py   (writes client/src/assets/sprites/icons/<id>.png)
import math, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'client', 'src', 'assets', 'sprites', 'icons')
C = dict(k='#181425', w='#ffffff', oak='#b86f50', oakd='#733e39', oakl='#c28569', oakh='#e4a672', iron='#5a6988', irond='#3a4466', ironl='#8b9bb4', ink='#262b44',
         sky='#0099db', cy='#2ce8f5', navy='#124e89', sand='#ead4aa', sandd='#e4a672', gr='#3e8948', grl='#63c74d', grd='#265c42', red='#e43b44', redl='#f6757a',
         org='#f77622', orgl='#feae34', gold='#feae34', goldl='#fee761', goldd='#be4a2f', silver='#c0cbdc', pine='#193c3e', teal='#265c42', brown='#3e2731')
rgb = {n: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for n, h in C.items()}


class Pic:
    def __init__(self): self.p = {}
    def dot(self, x, y, c):
        if c: self.p[(x, y)] = c
        else: self.p.pop((x, y), None)
    def box(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): self.dot(x, y, c)
    def rows(self, x, y, text, key):
        for j, line in enumerate(text.split('\n')):
            for i, ch in enumerate(line):
                if ch in key: self.dot(x + i, y + j, key[ch])
    def beam(self, x0, y0, x1, y1):
        """Oak: light edge above (or left), dark below."""
        self.box(x0, y0, x1, y1, 'oak')
        if x1 - x0 >= y1 - y0:
            self.box(x0, y0, x1, y0, 'oakh'); self.box(x0, y1, x1, y1, 'oakd')
            for x in range(x0 + 2, x1 - 1, 7): self.box(x, y0, min(x + 1, x1), y0, 'oakl')
        else: self.box(x0, y0, x0, y1, 'oakh'); self.box(x1, y0, x1, y1, 'oakd')
    def iron(self, x0, y0, x1, y1):
        self.box(x0, y0, x1, y1, 'iron'); self.box(x0, y0, x1, y0, 'ironl'); self.box(x0, y1, x1, y1, 'irond'); self.box(x1, y0, x1, y1, 'irond')
    def save(self, name):
        rim = {(x + a, y + b) for x, y in self.p for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))} - set(self.p)
        im = Image.new('RGBA', (32, 32))
        for q in rim: im.putpixel(q, (*rgb['k'], 255))
        for q, c in self.p.items(): im.putpixel(q, (*rgb[c], 255))
        b = im.getbbox(); assert b[0] >= 1 and b[1] >= 1 and b[2] <= 31 and b[3] <= 31, (name, b)
        im.save(os.path.join(OUT, name + '.png'))


PERCH = ('..iiii..\n.sisisio\nskisisOo\nwsisisoO\n.wwww..o\n..o.o...', dict(i='irond', s='ironl', k='k', w='silver', o='org', O='orgl'))
CARP = ('...oo...\n.orooo.r\nokoororo\nlooooooo\n.lloo..r\n...r....', dict(o='org', r='red', k='k', l='orgl'))
TROUT = ('..gg...\nkgsgg.g\nssggsgg\n.ss...g', dict(g='gr', s='grl', k='k'))
SMALL = ('..oo...\nkoroo.r\nlooooor\n.ll.o.r', dict(o='org', r='red', k='k', l='orgl'))
def fish(p, x, y, f, flip=False):
    t, key = f
    if flip: w = max(map(len, t.split('\n'))); t = '\n'.join(l.ljust(w, '.')[::-1] for l in t.split('\n'))
    p.rows(x, y, t, key)
CORAL = ('r..r.\nr.rr.\nrrr.r\n.rrrr\n..R..\n..R..', dict(r='redl', R='red'))
PLANT = ('..g..\n.gg.G\ng.gGG\ngg.G.\n.gGG.\n..G..', dict(g='grl', G='gr'))
def water(p, x0, y0, x1, y1):
    h = y1 - y0
    for y in range(y0, y1 + 1): p.box(x0, y, x1, y, 'w' if y == y0 else 'cy' if y < y0 + 3 else 'sky' if y < y0 + h * 0.75 else 'navy')
    for i in range(3): p.dot(x0 + 1 + i, y0 + 5 - i, 'w')


# the tank: three quarters of wood and iron round one big fish
p = Pic(); p.beam(4, 26, 9, 28); p.beam(22, 26, 27, 28); water(p, 6, 8, 25, 22); p.box(6, 20, 25, 22, 'sand')
for x in (9, 14, 18, 23): p.dot(x, 21, 'sandd')
p.box(11, 19, 14, 20, 'iron'); p.box(12, 18, 13, 18, 'ironl'); p.rows(6, 14, *PLANT); p.rows(20, 14, *CORAL); fish(p, 11, 11, PERCH)
p.dot(22, 11, 'w'); p.dot(20, 9, 'w'); p.dot(23, 9, 'cy')
p.beam(4, 4, 27, 6); p.beam(3, 22, 28, 25); p.beam(3, 6, 5, 23); p.beam(26, 6, 28, 23)
for x in (2, 25): p.iron(x, 3, x + 4, 7); p.iron(x, 21, x + 4, 25); p.dot(x + 2, 5, 'silver'); p.dot(x + 2, 23, 'silver')
p.save('fish_tank')

# the bowl on its stool
p = Pic(); cx, cy, r = 15.5, 11, 8.4
for y in range(3, 20):
    for x in range(5, 27):
        d = math.hypot(x - cx, (y - cy) * 1.02)
        if d < r and y >= 5:
            p.dot(x, y, 'silver' if d > r - 1.2 and x < cx - 2 and y < 12 else 'w' if y == 7 else 'cy' if y < 10 else 'sky' if y < 16 else 'sand')
p.box(10, 5, 21, 6, 'ironl'); p.box(10, 5, 13, 6, 'silver'); p.box(10, 3, 21, 4, 'silver'); p.box(11, 3, 15, 3, 'w'); p.box(18, 4, 21, 4, 'ironl')
p.rows(9, 11, *PLANT); fish(p, 13, 9, CARP); p.dot(20, 17, 'iron'); p.dot(21, 17, 'iron'); p.dot(20, 16, 'ironl'); p.dot(9, 9, 'w'); p.dot(8, 10, 'w')
p.beam(7, 20, 24, 22)
p.rows(8, 23, 'dd..........dd'.replace('d', 'o') + '\noo....dd....oo\noo....dd....oo\nii....dd....ii\nii....ii....ii\noo....ii....oo\n......dd......', dict(o='oak', d='oakd', i='iron'))
p.save('fish_bowl')

# the tall column
p = Pic(); p.beam(10, 2, 21, 4); p.iron(9, 5, 22, 7); water(p, 10, 8, 21, 24)
for y in range(8, 25): p.dot(21, y, 'navy')
p.box(10, 22, 21, 24, 'sand'); p.dot(13, 23, 'sandd'); p.dot(18, 23, 'sandd')
for y in range(10, 22): p.dot(12 + (y // 2) % 2, y, 'grl'); p.dot(13 + (y // 2) % 2, y, 'gr')
for y in range(14, 22): p.dot(19 + (y // 3) % 2, y, 'gr')
p.box(15, 20, 18, 21, 'iron'); p.box(16, 18, 18, 19, 'ironl'); fish(p, 14, 11, SMALL); p.dot(16, 17, 'w'); p.dot(18, 9, 'w')
p.iron(9, 25, 22, 26); p.beam(8, 27, 23, 28); p.box(8, 29, 23, 29, 'irond'); p.save('column_tank')

# the porthole
p = Pic()
for y in range(32):
    for x in range(32):
        d = math.hypot(x - 15.5, y - 15.5); a = (y - 15.5) + (x - 15.5) * 0.5
        if d < 14: p.dot(x, y, 'oakh' if d > 12.9 and a < -8 else 'oakd' if (d > 12.9 and a > 6) or (d < 11.4 and d > 11 and a < 0) else 'oak')
        if d < 11.2: p.dot(x, y, 'goldl' if a < -7 else 'goldd' if a > 9 else 'gold')
        if d < 8.6: p.dot(x, y, 'w' if y == 10 else 'cy' if y < 13 else 'sky' if y < 19 else 'navy' if y < 21 else 'sand')
for i in range(8): a = (i + .5) / 8 * 2 * math.pi; p.dot(round(15.5 + math.sin(a) * 9.9), round(15.5 - math.cos(a) * 9.9), 'goldd')
p.rows(9, 16, *PLANT); p.rows(18, 16, *CORAL); fish(p, 12, 12, PERCH); p.dot(10, 13, 'w'); p.dot(11, 12, 'w'); p.dot(21, 13, 'w')
p.save('porthole_tank')

# the long tank
p = Pic(); water(p, 3, 9, 28, 18); p.box(3, 17, 28, 18, 'sand')
for i, (x, y, c) in enumerate([(13, 16, 'iron'), (13, 15, 'iron'), (14, 14, 'ironl'), (15, 13, 'ironl'), (16, 13, 'iron'), (17, 14, 'iron'), (18, 15, 'irond'), (18, 16, 'irond'), (13, 14, 'ironl'), (18, 14, 'irond')]): p.dot(x, y, c)
p.rows(4, 12, *PLANT); p.rows(23, 12, *CORAL); fish(p, 7, 11, CARP); fish(p, 18, 10, TROUT, True); p.dot(16, 11, 'w')
p.beam(2, 6, 29, 8); p.beam(2, 8, 3, 19); p.beam(28, 8, 29, 19); p.beam(2, 18, 29, 20)
for x in range(3, 29):
    for y in range(21, 26): p.dot(x, y, 'pine' if x % 5 == 0 else 'navy')
for x in range(5, 27): p.dot(x, 23, 'sand' if x % 3 else 'sandd')
p.iron(2, 21, 4, 25); p.iron(27, 21, 29, 25); p.beam(2, 26, 7, 27); p.beam(24, 26, 29, 27); p.box(8, 26, 23, 26, 'oakd'); p.save('long_tank')
