"""FOOD SEED SACKS as strict pixel icons (25 Dec): a cloth sack, tied at the neck, with ONE whole crop big in front of it.
Endesga 32, hard pixels, 1 px dark rim round the picture AND round the crop, no print or mark on the cloth. Drawn here on the grid, at 32 and 64 px
from the same shapes (units = pixels of the 32 px picture, light from the top left).
  python art-src/ui-icons/seeds-25dec/build.py [sheet.png]     writes client/src/assets/sprites/icons/<id>.png and out64/<id>.png beside this file"""
import math, re, sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
src = (ROOT / 'shared/src/palette.ts').read_text(encoding='utf8')
HEX = re.findall(r"^  '#([0-9a-f]{6})'", src, re.M)
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES = ['):src.index('] as const', src.index('PALETTE_NAMES = ['))])
P = {n: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for n, h in zip(NAMES, HEX)}
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


class Layer:
    """One object: cells {(x, y): colour name} on an n x n grid; shapes are given in 32-units."""
    def __init__(self, n, dx=0.0, dy=0.0, size=1.0):
        self.n, self.k, self.dx, self.dy, self.size, self.c = n, n / 32 * size, dx / size, dy / size, size, {}

    def twin(self):
        return Layer(self.n, self.dx * self.size, self.dy * self.size, self.size)

    def put(self, f):
        for y in range(self.n):
            for x in range(self.n):
                c = f((x + .5) / self.k - self.dx, (y + .5) / self.k - self.dy)
                if c: self.c[x, y] = c

    def ball(self, cx, cy, rx, ry, ramp, rot=0.0, only=None):
        """Round thing, ramp light to dark."""
        co, si = math.cos(rot), math.sin(rot)
        def f(u, v):
            a, b = u - cx, v - cy
            p, q = (a * co + b * si) / rx, (-a * si + b * co) / ry
            if p * p + q * q > 1 or (only and not only(u, v)): return None
            t = (a / max(rx, ry) * .62 + b / max(rx, ry) * .78)          # -1 lit .. 1 shade
            return ramp[min(len(ramp) - 1, max(0, int((t + .78) / 1.5 * len(ramp))))]
        self.put(f)

    def taper(self, pts, ramp):
        """A root, stalk or stem along pts (x, y, half width); the lit side is up and left."""
        def f(u, v):
            best = None
            for (x0, y0, w0), (x1, y1, w1) in zip(pts, pts[1:]):
                L = (x1 - x0) ** 2 + (y1 - y0) ** 2
                t = max(0, min(1, ((u - x0) * (x1 - x0) + (v - y0) * (y1 - y0)) / L))
                ox, oy, w = u - x0 - t * (x1 - x0), v - y0 - t * (y1 - y0), w0 + t * (w1 - w0)
                d = math.hypot(ox, oy)
                if d <= w and (best is None or d / w < best[0]): best = (d / w, (ox * .62 + oy * .78) / w)
            return best and ramp[min(len(ramp) - 1, max(0, int((best[1] + .95) / 1.9 * len(ramp))))]
        self.put(f)

    def poly(self, pts, colour):
        def f(u, v):
            inside = False
            for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                if (y0 > v) != (y1 > v) and u < (x1 - x0) * (v - y0) / (y1 - y0) + x0: inside = not inside
            return (colour(u, v) if callable(colour) else colour) if inside else None
        self.put(f)

    def leaf(self, x0, y0, x1, y1, w, light='lime', dark='green', rib=None):
        """A leaf from its foot to its tip, lit half and shaded half."""
        L = math.hypot(x1 - x0, y1 - y0); ax, ay = (x1 - x0) / L, (y1 - y0) / L
        flip = 1 if (-ay * .62 + ax * .78) > 0 else -1
        def f(u, v):
            t = ((u - x0) * ax + (v - y0) * ay) / L
            s = (-(u - x0) * ay + (v - y0) * ax) * flip
            if not 0 <= t <= 1 or abs(s) > w * math.sin(math.pi * min(1, t * .8 + .12)) ** .8: return None
            if rib and abs(s) < .5 and t < .7: return rib
            return dark if s > 0 else light
        self.put(f)

    def line(self, pts, colour, only=True):
        """One pixel wide, on the thing only (or free)."""
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            m = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * self.k * 2))
            for i in range(m + 1):
                q = (int((x0 + (x1 - x0) * i / m + self.dx) * self.k), int((y0 + (y1 - y0) * i / m + self.dy) * self.k))
                if not only or q in self.c: self.c[q] = colour

    def over(self, other):
        """Another piece of the same crop in front: a dark line only where the two meet."""
        self.c.update({q: c for q, c in rim(other.c).items() if q in other.c or q in self.c})

    def dot(self, x, y, colour, r=.5):
        """A spot of 1 px at 32 and 2 x 2 at 64."""
        s = max(1, round(r * 2 * self.k)); X, Y = int((x + self.dx) * self.k), int((y + self.dy) * self.k)
        for a in range(s):
            for b in range(s):
                if (X + a, Y + b) in self.c: self.c[X + a, Y + b] = colour


