"""KEG RACK, BREWING BARREL, STOVE, BAR COUNTER as strict pixel icons (25 Dec, sheet meubelplaatjes-v2). The baked pictures were mush at 32 px: too many
thin parts. Each is drawn here on the grid from OUR world model (its parts, colours and camera), with the sheet's clear shapes: few big parts, a dark
line between them, light from the top left. Endesga 32, hard pixels, 1 px dark rim, 28 px + the rim, no marks.
  python art-src/ui-icons/stations-25dec/build.py     writes client/src/assets/sprites/icons/<id>.png"""
import math, re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
src = (ROOT / 'shared/src/palette.ts').read_text(encoding='utf8')
PAL = {h.lower() for h in re.findall(r"'#([0-9a-fA-F]{6})'", src)[:32]}
HEX = dict(D='181425', walnut='3e2731', oak='733e39', tan='b86f50', sand='e4a672', cream='ead4aa', clay='d77643', rust='be4a2f', crimson='a22633',
           orange='f77622', amber='feae34', butter='fee761', white='ffffff', silver='c0cbdc', steel='8b9bb4', slate='5a6988', dusk='3a4466', night='262b44')
assert set(HEX.values()) <= PAL
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


class Pic(dict):
    """Cells {(x, y): colour}; every shape is tested at the middle of a pixel, so nothing is ever soft."""
    def fill(self, inside, c):
        for y in range(32):
            for x in range(32):
                if inside(x + .5, y + .5):
                    k = c(x + .5, y + .5) if callable(c) else c
                    if k: self[x, y] = k

    def poly(self, pts, c):
        def inside(u, v):
            hit = False
            for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                if (y0 > v) != (y1 > v) and u < (x1 - x0) * (v - y0) / (y1 - y0) + x0: hit = not hit
            return hit
        self.fill(inside, c)

    def oval(self, cx, cy, rx, ry, c):
        self.fill(lambda u, v: ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1, c)

    def dots(self, c, *cells):
        for p in cells: self[p] = c

    def lay(self, top, line='D'):
        """Another part in front of this one, with a dark line where the two meet."""
        for x, y in list(top):
            for a, b in N4:
                q = (x + a, y + b)
                if q in self and q not in top: self[q] = line
        self.update(top)

    def save(self, name):
        for x, y in list(self):
            for a, b in N4:
                if (x + a, y + b) not in self: self[x + a, y + b] = 'D'
        xs, ys = [x for x, _ in self], [y for _, y in self]
        w, h = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
        assert max(w, h) == 30, (name, w, h)
        im = Image.new('RGBA', (32, 32))
        for (x, y), c in self.items():
            im.putpixel((x - min(xs) + (32 - w) // 2, y - min(ys) + (32 - h) // 2), tuple(int(HEX[c][i:i + 2], 16) for i in (0, 2, 4)) + (255,))
        im.save(ROOT / f'client/src/assets/sprites/icons/{name}.png')


def cask(cx, cy, r, L, hoops, tap=True):
    """A big lying cask (sheet grote-vaten), its head to the front left: a light raised rim round a brown boarded head, dark iron hoops, a pewter tap."""
    p = Pic()
    rx, ry = r * .86, r
    for k in range(60, -1, -1):
        t = k / 60
        bulge = 1 + .1 * math.sin(math.pi * t)
        y = cy - L * .5 * t
        hoop = any(a <= t < b for a, b in hoops)
        def c(u, v, y=y, q=ry * bulge, hoop=hoop):
            h = (v - y) / q
            if hoop: return 'steel' if h < -.5 else 'slate' if h < .3 else 'dusk'
            return 'sand' if h < -.72 else 'tan' if h < .25 else 'oak'
        p.oval(cx + L * t, y, rx * bulge, ry * bulge, c)
    p.oval(cx, cy, rx, ry, 'sand')
    x, y = int(cx), int(cy)
    seams = {x} if r < 7 else {x - 3, x, x + 3}
    p.oval(cx, cy, rx - 1.3, ry - 1.3, lambda u, v: 'oak' if int(u) in seams and v > cy - ry * .55 else 'tan')
    if tap:
        w = 1 if r < 7 else 2
        p.dots('white', *[(x + i, y + 1) for i in range(-w, w + 1)])
        p.dots('silver', (x, y + 2), (x, y + 3), *([(x - 1, y + 2), (x - 1, y + 3), (x, y + 4), (x - 1, y + 4)] if w == 2 else []))
    return p


def stone(p, x, y, w, h=3):
    b = Pic()
    for i in range(w):
        for j in range(h): b[x + i, y + j] = 'silver' if j == 0 else 'steel' if i < w - 1 else 'slate'
    p.lay(b)


def cellar_cask():
    """The loose cask on its oak trestle with stone feet."""
    p = Pic()
    beam = Pic(); beam.poly([(13, 27), (29, 19), (29, 22.5), (13, 30.5)], lambda u, v: 'tan' if v < 28.4 - (u - 13) * .5 else 'oak'); p.lay(beam)
    stone(p, 25, 22, 4)
    p.lay(cask(11.2, 17.4, 9.4, 10.4, ((.16, .3), (.42, .56), (.76, .9))))
    cross = Pic(); cross.poly([(3, 25), (16, 28), (16, 30.5), (3, 27.5)], lambda u, v: 'tan' if v < 26.2 + (u - 3) * .23 else 'oak'); p.lay(cross)
    stone(p, 2, 27, 4)
    stone(p, 14, 28, 5)
    bung = Pic(); bung.dots('sand', (16, 4), (17, 4)); bung.dots('tan', (16, 5), (17, 5)); p.lay(bung)
    p.dots('D', *[(x, y) for x in range(32) for y in range(32) if (x, y) not in p and all((x + a, y + b) in p for a, b in N4)])
    p.save('cellar_cask')


def keg_rack():
    """The stand: two big casks below, the third nested above."""
    p = Pic()
    H = ((.25, .5), (.7, .92))
    p.lay(cask(20.4, 21, 5.6, 4.5, H))
    p.lay(cask(8.2, 19, 5.6, 4.5, H))
    p.lay(cask(14.2, 10.4, 5.6, 4.5, H))
    beam = Pic(); beam.poly([(3, 24), (27, 27), (27, 29.5), (3, 26.5)], lambda u, v: 'tan' if v < 25.2 + (u - 3) * .125 else 'oak'); p.lay(beam)
    stone(p, 2, 26, 4)
    stone(p, 23, 28, 5)
    p.dots('D', *[(x, y) for x in range(32) for y in range(32) if (x, y) not in p and all((x + a, y + b) in p for a, b in N4)])
    p.save('keg_rack')


def brewing_barrel():
    p = Pic()
    foot = Pic()
    foot.poly([(15, 22), (29, 22), (30, 28), (28, 29.5), (24, 30), (19, 30), (15, 29), (14, 28)], lambda u, v: 'silver' if u < 17.5 else 'steel' if u < 24 else 'slate')
    foot.dots('slate', *[(x, 26) for x in range(15, 24)], (19, 27), (19, 28))
    foot.dots('dusk', *[(x, 26) for x in range(24, 30)])
    p.lay(foot)
    vat = Pic()
    half = lambda v: 6.2 + 1.7 * math.sin(math.pi * min(1, max(0, (v - 5) / 19)))
    def wood(u, v):
        k = (u - 22) / half(v)
        for y in (9, 15.2, 21):  # three hoops, round the belly
            if 0 <= v - (y - 1 + 2.7 * math.sqrt(max(0, 1 - k * k))) < 2: return 'steel' if k < -.45 else 'slate' if k < .45 else 'dusk'
        if abs(u - 19.5) < .5 or abs(u - 25.5) < .5: return 'oak'
        return 'sand' if k < -.3 else 'tan' if k < .5 else 'oak'
    vat.fill(lambda u, v: 5 <= v and abs(u - 22) <= half(v) and v <= 22.5 + 2.4 * math.sqrt(max(0, 1 - ((u - 22) / half(v)) ** 2)), wood)
    vat.oval(22, 5.2, 6.4, 2.9, 'oak')
    vat.oval(22, 4.9, 5.4, 2.1, 'sand')
    vat.dots('cream', (18, 4), (19, 4), (20, 3), (21, 3))
    vat.dots('walnut', (21, 4), (22, 4), (23, 4), (24, 4))
    vat.dots('silver', (17, 13), (17, 14))   # the level glass
    vat.dots('amber', (17, 15), (17, 16), (17, 17), (18, 21), (17, 21), (17, 22), (17, 23))
    p.lay(vat)
    hearth = Pic()
    hearth.poly([(2, 22), (7, 19), (13, 22), (13, 27.5), (8, 30), (2, 27)], lambda u, v: 'crimson' if u < 8 else 'oak')
    hearth.dots('oak', (2, 24), (3, 24), (6, 26), (7, 26), (2, 27))
    hearth.dots('walnut', (9, 25), (10, 25), (12, 24), (11, 27), (12, 26))
    hearth.dots('walnut', (3, 27), (4, 26), (5, 27), (4, 27), (4, 28), (5, 28), (3, 28))
    p.lay(hearth)
    pot = Pic()
    pot.oval(7.5, 17, 5.6, 5.1, lambda u, v: 'sand' if (u - 5.6) ** 2 + (v - 15.2) ** 2 < 3 else 'clay' if (u - 6.4) ** 2 + (v - 15.8) ** 2 < 17 else 'rust')
    pot.oval(7.5, 13, 4.6, 2.4, 'oak')      # the lid in its rim, a knob on top
    pot.oval(7.5, 12.2, 4.1, 1.9, lambda u, v: 'sand' if u < 7 and v < 12.4 else 'clay')
    pot.dots('rust', (7, 9), (8, 9), (7, 10), (8, 10), (9, 12), (10, 12))
    p.lay(pot)
    p.save('brewing_barrel')


def stove():
    p = Pic()
    body = Pic()
    left = lambda u: 12.5 + (u - 4) * .5
    right = lambda u: 20.5 - (u - 19) * .5
    def brick(u, v):
        if u < 19:
            d = v - left(u); row = int(d // 3)
            if d % 3 < 1 and row > 0: return 'oak'
            return 'oak' if int(u + (row % 2) * 3) % 6 == 0 else 'crimson'
        d = v - right(u); row = int(d // 3)
        return 'walnut' if d % 4 < 1 and d > 3 else 'oak'
    body.poly([(3, 11), (19, 19), (29, 14), (29, 25.5), (19, 30.5), (3, 22.5)], brick)
    # the fire: an arch in the long side
    arch = Pic()
    mid = lambda u: 23.6 + (u - 11) * .5
    arch.fill(lambda u, v: abs(u - 11) <= 3.6 and mid(u) - 4.4 * math.sqrt(1 - ((u - 11) / 3.7) ** 2) - .6 <= v <= mid(u) + 2.4, 'walnut')
    arch.fill(lambda u, v: abs(u - 11) <= 2.6 and mid(u) - 3 * math.sqrt(1 - ((u - 11) / 2.7) ** 2) <= v <= mid(u) + 2.4,
              lambda u, v: 'butter' if v > mid(u) + .4 and abs(u - 11) < 1.6 else 'amber' if v > mid(u) - 1.2 else 'orange')
    body.update(arch)
    p.lay(body)
    top = Pic()
    top.poly([(2, 10.5), (12.5, 5), (30, 13.5), (30, 15.5), (19.5, 21), (2, 12.5)], 'silver')
    top.fill(lambda u, v: (u, v) and (int(u), int(v)) in top and (v > 10.8 + (u - 2) * .5 if u < 19.5 else v > 19.4 - (u - 19.5) * .52), lambda u, v: 'steel' if u < 19.5 else 'slate')
    p.lay(top)
    pot = Pic()
    pot.dots('steel', (8, 7), (9, 7), (8, 8), (9, 8), (21, 7), (22, 7), (21, 8), (22, 8))
    pot.fill(lambda u, v: 5.5 <= v and abs(u - 15.5) <= 5.2 - max(0, v - 9) * .7 and v <= 10.4 + 2 * math.sqrt(max(0, 1 - ((u - 15.5) / 5) ** 2)), lambda u, v: 'steel' if u < 12.6 and v < 11 else 'slate' if u < 17.5 else 'dusk')
    pot.oval(15.5, 5, 5.3, 2.4, 'dusk')
    pot.oval(15.5, 4.4, 4.7, 2, lambda u, v: 'steel' if u < 15 else 'slate')
    pot.dots('night', (15, 2), (16, 2))
    p.lay(pot)
    p.save('stove')


def bar():
    p = Pic()
    body = Pic()
    def side(u, v):
        if u < 16:
            d = v - (10 + (u - 4) * .5)
            if d > 12.4: return 'walnut'
            if 1 < (u - 4) % 6 < 5.2 and 5 < d < 11: return 'oak'
            return 'crimson'
        d = v - (16 - (u - 16) * .5)
        return 'walnut' if d > 12.4 or d < 4.5 else 'crimson' if u < 17 else 'oak'
    body.poly([(4, 9), (16, 15), (28, 9), (28, 24.5), (16, 30.5), (4, 24.5)], side)
    p.lay(body)
    rail = Pic()  # the foot rail
    rail.fill(lambda u, v: 2 <= u <= 15 and 0 <= v - (20.5 + (u - 2) * .5) < 1.9, lambda u, v: 'silver' if v - (20.5 + (u - 2) * .5) < 1 else 'slate')
    p.lay(rail)
    top = Pic()
    def plank(u, v):
        if u < 16 and v > 8.6 + (u - 2) * .5 or u >= 16 and v > 15.6 - (u - 16) * .5: return 'tan' if u < 16 else 'oak'
        k = (u - 2) * .5 + 8.6 - v   # 0 at the front edge .. 14 at the back
        s = (v - (8.6 - (u - 2) * .5))  # across the planks
        return 'tan' if abs(s - 5) < .5 or abs(s - 10) < .5 else 'cream' if s < 1.2 else 'sand'
    top.poly([(2, 8.6), (16, 1.6), (30, 8.6), (30, 11.6), (16, 18.6), (2, 11.6)], plank)
    p.lay(top)
    p.save('bar')


for f in (keg_rack, cellar_cask, brewing_barrel, stove, bar): f()
