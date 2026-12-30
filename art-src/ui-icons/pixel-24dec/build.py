# Every bag / shop picture that comes from a 3D MODEL: the pixel filter over the model (27 Dec, owner chose B; before that Endesga 32, which
# turned the grain of the new models into specks). 32 px, 28 + the rim, hard alpha, the model's own colours (at most 20, the rim included),
# more contrast, 1 px dark rim. Source = the 128 px bake in ../charms-r1. Hand-drawn pictures (Endesga 32) are never touched: HAND.
#   python art-src/ui-icons/pixel-24dec/build.py            every id of model-ids.txt again (after a change here)
#   python art-src/ui-icons/pixel-24dec/build.py id ...     these ids, just baked (e2e/tools/icon-bake.mjs and block-icon-bake.mjs call this)
import sys
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

HERE = Path(__file__).resolve().parent
ICONS = HERE.parents[2] / 'client/src/assets/sprites/icons'
BIG = HERE.parent / 'charms-r1'
LIST = HERE / 'model-ids.txt'
DARK = (0x18, 0x14, 0x25)
COLOURS = 20
# Drawn by hand (stations-25dec, brouwvat-27dec, shop-25dec, the ten Codex pictures of 28 Dec) or kept by the owner (the gem).
HAND = {'keg_rack', 'brewing_barrel', 'stove', 'straw_bale', 'stair_runner', 'gem', 'gems',
        'candle_brim_helm', 'fish_tank', 'geode_pauldrons', 'grit_kerchief', 'landing_net', 'pearl_chandelier', 'rope_sandals', 'starseam_lantern',
        'starstep_boots', 'vigil_cloak'}
LIFT = {'pet_kiwi': 0.78, 'pet_fox': 0.82, 'seaglass_heart': 0.8, 'bakehouse_loaf': 0.62, 'armoury_gargoyle': 0.8}  # id: brighter (1.2) when it sinks into the dark slot, darker when it fades on the cream card
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))

def tone(im, lift, sharp=2.4):
    """A dark model a step lighter, a light one as it is; then contrast, colour and crisper edges."""
    a = im.getchannel('A')
    rgb = im.convert('RGB')
    h = rgb.convert('L').histogram(a.point(lambda v: 255 if v > 200 else 0))
    n, top = sum(h), 255
    while top > 1 and sum(h[top:]) < .04 * n:
        top -= 1
    k = max(1, min(1.25, 200 / top)) * lift
    rgb = rgb.point(lambda v: round(255 * min(1, v / 255 * k) ** (1 / 1.13)))
    mean = Image.new('RGB', im.size, (128, 128, 128))  # contrast round the middle of the THING, not of the empty square
    mean.paste(rgb, mask=a)
    rgb = ImageEnhance.Color(ImageEnhance.Contrast(mean).enhance(1.2)).enhance(1.35)
    rgb = rgb.filter(ImageFilter.UnsharpMask(sharp, 70, 0))
    rgb.putalpha(a)
    return rgb

def pixels(src, lift=1.0, side=28, box=32, colours=COLOURS, sharp=2.4):
    """`box` = the picture's side in pixels, `side` = how much of it the thing fills (the shop's big pictures: shop.py)."""
    src = src.convert('RGBA')
    cut = src.crop(src.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    soft = tone(cut, lift, sharp)
    k = side / max(cut.size)
    w, h = max(1, round(cut.width * k)), max(1, round(cut.height * k))
    s = soft.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA')
    at = lambda alpha: {(x, y) for y in range(h) for x in range(w) if s.getpixel((x, y))[3] >= alpha}
    body = at(120)
    if len(body) < .9 * len(at(60)):  # thin lines (nets, rods, rails): the faint pixels too
        body = at(64)
    if len(at(30)) > 1.3 * len(body):  # a glass body is part of the shape
        body = at(30)
    line = Image.new('RGB', (len(body), 1))
    keys = sorted(body)
    line.putdata([s.getpixel(p)[:3] for p in keys])
    n = colours - 1  # the rim is one of them
    few = line.quantize(n, Image.Quantize.MAXCOVERAGE, kmeans=8, dither=Image.Dither.NONE).convert('RGB')
    col = dict(zip(keys, few.get_flattened_data()))
    ox, oy = (box - w) // 2, (box - h) // 2
    out = Image.new('RGBA', (box, box))
    for (x, y), c in col.items():
        out.putpixel((x + ox, y + oy), c + (255,))
    for x, y in col:
        for a, b in N4:
            q = (x + a, y + b)
            if q not in col and 0 <= q[0] + ox < box and 0 <= q[1] + oy < box:
                out.putpixel((q[0] + ox, q[1] + oy), DARK + (255,))
    b = out.getbbox()  # centred on what is really left
    cut = out.crop(b)
    out = Image.new('RGBA', (box, box))
    out.paste(cut, ((box - cut.width) // 2, (box - cut.height) // 2))
    return out

if __name__ == '__main__':
    known = set(LIST.read_text().split()) if LIST.exists() else set()
    ids = [i for i in (sys.argv[1:] or sorted(known)) if i not in HAND]
    for i in ids:
        pixels(Image.open(BIG / f'sprites__icons__{i}-128.png'), LIFT.get(i, 1.0)).save(ICONS / f'{i}.png')
    LIST.write_text('\n'.join(sorted(known | set(ids))) + '\n', newline='\n')
    print(f'{len(ids)} pictures made pixel')
