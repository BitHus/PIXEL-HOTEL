"""THE 27 FREE-SLOT DISHES (26 Dec): every root_pot_* / root_roast_* / fruit_glaze_* / fish_pie_* its own picture, 64 px (sprites/dishes) and 32 px (sprites/icons).
The vessels are the finished pixels of the dish family (potato_stew, honeyed_roots; plate and pie are drawn here); the food is drawn here, piece by piece:
one drawing in 64-units, sampled per size to hard Endesga 32 pixels (majority colour per pixel, never a resized picture), 1 px line round every piece, 1 px dark rim.
python build.py [out folder]   (without a folder: straight into client/src/assets/sprites)."""
import math, os, sys
from collections import Counter
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
SPR = os.path.join(HERE, '..', '..', '..', 'client/src/assets/sprites')
OUT = sys.argv[1] if len(sys.argv) > 1 else SPR
P = dict(rust='be4a2f', clay='d77643', cream='ead4aa', tan='e4a672', brown='b86f50', walnut='733e39', bark='3e2731', wine='a22633', red='e43b44',
         orange='f77622', gold='feae34', butter='fee761', lime='63c74d', green='3e8948', forest='265c42', deep='193c3e', navy='124e89', blue='0099db',
         white='ffffff', mist='c0cbdc', steel='8b9bb4', slate='5a6988', ink='3a4466', night='262b44', black='181425', plum='68386c', orchid='b55088',
         pink='f6757a', skin='e8b796', sand='c28569')
