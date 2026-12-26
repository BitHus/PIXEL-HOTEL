"""TWO DISH PICTURES THAT ARE THE DISH ON THE TABLE (26 Dec, sheet gerechten3d-1). Run after dishes-24dec/build.py: python art-src/ui-icons/dishes-26dec/build.py
roasted_turnip: the finished picture with a purple peel (was red) on white china (was clay). glowcap_broth: broth.png (the table model, `npm run
model-shot -- dish:glowcap_broth`, 315 degrees) brought down to real pixels: Endesga 32, 1 px ink edge, one light on the china."""
import os, re
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
SPR = os.path.join(ROOT, 'client/src/assets/sprites')
SRC = 'C:/Users/ajren/pixel-hotel-team/bladen/gerecht-pixels'
src = open(os.path.join(ROOT, 'shared/src/palette.ts'), encoding='utf8').read()
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
HEX = re.findall(r"^  '#([0-9a-f]{6})'", src, re.M)
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES = ['):src.index('] as const', src.index('PALETTE_NAMES = ['))])
P = dict(zip(NAMES, map(rgb, HEX)))
NAME = {v: k for k, v in P.items()}
near = lambda c: min(P.values(), key=lambda p: 2 * (p[0] - c[0]) ** 2 + 4 * (p[1] - c[1]) ** 2 + 3 * (p[2] - c[2]) ** 2)
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))


def grid(im): return {(x, y): NAME.get(im.getpixel((x, y))[:3], 'ink') for y in range(im.height) for x in range(im.width) if im.getpixel((x, y))[3]}


def save(g, n, ids):
    xs, ys = [x for x, _ in g], [y for _, y in g]
    dx, dy = (n - 1 - min(xs) - max(xs)) // 2, (n - 1 - min(ys) - max(ys)) // 2
    im = Image.new('RGBA', (n, n))
    for (x, y), c in g.items(): im.putpixel((x + dx, y + dy), P[c] + (255,))
    for i in ids: im.save(os.path.join(SPR, 'dishes' if n == 64 else 'icons', f'{i}.png'), optimize=True)


def turnip(n):
    g = grid(Image.open(f'{SRC}/roasted_turnip-{n}.png').convert('RGBA'))
    for p, c in g.items(): g[p] = {'crimson': 'plum', 'red': 'orchid', 'rose': 'orchid'}.get(c, c)
    # the plate: what hangs together with the ink edge through clay tones
    clay = {'cream': 'white', 'skin': 'white', 'butter': 'white', 'sand': 'silver', 'tan': 'silver', 'oak': 'steel', 'clay': 'silver', 'white': 'white', 'silver': 'silver'}
    reach = [p for p, c in g.items() if any((p[0] + a, p[1] + b) not in g for a, b in SIDES)]
    seen = set(reach)
    while reach:
        x, y = reach.pop()
        for a, b in SIDES:
            q = (x + a, y + b)
            if q in g and q not in seen and g[q] in clay: seen.add(q); reach.append(q)
    for p in seen: g[p] = clay.get(g[p], g[p])
    return g


def caps(g):
    """At 32 px the three caps ran into one: drawn again, each with its own dark edge."""
    top = min(y for _, y in g)
    for p in [p for p in g if p[1] < top + 6]: del g[p]
    for p, c in list(g.items()):
        if c in ('orchid', 'plum') or (c == 'white' and p[1] < top + 11 and 7 < p[0] < 23): g[p] = 'walnut' if p[1] > top + 7 else 'silver'
    for cx, cy, rx, ry, spots in ((14.5, top + 4, 5.4, 4.6, ((12, 2), (15, 4), (18, 2))), (9.5, top + 9.5, 3.9, 3.4, ((8, 8), (11, 10))), (19.5, top + 9.5, 3.9, 3.4, ((18, 8), (21, 10)))):
        if rx < 5:  # the stem
            for x in (int(cx), int(cx) + 1): g[x, int(cy + ry) + 1] = 'cream'
        else:
            for y in range(int(cy + ry), int(cy + ry) + 3):
                for x in (13, 14, 15, 16): g[x, y] = 'cream' if x < 16 else 'sand'
        for y in range(top - 1, top + 15):
            for x in range(4, 27):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d <= 1.45 and rx < 5 or d <= 1: g[x, y] = 'night' if d > 1 else 'plum' if ((x - cx + 1.2) / rx) ** 2 + ((y - cy + 1.2) / ry) ** 2 > 0.95 else 'orchid'
        for x, y in spots: g[x, top + y] = 'white'; g[x, top + y - 1] = 'white'


def broth(n):
    im = Image.open(os.path.join(HERE, 'broth.png')).convert('RGB')
    bg = im.getpixel((2, 2))
    m = Image.new('L', im.size)
    for y in range(im.height):
        for x in range(im.width): m.putpixel((x, y), 255 if sum(abs(a - b) for a, b in zip(im.getpixel((x, y)), bg)) > 14 else 0)
    bb = m.getbbox()
    im, m = im.crop(bb), m.crop(bb)
    k = (n - 2) / max(im.size)
    size = (round(im.width * k), round(im.height * k))
    im, m = im.resize(size, Image.BOX), m.resize(size, Image.BOX)
    g = {(x, y): NAME[near(im.getpixel((x, y)))] for y in range(size[1]) for x in range(size[0]) if m.getpixel((x, y)) > 120}
    band = {'dusk', 'navy', 'night', 'sky'}
    warm = {'orchid', 'plum'}
    out = {}
    for (x, y), c in g.items():
        close = [g.get((x + a, y + b)) for a, b in SIDES]
        if c in band: c = 'navy' if y > size[1] * 0.55 else 'plum'
        elif None in close and any(q in warm for q in close): c = 'orchid'  # the edge of a cap, never a pale rim
        elif c in ('steel', 'slate', 'silver') and sum(q in warm for q in close) >= 2: c = 'white'  # a spot on a cap
        elif c == 'steel': c = 'silver'
        elif c == 'slate': c = 'steel'
        out[x, y] = c
    if n == 32: caps(out)
    for (x, y) in list(out):
        for a, b in SIDES:
            if (x + a, y + b) not in out: out[x + a, y + b] = 'ink'
    return out


for n in (64, 32):
    save(turnip(n), n, ['roasted_turnip'] + [f[:-4] for f in os.listdir(os.path.join(SPR, 'icons')) if f.startswith('root_roast_') and f.endswith('.png')])  # a free-slot dish shows its base dish
    save(broth(n), n, ['glowcap_broth'])
