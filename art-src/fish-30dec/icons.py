# The bag pictures of the 42 fish (30 Dec), from the same sheets as their 3D models: Endesga 32 only, hard edges, 1 px dark rim, 32 px.
#   python art-src/fish-30dec/icons.py            all of them; python icons.py - <id> ... = only these
# Head to the left, nose up (a long fish uses the square). Each fish has its own few colours (INK), so scales do not turn into specks; the eye is
# always two by two pixels with the light top-left.
import re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ICONS = ROOT / 'client/src/assets/sprites/icons'
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
PAL = [rgb(h) for h in dict.fromkeys(m.lower() for m in re.findall(r"^\s*'#([0-9a-fA-F]{6})',", (ROOT / 'shared/src/palette.ts').read_text(encoding='utf8'), re.M))]
assert len(PAL) == 32, len(PAL)
NAMED = {n: rgb(h.lower()) for n, h in re.findall(r"(\w+): '#([0-9a-fA-F]{6})'", (ROOT / 'client/src/three/fx/charmGeo.ts').read_text(encoding='utf8'))}
DARK = (0x18, 0x14, 0x25)
# id: from dark to light, each with its share of the fish: one hue the palette has no neighbour for, or marks that must show
RAMP = dict(glass_sturgeon='forest .10 sky .30 cyan .28 silver .20 white .12', moonscale_eel='navy .14 slate .28 steel .30 silver .18 white .10', grotto_blindfish='slate .16 steel .26 silver .33 white .25', dune_goby='walnut .10 oak .16 sand .44 cream .30')
NO_EYE = ('grotto_blindfish', 'big_tipper')   # no eyes, or sunglasses over them
LONG = 34  # degrees for a long fish; a deep one lies flatter
def lab(c):
    c = np.asarray(c, float) / 255
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    l = np.cbrt(c @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]]))
    return l @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])
PL = lab(PAL)
def eye_of(a):
    """The darkest round spot in the head (right third of the sheet picture, upper two thirds)."""
    h, w = a.shape[:2]
    from scipy import ndimage as nd
    L = a[..., :3] @ [.3, .59, .11]
    ok = a[..., 3] > 200
    L = np.where(ok, L, 255)
    s = nd.gaussian_filter(L, 2.6) - .55 * nd.gaussian_filter(L, 9)
    x0, x1 = int(w * .70), int(w * .95)
    s[:, :x0] = 999; s[:, x1:] = 999; s[int(h * .72):] = 999
    s[~nd.binary_erosion(ok, iterations=5)] = 999
    y, x = np.unravel_index(np.argmin(s), s.shape)
    return x, y
EYE = {}
# the blindfish: the spine that shines through and the gill where its eyeless head begins
MARKS = dict(grotto_blindfish=(([(48, 45), (100, 42), (150, 45)], 7, 'slate'), ([(166, 42), (170, 56), (166, 74)], 9, 'rose')))
# the hoops and tap that make the cask a cask; the sole, cuff and laces that make the boot a boot
MARKS.update(cask_carp=(([(92, 52), (88, 100), (94, 172)], 10, 'slate'), ([(141, 42), (139, 184)], 10, 'slate'), ([(188, 42), (189, 184)], 10, 'slate'), ([(226, 50), (232, 100), (228, 172)], 10, 'slate'), ([(108, 122), (108, 146)], 12, 'amber')),
             bootfish=(([(66, 142), (120, 156), (270, 166)], 10, 'walnut'), ([(68, 14), (160, 14)], 10, 'walnut'), ([(142, 36), (166, 46)], 9, 'cream'), ([(160, 62), (184, 72)], 9, 'cream'), ([(180, 84), (206, 94)], 9, 'cream')))
FLAT = dict(cask_carp=5, bootfish=3)   # these read by their upright shape
# id: the colours of this fish by hand (palette names), where the nearest ones read wrong
INK = dict(
    mistveil_roach='orchid silver white rose', glowgill='plum dusk navy butter amber', frostfin_char='steel sky silver white slate',
    clover_tench='forest green lime pine butter', moss_catfish='pine forest green lime walnut oak',
    lodestone_gar='dusk slate steel rust oak clay', northlight_char='navy dusk plum orchid cyan sky silver', stormwhisker='night plum wine orchid butter amber', icebell_minnow='sky cyan silver white navy',
    drizzle_darter='slate steel sky silver white', mudfin='walnut oak tan sand cream', reed_minnow='forest green lime cream',
    pincushion_puffer='sky cyan white silver navy', bootfish='walnut oak rust orange', pearl_angler='wine plum orchid rose cream', bumble_angelfish='night amber butter cream',
    veil_ghostfish='steel cyan silver white', dragonfin='wine red orange cream', knightfin='slate steel silver red', squire_swordfish='navy sky cyan silver white slate',
    cask_carp='walnut clay sand wine red', big_tipper='rust amber butter forest green night', rainbow_wrasse='night red orange butter green cyan sky orchid', nightsky_betta='night navy plum orchid cyan',
    fernback_trout='forest green lime butter cream', pond_loach='walnut oak tan sand cream')
