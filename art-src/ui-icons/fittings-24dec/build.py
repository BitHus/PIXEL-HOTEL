# SUPERSEDED 27 Dec by ../pixel-24dec/build.py (own colours, at most 20). Do not run: it would write the old look back.
# The 32 px pictures of the tavern's fittings (24 Dec): the 128 px bake at a size that leaves 2 px round the rim, real pixels by gear-24dec/build.py,
# then hand touches: the till's bell and scales, the dresser's doors and two mug hooks were lost at 32 px. Endesga 32 only.
# First: node e2e/tools/icon-bake.mjs --set=furnall --ids=<IDS with commas> <port>   then: python art-src/ui-icons/fittings-24dec/build.py
import subprocess, sys
from pathlib import Path
from PIL import Image

ICONS = Path(__file__).resolve().parents[3] / 'client/src/assets/sprites/icons'
IDS = 'mug_shelf tankard_rack spice_rack pewter_rack register shelf pantry wine_rack display_case linen_press serving_hatch'.split()
for i in IDS:
    im = Image.open(Path(__file__).resolve().parents[1] / f'charms-r1/review__{i}-128.png').convert('RGBA').resize((29, 29), Image.LANCZOS)
    out = Image.new('RGBA', (32, 32))
    out.paste(im, (1, 1))
    out.save(ICONS / f'{i}.png')
subprocess.run([sys.executable, '-W', 'ignore', str(Path(__file__).resolve().parents[1] / 'gear-24dec/build.py'), *IDS], check=True, stdout=subprocess.DEVNULL)
C = {'g': 'feae34', 'y': 'fee761', 'o': 'b86f50', 'd': '3e2731', 'l': 'e4a672', 's': '5a6988', 'p': '8b9bb4', 'b': '0099db', 'w': 'c0cbdc'}
DARK = (0x18, 0x14, 0x25, 255)
rgb = lambda k: tuple(int(C[k][i:i + 2], 16) for i in (0, 2, 4)) + (255,)

def touch(name, px):
    f = ICONS / f'{name}.png'
    im = Image.open(f).convert('RGBA')
    for (x, y), k in px.items():
        im.putpixel((x, y), rgb(k))
    for x, y in px:
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + a, y + b)
            if 0 <= q[0] < 32 and 0 <= q[1] < 32 and im.getpixel(q)[3] == 0:
                im.putpixel(q, DARK)
    box = im.crop(im.getbbox())  # centred again
    im = Image.new('RGBA', (32, 32))
    im.paste(box, ((32 - box.width) // 2, (32 - box.height) // 2))
    im.save(f)

def rows(x, y, *lines):
    return {(x + i, y + j): k for j, l in enumerate(lines) for i, k in enumerate(l) if k != '.'}

touch('register', {
    **rows(6, 7, '..g..', '.ygg.', '.ygg.', 'ygggo'),
    **rows(12, 4, '....y....', 'gyyygyygg', 'g...g...g', 'g...g...g', 'g...g...g', 'b...g..oo', 'ggg.g.ggg', '....g....', '...ooo...'),
})
line = {(x, round(19.4 + (x - 6) * 0.14)): 'd' for x in range(6, 23)}
door = {(14, y): 'd' for y in range(21, 24)}
touch('pantry', {**line, **door, (9, 18): 'l', (19, 20): 'l', (12, 22): 'l', (16, 22): 'l'})
touch('tankard_rack', {(8, 11): 's', (8, 12): 's', (8, 13): 's', (15, 12): 's', (15, 13): 's', (15, 14): 's'})
