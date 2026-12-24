"""KITCHEN CHAIN ICONS (24 Dec): real pixels on a fixed grid, 32 px (bag, stall, order bubble) and 64 px (the station's screen). Endesga 32, 1 px dark
outline, light from the top left, nothing outside the outline. Kroket and Sukerbole come from the drawn sheet nl-eten.png (Desktop/Bladen) through the
same steps as pixel-hotel-team/bladen/maak-pixels-nl.py; the ingredients are drawn here as flat shapes and read cell by cell (the colour most of a
cell has), so there is no in-between colour anywhere. Run: python art-src/ui-icons/kitchen-24dec/build.py [sheet.png]"""
import math, os, re, sys
from collections import Counter, deque
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
src = open(os.path.join(ROOT, 'shared/src/palette.ts'), encoding='utf8').read()
HEX = re.findall(r"^  '#([0-9a-f]{6})'", src, re.M)
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES = ['):src.index('] as const', src.index('PALETTE_NAMES = ['))])
P = {n: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for n, h in zip(NAMES, HEX)}
INK = P['ink']
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


class Art:
    """A drawing on a 64 x 64 plan at 16 dots per unit."""
    S = 16

    def __init__(self):
        self.im = Image.new('RGBA', (64 * self.S,) * 2)
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, c): self.d.polygon([(x * self.S, y * self.S) for x, y in pts], fill=P[c] + (255,))

    def oval(self, x, y, rx, ry, c, turn=0.0):
        a = math.radians(turn)
        self.poly([(x + rx * math.cos(t) * math.cos(a) - ry * math.sin(t) * math.sin(a), y + rx * math.cos(t) * math.sin(a) + ry * math.sin(t) * math.cos(a))
                   for t in (i * math.pi / 24 for i in range(48))], c)

    def line(self, pts, w, c):
        self.d.line([(x * self.S, y * self.S) for x, y in pts], fill=P[c] + (255,), width=round(w * self.S), joint='curve')
        for x, y in pts: self.oval(x, y, w / 2, w / 2, c)

    def cells(self, size):
        k = 64 * self.S // size
        px = self.im.load()
        out = {}
        for y in range(size):
            for x in range(size):
                got = Counter(px[x * k + i, y * k + j] for i in range(1, k, 3) for j in range(1, k, 3))
                clear = sum(n for c, n in got.items() if c[3] == 0)
                if clear * 2 < sum(got.values()):
                    out[(x, y)] = max(((n, c[:3]) for c, n in got.items() if c[3]))[1]
        return out


def finish(cells, size):
    """Biggest part only, no one-pixel nubs, one clean ring of ink on the rim, centred on its own box."""
    left, parts = set(cells), []
    while left:
        part, todo = set(), [left.pop()]
        while todo:
            p = todo.pop(); part.add(p)
            for dx, dy in N4:
                q = (p[0] + dx, p[1] + dy)
                if q in left: left.remove(q); todo.append(q)
        parts.append(part)
    body = max(parts, key=len)
    for _ in range(3):
        for p in list(body):
            if sum((p[0] + dx, p[1] + dy) in body for dx, dy in N4) <= 1: body.remove(p)
    # A rim pixel that lies against no inside pixel is only a black spike.
    for _ in range(4):
        rim = {p for p in body if any((p[0] + dx, p[1] + dy) not in body for dx, dy in N4)}
        body -= {p for p in rim if not any((p[0] + dx, p[1] + dy) in body - rim for dx in (-1, 0, 1) for dy in (-1, 0, 1))}
    rim = {p for p in body if any((p[0] + dx, p[1] + dy) not in body for dx, dy in N4)}
    xs, ys = [p[0] for p in body], [p[1] for p in body]
    ox, oy = (size - 1 - min(xs) - max(xs)) // 2, (size - 1 - min(ys) - max(ys)) // 2
    im = Image.new('RGBA', (size, size))
    for (x, y) in body: im.putpixel((x + ox, y + oy), (INK if (x, y) in rim else cells[(x, y)]) + (255,))
    return im


