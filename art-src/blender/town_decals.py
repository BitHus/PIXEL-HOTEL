# THE TOWN'S PAINTED DOORS AND WINDOWS (29 Dec): four back doors in a stone arch and four windows with shutters, laid in the two free tiles of the leaf atlas
# (lower right), so a house back costs 6 triangles for a door and 2 for a window, and no draw call. The pictures are the front views of the owner's own
# Meshy gate rack (rek3-28dec poort-samen.glb: base colour, straight from the front); the windows are put together from the same planks and beams.
#   python art-src/blender/town_decals.py <folder with the front views> <atlas in.png> <atlas out.png>   then: node art-src/blender/leaves-webp.mjs <atlas out.png>
import math
import random
import sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
src, a_in, a_out = sys.argv[1:4]
atlas = Image.open(a_in).convert('RGB')
X, Y = 512, 1280
view = lambda n: Image.open(f'{src}/{n}.png').convert('RGB')
KINDS = ['eikendeur', 'groenedeuren', 'blauwedeur', 'rodedeur']
calm = lambda im, s=0.8, b=0.94: ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(s)).enhance(b)  # a shade quieter: they stand at the back
raam = view('raam')
W, H = raam.size


DYES = {'eikendeur': (196, 138, 78), 'groenedeuren': (86, 138, 72), 'blauwedeur': (66, 124, 170), 'rodedeur': (176, 62, 58)}


def shutter(name):
    """One shutter: three painted boards with grain and worn ends, two iron straps with nails."""
    rnd = random.Random(name)
    leaf = Image.new('RGB', (132, 372))
    px = leaf.load()
    grain = [rnd.uniform(-0.07, 0.07) for _ in range(132)]
    for x in range(132):
        board, u = divmod(x, 44)
        tone = (0.94, 1.06, 0.98)[board] * (0.62 if u < 4 else 1.14 if u < 8 else 1) + (grain[x] + grain[x - 1]) / 2
        for y in range(372):
            k = tone * (1.05 - 0.14 * y / 372) + 0.03 * math.sin(y * 0.05 + x * 0.35)
            if y > 340 - rnd.random() * 12:
                k *= 0.9
            px[x, y] = tuple(max(0, min(255, round(c * k))) for c in DYES[name])
    q = ImageDraw.Draw(leaf)
    for y in (52, 290):
        q.rectangle((0, y + 28, 132, y + 34), fill=(44, 34, 36))
        q.rectangle((0, y, 122, y + 28), fill=(66, 66, 78))
        q.rectangle((0, y, 122, y + 7), fill=(106, 108, 122))
        for x in (20, 62, 104):
            q.ellipse((x - 8, y + 6, x + 8, y + 22), fill=(40, 40, 50))
            q.ellipse((x - 6, y + 6, x + 5, y + 17), fill=(138, 142, 156))
    q.rectangle((0, 0, 131, 371), outline=(48, 36, 34), width=6)
    return leaf


for i, k in enumerate(KINDS):
    d = view(k)
    # The door with its arch and jambs.
    door = d.crop((round(W * 0.05), round(H * 0.075), round(W * 0.95), H)).resize((128, 160), Image.LANCZOS)
    atlas.paste(calm(door), (X + i * 128, Y))
    # The window: beams of the barred window round leaded panes, a shutter hooked back on each side.
    big = Image.new('RGB', (512, 384), (70, 58, 52))
    leaf = shutter(k)
    big.paste(leaf, (4, 6))
    big.paste(leaf.transpose(Image.FLIP_LEFT_RIGHT), (376, 6))
    frame = raam.crop((round(W * 0.235), round(H * 0.18), round(W * 0.775), round(H * 0.665))).resize((244, 384), Image.LANCZOS)
    big.paste(frame, (134, 0))
    pane = Image.new('RGB', (142, 262), (38, 48, 74))
    p = ImageDraw.Draw(pane)
    for r in range(7):
        for c in range(4):
            t = ((r * 7 + c * 5) % 4) * 7
            p.rectangle((c * 35 + 2, r * 38 + 2, c * 35 + 32, r * 38 + 35), fill=(52 + t, 72 + t, 104 + t))
            p.polygon([(c * 35 + 4, r * 38 + 22), (c * 35 + 4, r * 38 + 5), (c * 35 + 20, r * 38 + 5)], fill=(84 + t, 112 + t, 142 + t))
    big.paste(pane, (185, 66))
    q = ImageDraw.Draw(big)
    q.rectangle((250, 66, 262, 328), fill=(112, 70, 40))
    q.rectangle((185, 176, 327, 188), fill=(112, 70, 40))
    q.rectangle((185, 66, 327, 76), fill=(30, 26, 34))  # the frame's shade on the glass
    atlas.paste(calm(big.resize((128, 96), Image.LANCZOS)), (X + i * 128, Y + 160))
atlas.save(a_out)
atlas.crop((X, Y, X + 512, Y + 256)).resize((1536, 768), Image.LANCZOS).save(a_out.replace('.png', '-look.png'))
