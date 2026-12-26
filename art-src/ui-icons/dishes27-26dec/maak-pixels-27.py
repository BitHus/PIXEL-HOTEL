"""THE 27 FREE-SLOT DISHES (26 Dec): sheet -> real pixels. A copy of pixel-hotel-team/bladen/maak-pixels-alle.py (= maak-pixels-64.py + maak-pixels.py) with the
row cuts of the sheets gerechten27a.png and gerechten27b.png. The pictures come from the sheets only; nothing is drawn here.
python maak-pixels-27.py [out folder]   (without a folder: straight into client/src/assets/sprites)"""
import os, re, sys
from collections import deque
from PIL import Image, ImageDraw, ImageEnhance

SAT = 1.0  # set per picture: the pale fish badges need a little more colour
NOWHITE = False
PIKE = False  # its olive yellow goes to the greens

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
BLADEN = r'C:\Users\ajren\Desktop\Bladen'
PAL = os.path.join(ROOT, 'shared/src/palette.ts')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'client/src/assets/sprites')

cols = list(dict.fromkeys(re.findall(r"#([0-9a-fA-F]{6})", open(PAL, encoding='utf-8').read())))[:32]
pal = [tuple(int(c[i:i+2], 16) for i in (0, 2, 4)) for c in cols]
dark = min(pal, key=sum)

greens = [c for c in pal if c[1] > c[0] and c[1] > c[2]]

purples = [(181, 80, 136), (104, 56, 108), (246, 117, 122)]

def near(p, olive=False):
    import colorsys
    r, g, b = p
    h, sat, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    use = greens if (0.165 < h < 0.42 or (0.13 < h <= 0.165 and v < 0.75)) and sat > 0.3 else pal
    if 0.80 < h < 0.935 and sat > 0.28: use = purples  # turnip skin, not beet red
    if olive and h > 0.105 and h < 0.42 and sat > 0.42: use = greens  # the pike is green, as its own item picture
    def d(q):
        rm = (r + q[0]) / 2
        return (2 + rm / 256) * (r - q[0]) ** 2 + 4 * (g - q[1]) ** 2 + (2 + (255 - rm) / 256) * (b - q[2]) ** 2
    return min(use, key=d)


def load(path):
    global im, W, H, px, bg
    im = Image.open(path).convert('RGB')
    W, H = im.size
    px = im.load()
    
    def is_bg(p):
        return min(p) > 232 and max(p) - min(p) < 22
    
    # background = light pixels connected to the sheet edge
    bg = bytearray(W * H)
    q = deque([(x, y) for x in range(W) for y in (0, H - 1)] + [(x, y) for y in range(H) for x in (0, W - 1)])
    while q:
        x, y = q.popleft()
        if not (0 <= x < W and 0 <= y < H) or bg[y * W + x] or not is_bg(px[x, y]):
            continue
        bg[y * W + x] = 1
        q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])