G = ('lime', 'green', 'forest')


def turnip(L):
    for a in ((9, 7.5, 3, 2.5), (11, 7.5, 17, 2.5)): L.leaf(*a, 2.1)
    L.leaf(10, 8, 10, .8, 2.1)
    L.taper([(10, 16, 1.6), (11.2, 19, .5)], ('sand', 'tan'))
    L.ball(10, 12.4, 6.9, 5.6, ('white', 'cream', 'cream', 'sand'))
    L.ball(10, 12.4, 6.9, 5.6, ('rose', 'orchid', 'orchid', 'plum'), only=lambda u, v: v < 11.6 + (u - 10) ** 2 * .03)


def potato(L):
    L.ball(13.6, 6.8, 5.2, 4.4, ('cream', 'sand', 'tan', 'oak'), .5); L.dot(15.4, 5.4, 'walnut')
    M = L.twin(); M.ball(8.6, 12.4, 7.6, 5.7, ('tan', 'oak', 'oak', 'walnut'), -.35); L.over(M)
    for x, y in ((5, 11.4), (9.6, 9.4), (8.4, 14), (12.4, 12)): L.dot(x, y, 'walnut')


def carrot(L):
    L.leaf(13, 7, 11.4, 1, 1.8); L.leaf(14, 7, 19, 5.6, 1.9, 'green', 'forest'); L.leaf(13.5, 7, 17, 1, 1.9)
    L.taper([(12.2, 8, 3.7), (7, 13.4, 2.6), (1.8, 18.4, .5)], ('gold', 'orange', 'orange', 'clay'))
    for a, b in (((9.6, 7.8), (11.2, 9.4)), ((11, 13), (9.6, 11.6)), ((5.6, 12.4), (7, 13.8))): L.line([a, b], 'clay')


def beet(L):
    for a in ((9.4, 7.5, 3, 3), (10.6, 7.5, 17, 3)): L.leaf(*a, 2.2, 'green', 'forest', 'red')
    L.leaf(10, 8, 10, .6, 2.3, 'green', 'forest', 'red')
    L.taper([(10, 16, 1.8), (8.6, 19.2, .5)], ('crimson', 'plum'))
    L.ball(10, 12.4, 6.3, 5.7, ('rose', 'crimson', 'crimson', 'plum'))


def onion(L):
    L.taper([(10, 8, 2.8), (10.6, 1.4, .7)], ('sand', 'clay', 'rust'))
    L.taper([(8.6, 17, .8), (7.8, 19, .5)], ('sand',)); L.taper([(11.4, 17, .8), (12.2, 19, .5)], ('sand',))
    L.ball(10, 11.8, 7.6, 6.1, ('cream', 'clay', 'clay', 'rust'))
    L.line([(9.4, 5), (6.6, 8.6), (6, 12), (7.6, 16.4)], 'rust'); L.line([(11, 5), (13.4, 9), (13.6, 13), (12, 17)], 'rust')


