# Two bag pictures drawn by hand after our own models (models/shopCraft.ts, shopCraft2.ts): at 32 px the bake turned the straw and the runner's thin
# bars into noise. icon-bake.mjs runs this after a re-bake of one of them.
#   python art-src/ui-icons/shop-25dec/build.py
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
CREAM, SKIN, TAN, BROWN, RIM = '#ead4aa', '#e4a672', '#b86f50', '#733e39', '#181425'
RED, WINE, GOLD, AMBER, WHITE, GREY = '#e43b44', '#a22633', '#fee761', '#feae34', '#ffffff', '#c0cbdc'

def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)

def save(name, px):
    """The pixels with a dark rim round them, centred on 32 x 32."""
    out = Image.new('RGBA', (32, 32))
    for x, y in px:
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + a, y + b) not in px:
                out.putpixel((x + a, y + b), rgb(RIM))
    for p, c in px.items():
        out.putpixel(p, rgb(c))
    cut = out.crop(out.getbbox())
    out = Image.new('RGBA', (32, 32))
    out.paste(cut, ((32 - cut.width) // 2, (32 - cut.height) // 2))
    out.save(ROOT / f'client/src/assets/sprites/icons/{name}.png')

def bale():
    """Long side to the lower left with two ropes, the cut end to the lower right."""
    long, end, high, x0, y0 = 17, 11, 11, 2, 9
    rope = lambda i: i in (3, 4, 11, 12)
    px = {}
    for x in range(x0, x0 + long + end):  # the top: i along the straw, j across it
        for y in range(1, 24):
            i, j = (x - x0) / 2 + (y - y0), (x - x0) / 2 - (y - y0)
            if 0 <= i < long and 0 <= j <= end:
                px[x, y] = BROWN if rope(int(i)) else SKIN if int(j) % 4 == 3 else CREAM
    for i in range(long):
        for k in range(high):  # bundles three pixels high
            px[x0 + i, y0 + 1 + i // 2 + k] = BROWN if rope(i) else (CREAM, SKIN, TAN)[k % 3 if k < 9 else 1]
    for i in range(end):
        for k in range(-1, high):  # round stubs in rows, a shade darker than the long side
            gap = k % 3 == 2 or (i + (k // 3) % 2) % 4 == 3
            px[x0 + long + i, y0 + 1 + (long - 1) // 2 - i // 2 + k] = CREAM if k < 0 else BROWN if gap and k % 3 == 2 and i % 4 == 3 else TAN if gap else SKIN
    save('straw_bale', px)

def runner():
    """Wine red with a pale bar for every step, a brass rod at both ends and a white fringe."""
    long, wide, x0, y0 = 18, 9, 2, 15
    px = {}
    for x in range(1, 31):
        for y in range(1, 31):
            i, j = (x - x0) / 2 - (y - y0), (x - x0) / 2 + (y - y0)
            if 0 <= j < wide and -1 <= i <= long:
                n = int(i // 1)
                if n <= -1 or n >= long:
                    c = WHITE if int(j) % 2 else GREY
                elif n in (0, 1, long - 2, long - 1):
                    c = GOLD if n in (1, long - 1) else AMBER
                elif j < 1 or j >= wide - 1:
                    c = WINE
                else:
                    c = SKIN if (n - 2) % 4 == 3 else RED if (n - 2) // 4 % 2 else WINE
                px[x, y] = c
    save('stair_runner', px)

bale()
runner()
