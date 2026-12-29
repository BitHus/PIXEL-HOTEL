"""The bone wall's pictures, baked from one drawn sheet (sheet.png, 29 Dec): cut every bone out, bring it down to whole pixels (96 a unit) in one small set of
tones, and lay them on a quiet wall that repeats along its length. lime.raw / stone.raw = the plain wall behind, from the game's own painters (384 x 384 RGBA).
The walls themselves are painted in the game (client/src/three/room/boneWalls.ts) from the same parts; the three pictures here are the approved look.
Usage: python art-src/bone-wall/bake.py <folder for A/B/C.png>   ->  also client/src/three/room/boneParts.json"""
import json, math, os, sys
from collections import deque
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]
N = 384; HOLE = (52, 42, 52)
sheet = Image.open(os.path.join(HERE, 'sheet.png')).convert('RGB')

def parts():
    """Every bone on the sheet as an RGBA cut-out, row by row."""
    mark = Image.new('L', (sheet.width + 2, sheet.height + 2), 255); mark.paste(sheet.convert('L').point(lambda v: 255 if v > 236 else 0), (1, 1))
    ImageDraw.floodfill(mark, (0, 0), 128)
    solid = mark.point(lambda v: 0 if v == 128 else 255).crop((1, 1, sheet.width + 1, sheet.height + 1))
    px = solid.load(); seen = set(); boxes = []
    for y in range(0, sheet.height, 6):
        for x in range(0, sheet.width, 6):
            if not px[x, y] or (x, y) in seen: continue
            q = deque([(x, y)]); seen.add((x, y)); pts = []
            while q:
                a, b = q.popleft(); pts.append((a, b))
                for c, d in ((a + 6, b), (a - 6, b), (a, b + 6), (a, b - 6)):
                    if 0 <= c < sheet.width and 0 <= d < sheet.height and px[c, d] and (c, d) not in seen: seen.add((c, d)); q.append((c, d))
            if len(pts) < 100: continue
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]; boxes.append((min(xs) - 8, min(ys) - 8, max(xs) + 9, max(ys) + 9))
    rgba = sheet.convert('RGBA'); rgba.putalpha(solid)
    rows = [[b for b in sorted(boxes) if lo <= (b[1] + b[3]) / 2 < hi] for lo, hi in ((0, 360), (360, 820), (820, 1024))]
    cut = [[rgba.crop(b) for b in r] for r in rows]
    return [[c.crop(c.getbbox()) for c in r] for r in cut]
skulls, long, ends = parts()
print(len(skulls), len(long), len(ends))
assert (len(skulls), len(long), len(ends)) == (5, 5, 8)

def lift(c):  # the room's light is soft: old bone is painted a step lighter, its outline stays
    return tuple(round(255 * (v / 255) ** 0.78) if sum(c) > 300 else v for v in c)
strip = Image.new('RGB', (900, 300), (200, 190, 185))
for i, p in enumerate(skulls[:3] + long[:3]): strip.paste(p.convert('RGB').resize((150, 300), Image.LANCZOS), (i * 150, 0))
TONES = strip.quantize(18, method=Image.Quantize.MEDIANCUT)

def pixel(im, w=None, h=None, dim=1.0):
    """A cut-out as whole pixels, w wide or h high."""
    k = w / im.width if w else h / im.height
    size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
    a = im.getchannel('A').resize(size, Image.BOX).point(lambda v: 255 if v > 120 else 0)
    flat = Image.new('RGB', im.size, (60, 42, 50)); flat.paste(im.convert('RGB'), mask=im.getchannel('A'))
    c = flat.resize(size, Image.LANCZOS).quantize(palette=TONES, dither=Image.Dither.NONE).convert('RGB')
    d = c.load()  # dim < 1: deep in the wall, towards the colour of the dark
    for y in range(size[1]):
        for x in range(size[0]): d[x, y] = tuple(round(v * dim + g * (1 - dim)) for v, g in zip(lift(d[x, y]), HOLE))
    c.putalpha(a); return c