P = {k: tuple(int(v[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for k, v in P.items()}
K = 8  # hi-res pixels per 64-unit


def oval(x, y, rx, ry, rot=0.0, a0=0, a1=360, n=40):
    c, s = math.cos(rot), math.sin(rot)
    pts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        u, v = rx * math.cos(a), ry * math.sin(a)
        pts.append((x + u * c - v * s, y + u * s + v * c))
    return pts


def curve(*pts, n=8):
    """closed smooth outline through the points"""
    out, m = [], len(pts)
    for i in range(m):
        a, b, c, d = pts[i - 1], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        for j in range(n):
            t = j / n
            out.append(tuple(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return out


class Pic:
    def __init__(self, n):
        self.n, self.im = n, Image.new('RGBA', (n, n))
        self.clip = None  # function (x, y in 64-units) -> bool

    def base(self, name, dy):
        src = Image.open(os.path.join(SPR, 'dishes' if self.n == 64 else 'icons', f'{name}.png')).convert('RGBA')
        box = src.getbbox()
        cut = src.crop(box)
        self.top = self.n - cut.height - dy
        self.im.paste(cut, ((self.n - cut.width) // 2, self.top))
        return self

    def piece(self, x=0, y=0, rot=0, s=1.0, line='bark', flip=1):
        return Piece(self, x, y, rot, s, line, flip)

    def finish(self):
        px, n = self.im.load(), self.n
        full = {(x, y) for y in range(n) for x in range(n) if px[x, y][3]}
        for x, y in full:
            if any((x + a, y + b) not in full for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): px[x, y] = P['black']
        return self.im


class Piece:
    """One thing: `add` grows its shape, `on` paints on the shape only, `put` samples it to pixels with a 1 px line round it."""
    def __init__(self, pic, x, y, rot, s, line, flip):
        self.pic, self.t, self.line = pic, (x, y, math.cos(rot), math.sin(rot), s, flip), line
        self.im = Image.new('RGBA', (64 * K, 64 * K))
        self.mask = Image.new('L', (64 * K, 64 * K))

    def _pts(self, pts):
        x, y, c, s, k, f = self.t
        return [((x + (u * f * c - v * s) * k) * K, (y + (u * f * s + v * c) * k) * K) for u, v in pts]

    def add(self, pts, col):
        q = self._pts(pts)
        ImageDraw.Draw(self.mask).polygon(q, fill=255)
        ImageDraw.Draw(self.im).polygon(q, fill=P[col])
        return self

    def on(self, pts, col):
        m = Image.new('L', self.im.size)
        ImageDraw.Draw(m).polygon(self._pts(pts), fill=255)
        both = Image.composite(m, Image.new('L', m.size), self.mask)
        self.im.paste(Image.new('RGBA', m.size, P[col]), (0, 0), both)
        return self

    def stroke(self, pts, w, col, add=False):
        q = self._pts(pts)
        w = max(1, round(w * self.t[4] * K))
        m = Image.new('L', self.im.size)
        d = ImageDraw.Draw(m)
        d.line(q, fill=255, width=w, joint='curve')
        if add:
            for a, b in (q[0], q[-1]): d.ellipse((a - w / 2, b - w / 2, a + w / 2, b + w / 2), fill=255)
            self.mask.paste(255, (0, 0), m)
        both = Image.composite(m, Image.new('L', m.size), self.mask)
        self.im.paste(Image.new('RGBA', m.size, P[col]), (0, 0), both)
        return self

    def put(self, line=True):
        n, pic = self.pic.n, self.pic
        b = 64 * K // n
        src, dst = self.im.load(), pic.im.load()
        got = {}
        box = self.im.getbbox()
        if not box: return
        for y in range(max(0, box[1] // b), min(n, box[3] // b + 1)):
            for x in range(max(0, box[0] // b), min(n, box[2] // b + 1)):
                c = Counter(src[x * b + i, y * b + j] for i in range(1, b, 2) for j in range(1, b, 2))
                empty = c.pop((0, 0, 0, 0), 0)
                if c and empty * 4 < b * b * 0.52: got[x, y] = c.most_common(1)[0][0]
        ok = lambda x, y: 0 <= x < n and 0 <= y < n and (pic.clip is None or pic.clip((x + 0.5) * 64 / n, (y + 0.5) * 64 / n))
        if line:
            for x, y in got:
                for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if q not in got and ok(*q): dst[q] = P[self.line]
        for q, col in got.items():
            if ok(*q): dst[q] = col


# ---- the food ----
def leaf(pic, x, y, rot, s, w=5.0, l=17.0, col=('green', 'lime', 'forest'), rib=None):
    p = pic.piece(x, y, rot, s, 'deep')
    p.stroke([(0, 0), (0, -l * 0.4)], 2.6, rib or col[1], add=True)
    p.add(curve((0, -l * 0.2), (w, -l * 0.45), (w * 0.9, -l * 0.8), (0, -l), (-w * 0.9, -l * 0.8), (-w, -l * 0.45)), col[0])
    p.on(curve((0, -l * 0.2), (-w * 0.2, -l * 0.6), (0, -l), (-w * 1.3, -l), (-w * 1.3, -l * 0.4)), col[1])
    p.stroke([(0, 0), (0, -l * 0.85)], 1.6, rib or col[2])
    p.put()


def feather(pic, x, y, rot, s):
    """carrot top: thin fronds"""
    p = pic.piece(x, y, rot, s, 'deep')
    p.stroke([(0, 0), (0, -14)], 2.6, 'green', add=True)
    for i, (v, l) in enumerate(((-6, 5), (-10, 5), (-14, 3.4))):
        p.stroke([(-l, v - 3), (0, v), (l, v - 3)], 2.6, 'lime' if i % 2 else 'green', add=True)
    p.put()


def carrot(pic, x, y, rot, s, green=True, roast=False):
    if green:
        for r in (-0.3, 0.3) if roast else (-0.55, 0.55, 0): feather(pic, x + math.sin(rot) * 8 * s, y - math.cos(rot) * 8 * s, rot + r, s * (0.7 if roast else 0.95))
    p = pic.piece(x, y, rot, s, 'walnut')
    p.add(curve((0, -10), (6.5, -8), (6, 2), (2.6, 14), (0, 20), (-2.6, 14), (-6, 2), (-6.5, -8)), 'orange')
    p.on(curve((-4, -9), (-1.5, -8), (-1.5, 6), (-2, 14), (-5, 6)), 'gold')
    p.on(curve((7, -9), (4, -4), (3, 6), (1, 20), (8, 12)), 'rust')
    for v in (-4, 3, 9): p.stroke([(0 if v == 3 else -6, v), (6 if v == 3 else 0, v + 1)], 1.5, 'walnut' if roast else 'rust')
    p.put()


def leek(pic, x, y, rot, s, leaves=True, cut=False):
    if leaves:
        for r, c in ((-0.55, ('forest', 'green', 'deep')), (0.55, ('forest', 'green', 'deep')), (0, ('green', 'lime', 'forest'))):
            p = pic.piece(x + math.sin(rot) * 5 * s, y - math.cos(rot) * 5 * s, rot + r, s, 'deep')
            p.add([(-3.6, 0), (-4.6, -12), (-3.4, -20), (0, -17), (3.4, -21), (4.6, -12), (3.6, 0)], c[0]).on([(-5, 0), (-5, -22), (-1, -22), (-1, 0)], c[1]).put()
    p = pic.piece(x, y, rot, s, 'walnut')
    p.add([(-4.4, -8), (4.4, -8), (4.4, 12), (3.4, 15), (-3.4, 15), (-4.4, 12)], 'white')
    p.on([(-5, -9), (5, -9), (5, -2), (-5, -2)], 'lime').on([(-5, -2), (5, -2), (5, 2), (-5, 2)], 'cream')
    p.on([(2, -9), (5, -9), (5, -2), (2, -2)], 'green').on([(2, -2), (5, -2), (5, 16), (2, 16)], 'mist')
    if cut:
        for v in (-6, 3, 9): p.stroke([(-5, v), (5, v - 2)], 1.6, 'brown')
    p.put()


def beet(pic, x, y, r, green=True):
    if green:
        for a in (-0.75, 0.75, 0): leaf(pic, x + a * 3, y - r * 0.75, a, 1.0, 5.2, 18, ('green', 'lime', 'red'), 'red')
    p = pic.piece(x, y, 0, r / 10, 'bark')
    p.add(oval(0, 0, 10, 9.4), 'wine').on(oval(4, 4, 9, 8), 'bark').on(oval(-1, -1, 8.6, 7.8), 'wine').on(oval(-3.5, -3.5, 4, 3), 'red').on(oval(-4.4, -4.4, 1.8, 1.4), 'pink').put()


def beet_half(pic, x, y, r, rot=0.0):
    p = pic.piece(x, y, rot, r / 10, 'bark')
    p.add(oval(0, 0, 10, 8.6), 'wine').on(oval(0, 0.4, 8, 6.4), 'red').on(oval(0, 0.6, 5.6, 4.2), 'wine').on(oval(0, 0.6, 3, 2), 'pink').put()


def turnip(pic, x, y, r, green=True):
    if green:
        for a in (-0.8, 0.8, 0): leaf(pic, x + a * 3, y - r * 0.75, a, 1.0, 5.6, 17, ('green', 'lime', 'lime'))
    p = pic.piece(x, y, 0, r / 10, 'walnut')
    p.add(curve((0, -9), (8, -7.4), (10.4, 0), (6, 7), (0, 11), (-6, 7), (-10.4, 0), (-8, -7.4)), 'cream').on(oval(-3, 3, 5, 5), 'white').on(oval(9, 6, 4.5, 6), 'skin')
    p.on(curve((-12, -12), (12, -12), (12, 0), (5, -2.4), (0, -0.6), (-5, -2.4), (-12, 0)), 'orchid').on(curve((3, -12), (12, -12), (12, 0), (6, -2)), 'plum').on(oval(-4.4, -5, 2.4, 1.5), 'pink').put()


def onion(pic, x, y, r):
    p = pic.piece(x, y, 0, r / 10, 'walnut')
    p.add(curve((0, -17), (2.4, -11), (8.6, -6), (10.4, 1), (6, 8), (0, 9.4), (-6, 8), (-10.4, 1), (-8.6, -6), (-2.4, -11)), 'clay')
    p.on(curve((-2, -11), (-8, -4), (-8, 3), (-4, 7), (-4, -2)), 'tan').on(curve((3, -12), (12, -6), (12, 5), (5, 10), (8, 0)), 'rust').on(oval(-5.6, -2.5, 1.7, 2.6), 'cream')
    p.stroke([(0, -11), (2.6, -3), (2, 9)], 1.4, 'rust').put()


def onion_half(pic, x, y, r, rot=0.0):
    p = pic.piece(x, y, rot, r / 10, 'walnut')
    p.add(curve((0, -12.4), (3, -8.6), (9, -5), (10, 1), (6, 8), (0, 9), (-6, 8), (-10, 1), (-9, -5), (-3, -8.6)), 'clay').on(oval(0, 0.4, 8, 7), 'white').on(oval(0, 0.8, 6, 5.2), 'sand').on(oval(0, 0.8, 4.5, 3.8), 'white').on(oval(0, 1, 2.6, 2.1), 'sand').on(oval(0, 1, 1.2, 1), 'lime').put()


def potato(pic, x, y, rx, ry, rot=0.0):
    p = pic.piece(x, y, rot, 1, 'walnut')
    p.add(oval(0, 0, rx, ry), 'clay').on(oval(-rx * .2, -ry * .25, rx * .75, ry * .65), 'tan').on(oval(-rx * .35, -ry * .4, rx * .34, ry * .25), 'cream')
    for u, v in ((0.35, 0.1), (-0.2, 0.45), (0.55, -0.35)): p.on(oval(rx * u, ry * v, 1.2, 1.1), 'brown')
    p.put()


def potato_half(pic, x, y, rx, ry, rot=0.0):
    p = pic.piece(x, y, rot, 1, 'walnut')
    p.add(oval(0, 1.2, rx, ry), 'clay').add(oval(0, 0, rx, ry), 'tan').on(oval(0, 0, rx - 1.5, ry - 1.4), 'butter').on(oval(-rx * .15, -ry * .2, rx * .5, ry * .4), 'cream').put()


def honey_root(pic, x, y, rot, s, green=True):
    """forked, knobbly and pale gold, dripping"""
    if green:
        for a in (-0.7, 0.7, 0): leaf(pic, x + math.sin(rot) * 9 * s + a * 2, y - math.cos(rot) * 9 * s, rot + a, 0.8 * s, 4.6, 13, ('forest', 'green', 'green'))
    p = pic.piece(x, y, rot, s, 'walnut')
    p.add(curve((0, -11), (6.5, -8), (7, -2), (11, 3), (13, 11), (7.5, 7), (4.5, 5), (3.5, 12), (0, 19), (-3, 12), (-4.5, 5), (-8, 8), (-13, 11), (-10.5, 3), (-7, -2), (-6.5, -8)), 'tan')
    p.on(curve((-5, -8), (-1, -9), (-1, 0), (-2, 10), (-6, 2)), 'cream').on(curve((4, -9), (9, -4), (14, 11), (6, 4), (2, 18), (3, 2)), 'brown')
    for v in (-5, 0): p.stroke([(-6, v), (0, v + 1)], 1.4, 'brown')
    p.on(curve((-7, -8), (0, -6), (7, -8), (7, -4.6), (4, -3), (3, 3), (1, -2.6), (-3, -2.6), (-4, 1), (-6, -4)), 'gold').put()


def chunk(pic, x, y, r, a, b, c, line='walnut'):
    """a cut cube: light top, middle left, dark right"""
    p = pic.piece(x, y, 0, r / 5, line)
    p.add([(0, -5), (5.4, -2), (5.4, 2.6), (0, 5.4), (-5.4, 2.6), (-5.4, -2)], b).on([(0, -6), (6, -2), (0, 1), (-6, -2)], a).on([(0, 1), (6, -2), (6, 6), (0, 6)], c).put()


def coin(pic, x, y, r, rim, face, core, line='walnut'):
    pic.piece(x, y, 0, r / 5, line).add(oval(0, 1.4, 5.4, 3.8), rim).add(oval(0, 0, 5.4, 3.8), rim).on(oval(0, -0.2, 4.2, 2.8), face).on(oval(0, -0.2, 1.9, 1.3), core).put()


def herb(pic, x, y):
    pic.piece(x, y).add(oval(-1.4, 0, 1.7, 1.2), 'green').add(oval(1.4, -0.6, 1.7, 1.3), 'lime').put(False)


# ---- root pots: the root stands in the pot, its own broth round it ----
def pot(n, root):
    pic = Pic(n).base('potato_stew', 0)
    cy, rx, ry = pic.top * 64 / n + 17, 23.0, 11.6
    soup = {'turnip': ('orchid', 'pink', 'plum'), 'potato': ('gold', 'butter', 'clay'), 'carrot': ('clay', 'gold', 'rust'), 'onion': ('brown', 'tan', 'walnut'), 'beet': ('wine', 'red', 'bark'),
            'leek': ('lime', 'butter', 'green'), 'honey_root': ('gold', 'butter', 'clay')}[root]
    p = pic.piece()
    p.add(oval(32, cy, rx, ry), soup[2]).on(oval(32, cy + 1.4, rx - 1, ry - 1.2), soup[0]).on(oval(22, cy + 5, 6, 1.6), soup[1]).on(oval(45, cy + 1.6, 4.5, 1.4), soup[1]).put(False)
    pic.clip = lambda x, y: y < cy or ((x - 32) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
    if root == 'turnip':
        turnip(pic, 32, cy - 6, 12)
        for x, y in ((17, 1), (46, 2), (31, 8)): chunk(pic, x, cy + y, 4.4, 'white', 'cream', 'orchid')
    elif root == 'potato':
        potato(pic, 22, cy - 6, 11, 9, -0.3); potato(pic, 42, cy - 7, 11, 9, 0.35); potato_half(pic, 32, cy + 2, 11, 7.4)
        for x, y in ((15, 3), (49, 3)): chunk(pic, x, cy + y, 3.6, 'cream', 'butter', 'tan')
    elif root == 'carrot':
        carrot(pic, 25, cy - 7, -0.35, 1.0); carrot(pic, 40, cy - 7, 0.35, 1.0)
        for x, y in ((16, 2), (32, 6), (47, 3)): coin(pic, x, cy + y, 5, 'rust', 'orange', 'butter')
    elif root == 'onion':
        onion(pic, 24, cy - 6, 11); onion_half(pic, 42, cy - 1, 9.5, 0.2)
        for x, y in ((16, 4), (30, 7)): coin(pic, x, cy + y, 4.6, 'white', 'sand', 'white')
    elif root == 'beet':
        beet(pic, 32, cy - 6, 12)
        beet_half(pic, 17, cy + 2, 6); beet_half(pic, 46, cy + 3, 6)
        chunk(pic, 32, cy + 8, 3.6, 'pink', 'red', 'wine', 'bark')
    elif root == 'leek':
        leek(pic, 24, cy - 6, -0.3, 1.05); leek(pic, 40, cy - 6, 0.3, 1.05)
        for x, y in ((16, 3), (32, 6), (47, 3)): coin(pic, x, cy + y, 5, 'green', 'white', 'lime', 'forest')
    else:
        honey_root(pic, 32, cy - 11, 0.12, 1.12)
        for x, y in ((16, 2), (47, 2), (32, 8)): coin(pic, x, cy + y, 4.4, 'brown', 'cream', 'gold')
    if root not in ('leek',):
        for x, y in ((24, 6.4), (40, 6)): herb(pic, x, cy + y)
    return pic.finish()


# ---- roast roots: whole and cut on the white plate, seared ----
def plate(pic, cy=40.0):
    p = pic.piece()
    p.add(oval(32, cy + 2, 31, 19.4), 'steel').add(oval(32, cy, 31, 19.4), 'white')
    p.on(oval(32, cy, 24, 13.6), 'mist').on(oval(32, cy + 1.6, 23.4, 12.6), 'white')
    p.put(False)


def roast(n, root):
    pic = Pic(n)
    plate(pic)
    def juice(col): pic.piece().add(oval(32, 45, 21, 8), col).put(False)
    if root == 'turnip':
        juice('tan')
        turnip(pic, 22, 34, 12.5)
        p = pic.piece(43, 40, 0.15, 1.15, 'walnut')
        p.add(oval(0, 0, 10, 9), 'plum').on(oval(0, 0.4, 8.6, 7.6), 'orchid').on(oval(0, 0.6, 7.4, 6.4), 'cream').on(oval(-1.5, -1, 4, 3.2), 'white')
        for v in (-3, 1.4): p.stroke([(-6, v + 2.4), (6, v)], 1.5, 'brown')
        p.put()
    elif root == 'potato':
        juice('clay')
        potato_half(pic, 20, 31, 11, 7.6, -0.2); potato_half(pic, 43, 31, 11, 7.6, 0.2); potato(pic, 17, 43, 9, 6.6); potato_half(pic, 35, 42, 12, 8, 0.05); potato(pic, 50, 43, 7.4, 6)
    elif root == 'carrot':
        for x, y in ((25, 29), (28, 39), (31, 49)): carrot(pic, x + 8, y, math.pi / 2 - 0.12, 1.16, True, True)
    elif root == 'onion':
        juice('clay')
        onion(pic, 32, 30, 11); onion_half(pic, 18, 41, 10.5, -0.2); onion_half(pic, 45, 41, 10.5, 0.2)
    elif root == 'beet':
        juice('wine')
        beet(pic, 32, 29, 11); beet_half(pic, 18, 42, 10.5, -0.1); beet_half(pic, 44, 42, 11, 0.1)
    elif root == 'leek':
        for x, y in ((25, 31), (28, 46)): leek(pic, x, y, math.pi / 2 - 0.12, 1.3, True, True)
    else:
        juice('gold')
        honey_root(pic, 32, 30, 0.08, 1.5)
        for x, y in ((14, 38), (50, 38), (23, 53), (41, 53)): coin(pic, x, y, 5, 'brown', 'cream', 'gold')
    for x, y in ((9, 47), (53, 49)) if root not in ('carrot', 'leek') else (): herb(pic, x, y)
    return pic.finish()


# ---- glazed fruit: heaped in the cream baking dish, honey running down ----
def glaze(n, fruit):
    pic = Pic(n).base('honeyed_roots', 3 * n // 64)
    top = pic.top * 64 / n
    pic.piece().add(curve((9, top + 6), (14, top + 3), (50, top + 3), (55, top + 6), (55, top + 18), (51, top + 21), (13, top + 21), (9, top + 18)), 'clay').on(oval(32, top + 15, 21, 5), 'gold').put(False)
    pic.clip = lambda x, y: y < top + 21.4 and (y < top + 10 or 8.5 < x < 55.5)
    y0 = top + 12
    def shine(x, y, l=5.0):
        p = pic.piece(x, y)
        p.stroke([(0, 0), (0, l)], 3.2, 'gold', add=True).on(oval(-0.4, l, 1.8, 2), 'butter').put(False)
    if fruit == 'pepper':
        for x, y, r, stem in ((21, y0 - 6, 12.5, True), (43, y0 - 6, 12.5, True)):
            if stem: pic.piece(x, y - r + 1, 0.3, 1, 'deep').stroke([(0, 2), (0, -5)], 3, 'green', add=True).put()
            p = pic.piece(x, y, 0, r / 10, 'bark')
            p.add(curve((0, -8), (6, -9.4), (10.4, -4), (9, 5), (4, 10), (0, 8.8), (-4, 10), (-9, 5), (-10.4, -4), (-6, -9.4)), 'red').on(curve((5, -10), (12, -4), (10, 7), (4, 11), (6, 0)), 'wine').on(oval(-5, -3, 1.9, 3.4), 'pink')
            p.stroke([(-1, -8), (-1.6, 0), (-1, 9)], 1.4, 'wine').on(oval(0, -8.6, 5, 2.4), 'green').on(oval(-1, -9, 3, 1.4), 'lime').put()
        for x, f in ((20, 1), (44, -1)):  # strips: skin outside, pale flesh inside
            pic.piece(x, y0 + 4, 0, 1.0, 'bark', f).add(curve((-11, -3), (-6, 3), (2, 4.6), (10, 1), (11, 5), (3, 10), (-7, 8), (-12, 2)), 'red').on(curve((-11, -4), (-6, 3), (2, 4.6), (10, 0), (10, 3), (2, 7), (-7, 5)), 'orange').put()
    elif fruit == 'berry':
        def ball(x, y, r, a, b, c):
            pic.piece(x, y, 0, r / 6, 'night').add(oval(0, 0, 6, 6), b).on(oval(2, 2.2, 5, 4.8), c).on(oval(-.8, -.8, 4.8, 4.8), b).on(oval(-2, -2.2, 2, 1.7), a).put()
        R, B, D = ('pink', 'red', 'wine'), ('mist', 'slate', 'ink'), ('orchid', 'plum', 'bark')
        for a, x in ((-0.9, 28), (0.9, 36)): leaf(pic, x, y0 - 13, a, 1, 5, 13)
        for x, y, r, c in ((32, -12, 6.6, R), (22, -8, 6.4, B), (42, -8, 6.4, D), (32, -3, 6.4, B), (15, -1, 6.2, R), (49, -1, 6.2, R), (23, 2, 6.6, D), (41, 2, 6.6, R), (32, 6, 6.4, R), (15, 7, 5.4, B), (49, 7, 5.6, B)): ball(x, y0 + y, r, *c)
    elif fruit == 'pumpkin':
        pic.piece(32, y0 - 19, 0.25, 1, 'deep').stroke([(0, 5), (0, -4), (3, -5)], 3.6, 'green', add=True).put()
        p = pic.piece(32, y0 - 6, 0, 1.0, 'walnut')
        p.add(oval(-11, 0, 10, 12), 'orange').add(oval(11, 0, 10, 12), 'rust').add(oval(-5, 0, 9, 13.4), 'orange').add(oval(6, 0, 9, 13.4), 'orange').on(oval(-12, -3, 3, 6), 'gold').on(oval(-2, -4, 3, 7), 'gold')
        for u in (-12, -6, 5, 12): p.stroke(oval(0, 0, u, 13, 0, -90, 90), 1.6, 'rust')
        p.put()
        p = pic.piece(32, y0 + 2, 0, 1.0, 'walnut')
        p.add(curve((-22, -6), (-12, 1), (0, 3), (12, 1), (22, -6), (20, 3), (10, 9), (0, 10.6), (-10, 9), (-20, 3)), 'rust').on(curve((-22, -7), (-12, 1), (0, 3), (12, 1), (22, -7), (19, 1), (10, 6), (0, 7.6), (-10, 6), (-19, 1)), 'gold')
        for u in (-9, 0, 9): p.on(oval(u, 4.6 - abs(u) * .13, 1.7, 1.1), 'cream')
        p.put()
    else:
        leaf(pic, 27, y0 - 17, -0.5, 1, 5, 11)
        p = pic.piece(26, y0 - 5, 0, 1.0, 'forest')
        p.add(oval(0, 0, 16, 14), 'gold').on(oval(-4, -4, 9, 8), 'butter').on(oval(12, 6, 7, 11), 'clay')
        for u in (-12.5, -5, 5, 12.5): p.stroke(oval(0, 0, u, 14, 0, -90, 90), 2.4, 'green')
        p.put()
        p = pic.piece(42, y0 + 1, -0.35, 1.0, 'forest')  # the slice: pale flesh, a hollow, striped rind
        p.add(curve((-16, -6), (-7, -1.6), (0, -0.8), (7, -1.6), (16, -6), (13, 4), (6, 9.4), (0, 10.4), (-6, 9.4), (-13, 4)), 'green')
        p.on(curve((-16, -7), (-7, -1.6), (0, -0.8), (7, -1.6), (16, -7), (12, 2.4), (5.6, 6.8), (0, 7.8), (-5.6, 6.8), (-12, 2.4)), 'cream').on(oval(0, 0.4, 7, 2.6), 'tan')
        for u in (-4, 0, 4): p.on(oval(u, 1.2, 1, 1.2), 'walnut')
        p.put()
    for x, y in {'pepper': (), 'berry': (), 'pumpkin': ((26, -16), (38, -17)), 'sunmelon': ()}[fruit]: shine(x, y0 + y)
    pic.clip = None
    for x, l in ((16, 3), (43, 6), (49, 3)): shine(x, top + 21, l)
    return pic.finish()


# ---- fish pies: one golden pie, the fish lies on the cream pastry badge (as on the carried pie, tavern/dishModels3d.ts fishPie) ----
# length, half height, back, side, belly, fin, tail size, marks
FISH = {
    'mudfin': (17, 8.4, 'walnut', 'brown', 'tan', 'clay', 1.0, 'spots'),
    'reed_minnow': (18, 4.4, 'green', 'lime', 'cream', 'forest', .8, ''),
    'pebble_perch': (17, 7.2, 'slate', 'steel', 'mist', 'orange', .9, 'bars'),
    'silver_dace': (17, 6.6, 'blue', 'mist', 'white', 'blue', .9, ''),
    'pond_loach': (0, 0, 'walnut', 'sand', 'tan', 'brown', 0, ''),
    'lantern_carp': (15, 9, 'orange', 'gold', 'butter', 'red', 1.25, ''),
    'stripe_pike': (20, 5.6, 'forest', 'green', 'lime', 'orange', 1.0, 'bars'),
    'moss_catfish': (17, 7.8, 'deep', 'forest', 'green', 'forest', .75, 'whiskers'),
    'copper_trout': (18, 6.2, 'rust', 'orange', 'skin', 'gold', 1.0, 'dots'),
}


def fish(pic, x, y, kind):
    L, h, back, side, belly, fin, tail, mark = FISH[kind]
    p = pic.piece(x, y, 0, .9, 'bark')
    if kind == 'pond_loach':
        path = [(-17 + i * 34 / 30, 4.4 * math.sin(i / 30 * 2 * math.pi + 2.6)) for i in range(31)]
        p.stroke(path, 7, side, add=True).stroke([(a, b - 2.4) for a, b in path], 2.2, back).stroke([(a, b + 2.6) for a, b in path], 2, belly)
        p.add([(15, -1), (21, -5), (20, 5)], fin).on(oval(-16, path[0][1] - .6, 1.3, 1.3), 'black').put()
        return
    b = L * .72
    p.add(curve((b - 2, 0), (L + 4, -7.4 * tail), (L + 2.4, 0), (L + 4, 7.4 * tail)), fin)
    p.add([(-L * .35, -h * .7), (-L * .02, -h - 3.6), (L * .4, -h * .9), (L * .4, 0), (-L * .3, 0)], fin)
    p.add([(-L * .2, h * .6), (0, h + 3), (L * .22, h * .5)], fin)
    p.add(curve((-L, 0.6), (-L * .55, -h * .8), (0, -h), (b * .8, -h * .45), (b + 2, 0), (b * .8, h * .5), (0, h), (-L * .55, h * .8)), side)
    p.on(curve((-L - 2, -h * .2), (-L * .4, -h * .45), (b + 3, -h * .1), (b + 3, -h * 2), (-L - 2, -h * 2)), back)
    p.on(curve((-L - 2, h * .55), (-L * .3, h * .5), (b, h * .4), (b, h * 2), (-L - 2, h * 2)), belly)
    if mark == 'bars':
        for u in (-.25, .1, .42): p.on([(L * u, -h * 1.0), (L * u + 2.2, -h), (L * u + 2.2, h * .4), (L * u, h * .3)], back if kind == 'pebble_perch' else 'deep')
    if mark == 'dots':
        for u, v in ((-.3, -.3), (0, -.1), (.25, -.35), (.45, 0)): p.on(oval(L * u, h * v, 1.2, 1.2), 'walnut')
    if mark == 'spots':
        for u, v in ((-.1, .1), (.3, -.05)): p.on(oval(L * u, h * v, 2, 1.5), 'walnut')
    ex = -L * .62
    p.on(oval(ex, -h * .18, 2, 2), 'white').on(oval(ex - .3, -h * .18, 1.2, 1.3), 'black')
    p.put()
    if mark == 'whiskers':
        for v in (-1, 1): pic.piece(x - L * .9 + 1, y + 1.4).stroke([(0, 0), (-2.4, 2.4 * v + 1), (-3.4, 5 * v + 1)], 2, 'deep', add=True).put(False)


def pie(n, kind):
    pic = Pic(n)
    cy = 31.0
    p = pic.piece(line='bark')  # the fluted dish
    p.add([(4, cy), (60, cy), (57, cy + 13), (7, cy + 13)], 'walnut').add(oval(32, cy + 13, 25, 15), 'walnut')
    for i in range(-6, 7):
        x = 32 + 29 * math.sin(i * 0.24)
        p.on([(x - 1.2, cy), (x + 1.2, cy), (32 + (x - 32) * .88 + 1, 64), (32 + (x - 32) * .88 - 1, 64)], 'brown' if i < 2 else 'bark')
    p.put(False)
    p = pic.piece(line='walnut')  # the crust with its crimped edge
    p.add(oval(32, cy, 28.5, 19), 'clay')
    for i in range(26): p.add(oval(32 + 28 * math.cos(i * math.tau / 26), cy + 18.6 * math.sin(i * math.tau / 26), 2.9, 2.9), 'gold')
    for i in range(26): p.on(oval(32 + 29 * math.cos((i + .5) * math.tau / 26), cy + 19.4 * math.sin((i + .5) * math.tau / 26), 1.5, 1.5), 'orange')
    p.on(oval(32, cy, 25.6, 16.2), 'clay').on(oval(32, cy + .4, 24.8, 15.4), 'gold')
    for a in range(20, 360, 40): p.on(oval(32 + 23 * math.cos(math.radians(a)), cy + 14 * math.sin(math.radians(a)), 2.4, 1.5), 'orange')
    p.on(oval(32, cy - 13.6, 7, 1.2), 'butter').put()
    pic.piece(line='rust').add(oval(32, cy + .4, 20.6, 11.6), 'cream').on(oval(32, cy - 10, 14, 2), 'skin').put()
    fish(pic, 31.4, cy + .4, kind)
    return pic.finish()


JOBS = [(f'root_pot_{r}', pot, r) for r in ('turnip', 'potato', 'carrot', 'onion', 'beet', 'leek', 'honey_root')]
JOBS += [(f'root_roast_{r}', roast, r) for _, _, r in JOBS[:7]]
JOBS += [(f'fruit_glaze_{f}', glaze, f) for f in ('pepper', 'berry', 'pumpkin', 'sunmelon')]
JOBS += [(f'fish_pie_{f}', pie, f) for f in FISH]

if __name__ == '__main__':
    for name, draw, what in JOBS:
        for n, folder in ((64, 'dishes'), (32, 'icons')):
            os.makedirs(os.path.join(OUT, folder), exist_ok=True)
            draw(n, what).save(os.path.join(OUT, folder, f'{name}.png'), optimize=True)
    print(len(JOBS), 'dishes')