def leek(L):
    L.leaf(10.5, 9.5, 9, .8, 2, 'green', 'forest'); L.leaf(11.5, 10.5, 19.2, 9, 2, 'green', 'forest'); L.leaf(10.6, 10, 17.8, 1.6, 2.6)
    L.taper([(11.6, 8.8, 2.5), (8, 12.4, 2.4)], ('lime', 'lime', 'green'))
    L.taper([(8, 12.4, 2.5), (4.4, 16, 2.8)], ('white', 'white', 'cream', 'sand'))
    L.taper([(3.4, 17.4, .9), (2, 18.4, .5)], ('sand',))


def pepper(L):
    L.taper([(10, 6, 1.2), (12.4, 1.6, .9)], ('lime', 'green'))
    L.taper([(6.4, 9, 4), (7.6, 15.4, 2.8)], ('rose', 'red', 'red', 'crimson'))
    L.taper([(13.4, 9, 4), (12.6, 15.4, 2.8)], ('red', 'red', 'crimson', 'crimson'))
    L.taper([(10, 8.6, 3.6), (10, 16, 2.6)], ('red', 'red', 'red', 'crimson'))
    L.line([(7.6, 9), (8.4, 17)], 'crimson'); L.line([(12.4, 9), (11.8, 17)], 'crimson')
    L.ball(10, 5.8, 3.4, 1.5, ('lime', 'green'))


def berry(L):
    L.leaf(9.6, 5, 2.4, 2, 2.1); L.leaf(10.4, 5, 17.6, 2, 2.1, 'green', 'forest'); L.taper([(10, 5, .9), (10.8, .9, .8)], ('green',))
    L.taper([(10, 9.6, 6.6), (10, 14.6, 4)], ('crimson', 'crimson', 'plum'))
    for v, us in ((6.4, (6, 10, 14)), (9.8, (4.4, 8.2, 12, 15.8)), (13.2, (6.2, 10, 13.8)), (16.4, (8.2, 11.8))):
        for u in us: L.ball(u, v, 1.75, 1.6, ('rose', 'red', 'red') if u < 11 else ('red', 'red', 'crimson'))


def pumpkin(L):
    L.taper([(10, 6.4, 1.5), (11.6, 1.8, 1.2)], ('lime', 'green'))
    r = ('gold', 'orange', 'orange', 'clay')
    L.ball(4.9, 11.9, 4, 5.6, r); L.ball(15.1, 11.9, 4, 5.6, ('orange', 'orange', 'clay', 'rust'))
    L.ball(10, 12, 4.6, 6.6, r)
    L.line([(6.8, 6.8), (5.7, 12), (6.8, 17)], 'rust'); L.line([(13.2, 6.8), (14.3, 12), (13.2, 17)], 'rust')


def sunmelon(L):
    L.taper([(10, 5, .9), (11.4, 1.2, .8)], ('green',)); L.leaf(11, 3.6, 18, 2.6, 1.8)
    L.ball(9.8, 11.6, 7.9, 7, ('butter', 'butter', 'gold', 'gold'))
    for b in (-6.4, -2.4, 2.4, 6.4):
        for o in ((0, .9) if abs(b) < 3 else (0,)):
            L.line([(9.8 + b * .25 + o, 4.4), (9.8 + b * .8 + o, 7.6), (9.8 + b + o, 11.6), (9.8 + b * .8 + o, 15.6), (9.8 + b * .25 + o, 18.6)], 'green')


