# STYLE TRIAL (27 Dec, owner chooses): three pixel treatments of the same 3D render. Changes no game picture.
#   python art-src/ui-icons/stijlproef-27dec/build.py <dir with <id>-tex.png from e2e/tools/icon-styles.mjs> <outdir> id ...
# a = the 3D model through a pixel filter (true colours, no rim), b = the same + few own colours + dark rim, c = flat Endesga 32 parts + dark rim.
import re, sys
from collections import Counter
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
cols = re.findall(r"'#([0-9a-fA-F]{6})'", (ROOT / 'shared/src/palette.ts').read_text(encoding='utf-8'))[:32]
PAL = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in cols]
DARK = (0x18, 0x14, 0x25)
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))

def lab(p):
    r, g, b = [(v / 255 / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in p]
    l, m, s = (.4122 * r + .5363 * g + .0515 * b) ** (1 / 3), (.2119 * r + .6807 * g + .1074 * b) ** (1 / 3), (.0883 * r + .2817 * g + .63 * b) ** (1 / 3)
    return .2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s

def near(p):  # hue counts more than light, so brown wood never turns slate or purple
    a = lab(p)
    return min((q for q in PAL if q != DARK), key=lambda q: (a[0] - lab(q)[0]) ** 2 + 3.5 * ((a[1] - lab(q)[1]) ** 2 + (a[2] - lab(q)[2]) ** 2))

def tone(im, bright, contrast, colour):
    """Levels per picture: a dark one a step lighter, a light one as it is, then contrast and colour."""
    a = im.getchannel('A')
    rgb = im.convert('RGB')
    h = rgb.convert('L').histogram(a.point(lambda v: 255 if v > 200 else 0))
    n, top = sum(h), 255
    while sum(h[top:]) < .04 * n:
        top -= 1
    rgb = rgb.point(lambda v: min(255, round(255 * (min(1, v / 255 * max(1, min(1.25, 200 / top)))) ** (1 / bright))))
    rgb = ImageEnhance.Color(ImageEnhance.Contrast(rgb).enhance(contrast)).enhance(colour)
    rgb.putalpha(a)
    return rgb

def grid(im, side):
    """Fitted (never stretched), centred on 32 x 32; returns the soft small picture and the cell size in the source."""
    cut = im.crop(im.getchannel('A').point(lambda v: 255 if v > 150 else 0).getbbox())
    k = side / max(cut.size)
    w, h = max(1, round(cut.width * k)), max(1, round(cut.height * k))
    return cut, w, h, (32 - w) // 2, (32 - h) // 2

def rim(px):
    out = Image.new('RGBA', (32, 32))
    for p, c in px.items():
        out.putpixel(p, tuple(c) + (255,))
    for x, y in px:
        for a, b in N4:
            q = (x + a, y + b)
            if q not in px and 0 <= q[0] < 32 and 0 <= q[1] < 32:
                out.putpixel(q, DARK + (255,))
    return out

def small(im, side):
    cut, w, h, ox, oy = grid(im, side)
    s = cut.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA')
    return {(x + ox, y + oy): s.getpixel((x, y))[:3] for y in range(h) for x in range(w) if s.getpixel((x, y))[3] >= 120}

def few(px, n):
    im = Image.new('RGB', (len(px), 1))
    im.putdata(list(px.values()))
    q = im.quantize(n, Image.Quantize.MAXCOVERAGE, kmeans=8, dither=Image.Dither.NONE).convert('RGB')
    return dict(zip(px, q.get_flattened_data()))

def a(im):
    px = small(tone(im, 1.08, 1.1, 1.2), 30)
    out = Image.new('RGBA', (32, 32))
    for p, c in px.items():
        out.putpixel(p, c + (255,))
    return out

def b(im):
    im = tone(im, 1.08, 1.2, 1.35).filter(ImageFilter.UnsharpMask(14, 70, 0))
    return rim(few(small(im, 28), 20))

def c(im, n=14):
    """Grain away first, then every part gets ONE palette colour (chosen per part, not per pixel), the commonest part fills the cell."""
    al = im.getchannel('A')
    im = tone(im, 1.0, 1.2, 1.45).convert('RGB').filter(ImageFilter.MedianFilter(13))
    im.putalpha(al)
    cut, w, h, ox, oy = grid(im, 28)
    m = 8
    big = cut.convert('RGBa').resize((w * m, h * m), Image.BOX).convert('RGBA')
    px = {(x, y): big.getpixel((x, y))[:3] for y in range(h * m) for x in range(w * m) if big.getpixel((x, y))[3] >= 128}
    px = few(px, n)
    to = {q: near(q) for q in set(px.values())}
    out = {}
    for y in range(h):
        for x in range(w):
            cell = [to[px[q]] for j in range(m) for i in range(m) if (q := (x * m + i, y * m + j)) in px]
            if len(cell) >= m * m * .45:
                out[x + ox, y + oy] = Counter(cell).most_common(1)[0][0]
    for p in sorted(out):  # no lone pixels, but a glint or gem stays
        near4 = [out[q] for i, j in N4 if (q := (p[0] + i, p[1] + j)) in out]
        near8 = [out[q] for i in (-1, 0, 1) for j in (-1, 0, 1) if (i or j) and (q := (p[0] + i, p[1] + j)) in out]
        if len(near8) >= 5 and out[p] not in near8:
            best = Counter(near4).most_common(1)[0][0]
            if abs(lab(out[p])[0] - lab(best)[0]) < .3:
                out[p] = best
    return rim(out)

if __name__ == '__main__':
    src, dst, *ids = sys.argv[1:]
    for i in ids:
        im = Image.open(f'{src}/{i}-tex.png').convert('RGBA')
        for name, f in (('a', a), ('b', b), ('c', c)):
            Path(dst, name).mkdir(parents=True, exist_ok=True)
            f(im).save(f'{dst}/{name}/{i}.png')