def wall(name): return Image.frombytes('RGBA', (N, N), open(os.path.join(HERE, name + '.raw'), 'rb').read()).convert('RGB')
def lay(o, im, cx, foot):
    """im with its middle on cx, standing `foot` px above the floor line; goes round the edge of the sheet."""
    x, y = round(cx - im.width / 2) % N, N - foot - im.height
    for dx in (0, -N): o.paste(im, (x + dx, y), im)
def dark(o, high): o.paste(HOLE, (0, N - high, N, N))

def catacomb():
    o = wall('lime'); dark(o, 92)
    for foot, off in ((26, 12), (42, 0), (58, 12)):   # deep in the stack
        for i in range(16): lay(o, pixel(ends[(i * 5 + foot) % 8], w=26, dim=0.42), i * 24 + off, foot)
    for i in range(16): lay(o, pixel(ends[(i * 3) % 8], w=25), i * 24, 9)
    for i in range(16): lay(o, pixel(ends[(i * 5 + 1) % 8], w=25), i * 24 + 12, 73)
    order = [0, 3, 2, 1, 4, 2, 3, 0, 1]
    for i in range(9): lay(o, pixel(skulls[order[i]], w=39 if order[i] != 4 else 36), (i + 0.5) * N / 9, 24)
    return o
def upright():
    o = wall('lime'); dark(o, 92)
    for i in range(12): lay(o, pixel(long[(i * 2 + 1) % 5], h=80, dim=0.42), i * 32 + 16, 9)
    for i in range(12):
        im = pixel(long[(i * 3) % 5], h=80)
        lay(o, im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if i % 2 else im, i * 32, 9)
    return o
def niches():
    o = wall('stone')
    for k in range(2):
        cx = 64 + k * 192
        for y in range(6, 98):          # an arch of cut stones round a hollow
            for x in range(-54, 55):
                up = max(0, y - 40)
                far = math.hypot(x, up) if up else abs(x)
                if far > 52: continue
                at = (round(cx + x) % N, N - 1 - y)
                if far <= 42: o.putpixel(at, (74, 62, 74) if x > -24 and up < 26 and far < 36 else HOLE); continue
                turn = math.atan2(up, x) * 52 if up else (y if x > 0 else 163 - y)
                joint = (turn if up else y) % 20.4 < 1.6
                tone = 0.62 if far < 43.5 else 0.72 if joint else 1.1 if far > 50.5 and x < 20 else 1
                o.putpixel(at, tuple(min(255, round(v * tone)) for v in (206, 204, 212)))
        for j, x in enumerate((-29, 0, 29)): lay(o, pixel(ends[(j * 3 + k) % 8], w=29), cx + x, 7)
        lay(o, pixel(skulls[(2, 0)[k]], w=45), cx, 21)
    return o
os.makedirs(OUT, exist_ok=True)
for name, make in (('A', catacomb), ('B', upright), ('C', niches)): make().save(os.path.join(OUT, name + '.png'), optimize=True)

# The parts for the game: one character a pixel, '.' = nothing.
need = {'skull': [pixel(skulls[i], w=39 if i != 4 else 36) for i in range(5)], 'bigSkull': [pixel(skulls[i], w=45) for i in (2, 0)],
        'end': [pixel(e, w=25) for e in ends], 'deepEnd': [pixel(e, w=26) for e in ends], 'bigEnd': [pixel(e, w=29) for e in ends], 'long': [pixel(b, h=80) for b in long]}
CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
tones = []
def text(im):
    out = []
    for y in range(im.height):
        row = ''
        for x in range(im.width):
            r, g, b, a = im.getpixel((x, y))
            if not a: row += '.'; continue
            c = '#%02x%02x%02x' % (r, g, b)
            if c not in tones: tones.append(c)
            row += CH[tones.index(c)]
        out.append(row)
    return out
data = {k: [text(p) for p in v] for k, v in need.items()}
with open(os.path.join(HERE, '../../client/src/three/room/boneParts.json'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(json.dumps({'tones': tones, **data}, separators=(',', ':')) + '\n')
print(len(tones), 'tones')
