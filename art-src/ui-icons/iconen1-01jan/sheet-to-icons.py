"""Sheet of large pixel icons -> real 32 px icons (Endesga 32, one dark rim), keeping the sheet's OWN pixel grid when it has one.
Usage: .venv/Scripts/python -I maak-iconen.py <sheet.png> <cols> <rows> <outdir> name1 name2 ... ('-' skips a cell)   [--size=30]   (numpy lives in bladen\\.venv)
Each icon: found by its own shape (alpha or white background), pitch of the drawn pixels measured, one median colour per pixel."""
import os, re, sys
from collections import deque
import numpy as np
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith('--')]
MAX = int(next((a[7:] for a in sys.argv if a.startswith('--size=')), 30))
sheet, cols, rows, out, names = args[0], int(args[1]), int(args[2]), args[3], args[4:]
PAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'shared', 'src', 'palette.ts')
pal = np.array([[int(c[i:i + 2], 16) for i in (0, 2, 4)] for c in list(dict.fromkeys(re.findall(r'#([0-9a-fA-F]{6})', open(PAL, encoding='utf-8').read())))[:32]], float)
DARK = pal[pal.sum(1).argmin()]
os.makedirs(out, exist_ok=True)

im = Image.open(sheet).convert('RGBA')
A = np.asarray(im).astype(float)
H, W = A.shape[:2]
if (A[..., 3] < 40).mean() > 0.1:
    fg = A[..., 3] > 200
else:  # white background: everything light that touches the edge
    rgb = A[..., :3]
    light = (rgb.min(2) > 228) & (rgb.max(2) - rgb.min(2) < 24)
    bg = np.zeros((H, W), bool)
    q = deque([(y, x) for x in range(W) for y in (0, H - 1)] + [(y, x) for y in range(H) for x in (0, W - 1)])
    while q:
        y, x = q.popleft()
        if 0 <= y < H and 0 <= x < W and light[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    fg = ~bg


# RAMPS: a hue the palette has only a few shades of goes to its own row of shades by lightness, else magenta turns tomato red and violet turns slate.
# --ramp=<icon>:<lowest hue>-<highest hue>:<dark hex>,<hex>,...,<light hex>   (only colours with some saturation)
# or <sheet hex>><palette hex> for a shade that must become one fixed palette colour.
RAMPS = {}
for a in sys.argv:
    if a.startswith('--ramp='):
        who, hue, shades = a[7:].split(':')
        lo, hi = map(float, hue.split('-'))
        RAMPS.setdefault(who, []).append((lo, hi, [tuple(np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) for h in (x if '>' in x else x + '>' + x).split('>')) for x in shades.split(',')]))
NOW = ''
NOGRID = set(next((a[9:] for a in sys.argv if a.startswith('--nogrid=')), '').split(','))  # its measured grid drifts: plain shrink instead
GREEN = set(next((a[8:] for a in sys.argv if a.startswith('--green=')), '').split(','))  # only these things are green; elsewhere a green pixel is a wrong match
GREENS = np.array(['%02x%02x%02x' % tuple(int(v) for v in c) in ('63c74d', '3e8948', '265c42', '193c3e') for c in pal])
HOLES = set(next((a[8:] for a in sys.argv if a.startswith('--holes=')), '').split(','))


def snap(c):
    import colorsys
    h, sat, v = colorsys.rgb_to_hsv(*(c / 255))
    for lo, hi, shades in RAMPS.get(NOW, []):
        if lo <= h * 360 <= hi and sat > 0.12:
            lum = lambda q: 0.3 * q[0] + 0.5 * q[1] + 0.2 * q[2]
            return min(shades, key=lambda q: abs(lum(q[0]) - lum(c)))[1]
    rm = (c[0] + pal[:, 0]) / 2
    d = (2 + rm / 256) * (c[0] - pal[:, 0]) ** 2 + 4 * (c[1] - pal[:, 1]) ** 2 + (2 + (255 - rm) / 256) * (c[2] - pal[:, 2]) ** 2
    return pal[(d if NOW in GREEN else np.where(GREENS, 1e9, d)).argmin()]


def comps(m):
    seen, res = np.zeros_like(m), []
    for y, x in zip(*np.nonzero(m)):
        if seen[y, x]:
            continue
        seen[y, x], part, todo = True, [], [(y, x)]
        while todo:
            a, b = todo.pop()
            part.append((a, b))
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < m.shape[0] and 0 <= d < m.shape[1] and m[c, d] and not seen[c, d]:
                    seen[c, d] = True
                    todo.append((c, d))
        res.append(part)
    return res


def pitch(prof, lo, hi):
    """The size and offset of the drawn pixels along one axis (best comb over the edge profile)."""
    best = (0, 0, 0)
    n = len(prof)
    mean = prof.mean() + 1e-9
    p95 = np.minimum(prof, np.percentile(prof, 97))
    for p in np.arange(lo, hi, 0.05):
        for o in np.arange(0, p, 0.5):
            i = np.round(np.arange(o, n, p)).astype(int)
            i = i[i < n]
            s = p95[i].mean() / mean
            if s > best[0]:
                best = (s, p, o)
    return best


