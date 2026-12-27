# Every bag / shop picture as REAL pixels (24 Dec, owner): furniture, materials, blocks, seeds and fish join food, clothes and tools.
# 32 px, one size (28 + rim), hard alpha, Endesga 32, 1 px dark rim, no lone pixels. Source = the 128 px bake of art-src/ui-icons/charms-r1 (same camera)
# when it still matches the shipped picture, else the shipped 32 px one. Gems stay as they are. Tools and clothes: ../gear-24dec.
#   python art-src/ui-icons/pixel-24dec/build.py            every soft item picture (already pixel = left alone)
#   python art-src/ui-icons/pixel-24dec/build.py id ...     these ids, just baked (e2e/tools/*icon-bake.mjs call this)
import colorsys, re, sys
from collections import Counter
from pathlib import Path
from PIL import Image, ImageChops, ImageEnhance, ImageStat

ROOT = Path(__file__).resolve().parents[3]
ICONS = ROOT / 'client/src/assets/sprites/icons'
BIG = ROOT / 'art-src/ui-icons/charms-r1'
cols = re.findall(r"'#([0-9a-fA-F]{6})'", (ROOT / 'shared/src/palette.ts').read_text(encoding='utf-8'))[:32]
PAL = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in cols]
DARK = (0x18, 0x14, 0x25)
# Dark oak and iron that sank into the dark bag slot: baked a step lighter (the hues stay).
LIFT = {i: 1.16 for i in ('market_stall market_crate_stack market_price_easel market_scales market_trade_sign market_barrel_seat market_banner_pole '
                         'market_lantern_sign step_block claw_cabinet scarecrow brass_post').split()}
LIFT['moonveil_screen'] = 0.74
LIFT['starcanopy_bed'] = 1.3  # its night-blue cloth sank into the dark slot
LIFT |= {'heartwood_throne': 1.4, 'gilded_chair': 1.3, 'hunters_table': 1.12, 'vine_bench': 1.15}  # dark heartwood, blue velvet and smoked oak: the gold must stay gold
# A pale lit colour that would fall to grey: more colour before the palette is chosen (27 Dec, the ultra rare veil must stay blue).
VIVID = {'moonveil_screen': 2.7, 'heartwood_throne': 1.3, 'gilded_chair': 1.3, 'honey_table': 1.2}
KEEP = {'gem', 'gems'}  # owner: the gem icon stays
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
N8 = N4 + ((1, 1), (-1, -1), (1, -1), (-1, 1))

def hsv(p):
    return colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)

GREEN = [c for c in PAL if c[1] > c[0] and c[1] > c[2]]
WARM = [c for c in PAL if c[0] > c[2] and c != DARK]  # browns, reds, skin, yellow: wood never turns navy or slate

def near(p):
    h, s, v = hsv(p)
    use = PAL
    if 0.19 < h < 0.42 and s > 0.3:
        use = GREEN
    elif (h < 0.14 or h > 0.97) and s > 0.28 and v > 0.16:
        use = WARM
    def d(q):
        rm = (p[0] + q[0]) / 2
        return (2 + rm / 256) * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + (2 + (255 - rm) / 256) * (p[2] - q[2]) ** 2
    return min(use, key=d)

def lum(p):
    return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]

def shrink(im, w, h):
    return im.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA')

def body(src, side, alpha):
    """The picture fitted (never stretched) so its longest side is `side`, centred on 32 x 32, soft."""
    box = src.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
    cut = src.crop(box)
    k = side / max(cut.size)
    small = shrink(cut, max(1, round(cut.width * k)), max(1, round(cut.height * k)))
    out = Image.new('RGBA', (32, 32))
    out.paste(small, ((32 - small.width) // 2, (32 - small.height) // 2))
    return out, {(x, y) for y in range(32) for x in range(32) if out.getpixel((x, y))[3] >= alpha}

def pixels(src, lift=1.0, vivid=1.08):
    src = src.convert('RGBA')
    side = 28  # one size for every picture: 28 + the rim = 30 of 32
    im, inside = body(src, side, 128)
    soft_n = sum(1 for p in im.getdata() if p[3] > 60)
    if len(inside) < 0.9 * soft_n:  # thin lines (nets, chimes, rails): keep the faint pixels too
        inside = {(x, y) for y in range(32) for x in range(32) if im.getpixel((x, y))[3] >= 72}
    faint = {(x, y) for y in range(32) for x in range(32) if im.getpixel((x, y))[3] >= 30}
    if len(faint - inside) > 0.3 * len(inside):  # a glass body (the bottle round the ship): it is part of the shape
        inside = faint
    light = sum(lum(im.getpixel(p)) for p in inside) / len(inside)
    rgb = ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im.convert('RGB')).enhance(lift * (0.95 if light > 165 else 1.04))).enhance(1.12)).enhance(vivid)
    col = {p: near(rgb.getpixel(p)) for p in inside}
    # no lone pixels: a colour with no like neighbour takes the commonest one beside it, unless it is a real accent (eye, glint, gem)
    for p in sorted(col):
        x, y = p
        around = [col[q] for a, c in N8 if (q := (x + a, y + c)) in col]
        if len(around) >= 5 and col[p] not in around:
            best = Counter(col[q] for a, c in N4 if (q := (x + a, y + c)) in col).most_common(1)[0][0]
            if abs(lum(col[p]) - lum(best)) < 70:
                col[p] = best
    out = Image.new('RGBA', (32, 32))
    for p, c in col.items():
        out.putpixel(p, c + (255,))
    for x, y in col:
        for a, c in N4:
            q = (x + a, y + c)
            if q not in col and 0 <= q[0] < 32 and 0 <= q[1] < 32:
                out.putpixel(q, DARK + (255,))
    cut = out.crop(out.getbbox())  # centred on what is really left
    out = Image.new('RGBA', (32, 32))
    out.paste(cut, ((32 - cut.width) // 2, (32 - cut.height) // 2))
    return out

def is_pixel(im):
    return im.size == (32, 32) and all(a == 0 or (a == 255 and (r, g, b) in PAL) for r, g, b, a in im.convert('RGBA').getdata())

def source(i, shipped):
    f = BIG / f'sprites__icons__{i}-128.png'
    if f.exists():
        big = Image.open(f).convert('RGBA')
        if sum(ImageStat.Stat(ImageChops.difference(shrink(big, 32, 32), shipped)).mean) / 4 < 6:
            return big
    return shipped

if __name__ == '__main__':
    ids = sys.argv[1:] or sorted(f.stem for f in ICONS.glob('*.png'))
    n = 0
    for i in ids:
        f = ICONS / f'{i}.png'
        if i in KEEP or not f.exists():
            continue
        shipped = Image.open(f).convert('RGBA')
        if is_pixel(shipped):
            continue
        pixels(source(i, shipped), LIFT.get(i, 1.0), VIVID.get(i, 1.08)).save(f)
        n += 1
    print(f'{n} pictures made pixel')
