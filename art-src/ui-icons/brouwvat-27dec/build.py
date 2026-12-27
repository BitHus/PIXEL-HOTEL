"""The brewing tub's bag icon as real pixels, from the sheet brouwvat (its 3/4 view, lid on); same steps as the team's maak-pixels-nl32.py. 27 Dec.
  python art-src/ui-icons/brouwvat-27dec/build.py <brouwvat.png>     writes client/src/assets/sprites/icons/brewing_barrel.png
Endesga 32, hard pixels, 1 px dark rim, 28 px + the rim, no loose pixels."""
import re, sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
cols = re.findall(r"'#([0-9a-fA-F]{6})'", (ROOT / 'shared/src/palette.ts').read_text(encoding='utf8'))[:32]
pal = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in cols]
dark = min(pal, key=sum)
im = Image.open(sys.argv[1]).convert('RGB').crop((1150, 134, 1490, 478))  # without the airlock: at 32 px its glass is only loose pixels
# The drawing's dark oak is a shade too deep beside the other wooden icons.
im = im.point(lambda v: min(255, round(v * 1.28)) if v < 190 else v)
W, H = im.size
px = im.load()
N = ((1, 0), (-1, 0), (0, 1), (0, -1))

def paper(p):  # white paper and the soft grey shadow on it
    return min(p) > 196 and max(p) - min(p) < 14

bg, todo = set(), deque([(x, y) for x in range(W) for y in (0, H - 1)] + [(x, y) for y in range(H) for x in (0, W - 1)])
while todo:
    x, y = todo.popleft()
    if (x, y) in bg or not (0 <= x < W and 0 <= y < H) or not paper(px[x, y]): continue
    bg.add((x, y))
    todo.extend((x + a, y + b) for a, b in N)
cell = im.convert('RGBA')
c = cell.load()
for p in bg: c[p] = (0, 0, 0, 0)
cell.putalpha(cell.getchannel('A').filter(ImageFilter.MinFilter(5)))
cell = cell.crop(cell.getbbox())
k = 30 / max(cell.size)
small = cell.convert('RGBa').resize((round(cell.width * k), round(cell.height * k)), Image.BOX).convert('RGBA')
out = Image.new('RGBA', (32, 32))
out.paste(small, ((32 - small.width) // 2, 31 - small.height))
o = out.load()

def near(p):
    r, g, b = p
    def d(q):
        m = (r + q[0]) / 2
        return (2 + m / 256) * (r - q[0]) ** 2 + 4 * (g - q[1]) ** 2 + (2 + (255 - m) / 256) * (b - q[2]) ** 2
    return min(pal, key=d)

body = {(x, y) for x in range(32) for y in range(32) if o[x, y][3] >= 140}
for p in body: o[p] = near(o[p][:3]) + (255,)
for x in range(32):
    for y in range(32):
        if (x, y) not in body: o[x, y] = (0, 0, 0, 0)
for p in body:
    if any((p[0] + a, p[1] + b) not in body for a, b in N): o[p] = dark + (255,)
out.save(ROOT / 'client/src/assets/sprites/icons/brewing_barrel.png')
print(small.size, len({o[p] for p in body}), 'colours')
