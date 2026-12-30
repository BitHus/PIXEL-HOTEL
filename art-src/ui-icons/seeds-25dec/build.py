"""TREE SAPLINGS as strict pixel icons (25 Dec). The food seed pouches come from sheets since 30 Dec: ../zakjes-30dec.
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


def rim(cells):
    """The dark pixel all round, outside the shape."""
    out = {(x + a, y + b): 'ink' for x, y in cells for a, b in N4}
    out.update(cells)
    return out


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
    L = Layer(n); TREES[seed](L); c = rim(L.c)
    im = Image.new('RGBA', (n, n))
    for (x, y), name in c.items():
        im.putpixel((x, y), P[name] + (255,))
    cut = im.crop(im.getbbox())
    assert max(cut.size) <= n - 2 * n // 32 and all(P['ink'] == im.getpixel(q)[:3] for q in c if any(m not in c for m in ((q[0] + a, q[1] + b) for a, b in N4))), f'{seed} {n}: {cut.size}'
    out = Image.new('RGBA', (n, n)); out.paste(cut, ((n - cut.width) // 2, (n - cut.height) // 2))
    return out


if __name__ == '__main__':
    (HERE / 'out64').mkdir(exist_ok=True)
    ids = [*TREES]
    sheet = Image.new('RGB', (9 * 204, 3 * 270), (58, 46, 40))
    for j, s in enumerate(ids):
        a, b = picture(s, 32), picture(s, 64)
        a.save(ROOT / f'client/src/assets/sprites/icons/{s}.png', optimize=True); b.save(HERE / f'out64/{s}.png', optimize=True)
        x, y = j % 9 * 204 + 6, j // 9 * 270 + 4
        for im, z, q in ((a, 192, (x, y)), (b, 64, (x, y + 200)), (a, 32, (x + 90, y + 216))):
            im = im.resize((z, z), 0); sheet.paste(im, q, im)
        print(s, a.getbbox())
    if len(sys.argv) > 1: sheet.save(sys.argv[1])
