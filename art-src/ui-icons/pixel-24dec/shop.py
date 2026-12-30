# The smooth shop covers (assets/ui/shop/pack_*.png and hub_*.png, 256 x 320 renders) as pix_*.png: the pixel filter of the bag pictures
# (build.py: own colours, dark rim) on a finer grid. 30 Dec, owner: the catalog's big pictures may have more pixels, a bowl of seeds was
# unreadable at 32. So 96 px (shown 1 : 1, css 96) with 40 colours; the small bag icons stay 32 px. Run again after a cover changes.
#   python art-src/ui-icons/pixel-24dec/shop.py
from PIL import Image, ImageDraw
from build import HERE, pixels

SHOP = HERE.parents[2] / 'client/src/assets/ui/shop'
BOX = 96
TAG = [(144, 167), (174, 167), (177, 182), (180, 206), (146, 206), (139, 184)]


def plain_tag(im):
    """First buys: the star on the price tag goes (no emblems on things): the card's own colour over its middle."""
    ImageDraw.Draw(im).polygon(TAG, fill=im.getpixel(TAG[0]))


def crumbs_off(im, least=14):
    """Loose specks of the render's floor go; the leaves and seeds beside the bowl stay."""
    todo = {(x, y) for y in range(BOX) for x in range(BOX) if im.getpixel((x, y))[3]}
    while todo:
        part, edge = set(), [todo.pop()]
        while edge:
            x, y = edge.pop()
            part.add((x, y))
            near = {(x + a, y + b) for a in (-1, 0, 1) for b in (-1, 0, 1)} & todo
            todo -= near
            edge += near
        if len(part) < least:
            for q in part:
                im.putpixel(q, (0, 0, 0, 0))


for f in sorted([*SHOP.glob('pack_*.png'), *SHOP.glob('hub_*.png')]):
    im = Image.open(f).convert('RGBA')
    im.putalpha(im.getchannel('A').point(lambda a: a if a > 190 else 0))  # the soft glow and floor shadow are not part of the shape
    if f.name == 'hub_first_buys.png':
        plain_tag(im)
    im = pixels(im, side=BOX - 4, box=BOX, colours=40, sharp=1.2)
    crumbs_off(im)
    im.quantize(64, dither=Image.Dither.NONE).save(SHOP / f'pix_{f.name}', optimize=True)
    print(f'pix_{f.name}', (SHOP / f'pix_{f.name}').stat().st_size)
