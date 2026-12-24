"""CROPS, SHEAVES, ORES AND BARS as strict pixel icons (24 Dec): Endesga 32, hard pixels, 1 px dark outline, no glow, no shine from outside.
Source: Desktop/Bladen/grondstof.png through pixel-hotel-team/bladen/maak-pixels-grondstof.py, with the colours of four items put right here; seven more
crops of a second sheet are cleaned; the bars are drawn here on the grid. Writes <id>-32.png and <id>-64.png to the team folder and the 32 px ones of known ids to the game (wheat: files only).
The ores and bars come from ../bars-24dec/build.py since 24 Dec evening.
python build.py [sheet.png]"""
import os, re, sys
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
TEAM = 'C:/Users/ajren/pixel-hotel-team/bladen/'
ns = {}
exec(open(TEAM + 'maak-pixels-grondstof.py', encoding='utf8').read().split('\nSCALE')[0], ns)
src = open(os.path.join(ROOT, 'shared/src/palette.ts'), encoding='utf8').read()
HEX = re.findall(r"^  '#([0-9a-f]{6})'", src, re.M)
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES = ['):src.index('] as const', src.index('PALETTE_NAMES = ['))])
P = {n: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for n, h in zip(NAMES, HEX)}
ns['pal'][:] = [c for c in ns['pal'] if c != P['magenta']]
base = ns['near']
px, bg, W, H = ns['px'], ns['bg'], ns['W'], ns['H']
import colorsys

# The tendril of the pumpkin and the paper it encloses: gone.
for y in range(30, 125):
    for x in range(1190, 1275):
        r, g, b = px[x, y]
        if min(r, g, b) > 225 or g > r or x < 1207: bg[y * W + x] = 1


def tone(p):
    r, g, b = p
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return h, s, v, (r * 3 + g * 6 + b) / 2550


def glowcap(p):
    h, s, v, l = tone(p)
    if 0.6 < h < 0.9 and s > 0.16: return P['orchid' if l > 0.63 and h > 0.72 else 'plum' if l > 0.36 else 'night']
    if 0.45 < h <= 0.6 and s > 0.1: return P['cyan' if l < 0.85 else 'white']
    return base(p)


def cabbage(p):
    h, s, v, l = tone(p)
    if not (0.13 < h < 0.45): return P['butter'] if l > 0.6 else base(p)
    return P['butter' if l > 0.79 else 'lime' if l > 0.57 else 'green' if l > 0.37 else 'forest' if l > 0.2 else 'pine']


def mithril(p):
    h, s, v, l = tone(p)
    if 0.48 < h < 0.65 and s > 0.17: return P['white' if l > 0.88 else 'cyan' if l > 0.72 and s > 0.25 else 'silver' if l > 0.72 else 'sky' if l > 0.42 else 'navy' if l > 0.26 else 'night']
    return base(p)


def potato(p):
    h, s, v, l = tone(p)
    return P['cream'] if l > 0.74 else base(p)


SHEET = ['turnip', 'potato', 'carrot', 'pumpkin', 'glowcap', 'beet', 'leek', 'onion', 'pepper', 'berry', 'cabbage', 'barley', 'wheat', 'copper_ore', 'iron_ore', 'mithril_ore']
OWN = {'glowcap': glowcap, 'cabbage': cabbage, 'mithril_ore': mithril, 'potato': potato}
BARS = {'copper_bar': ('cream', 'sand', 'clay', 'rust', 'walnut'), 'iron_bar': ('white', 'silver', 'steel', 'slate', 'dusk'), 'mithril_bar': ('white', 'cyan', 'sky', 'navy', 'night')}


def bar(ramp, n):
    """A cast bar from above: a flat top, two slanted sides, a stamped hollow; light from the top left."""
    k = n / 32
    li, top, front, side, low = ramp
    im = Image.new('RGBA', (n, n))
    def poly(pts, c):
        for y in range(n):
            for x in range(n):
                u, v, inside = (x + .5) / k, (y + .5) / k, False
                for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                    if (y0 > v) != (y1 > v) and u < (x1 - x0) * (v - y0) / (y1 - y0) + x0: inside = not inside
                if inside: im.putpixel((x, y), P[c] + (255,))
    A, B, C, Dd = (6, 13), (20, 7), (27, 11), (13, 17)          # the top face
    a, c, d = (2, 21), (30, 18), (12, 27)                        # its foot: left, right, front
    poly([A, Dd, d, a], front); poly([Dd, C, c, d], side); poly([A, B, C, Dd], top)
    poly([(9.5, 13), (19.5, 8.8), (23.5, 11), (13.5, 15.2)], front)
    poly([(10.8, 13.4), (19.6, 9.7), (22.6, 11.2), (13.8, 14.9)], top)
    def line(p, q, c):
        s = int(max(abs(q[0] - p[0]), abs(q[1] - p[1])) * k * 2)
        for i in range(s + 1):
            x, y = int((p[0] + (q[0] - p[0]) * i / s) * k), int((p[1] + (q[1] - p[1]) * i / s) * k)
            if im.getpixel((x, y))[3]: im.putpixel((x, y), P[c] + (255,))
    line((6, 13.5), (13, 17.4), li); line((13, 17.4), (26.6, 11.4), li); line((6.6, 13), (20, 7.4), li)
    line((13, 18.4), (12, 26), top); line((3.4, 21.4), (12, 26), side); line((12.6, 26), (29, 18), low)
    o = im.load()
    solid = {(x, y) for x in range(n) for y in range(n) if o[x, y][3]}
    for x, y in solid:
        for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if q not in solid: o[q] = P['ink'] + (255,)
    return im


def specks(im, item):
    """A lone pixel takes the colour round it, only where nothing is meant by it."""
    o, n = im.load(), im.width
    for y in range(1, n - 1):
        for x in range(1, n - 1):
            ring = [o[q] for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))]
            if o[x, y][3] and all(c[3] for c in ring) and o[x, y] not in ring:
                m = max(ring, key=ring.count)
                if ring.count(m) >= 3 and m[:3] != P['ink']: o[x, y] = m
    cut = im.crop(im.getbbox())
    out = Image.new('RGBA', im.size)
    out.paste(cut, ((n - cut.width) // 2, (n - cut.height) // 2))
    return out


pics = {}
for n in (64, 32):
    for i, item in enumerate(SHEET):
        ns['near'] = OWN.get(item, base)
        pics[item, n] = specks(ns['dish'](i % 4, i // 4, n), item)
    for item, ramp in BARS.items(): pics[item, n] = specks(bar(ramp, n), item)

# The second sheet (Bladen/gewas2.png) comes as finished pictures from the team folder; the paper that showed between stem and leaf is filled here.
def box(x0, y0, x1, y1): return lambda x, y: x0 <= x <= x1 and y0 <= y <= y1
PALE = ('white', 'silver', 'steel', 'slate')
MORE = {  # item: what a paper fleck becomes, where pale colours are meant, what goes away
    'brown_cap': ('ink', lambda x, y: x < 34 or x > 44 or y < 30 or y > 52, None), 'sunmelon': None, 'honey_root': ('forest', lambda x, y: y > 28, None), 'parsnip': ('forest', lambda x, y: y > 24, None), 'butter_squash': None,
    'hedge_plum': ('forest', lambda x, y: box(32, 12, 46, 25)(x, y), box(42, 0, 64, 12)), 'emberroot': ('forest', lambda x, y: y > 32, None),
}
GLOSS = lambda x, y: box(12, 24, 21, 31)(x, y) or box(18, 35, 27, 43)(x, y)


def clean(item, n):
    im = Image.open(f'{TEAM}grondstof-pixels/{item}-{n}.png').convert('RGBA')
    name = {v: k for k, v in P.items()}
    o, k = im.load(), 64 / n
    cells = {(x, y): name[o[x, y][:3]] for x in range(n) for y in range(n) if o[x, y][3]}
    if MORE[item]:
        fill, meant, away = MORE[item]
        for (x, y), c in list(cells.items()):
            u, v = (x + .5) * k, (y + .5) * k
            if away and away(u, v): del cells[x, y]
            elif c in PALE and not meant(u, v) and not (item == 'hedge_plum' and c != 'white' and GLOSS(u, v)): cells[x, y] = fill
    # A twig that is only outline is no twig.
    near = lambda x, y: [(x + a, y + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]
    for q in [q for q, c in cells.items() if c == 'ink' and all(cells.get(m, 'ink') == 'ink' for m in near(*q))]:
        if any(m not in cells for m in near(*q)): del cells[q]
    left, parts = set(cells), []
    while left:
        part, todo = set(), [left.pop()]
        while todo:
            x, y = todo.pop(); part.add((x, y))
            for m in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if m in left: left.remove(m); todo.append(m)
        parts.append(part)
    body = max(parts, key=len)
    im = Image.new('RGBA', (n, n))
    for x, y in body:
        rim = any(m not in body for m in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
        im.putpixel((x, y), P['ink' if rim else cells[x, y]] + (255,))
    return specks(im, item)


for n in (64, 32):
    for item in MORE: pics[item, n] = clean(item, n)
os.makedirs(TEAM + 'grondstof-pixels', exist_ok=True)
for (item, n), im in pics.items():
    im.save(f'{TEAM}grondstof-pixels/{item}-{n}.png', optimize=True)
    if n == 32 and item != 'wheat' and not item.endswith(('_ore', '_bar')): im.save(os.path.join(ROOT, f'client/src/assets/sprites/icons/{item}.png'), optimize=True)
if len(sys.argv) > 1:
    ids = list(MORE) + SHEET + list(BARS)
    sheet = Image.new('RGB', (7 * 270, 4 * 200), (58, 46, 52))
    for j, item in enumerate(ids):
        x, y = j % 7 * 270 + 4, j // 7 * 200 + 4
        a, b = pics[item, 64].resize((192, 192), 0), pics[item, 32]
        sheet.paste(a, (x, y), a); sheet.paste(b.resize((64, 64), 0), (x + 196, y + 20), b.resize((64, 64), 0)); sheet.paste(b, (x + 212, y + 110), b)
    sheet.save(sys.argv[1])