# ---------- the ingredients ----------
def wheat(a):
    # a tied sheaf: five separate ears fanned wide on long straws, a narrow waist with twine, the cut straws flaring out below it
    waist = (32, 43)
    ears = (((6, 21), -52), ((58, 21), 52), ((17, 9), -26), ((47, 9), 26), ((32, 5), 0))
    a.poly([(28, 43), (36, 43), (47, 61), (17, 61)], 'gold'); a.poly([(34, 43), (36, 43), (47, 61), (38, 61)], 'clay')
    for x in (24, 31, 38): a.line([(32 + (x - 31) * 0.3, 47), (x, 62)], 1.7, 'oak')
    a.poly([(27, 44), (12, 27), (22, 20), (42, 20), (52, 27), (37, 44)], 'oak')  # the bundle of straw behind: solid, or 32 px falls apart
    for tip, turn in ears: a.line([waist, tip], 3.4, 'gold' if turn <= 0 else 'oak')
    for tip, turn in ears:
        r = math.radians(turn)
        at = lambda u, v: (tip[0] + u * math.cos(r) - v * math.sin(r), tip[1] + u * math.sin(r) + v * math.cos(r))
        for i in range(3):
            v = 5 + i * 5.4
            a.oval(*at(-3, v), 3.6, 2.7, 'butter', turn + 50); a.oval(*at(3, v), 3.6, 2.7, 'gold' if turn < 40 else 'clay', turn - 50)
        a.oval(*at(0, 1), 2.4, 4.2, 'butter', turn)
    a.poly([(24, 40), (40, 40), (40, 47), (24, 47)], 'walnut'); a.poly([(24, 40), (35, 40), (35, 43.5), (24, 43.5)], 'crimson')


def sack(a, main, shade, mark):
    a.poly([(16, 20), (48, 20), (56, 42), (54, 57), (48, 60), (16, 60), (10, 57), (8, 42)], main)
    a.poly([(42, 20), (48, 20), (56, 42), (54, 57), (48, 60), (38, 60), (46, 46)], shade)
    a.poly([(8, 46), (12, 56), (20, 60), (48, 60), (54, 57), (56, 48), (48, 56), (20, 56)], shade)
    a.oval(32, 19, 19, 7.4, shade); a.oval(32, 17.6, 19, 6.6, main)
    mark(a)


def flour(a):
    def heap(b):
        b.oval(32, 17, 14.5, 4.6, 'silver'); b.poly([(18, 16), (26, 7), (33, 4), (40, 8), (46, 16), (40, 19), (24, 19)], 'white'); b.poly([(38, 8), (46, 16), (40, 19), (35, 18), (39, 13)], 'silver')
        # a wheat ear on the cloth
        b.line([(32, 54), (32, 34)], 2.6, 'oak')
        for y in (37, 43, 49): b.oval(27.4, y, 4.8, 2.6, 'clay', 40); b.oval(36.6, y, 4.8, 2.6, 'clay', -40)
        b.oval(32, 32, 2.6, 4.4, 'clay')
    sack(a, 'cream', 'sand', heap)


def sugar(a):
    # a blue bowl, a white heap with lumps
    a.poly([(6, 36), (14, 22), (24, 11), (33, 6), (42, 12), (51, 23), (58, 36), (50, 42), (14, 42)], 'white')
    a.poly([(42, 12), (51, 23), (58, 36), (50, 42), (36, 42), (46, 30), (43, 20)], 'silver')
    for x, y in ((22, 26), (33, 18), (30, 31), (15, 33)): a.oval(x, y, 3, 1.5, 'silver')
    a.poly([(4, 36), (60, 36), (56, 50), (46, 59), (18, 59), (8, 50)], 'sky'); a.poly([(47, 36), (60, 36), (56, 50), (46, 59), (34, 59), (45, 50)], 'navy')
    a.poly([(4, 34), (60, 34), (60, 40), (4, 40)], 'cyan'); a.poly([(38, 34), (60, 34), (60, 40), (38, 40)], 'sky')


def dough(a):
    a.poly([(3, 47), (61, 47), (61, 57), (3, 57)], 'oak'); a.poly([(3, 53), (61, 53), (61, 58), (3, 58)], 'walnut')
    a.poly([(8, 48), (7, 36), (13, 23), (25, 14), (38, 13), (50, 20), (57, 33), (56, 48)], 'cream')
    a.poly([(46, 17), (50, 20), (57, 33), (56, 48), (30, 48), (44, 41), (49, 30)], 'sand')
    a.oval(24, 24, 7.5, 3.6, 'white', -28)
    a.line([(31, 34), (36, 27), (43, 26)], 2.4, 'clay')
    for x, y in ((9, 50), (52, 50), (45, 51.5)): a.oval(x, y, 4, 1.9, 'white')