# whole objects, each given to the cell its middle lies in (an object may stick out of its cell)
small = fg[::4, ::4]
owner = np.full(small.shape, -1)
for part in comps(small):
    if len(part) < 30:
        continue
    ys, xs = np.array(part).T
    cell = min(rows - 1, int(ys.mean() * 4 * rows / H)) * cols + min(cols - 1, int(xs.mean() * 4 * cols / W))
    owner[ys, xs] = cell
for i, name in enumerate(names):
    if name == '-':
        continue
    NOW = name
    own = np.kron(owner == i, np.ones((4, 4), bool))[:H, :W]
    own = np.pad(own, ((0, H - own.shape[0]), (0, W - own.shape[1])))
    m = fg & own
    if name in HOLES:  # paper seen through a handle, a buckle or a rivet hole is not part of the thing
        for part in comps(m & (A[..., :3].min(2) > 244)):
            if len(part) > 250:
                py_, px_ = np.array(part).T
                m[py_, px_] = False
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgb, m = A[y0:y1, x0:x1, :3], m[y0:y1, x0:x1]
    g = np.where(m[..., None], rgb, 255).sum(2)
    ex, ey = np.abs(np.diff(g, axis=1)).sum(0), np.abs(np.diff(g, axis=0)).sum(1)
    big = max(m.shape)
    sx, px, ox = pitch(ex, big / 36, big / 27.5)
    sy, py, oy = pitch(ey, big / 36, big / 27.5)
    grid = name not in NOGRID and sx > 1.8 and sy > 1.8 and abs(px - py) < 0.5 and big / ((px + py) / 2) <= 32.4
    if grid:
        X = np.arange(ox + 1 - px * np.ceil(ox / px), m.shape[1] + px, px)
        Y = np.arange(oy + 1 - py * np.ceil(oy / py), m.shape[0] + py, py)
    else:
        p = big / MAX
        X, Y = np.arange(0, m.shape[1] + p, p), np.arange(0, m.shape[0] + p, p)
    ic = np.zeros((len(Y) - 1, len(X) - 1, 4))
    for r in range(len(Y) - 1):
        for c in range(len(X) - 1):
            pw, ph = X[c + 1] - X[c], Y[r + 1] - Y[r]
            k = 0.22 if grid else 0.0
            a, b = max(0, int(Y[r] + ph * k)), max(0, int(Y[r + 1] - ph * k))
            e, f = max(0, int(X[c] + pw * k)), max(0, int(X[c + 1] - pw * k))
            mm = m[a:b, e:f]
            if mm.size and mm.sum() >= 0.5 * max(1, (b - a) * (f - e)):
                ic[r, c] = [*snap(np.median(rgb[a:b, e:f][mm], axis=0)), 255]
    on = ic[..., 3] > 0
    parts = comps(on)
    body = max(parts, key=len)
    for part in parts:
        if len(part) < 4 and part is not body:
            for y, x in part:
                ic[y, x] = 0
    on = ic[..., 3] > 0
    yy, xx = np.nonzero(on)
    ic = ic[yy.min():yy.max() + 1, xx.min():xx.max() + 1]
    # a lone pixel inside a flat shade is noise of the sheet, not a drawn detail
    for y in range(1, ic.shape[0] - 1):
        for x in range(1, ic.shape[1] - 1):
            n4 = [tuple(ic[y + a, x + b]) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            n8 = n4 + [tuple(ic[y + a, x + b]) for a, b in ((1, 1), (-1, 1), (1, -1), (-1, -1))]
            if ic[y, x, 3] and tuple(ic[y, x]) not in n8 and len(set(n4)) == 1 and n4[0][3]:
                ic[y, x] = n4[0]
    # one clean dark rim: the silhouette's own edge
    on = np.pad(ic[..., 3] > 0, 1)
    edge = on & ~(on[np.r_[1:on.shape[0], 0]] & on[np.r_[-1, 0:on.shape[0] - 1]] & on[:, np.r_[1:on.shape[1], 0]] & on[:, np.r_[-1, 0:on.shape[1] - 1]])
    ic[edge[1:-1, 1:-1]] = [*DARK, 255]
    h, w = ic.shape[:2]
    if max(h, w) > 32:
        print('TOO BIG', name, w, h)
        ic = ic[:32, :32]
        h, w = ic.shape[:2]
    o = np.zeros((32, 32, 4))
    o[(32 - h) // 2:(32 - h) // 2 + h, (32 - w) // 2:(32 - w) // 2 + w] = ic
    Image.fromarray(o.astype('uint8'), 'RGBA').save(os.path.join(out, name + '.png'))
    print(name, f'{w}x{h}', f'grid {px:.1f}/{py:.1f}' if grid else 'no grid', f'({sx:.1f} {sy:.1f})')