def dish(col, row, size):
    x0, x1 = col * W // 4, (col + 1) * W // 4
    y0, y1 = CUTS[row]  # the dish only, its label stays out
    filled = [y for y in range(y0, y1) if any(not bg[y * W + x] for x in range(x0, x1))]
    # the label is the last run of filled rows: cut at the last gap
    runs = []
    for y in filled:
        if runs and y - runs[-1][1] <= 2:
            runs[-1][1] = y
        else:
            runs.append([y, y])
    runs = [r for r in runs if r[1] - r[0] > 8]
    top, bot = max(runs, key=lambda r: r[1] - r[0])
    cell = Image.new('RGBA', (x1 - x0, bot - top + 1))
    c = cell.load()
    for y in range(top, bot + 1):
        for x in range(x0, x1):
            if not bg[y * W + x] and not any(l <= x < r and t <= y < b for l, t, r, b in ERASE):
                c[x - x0, y - top] = px[x, y] + (255,)
    # shave the soft anti-aliased rim off the source before shrinking (it turns into purple/pink specks)
    from PIL import ImageFilter
    alpha = cell.getchannel('A').filter(ImageFilter.MinFilter(7))
    cell.putalpha(alpha)
    cell = cell.crop(cell.getbbox())
    k = size / max(cell.size)
    small = cell.convert('RGBa').resize((max(1, round(cell.width * k)), max(1, round(cell.height * k))), Image.BOX).convert('RGBA')
    a = small.getchannel('A')  # shrinking greys the colours: put them back before the palette is chosen
    small = ImageEnhance.Color(small.convert('RGB')).enhance(SAT)
    small.putalpha(a)
    out = Image.new('RGBA', (size, size))
    out.paste(small, ((size - small.width) // 2, (size - small.height) // 2))
    o = out.load()
    for y in range(size):
        for x in range(size):
            r, g, b, a = o[x, y]
            o[x, y] = near((r, g, b), PIKE and x > size * 0.58 and y < size * 0.42) + (255,) if a >= 140 else (0, 0, 0, 0)
    if NOWHITE:  # by hand: loose white dots on the cream badge
        for y in range(round(size * 0.45)):
            for x in range(size // 2, size):
                if o[x, y] == (255, 255, 255, 255): o[x, y] = (234, 212, 170, 255)
    left = {(x, y) for y in range(size) for x in range(size) if o[x, y][3]}
    N = ((1, 0), (-1, 0), (0, 1), (0, -1))
    parts = []
    while left:
        part, todo = set(), [left.pop()]
        while todo:
            x, y = todo.pop()
            part.add((x, y))
            for dx, dy in N:
                if (x + dx, y + dy) in left:
                    left.remove((x + dx, y + dy))
                    todo.append((x + dx, y + dy))
        parts.append(part)
    body = max(parts, key=len)
    for part in parts:
        if part is not body:
            for p in part:
                o[p] = (0, 0, 0, 0)
    # no one-pixel nubs sticking out
    for _ in range(3):
        for p in list(body):
            if sum((p[0] + dx, p[1] + dy) in body for dx, dy in N) <= 1:
                body.remove(p)
                o[p] = (0, 0, 0, 0)
    # the outline is the silhouette's own rim: one clean dark ring, nothing outside it
    for p in body:
        if any((p[0] + dx, p[1] + dy) not in body for dx, dy in N):
            o[p] = dark + (255,)
    cut = out.crop(out.getbbox())  # back to the middle of the square
    mid = Image.new('RGBA', (size, size))
    mid.paste(cut, ((size - cut.width) // 2, (size - cut.height) // 2))
    return mid


ERASE = ()  # by hand: parts of the sheet that turn into loose dark lines when small
SHEETS = [
    ('gerechten27a', ((10, 222), (268, 479), (530, 711), (768, 952)), [f'root_pot_{r}' for r in ('turnip', 'potato', 'carrot', 'onion', 'beet', 'leek', 'honey_root')]
        + [f'root_roast_{r}' for r in ('turnip', 'potato', 'carrot', 'onion', 'beet', 'leek', 'honey_root')] + ['fruit_glaze_pepper', 'fruit_glaze_berry']),
    ('gerechten27b', ((8, 236), (286, 518), (566, 798)), ['fruit_glaze_pumpkin', 'fruit_glaze_sunmelon']
        + [f'fish_pie_{f}' for f in ('mudfin', 'reed_minnow', 'pebble_perch', 'silver_dace', 'pond_loach', 'lantern_carp', 'stripe_pike', 'moss_catfish', 'copper_trout')]),
]
for name, CUTS, ids in SHEETS:
    load(os.path.join(BLADEN, f'{name}.png'))
    ERASE = ((298, 0, 384, 60),) if name == 'gerechten27b' else ()  # the stick of the honey dipper
    for k, i in enumerate(ids):
        SAT, PIKE = 1.35 if i.startswith('fish_pie') else 1.0, i == 'fish_pie_stripe_pike'
        NOWHITE = i.startswith('fish_pie') and i not in ('fish_pie_silver_dace', 'fish_pie_pebble_perch')  # those two have a white belly
        for size, folder in ((64, 'dishes'), (32, 'icons')):
            os.makedirs(os.path.join(OUT, folder), exist_ok=True)
            dish(k % 4, k // 4, size).save(os.path.join(OUT, folder, f'{i}.png'), optimize=True)
    print(name, len(ids), 'dishes')