def raw_kroket(a):
    a.poly([(3, 45), (61, 45), (61, 54), (3, 54)], 'oak'); a.poly([(3, 51), (61, 51), (61, 57), (3, 57)], 'walnut')
    for x0, y0 in ((21, 26), (13, 38)):
        x1 = x0 + 31
        a.line([(x0, y0), (x1, y0)], 16, 'clay'); a.line([(x0, y0 - 1.6), (x1, y0 - 1.6)], 12.6, 'sand'); a.line([(x0, y0 - 4.6), (x1 - 8, y0 - 4.6)], 3.6, 'cream')
        for dx, dy in ((3, 1), (11, -1), (18, 2), (26, -2), (31, 2)): a.oval(x0 + dx, y0 + dy, 1.7, 1.5, 'oak')
        a.line([(x0 - 4, y0 + 8.4), (x1 + 4, y0 + 8.4)], 1.8, 'walnut')


def bread(a):
    a.poly([(4, 46), (6, 33), (14, 22), (28, 14), (43, 14), (55, 23), (60, 36), (59, 49), (52, 54), (12, 54)], 'clay')
    a.poly([(48, 17), (55, 23), (60, 36), (59, 49), (52, 54), (12, 54), (4, 47), (30, 48), (47, 43), (52, 32)], 'rust')
    a.poly([(9, 32), (16, 23), (28, 16), (39, 15.5), (30, 19), (18, 26), (11, 35)], 'gold')
    for x in (17, 30, 43):
        a.poly([(x - 5, 38), (x - 1, 23), (x + 7, 19), (x + 6, 25), (x + 1, 38), (x - 2, 42)], 'cream'); a.poly([(x + 1, 38), (x + 6, 25), (x + 7, 19), (x + 9, 21), (x + 5, 36), (x - 1, 43)], 'sand')


def grain_mill(a):
    # oak tub, two grey stones, the crank, a spout with flour
    a.poly([(11, 40), (53, 40), (50, 60), (14, 60)], 'oak'); a.poly([(42, 40), (53, 40), (50, 60), (40, 60)], 'walnut'); a.poly([(12, 45), (52, 45), (51.6, 49), (12.4, 49)], 'slate')
    a.poly([(7, 33), (57, 33), (57, 41), (7, 41)], 'steel'); a.oval(32, 41, 25, 4, 'steel'); a.oval(32, 32, 25, 7, 'slate')
    a.poly([(10, 21), (54, 21), (54, 31), (10, 31)], 'silver'); a.poly([(43, 21), (54, 21), (54, 31), (43, 33)], 'steel'); a.oval(32, 31, 22, 5, 'silver'); a.oval(47, 29.5, 7, 4, 'steel')
    a.oval(32, 21, 22, 7, 'white'); a.oval(33, 22, 20, 5.6, 'silver'); a.oval(32, 21, 6, 2.6, 'walnut'); a.oval(31.4, 20.6, 4, 1.6, 'gold')
    a.line([(47, 22), (47, 9)], 7, 'oak'); a.oval(47, 8, 5.4, 4.6, 'clay')
    a.poly([(22, 49), (36, 49), (39, 60), (19, 60)], 'white'); a.poly([(32, 49), (36, 49), (39, 60), (33, 60)], 'silver')


def station_prep(a):
    # a thick table: dough and a rolling pin on a floured top
    a.poly([(7, 38), (15, 38), (14, 61), (8, 61)], 'oak'); a.poly([(49, 38), (57, 38), (56, 61), (50, 61)], 'walnut'); a.poly([(13, 50), (51, 50), (51, 55), (13, 55)], 'walnut')
    a.poly([(3, 29), (61, 29), (61, 40), (3, 40)], 'oak'); a.poly([(3, 29), (61, 29), (61, 33), (3, 33)], 'sand'); a.poly([(3, 38), (61, 38), (61, 42), (3, 42)], 'walnut')
    a.poly([(8, 30), (9, 21), (16, 14), (26, 14), (32, 21), (33, 30)], 'cream'); a.poly([(26, 14), (32, 21), (33, 30), (22, 30), (28, 23)], 'sand'); a.oval(17, 19, 4, 2, 'white', -20)
    a.line([(38, 27), (58, 21)], 3, 'walnut'); a.line([(42, 25.8), (54, 22.2)], 8, 'clay'); a.line([(42.6, 24), (53, 20.9)], 2, 'sand')