def honey_root(L):
    L.leaf(9.4, 6, 3.6, 2, 1.7, 'green', 'forest'); L.leaf(10.6, 6, 16.4, 2, 1.7, 'green', 'forest'); L.leaf(10, 6.4, 10, .6, 1.8, 'green', 'forest')
    r = ('butter', 'gold', 'gold', 'clay')
    L.taper([(11.6, 11.4, 3), (14.6, 15, 1.9), (15.4, 18.2, .7)], ('gold', 'gold', 'clay'))
    L.taper([(10, 8.6, 4.4), (9.4, 12, 3.8), (6.6, 18.8, .8)], r)
    L.line([(6.6, 9), (8.6, 9.6)], 'clay'); L.line([(9.6, 12), (11.6, 11.6)], 'clay'); L.line([(7, 14.4), (8.6, 14.8)], 'clay')


def shroom(L, cap, spots):
    L.taper([(10, 10, 2.6), (10, 16.6, 3.1)], ('white', 'cream', 'cream', 'sand'))
    L.ball(10, 9.8, 8.9, 2.6, ('sand', 'tan'))
    L.ball(10, 9.6, 8.9, 8.2, cap, only=lambda u, v: v < 9.8 + abs(u - 10) * .1)
    for x, y, r in spots: L.dot(x, y, 'white' if cap[0] != 'tan' else 'sand', r)


def brown_cap(L): shroom(L, ('tan', 'oak', 'oak', 'walnut'), ())
def glowcap(L): shroom(L, ('orchid', 'orchid', 'plum', 'plum'), ((8.4, 2.6, 1), (4, 6.4, 1), (10, 6.6, 1), (14, 4.4, 1), (15.4, 8, .5)))


def ear(L, x0, y0, x1, y1, w, awn=None):
    """An ear of corn: a plump spike with the grains cut in as chevrons."""
    ax, ay = x1 - x0, y1 - y0; l = math.hypot(ax, ay); ax, ay = ax / l, ay / l
    at = lambda t, s: (x0 + ax * t - ay * s, y0 + ay * t + ax * s)
    if awn:
        for t, s in ((l * .3, 1), (l * .3, -1), (l * .75, 1), (l * .75, -1), (l, 0)): L.line([at(t, s * w * .8), at(t + 6, s * (w + 1.9))], awn, False)
    M = L.twin()
    M.taper([(x0, y0, w * .8), (*at(l * .4, 0), w), (x1, y1, w * .5)], ('butter', 'butter', 'gold', 'gold'))
    t = .4
    while t < l:
        for s in (-1, 1): M.line([at(t, 0), at(t + w * .9, s * w)], 'clay')
        t += 2.3
    L.over(M)


def barley(L):
    L.taper([(5.6, 19, .8), (7.4, 14, .8)], ('tan',)); L.leaf(6, 18, 13.4, 17, 1.5, 'lime', 'green')
    ear(L, 7.6, 13.6, 12.4, 5.6, 2.9, 'gold')


def wheat(L):
    for x in (5.4, 10, 14.6): L.taper([(10, 13, 1.4), (x, 18.4, 1.3)], ('butter', 'gold', 'gold', 'clay'))
    ear(L, 7.6, 11.4, 3, 4.4, 2.2); ear(L, 12.4, 11.4, 17, 4.4, 2.2); ear(L, 10, 11.6, 10, 2, 2.5)
    L.taper([(7.6, 13.4, 1.2), (12.4, 13.4, 1.2)], ('red', 'crimson'))


def cabbage(L):
    L.ball(5, 11.6, 4.2, 5.8, ('lime', 'green', 'forest')); L.ball(15, 11.6, 4.2, 5.8, ('green', 'green', 'forest'))
    L.ball(10, 10.4, 7, 7.4, ('butter', 'lime', 'lime', 'green'))
    L.line([(10.4, 17), (9.8, 11), (10.4, 5)], 'butter'); L.line([(10, 12.4), (6.4, 8.6)], 'butter'); L.line([(10, 12.4), (13.8, 8.6)], 'butter')
    L.line([(3.6, 9.4), (4.4, 13.6), (7.4, 17)], 'forest'); L.line([(16.4, 9.4), (15.6, 13.6), (12.6, 17)], 'forest')