def make(i, colours=7):
    im = Image.open(HERE / 'sheet' / f'{i}.png').convert('RGBA')
    a = np.asarray(im).astype(float)
    w, h = im.size
    ex, ey = EYE.get(i) or eye_of(a)
    deg = FLAT[i] if i in FLAT else LONG if h / w < .5 else 26 if h / w < .62 else 16
    pad = Image.new('RGBA', (w + 160, w + 160)); ox, oy = 80, (w + 160 - h) // 2
    pad.paste(im, (ox, oy))
    mark = Image.new('L', pad.size); mark.paste(255, (round(ox + ex) - 3, round(oy + ey) - 3, round(ox + ex) + 4, round(oy + ey) + 4))
    turn = lambda q: q.transpose(Image.Transpose.FLIP_LEFT_RIGHT).rotate(-deg, Image.BICUBIC)
    p = turn(pad.convert('RGBa')).convert('RGBA'); mark = turn(mark)
    box = p.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox(); p = p.crop(box); mark = mark.crop(box)
    k = 30 / max(p.size); W, H = round(p.width * k), round(p.height * k)
    s = np.asarray(p.convert('RGBa').resize((W, H), Image.BOX).convert('RGBA')).astype(float)
    m = np.asarray(mark.resize((W, H), Image.BOX)).astype(float); eyy, exx = np.unravel_index(m.argmax(), m.shape)
    body = s[..., 3] > (62 if i == 'grotto_blindfish' else 105)   # its feelers are thin
    c = s[..., :3]; mean = c[body].mean(0)
    c = mean + (c - mean) * 1.28; g = c.mean(2, keepdims=True); c = np.clip(g + (c - g) * 1.22 + 10, 0, 255)
    d = ((lab(c)[:, :, None] - PL[None, None]) ** 2 * [1, 1.6, 1.6]).sum(3)
    d[:, :, PAL.index(DARK)] += .02
    ink = []   # the few colours that together lie closest
    for _ in range(colours):
        cost = [np.minimum(d[body][:, ink].min(1) if ink else 9, d[body][:, j]).sum() for j in range(len(PAL))]; ink.append(int(np.argmin(cost)))
    if i in INK: ink = [PAL.index(NAMED[n]) for n in INK[i].split()]
    q = np.array(ink)[d[:, :, ink].argmin(2)]
    if i in RAMP:
        t = RAMP[i].split(); L = lab(s[..., :3])[..., 0]; cut = np.cumsum([float(v) for v in t[1::2]])[:-1]
        q = np.array([PAL.index(NAMED[n]) for n in t[::2]])[np.searchsorted(np.quantile(L[body], cut), L)]
    q[~body] = -1
    for _ in range(2):   # a pixel alone joins its neighbours
        for y in range(H):
            for x in range(W):
                if q[y, x] < 0: continue
                n = [q[b, a_] for a_, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1), (x + 1, y + 1), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1)) if 0 <= a_ < W and 0 <= b < H and q[b, a_] >= 0]
                if n and q[y, x] not in n: q[y, x] = max(set(n), key=n.count)
    for line, wide, name in MARKS.get(i, ()):   # marks that the small size would lose, laid over the sheet picture
        z = Image.new('L', pad.size); ImageDraw.Draw(z).line([(x + ox, y + oy) for x, y in line], fill=255, width=wide)
        z = np.asarray(turn(z).crop(box).resize((W, H), Image.BOX)); q[(z > 118) & body] = PAL.index(NAMED[name])
    out = Image.new('RGBA', (32, 32)); X, Y = (32 - W) // 2, (32 - H) // 2
    for y in range(H):
        for x in range(W):
            if q[y, x] >= 0: out.putpixel((x + X, y + Y), PAL[q[y, x]] + (255,))
    if i not in NO_EYE:
        for dx, dy, col in ((0, 0, (255, 255, 255)), (1, 0, DARK), (0, 1, DARK), (1, 1, DARK)):   # two by two, the light top-left
            x, y = exx + dx - (1 if exx > 1 else 0), eyy + dy - (1 if eyy > 1 else 0)
            if 0 <= x < W and 0 <= y < H and q[y, x] >= 0: out.putpixel((x + X, y + Y), col + (255,))
    src = out.copy()
    for y in range(32):
        for x in range(32):
            if src.getpixel((x, y))[3]: continue
            if any(0 <= a_ < 32 and 0 <= b < 32 and src.getpixel((a_, b))[3] for a_, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))): out.putpixel((x, y), DARK + (255,))
    return out
if __name__ == '__main__':
    ids = sorted(p.stem for p in (HERE / 'sheet').glob('*.png')); S = 5
    if len(sys.argv) > 2: ids = sys.argv[2:]
    old = Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] != '-' else None
    sh = Image.new('RGB', (6 * 350, 7 * 200), (74, 56, 48))
    for n, i in enumerate(ids):
        o = make(i); o.save(ICONS / f'{i}.png'); b = o.resize((160, 160), Image.NEAREST); x, y = n % 6 * 350 + 8, n // 6 * 200 + 8
        big = Image.open(HERE / 'sheet' / f'{i}.png').transpose(Image.Transpose.FLIP_LEFT_RIGHT); big = big.resize((150, round(big.height * 150 / big.width))); sh.paste(big, (x, y + 20), big); sh.paste(b, (x + 165, y), b)
    if old: sh.save(old)
    print(len(ids))