def station_oven(a):
    # the arched bread oven: pale stone ring, dark mouth, a loaf inside, a log store below
    a.poly([(5, 60), (5, 30), (10, 17), (20, 8), (32, 5), (44, 8), (54, 17), (59, 30), (59, 60)], 'steel')
    a.poly([(50, 14), (54, 17), (59, 30), (59, 60), (46, 60), (50, 40)], 'slate')
    a.poly([(14, 38), (14, 28), (19, 19), (32, 14), (45, 19), (50, 28), (50, 38)], 'silver'); a.poly([(19, 38), (19, 29), (23, 23), (32, 19), (41, 23), (45, 29), (45, 38)], 'ink')
    a.poly([(23, 38), (24, 32), (32, 28), (40, 32), (41, 38)], 'clay'); a.oval(29, 32, 4, 1.6, 'gold', -15); a.poly([(3, 38), (61, 38), (61, 43), (3, 43)], 'silver'); a.poly([(48, 38), (61, 38), (61, 43), (48, 43)], 'steel')
    a.poly([(14, 46), (50, 46), (50, 60), (14, 60)], 'ink')
    for x, y in ((20, 55), (32, 55), (44, 55), (26, 49.5), (38, 49.5)): a.oval(x, y, 5, 4.4, 'oak'); a.oval(x, y, 3, 2.6, 'sand')


# ---------- from the drawn sheet ----------
def near(p, pal=tuple(P.values())):
    r, g, b = p
    def d(q):
        rm = (r + q[0]) / 2
        return (2 + rm / 256) * (r - q[0]) ** 2 + 4 * (g - q[1]) ** 2 + (2 + (255 - rm) / 256) * (b - q[2]) ** 2
    return min(pal, key=d)


def from_sheet(path, box, size):
    im = Image.open(path).convert('RGB').crop(box)
    w, h = im.size
    px = im.load()
    bg, q = set(), deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
    while q:
        p = q.popleft()
        if p in bg or not (0 <= p[0] < w and 0 <= p[1] < h) or min(px[p]) <= 232 or max(px[p]) - min(px[p]) >= 22: continue
        bg.add(p); q.extend((p[0] + dx, p[1] + dy) for dx, dy in N4)
    cut = im.convert('RGBA')
    for p in bg: cut.putpixel(p, (0, 0, 0, 0))
    cut.putalpha(cut.getchannel('A').filter(ImageFilter.MinFilter(7)))
    cut = cut.crop(cut.getbbox())
    k = (size - 2) / max(cut.size)
    small = cut.convert('RGBa').resize((round(cut.width * k), round(cut.height * k)), Image.BOX).convert('RGBA')
    return finish({(x, y): near(small.getpixel((x, y))[:3]) for x in range(small.width) for y in range(small.height) if small.getpixel((x, y))[3] >= 140}, size)


# wheat.png is the sheaf from the grondstof sheet (bladen/grondstof-pixels), copied by hand: not drawn here
DRAWN = {f.__name__: f for f in (flour, sugar, dough, raw_kroket, bread, grain_mill, station_prep, station_oven)}
SHEET = {'kroket': (40, 30, 360, 236), 'sukerbole': (1160, 8, 1500, 236)}


def main():
    sheet = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/Desktop/Bladen/nl-eten.png')
    out = {32: os.path.join(ROOT, 'client/src/assets/sprites/icons'), 64: os.path.join(ROOT, 'client/src/assets/sprites/icons64')}
    names = [*DRAWN, *SHEET]
    show = Image.new('RGB', (len(names) * 210, 420), (58, 46, 40))
    for size, where in out.items():
        os.makedirs(where, exist_ok=True)
        for i, n in enumerate(names):
            if n in DRAWN:
                a = Art(); DRAWN[n](a); pic = finish(a.cells(size), size)
            else: pic = from_sheet(sheet, SHEET[n], size)
            to = os.path.join(ROOT, 'client/src/assets/sprites/dishes') if size == 64 and n in ('bread', 'kroket', 'sukerbole') else where
            os.makedirs(to, exist_ok=True)
            # the seed sack and the mill's 32 px picture come from the 3D bake (iconBakeList.ts), like their neighbours in the stall
            if size == 64 or not n.startswith('station_') and n != 'grain_mill': pic.save(os.path.join(to, f'{n}.png'), optimize=True)
            big = pic.resize((192, 192), Image.NEAREST)
            show.paste(big, (i * 210 + 9, 9 if size == 64 else 219), big)
    if os.environ.get('SHOW'): show.save(os.environ['SHOW'])


main()
