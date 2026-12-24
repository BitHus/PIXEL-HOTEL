"""THE SIX METALS as strict pixel icons (24 Dec): Endesga 32, hard pixels, 1 px dark outline, no glow. Owner: no logos or marks on the bars, so a bar
is plain; the tiers differ by colour and a subtle shape (crowned silver, cut cobalt, low mithril). The bars are drawn here on the
grid; the ore comes from the owner's sheet Desktop/Bladen/baren.png. Writes 32 px to sprites/icons, 64 px beside this file.
python build.py [sheet.png]"""
import os, re, sys
from collections import deque
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
ICONS = os.path.join(ROOT, 'client/src/assets/sprites/icons')
src = open(os.path.join(ROOT, 'shared/src/palette.ts'), encoding='utf8').read()
HEX = re.findall(r"^  '#([0-9a-f]{6})'", src, re.M)
NAMES = re.findall(r"'([a-z]+)'", src[src.index('PALETTE_NAMES = ['):src.index('] as const', src.index('PALETTE_NAMES = ['))])
P = {n: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for n, h in zip(NAMES, HEX)}
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))

# light edge, top, front (left, lit), side (right), low edge
BARS = {'copper_bar': ('sand', 'tan', 'clay', 'rust', 'walnut'), 'iron_bar': ('silver', 'steel', 'slate', 'dusk', 'night'), 'silver_bar': ('white', 'silver', 'steel', 'slate', 'dusk'),
        'gold_bar': ('cream', 'butter', 'gold', 'orange', 'clay'), 'cobalt_bar': ('cyan', 'sky', 'navy', 'dusk', 'night'), 'mithril_bar': ('white', 'cyan', 'silver', 'sky', 'navy')}
RAMPS = {'copper_ore': ('walnut', 'rust', 'clay', 'tan', 'sand'), 'iron_ore': ('night', 'dusk', 'slate', 'steel', 'silver'), 'mithril_ore': ('navy', 'sky', 'steel', 'cyan', 'white'), 'silver_ore': ('dusk', 'slate', 'steel', 'silver', 'white'), 'gold_ore': ('walnut', 'clay', 'orange', 'gold', 'butter'), 'cobalt_ore': ('night', 'dusk', 'navy', 'sky', 'cyan')}
ROWS = {'copper_ore': (60, 185), 'iron_ore': (240, 365), 'mithril_ore': (886, 1000), 'silver_ore': (420, 540), 'gold_ore': (580, 700), 'cobalt_ore': (728, 860)}


def bar(item, n):
    k = n / 32
    li, top, front, side, low = BARS[item]
    im = Image.new('RGBA', (n, n))

    def poly(pts, c, over=False):
        for y in range(n):
            for x in range(n):
                u, v, inside = (x + .5) / k, (y + .5) / k, False
                for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                    if (y0 > v) != (y1 > v) and u < (x1 - x0) * (v - y0) / (y1 - y0) + x0: inside = not inside
                if inside and (not over or im.getpixel((x, y))[3]): im.putpixel((x, y), P[c] + (255,))

    def line(p, q, c):
        s = int(max(abs(q[0] - p[0]), abs(q[1] - p[1])) * k * 2)
        for i in range(s + 1):
            x, y = int((p[0] + (q[0] - p[0]) * i / s) * k), int((p[1] + (q[1] - p[1]) * i / s) * k)
            if 0 <= x < n and 0 <= y < n and im.getpixel((x, y))[3]: im.putpixel((x, y), P[c] + (255,))

    d = 2 if item == 'mithril_bar' else 0  # mithril is a low bar
    A, B, C, D = (6, 13 + d), (20, 7 + d), (27, 11 + d), (13, 17 + d)
    a, c, e = (2, 21), (30, 18), (12, 27)
    poly([A, D, e, a], front); poly([D, C, c, e], side); poly([A, B, C, D], top)
    if item == 'cobalt_bar':  # cut: its front corner is one slanted face
        poly([(11, 16.2 + d), (15, 16.6 + d), (13.6, 27), (10.4, 26.4)], top, True)
    if item == 'silver_bar':  # the crown: the far half of the top lies in the light
        poly([A, B, (23.5, 9), (9.5, 15)], li)
    line((A[0], A[1] + .5), (D[0], D[1] + .4), li); line((D[0], D[1] + .4), (C[0] - .4, C[1] + .4), li)
    if item != 'silver_bar': line((A[0] + .6, A[1]), (B[0], B[1] + .4), li)
    line((13, 18.4 + d), (12, 26), li if item == 'cobalt_bar' else top); line((3.4, 21.4), (12, 26), side); line((12.6, 26), (29, 18), low)
    return outline(im)


