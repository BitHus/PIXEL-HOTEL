# The smooth shop covers (assets/ui/shop/pack_*.png and hub_*.png, 256 x 320 renders) as pix_*.png: the same pixel filter as every bag
# picture (build.py: own colours, at most 20, dark rim), so a shop shows the bag's kind of pixels (owner 24 Dec). Run again after a cover changes.
#   python art-src/ui-icons/pixel-24dec/shop.py
from PIL import Image
from build import HERE, pixels

SHOP = HERE.parents[2] / 'client/src/assets/ui/shop'
for f in sorted([*SHOP.glob('pack_*.png'), *SHOP.glob('hub_*.png')]):
    im = Image.open(f).convert('RGBA')
    im.putalpha(im.getchannel('A').point(lambda a: a if a > 110 else 0))  # the soft glow and floor shadow are not part of the shape
    im.thumbnail((128, 128), Image.LANCZOS)  # the size build.py is tuned for
    pixels(im).save(SHOP / f'pix_{f.name}')
    print(f'pix_{f.name}')
