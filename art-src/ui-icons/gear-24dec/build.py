# Bag pictures of tools and clothes as REAL pixels (24 Dec, FIXLIST 10): the soft 3D bakes read blurry next to the pixel icons.
# Takes a 32 px bake, hard alpha, Endesga 32, one dark rim. e2e/tools/icon-bake.mjs runs it on the ids of ids.txt it just wrote.
# python art-src/ui-icons/gear-24dec/build.py [id ...]   (no ids: every id in ids.txt)
import re, sys
from pathlib import Path
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
ICONS = ROOT / 'client/src/assets/sprites/icons'
cols = re.findall(r"'#([0-9a-fA-F]{6})'", (ROOT / 'shared/src/palette.ts').read_text(encoding='utf-8'))[:32]
PAL = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in cols]
DARK = (0x18, 0x14, 0x25)
N = ((1, 0), (-1, 0), (0, 1), (0, -1))

def near(p):
    def d(q):
        rm = (p[0] + q[0]) / 2
        return (2 + rm / 256) * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + (2 + (255 - rm) / 256) * (p[2] - q[2]) ** 2
    return min(PAL, key=d)

# OWNER RULE 24 Dec: no logos, emblems, stamps or little symbols on a picture. Boxes (x0, y0, x1, y1) of the marks the 3D bake
# carries: each pixel inside takes the colour left of the box on its row, so the cloth or metal runs through.
MARKS = {
    't_shirt': [(14, 11, 21, 19)], 'tunic': [(10, 5, 17, 13)], 'pilgrim_cape': [(14, 6, 23, 19)], 'tabard': [(9, 7, 16, 14)],
    'cloak': [(8, 8, 14, 15)], 'skull_cap': [(8, 11, 19, 21)], 'patch_coat': [(16, 11, 23, 18), (7, 18, 12, 24), (1, 11, 5, 16)],
    'padded_mine_coat': [(10, 12, 20, 19)], 'mason_trowel': [(13, 6, 16, 11), (10, 9, 19, 15)], 'sailor_cap': [(11, 15, 15, 19)],
    'fisher_hat': [(16, 15, 21, 20)], 'peddler_hat': [(15, 13, 20, 18)],
}

def unmark(im, i):
    dark = DARK + (255,)
    for x0, y0, x1, y1 in MARKS.get(i, ()):
        for y in range(y0, y1):
            row = [im.getpixel((x, y)) for x in [*range(x0 - 1, -1, -1), *range(x1, 32)]]
            fill = next((c for c in row if c[3] and c != dark), None)
            for x in range(x0, x1):
                c = im.getpixel((x, y))
                if fill and c[3] and not (c == dark and any(not im.getpixel((x + a, y + b))[3] for a, b in N)):
                    im.putpixel((x, y), fill)
    return im

def draw(im, alpha, light):
    bright = ImageEnhance.Contrast(ImageEnhance.Brightness(im.convert('RGB')).enhance(light)).enhance(1.08)
    body = {(x, y) for y in range(32) for x in range(32) if im.getpixel((x, y))[3] >= alpha}
    trim = set(body)
    for _ in range(2):  # no one-pixel nubs
        trim -= {p for p in trim if sum((p[0] + a, p[1] + b) in trim for a, b in N) <= 1}
    if len(trim) >= 0.95 * len(body) and len(body) > 60:
        body = trim
    out = Image.new('RGBA', (32, 32))
    for p in body:
        out.putpixel(p, near(bright.getpixel(p)) + (255,))
    # the dark rim goes AROUND the shape (a thin blade keeps its own colour)
    for x, y in body:
        for a, b in N:
            q = (x + a, y + b)
            if q not in body and 0 <= q[0] < 32 and 0 <= q[1] < 32:
                out.putpixel(q, DARK + (255,))
    return out

def pixels(im, light=1.02):
    im = im.convert('RGBA')
    out = draw(im, 128, light)
    x0, y0, x1, y1 = out.getbbox()
    if max(x1 - x0, y1 - y0) < 26 or len([1 for p in out.getdata() if p[3]]) < 90:  # a thin thing: keep every faint line
        out = draw(im, 70, light)
    x0, y0, x1, y1 = out.getbbox()
    if max(x1 - x0, y1 - y0) < 26:  # still small: its soft edge is part of the shape
        out = draw(im, 16, light)
    box = out.crop(out.getbbox())  # centred again
    out = Image.new('RGBA', (32, 32))
    out.paste(box, ((32 - box.width) // 2, (32 - box.height) // 2))
    return out

for i in sys.argv[1:] or (HERE / 'ids.txt').read_text().split():
    f = ICONS / f'{i}.png'
    unmark(pixels(Image.open(f), 1.25 if i == 'dusk_wings' else 1.02), i).save(f)  # dusk_wings: dark on the dark slot
    print(i)