def parsnip(L):
    L.leaf(12, 6.6, 7.6, 1.4, 1.8); L.leaf(13, 6.6, 18.6, 7, 1.9, 'green', 'forest'); L.leaf(12.6, 6.6, 16.6, .9, 1.9)
    L.taper([(11.4, 8.4, 3.5), (8.4, 13, 2.2), (4.4, 18.8, .5)], ('white', 'cream', 'cream', 'sand'))
    for a, b in (((8.9, 8.4), (10.4, 9.6)), ((10.8, 12.6), (9.4, 11.8)), ((7, 13), (8, 14))): L.line([a, b], 'tan')


def butter_squash(L):
    L.taper([(12.6, 3.4, 1.1), (13.6, .9, .9)], ('green', 'forest'))
    r = ('butter', 'gold', 'gold', 'clay')
    L.taper([(12.4, 5.4, 3.3), (10.6, 10, 3.7)], r); L.ball(9.4, 13, 6.6, 5.7, r)
    L.taper([(12, 5, 2.6), (9.2, 11.6, 2.8)], ('butter', 'gold', 'gold', 'gold')); L.line([(9.8, 5), (8.6, 9), (6, 11), (5, 13)], 'cream')


def hedge_plum(L):
    r = ('orchid', 'plum', 'plum', 'night')
    L.taper([(6.8, 8, .7), (10, 1.8, .7)], ('forest',)); L.taper([(13.4, 9, .7), (10, 1.8, .7)], ('forest',)); L.leaf(10.4, 3, 18.4, 3.6, 2.1); L.leaf(9.6, 3, 2.4, 2.6, 1.9)
    L.ball(13.9, 12.6, 4.9, 5.2, r)
    M = L.twin(); M.ball(6.4, 12.4, 5, 5.4, r); L.over(M); L.dot(4.4, 9.4, 'white'); L.dot(13, 9.6, 'white')


def emberroot(L):
    L.leaf(9.4, 6, 4, 1.4, 1.8, 'forest', 'pine'); L.leaf(10.6, 6, 16, 1.4, 1.8, 'forest', 'pine'); L.leaf(10, 6, 10, .7, 1.8, 'green', 'forest')
    L.taper([(10, 9, 4.8), (10, 12, 4.4), (8.2, 19, .6)], ('red', 'crimson', 'crimson', 'walnut'))
    L.line([(6.4, 9), (9, 10), (8.4, 11.6), (11, 12.4)], 'gold'); L.line([(11, 7), (12.6, 8.6)], 'gold'); L.line([(8.4, 14), (9.6, 15.4)], 'orange'); L.line([(9, 10), (11, 9)], 'orange')


#            id: (crop, tie light, tie dark)
SEEDS = {
    'turnip_seed': (turnip, 'orchid', 'plum'), 'potato_seed': (potato, 'oak', 'walnut'), 'carrot_seed': (carrot, 'orange', 'rust'),
    'beet_seed': (beet, 'red', 'crimson'), 'onion_seed': (onion, 'clay', 'rust'), 'leek_seed': (leek, 'green', 'forest'),
    'pepper_seed': (pepper, 'red', 'crimson'), 'berry_seed': (berry, 'magenta', 'crimson'), 'pumpkin_seed': (pumpkin, 'orange', 'rust'),
    'sunmelon_seed': (sunmelon, 'lime', 'green'), 'honey_root_seed': (honey_root, 'gold', 'clay'), 'brown_cap_seed': (brown_cap, 'oak', 'walnut'),
    'glowcap_spore': (glowcap, 'cyan', 'sky'), 'barley_seed': (barley, 'gold', 'clay'), 'cabbage_seed': (cabbage, 'lime', 'green'),
    'parsnip_seed': (parsnip, 'green', 'forest'), 'butter_squash_seed': (butter_squash, 'butter', 'gold'), 'hedge_plum_seed': (hedge_plum, 'orchid', 'plum'),
    'emberroot_seed': (emberroot, 'red', 'crimson'), 'wheat_seed': (wheat, 'butter', 'gold'),
}