def outline(im):
    o, n = im.load(), im.width
    solid = {(x, y) for x in range(n) for y in range(n) if o[x, y][3]}
    for x, y in solid:
        for dx, dy in SIDES:
            q = (x + dx, y + dy)
            if q not in solid and 0 <= q[0] < n and 0 <= q[1] < n: o[q] = P['ink'] + (255,)
    cut = im.crop(im.getbbox())
    out = Image.new('RGBA', im.size)
    out.paste(cut, ((n - cut.width) // 2, (n - cut.height) // 2))
    return out


SHEET = Image.open('C:/Users/ajren/Desktop/Bladen/baren.png').convert('RGB')


def ore(item, n):
    y0, y1 = ROWS[item]
    cell = SHEET.crop((1120, y0, 1300, y1))
    w, h = cell.size
    px = cell.load()
    paper = lambda p: min(p) > 228 and p[0] >= p[2] and max(p) - min(p) < 16
    seen, todo = set(), deque([(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)])
    while todo:
        x, y = todo.popleft()
        if not (0 <= x < w and 0 <= y < h) or (x, y) in seen or not paper(px[x, y]): continue
        seen.add((x, y)); todo.extend((x + dx, y + dy) for dx, dy in SIDES)
    alpha = Image.new('L', cell.size, 255)
    for q in seen: alpha.putpixel(q, 0)
    cell.putalpha(alpha.filter(ImageFilter.MinFilter(5)))
    cell = cell.crop(cell.getbbox())
    room = n - 2
    k = room / max(cell.size)
    small = cell.convert('RGBa').resize((max(1, round(cell.width * k)), max(1, round(cell.height * k))), Image.BOX).convert('RGBA')
    lum = lambda p: (p[0] * 3 + p[1] * 6 + p[2]) / 10
    all_l = sorted(lum(p) for p in small.get_flattened_data() if p[3] >= 140)
    steps = [all_l[int(len(all_l) * f)] for f in (0.1, 0.36, 0.68, 0.9)]
    out = Image.new('RGBA', (n, n))
    for y in range(small.height):
        for x in range(small.width):
            p = small.getpixel((x, y))
            if p[3] >= 140: out.putpixel((x + 1, y + 1), P[RAMPS[item][sum(lum(p) > s for s in steps)]] + (255,))
    o = out.load()
    left, keep = {(x, y) for x in range(n) for y in range(n) if o[x, y][3]}, set()
    while left:  # a speck of shadow is no stone
        part, todo = set(), [left.pop()]
        while todo:
            q = todo.pop(); part.add(q)
            for dx, dy in SIDES:
                m = (q[0] + dx, q[1] + dy)
                if m in left: left.remove(m); todo.append(m)
        if len(part) >= n * n / 100: keep |= part
    for x in range(n):
        for y in range(n):
            if (x, y) not in keep: o[x, y] = (0, 0, 0, 0)
    for x, y in keep:  # the paper that shines through under a stone is its shadow side
        if not {(x, y + 1), (x, y + 2)} <= keep and o[x, y][:3] in [P[c] for c in RAMPS[item][3:]]: o[x, y] = P[RAMPS[item][1]] + (255,)
    for x, y in keep:  # a lone pixel takes the colour round it
        ring = [o[x + dx, y + dy] for dx, dy in SIDES if (x + dx, y + dy) in keep]
        if ring and o[x, y] not in ring: o[x, y] = max(ring, key=ring.count)
    return outline(out)


pics = {(i, n): bar(i, n) for i in BARS for n in (32, 64)} | {(i, n): ore(i, n) for i in RAMPS for n in (32, 64)}
for (item, n), im in pics.items():
    assert {p[:3] for p in im.get_flattened_data() if p[3]} <= set(P.values()) and {p[3] for p in im.get_flattened_data()} <= {0, 255}
    im.save(os.path.join(ICONS if n == 32 else HERE, f'{item}.png'), optimize=True)
if len(sys.argv) > 1:
    order = [f'{m}_{f}' for f in ('bar', 'ore') for m in ('copper', 'iron', 'silver', 'gold', 'cobalt', 'mithril')]
    sheet = Image.new('RGB', (6 * 270, 2 * 200), (58, 46, 52))
    for j, item in enumerate(order):
        x, y = j % 6 * 270 + 4, j // 6 * 200 + 4
        b = Image.open(os.path.join(ICONS, f'{item}.png')).convert('RGBA')
        a = (pics.get((item, 64)) or b).resize((192, 192), 0)
        sheet.paste(a, (x, y), a); sheet.paste(b.resize((64, 64), 0), (x + 196, y + 20), b.resize((64, 64), 0)); sheet.paste(b, (x + 212, y + 110), b)
    sheet.save(sys.argv[1])
