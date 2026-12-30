"""The bag pictures of the wall trophies: no new drawing. The board of the approved Mounted fish picture (its panel in the rank's colour, its frame in gold)
with the species' own approved picture on it, both pixel for pixel. Run: python tools/trophy-icons.py"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / 'client/src/assets/sprites/icons'
# Endesga 32: panel per rank.
PANEL = {'common': '#265c42', 'rare': '#124e89', 'ultra_rare': '#68386c', 'legendary': '#a22633'}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)

old = Image.open(ICONS / 'mounted_fish.png').convert('RGBA')
pike = Image.open(ICONS / 'stripe_pike.png').convert('RGBA')
W, H = old.size
seen = [old.getpixel((x, y)) for x in range(W) for y in range(H) if pike.getpixel((x, y))[3] == 0 and old.getpixel((x, y))[3]]
tones = sorted(set(seen), key=lambda c: -seen.count(c))
panel, edge, frame = tones[0], None, None
xs = [x for x in range(W) for y in range(H) if old.getpixel((x, y))[3]]
ys = [y for x in range(W) for y in range(H) if old.getpixel((x, y))[3]]
box = (min(xs), min(ys), max(xs), max(ys))


def board(rank: str) -> Image.Image:
    im = Image.new('RGBA', (W, H))
    x0, y0, x1, y1 = box
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            d = min(x - x0, x1 - x, y - y0, y1 - y)
            corner = (x in (x0, x1)) and (y in (y0, y1))
            if corner:
                continue
            c = '#181425' if d == 0 else ('#fee761' if x - x0 == 1 or y - y0 == 1 else '#feae34') if d <= 2 else PANEL[rank]
            if d == 2:
                c = '#f77622' if x1 - x == 2 or y1 - y == 2 else '#feae34'
            im.putpixel((x, y), rgb(c))
    return im


for f in json.loads((ROOT / 'shared/data/fish.json').read_text(encoding='utf8')):
    if f['kind'] != 'fish':
        continue
    im = board(f['rank'])
    im.alpha_composite(Image.open(ICONS / f"{f['id']}.png").convert('RGBA'))
    im.save(ICONS / f"bigcatch_{f['id']}.png")
print(panel, box)