def rim(cells):
    """The dark pixel all round, outside the shape."""
    out = {(x + a, y + b): 'ink' for x, y in cells for a, b in N4}
    out.update(cells)
    return out


def sack(n, tie):
    L = Layer(n)
    # the belly, the neck, the open frill above the tie
    L.poly([(9, 9), (5, 13), (2.4, 19), (2.2, 25), (4, 29.4), (7, 30), (21, 30), (24, 29.4), (25.8, 25), (25.6, 19), (23, 13), (19, 9)],
           lambda u, v: 'cream' if u < 7 + (v - 9) * -.12 and v < 24 else 'tan' if u > 21 + (v - 20) * -.1 or v > 28 else 'sand')
    L.poly([(9.4, 9.4), (6, 4.2), (8.6, 3), (11, 4.2), (14, 2.8), (17, 4.2), (19.4, 3), (22, 4.2), (18.6, 9.4)], lambda u, v: 'cream' if u < 12 else 'sand' if u < 18 else 'tan')
    L.line([(11.4, 4.6), (12, 7.4)], 'tan'); L.line([(16.8, 4.6), (16, 7.4)], 'tan')
    L.line([(10.4, 10), (8.4, 13.4)], 'tan'); L.line([(14, 10), (14, 12.6)], 'tan'); L.line([(17.4, 10), (19, 12.6)], 'tan')
    L.taper([(9.4, 8.6, 1.1), (18.6, 8.6, 1.1)], tie)
    return L


# TREE SAPLINGS: a young tree with its roots tied in the same cloth; each kind has its own crown.
def rootball(L):
    L.poly([(11, 21), (8, 23.6), (7.6, 28), (9.4, 30), (22.6, 30), (24.4, 28), (24, 23.6), (21, 21)], lambda u, v: 'cream' if u < 10.4 else 'tan' if u > 21.6 or v > 28.6 else 'sand')
    L.line([(13, 23), (12, 25.4)], 'tan'); L.line([(19, 23), (20, 25.4)], 'tan')
    L.taper([(12, 21.4, 1.1), (20, 21.4, 1.1)], ('oak', 'walnut'))


def oak(L):
    L.taper([(16, 21, 1.7), (16, 13, 1.5)], ('oak', 'oak', 'walnut')); rootball(L); r = ('lime', 'green', 'green', 'forest')
    for x, y, w in ((8, 11.4, 5), (24, 11.4, 5), (11.4, 6.6, 5), (20.6, 6.6, 5), (16, 9.6, 6.4)): L.ball(x, y, w, w * .92, r)
    for x, y in ((9, 12.4), (17, 12), (22.6, 9)): L.ball(x, y + 1, 1.3, 1.7, ('gold', 'clay')); L.line([(x - 1, y - .6), (x + 1, y - .6)], 'walnut')


def birch(L):
    L.taper([(16, 21, 1.9), (16, 9, 1.4)], ('white', 'white', 'silver')); rootball(L); r = ('butter', 'lime', 'lime', 'green')
    L.ball(16, 6.8, 4.6, 4.4, r); L.ball(11.4, 10.6, 4.4, 4, r); L.ball(20.6, 10.6, 4.4, 4, r); L.ball(16, 9.6, 5.4, 4.6, r)
    for x, y in ((11, 11.6), (15, 8), (20.6, 10.4), (17.6, 4.6)): L.line([(x, y), (x + 1.4, y + 1)], 'green')
    L.line([(14.4, 16), (15.6, 16)], 'ink'); L.line([(16.4, 18), (17.4, 18)], 'ink')


def pine(L):
    L.taper([(16, 21, 1.6), (16, 16, 1.6)], ('oak', 'walnut')); rootball(L)
    for y, h, w in ((18.4, 7.6, 9.4), (13.4, 7, 7.4), (9.4, 7, 5.2)):
        L.poly([(16, y - h), (16 + w, y - .6), (16 + w * .5, y - 1.2), (16 + w * .3, y), (16, y - 1), (16 - w * .4, y), (16 - w * .6, y - 1.2), (16 - w, y - .6)],
               lambda u, v, y=y, w=w: 'pine' if v > y - 1.6 else 'green' if u < 16 - w * .12 else 'forest')


def willow(L):
    L.taper([(16, 21, 1.8), (16, 9, 1.5)], ('oak', 'oak', 'walnut')); rootball(L)
    L.ball(16, 8, 10.6, 6.4, ('lime', 'lime', 'green', 'green'))
    for x, y in ((6.4, 18.4), (9.8, 16.6), (12.8, 14), (19.2, 14), (22.2, 16.6), (25.6, 18.4)): L.taper([(x, 8, 1.5), (x, y, 1)], ('lime', 'lime', 'green') if x < 16 else ('lime', 'green', 'green'))
    for x in (8.2, 11.4, 20.7, 24): L.line([(x, 7), (x, 13)], 'forest')


def rowan(L):
    L.taper([(16, 21, 1.4), (16, 12, 1.3)], ('oak', 'walnut')); rootball(L)
    for x, y, w in ((9.4, 11.4, 4.6), (22.6, 11.4, 4.6), (16, 6.9, 4.8), (16, 11, 6)): L.ball(x, y, w, w * .9, ('green', 'green', 'forest', 'pine'))
    for x, y in ((7.6, 11.6), (10, 11.4), (8.8, 13.6), (21, 12), (23.4, 11.8), (22.2, 14), (14.8, 6), (17.2, 5.8), (16, 8)): L.ball(x, y, 1.5, 1.5, ('rose', 'red', 'red', 'crimson'))


TREES = {'oak_sapling': oak, 'birch_sapling': birch, 'pine_sapling': pine, 'willow_sapling': willow, 'rowan_sapling': rowan}


def picture(seed, n):
    if seed in TREES:
        L = Layer(n); TREES[seed](L); c = rim(L.c)
    else:
        crop, *tie = SEEDS[seed]
        c = rim(sack(n, tie).c)
        L = Layer(n, 9.3, 10.1, 1.08); crop(L); c.update(rim(L.c))
    im = Image.new('RGBA', (n, n))
    for (x, y), name in c.items():
        im.putpixel((x, y), P[name] + (255,))
    cut = im.crop(im.getbbox())
    assert max(cut.size) <= n - 2 * n // 32 and all(P['ink'] == im.getpixel(q)[:3] for q in c if any(m not in c for m in ((q[0] + a, q[1] + b) for a, b in N4))), f'{seed} {n}: {cut.size}'
    out = Image.new('RGBA', (n, n)); out.paste(cut, ((n - cut.width) // 2, (n - cut.height) // 2))
    return out


if __name__ == '__main__':
    (HERE / 'out64').mkdir(exist_ok=True)
    ids = [*SEEDS, *TREES]
    sheet = Image.new('RGB', (9 * 204, 3 * 270), (58, 46, 40))
    for j, s in enumerate(ids):
        a, b = picture(s, 32), picture(s, 64)
        a.save(ROOT / f'client/src/assets/sprites/icons/{s}.png', optimize=True); b.save(HERE / f'out64/{s}.png', optimize=True)
        x, y = j % 9 * 204 + 6, j // 9 * 270 + 4
        for im, z, q in ((a, 192, (x, y)), (b, 64, (x, y + 200)), (a, 32, (x + 90, y + 216))):
            im = im.resize((z, z), 0); sheet.paste(im, q, im)
        print(s, a.getbbox())
    if len(sys.argv) > 1: sheet.save(sys.argv[1])
