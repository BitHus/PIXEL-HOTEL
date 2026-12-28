# PocketBarrel TREE CROWNS (24 Dec, model sheet v3-bomen): soft scalloped leaf crowns for phones. Original design. Headless, reproducible:
#   "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe" -b --factory-startup --python art-src/blender/build_trees.py
# Output: client/src/assets/models/leaves.png (one atlas of 1024 x 1536) and client/src/three/nature/crownShapes.ts (the low meshes).
#
# How: a crown is sculpted as a heap of soft lobes (ellipsoids): clumps of round balls, each clump one of three greens, on some a pillow of snow (sheet winterbomen, 25 Dec). Seen from
# the crown's own middle every direction hits one lobe: that gives a radius and a painted colour (light cap, dark gaps, darker belly) per
# direction. The picture goes into the atlas as a flat "map from above" (crownUv in foliage.ts is the same formula), so one tile serves every
# level of detail; the low meshes are the same surface on an even net of rings, with the smooth normals of the dense one.
# Coordinates are three.js units: y up, the trunk's foot at (0, 0, 0).
import bpy, math, os, zlib, struct, base64, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
CLIENT = os.path.join(HERE, '..', '..', 'client', 'src')
TILE, SS, GRID = 256, 3, 4
RIM, KNEE = 0.47, math.radians(120)
rng = np.random.default_rng(24)

# ---------- the leaf ramp: dark gap .. leaf .. sunlit cap, as a share of the sunlit colour (the vertex colour is the sunlit one) ----------
def lin(h):
    v = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
RAMP_T = np.array([0, 0.3, 0.62, 1.0])
RAMP = np.array([lin('#1f5c2c'), lin('#2f7d31'), lin('#48a036'), lin('#74c93f')]) / lin('#74c93f')
def ramp(t):
    t = np.clip(t, 0, 1)
    return np.stack([np.interp(t, RAMP_T, RAMP[:, c]) for c in range(3)], -1)

# ---------- lobes ----------
class Crown:
    def __init__(self, c, tone):
        self.c = np.array(c, float); self.lobes = []; self.snow = []; self.lit = lin(tone)
    def lobe(self, p, r, up, tone):
        self.lobes.append((*p, r, up, tone))
    def clump(self, p, r, n=5, flat=.84, tone=0.0, snow=0.0):
        """A clump at p, half as wide as r: a round ball in a ring of n smaller balls, all one green. `snow` = how big a pillow lies on its top."""
        p = np.array(p, float); out = p - self.c; out[1] = 0
        d = np.linalg.norm(out); out = out / d if d > 1e-3 else np.zeros(3)
        a0 = rng.uniform(0, 6.28); r = r * rng.uniform(.95, 1.07)
        self.lobe(p + [0, .06 * r, 0], r * .8, r * .82 * flat, tone + .5)
        for i in range(n):
            a = a0 + (i + rng.uniform(-.1, .1)) / n * 6.283; k = rng.uniform(.9, 1.1)
            self.lobe(p + np.array([math.cos(a) * r * .52, r * rng.uniform(-.16, .06) * flat, math.sin(a) * r * .52]), r * .5 * k, r * .52 * flat * k, tone + .5 + rng.uniform(-.05, .05))
        if snow <= 0: return
        # The pillow: a flat round heap, five soft tongues that hang over the edge of the clump.
        q = p + out * r * .14 + [0, r * .5 * flat, 0]; w = r * snow; a1 = rng.uniform(0, 6.28)
        self.snow.append((*q, w * .74, w * .5, 0))
        for i in range(5):
            a = a1 + (i + rng.uniform(-.16, .16)) / 5 * 6.283; k = rng.uniform(.82, 1.18)
            self.snow.append((q[0] + math.cos(a) * w * .54, q[1] - w * .13 * k, q[2] + math.sin(a) * w * .54, w * .4 * k, w * .4 * k, 0))
    def ring(self, count, R, y, r, turn=0, tones=(0,), snow=(0,), **k):
        for i in range(count):
            a = turn + (i + rng.uniform(-.1, .1)) / count * 6.283
            self.clump([self.c[0] + math.cos(a) * R, y + rng.uniform(-.05, .05), self.c[2] + math.sin(a) * R], r, tone=tones[i % len(tones)], snow=snow[i % len(snow)], **k)
    def cast(self, D, lobes=None):
        """For directions D: how far the outermost lobe reaches, its tone and its normal's height."""
        best = np.full(len(D), 1e-3); tone = np.zeros(len(D)); ny = np.zeros(len(D))
        for x, y, z, r, up, t in self.lobes if lobes is None else lobes:
            s = np.array([1 / r, 1 / up, 1 / r]); o = (self.c - [x, y, z]) * s; d = D * s
            A = (d * d).sum(1); B = d @ o; C = o @ o - 1; q = B * B - A * C
            hit = np.where(q > 0, (-B + np.sqrt(np.maximum(q, 0))) / A, -1)
            m = hit > best; best[m] = hit[m]; tone[m] = t
            nn = (o + d * hit[:, None]) * s; nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-9
            ny[m] = nn[m, 1]
        return best, tone, ny

# Three greens a crown (deep, leaf, light): every clump one of them, so it reads as clumps and not as one ball.
D3, M3, L3 = -.12, .08, .32
def shapes():
    S = {}
    c = Crown([0, 2.1, 0], '#77b94a')  # OAK: a broad dome of three storeys, wider than high
    c.lobe([0, 2.1, 0], 1.0, .72, .2)
    c.ring(6, .82, 1.56, .36, .5, tones=(D3,)); c.ring(7, .98, 1.84, .48, .2, tones=(M3, D3, L3, D3), snow=(0, .74, 0, 0)); c.ring(5, .8, 2.3, .54, .6, tones=(L3, M3, D3), snow=(0, .95, 0, .85)); c.clump([.04, 2.78, .02], .66, n=6, tone=M3, snow=1.12)
    S['oak'] = c
    c = Crown([0, 2.2, 0], '#599f49')  # ELM: an upright egg of three storeys
    c.lobe([0, 2.3, 0], .62, .9, .2)
    c.ring(4, .28, 1.42, .4, .5, tones=(D3,)); c.ring(5, .56, 1.7, .46, .2, tones=(M3, D3, L3), snow=(0, 0, .6)); c.ring(5, .58, 2.18, .48, .8, tones=(D3, L3, M3), snow=(.95, 0)); c.ring(3, .34, 2.66, .46, .3, tones=(M3, L3), snow=(.9, 0, 0)); c.clump([.02, 2.96, 0], .5, tone=M3, snow=1.12)
    S['elm'] = c
    c = Crown([0, 2.1, 0], '#94c249')  # BIRCH: a round crown a little higher than wide, small clumps
    c.lobe([0, 2.15, 0], .6, .72, .24)
    c.ring(5, .36, 1.5, .34, .5, n=4, tones=(D3,)); c.ring(6, .6, 1.78, .39, .2, n=5, tones=(M3, D3, L3), snow=(0, 0, 0, .66)); c.ring(5, .56, 2.2, .43, .7, n=5, tones=(L3, D3, M3), snow=(0, .85, 0, 0, .75)); c.ring(4, .36, 2.52, .38, .3, n=5, tones=(M3, L3), snow=(.75, 0, 0, 0)); c.clump([0, 2.8, 0], .42, n=5, tone=M3, snow=1.05)
    S['birch'] = c
    c = Crown([.1, 1.72, .04], '#83c44b')  # APPLE: low, broad and lopsided over a crooked trunk
    c.lobe([.1, 1.72, .04], .85, .45, .24)
    c.ring(6, .84, 1.52, .44, .1, tones=(M3, D3, L3), snow=(0, 0, .6)); c.ring(4, .52, 1.9, .47, .5, tones=(D3, L3), snow=(.95, 0)); c.clump([.22, 2.12, .02], .52, n=6, tone=M3, snow=1.05)
    c.clump([.88, 1.48, .28], .36, n=5, tone=M3)
    S['apple'] = c
    c = Crown([0, 1.7, 0], '#64a949')  # PARASOL: a flat wide table (plum, the leaning tree)
    c.lobe([0, 1.7, 0], .95, .3, .24)
    c.ring(7, .93, 1.62, .4, .1, flat=.76, tones=(M3, D3, L3), snow=(0, 0, .62)); c.ring(4, .5, 1.86, .45, .5, flat=.72, tones=(D3, L3), snow=(.95, 0)); c.clump([0, 1.98, 0], .46, flat=.72, tone=M3, snow=1.05)
    S['parasol'] = c
    c = Crown([0, 2.75, 0], '#599f49')  # GIANT: the old hollow tree, many clumps
    c.lobe([0, 2.75, 0], 1.35, .85, .2)
    c.ring(8, 1.42, 2.27, .58, .2, tones=(D3, M3, D3, L3), snow=(0, 0, 0, .62)); c.ring(7, 1.22, 2.84, .6, .5, tones=(M3, L3, D3), snow=(0, .95, 0)); c.ring(5, .78, 3.3, .6, .1, tones=(L3, M3, D3), snow=(0, 1.)); c.clump([0, 3.62, 0], .64, n=6, tone=M3, snow=1.12)
    S['giant'] = c
    c = Crown([0, .22, 0], '#64af4a')  # BUSH: a low round heap that sits on the ground
    c.lobe([0, .2, 0], .42, .36, .24)
    c.ring(6, .36, .17, .27, .2, flat=.92, tones=(D3, M3, D3, L3)); c.ring(4, .22, .38, .26, .6, flat=.88, tones=(L3, M3), snow=(1., 0)); c.clump([-.03, .5, 0], .25, tone=M3, snow=1.2)
    S['bush'] = c
    c = Crown([0, .0, 0], '#64af4a')  # CLUMP: one loose clump, middle (0, 0, 0), 1 wide and 1 high each way: bushes, saplings, moss, hedges
    c.lobe([0, -.1, 0], .82, .82, .4)
    for i in range(6): a = i / 6 * 6.283 + .2; c.lobe([math.cos(a) * .55, -.22, math.sin(a) * .55], .47, .55, .4 + .06 * (i % 2))
    for i in range(5): a = i / 5 * 6.283 + .5; c.lobe([math.cos(a) * .47, .22, math.sin(a) * .47], .42, .5, .6 + .07 * (i % 2))
    c.lobe([0, .4, 0], .6, .6, .68)
    for i in range(5): a = i / 5 * 6.283 + .2; c.snow.append((math.cos(a) * .4, .52, math.sin(a) * .4, .34, .32, 0))
    c.snow.append((0, .66, 0, .55, .42, 0))
    S['clump'] = c
    return S

# ---------- the map from above ----------
def tile_dirs(n):
    v = (np.arange(n) + .5) / n - .5
    X, Z = np.meshgrid(v, v); rho = np.hypot(X, Z) / RIM; phi = np.arctan2(Z, X)
    th = np.where(rho < .85, rho / .85 * KNEE, KNEE + (rho - .85) / .15 * (math.pi - KNEE)); th = np.minimum(th, math.pi)
    return np.stack([np.sin(th) * np.cos(phi), np.cos(th), np.sin(th) * np.sin(phi)], -1), th, phi
def blur(a, r):
    p = 3 * r; b = np.pad(a, p, mode='edge')
    f = [np.exp(-2 * (math.pi * np.fft.fftfreq(n) * r) ** 2) for n in b.shape]
    return np.real(np.fft.ifft2(np.fft.fft2(b) * f[0][:, None] * f[1][None]))[p:-p, p:-p]
def shrink(a):
    n = a.shape[0] // SS; return a.reshape(n, SS, n, SS, -1).mean((1, 3))

SNOW_LO, SNOW_HI = lin('#a9bfd9'), lin('#f4f8fd')
def on_snow(green, cover, lit):
    """Snow over a painted green: `cover` 0..1 where it lies, `lit` 0..1 from its shaded rim to its top. A soft shadow falls on the leaves round it."""
    dark = np.clip(blur(cover, 11) * 1.9, 0, 1)[..., None]
    lit = np.clip(lit, 0, 1)[..., None]
    return np.where(cover[..., None] > .5, SNOW_LO + (SNOW_HI - SNOW_LO) * lit * lit * (3 - 2 * lit), green * (1 - .5 * dark))

def paint_crown(c):
    """The crown in summer and (true colours, for a white vertex colour) in winter."""
    N = TILE * SS
    D, th, _ = tile_dirs(N); D = D.reshape(-1, 3)
    R, tone, ny = (v.reshape(N, N) for v in c.cast(D))
    size = np.median(R)
    # Gaps: the surface lies deeper than what is round it. Two widths: a soft one and a crisp line where a ball lies on the next.
    wide = np.clip((blur(R, 16) - R) / size, 0, .2) / .2
    line = np.clip((blur(R, 4) - R) / size, 0, .06) / .06
    y = c.c[1] + D[:, 1].reshape(N, N) * R; lo, hi = y.min(), y.max(); lift = (y - lo) / (hi - lo)
    t = tone + .06 + .36 * (ny - .35) - .3 * wide - .1 * line + .26 * (lift - .5) - .3 * np.clip((th - 1.75) / .6, 0, 1)
    green = ramp(t)
    Q, _, qy = (v.reshape(N, N) for v in c.cast(D, c.snow))
    cover = (blur((Q > R).astype(float), 7) > .5).astype(float)  # soft hems
    cover *= blur(cover, 16) > .27  # no crumbs: only real pillows stay
    rim = np.clip((blur(cover, 5) - .5) * 2, 0, 1)
    return shrink(green), shrink(on_snow(green * c.lit, cover, .12 + .55 * np.clip(qy, 0, 1) + .42 * rim - .35 * np.clip((blur(Q, 6) - Q) / size, 0, .05) / .05))

def paint_fir():
    """One shelf of the fir from above: 7 rounded boughs that overlap, light on the back, the shade of the shelf above. Winter: one thick quilt of
    snow with a scalloped hem; the ends of the boughs stick out green."""
    N = TILE * SS; v = (np.arange(N) + .5) / N - .5; X, Z = np.meshgrid(v, v)
    r = np.hypot(X, Z) / RIM; a = (np.arctan2(Z, X) / 6.28318) % 1
    t = np.zeros((N, N)) + .1
    for turn, reach, base in ((.5, 1.02, .42), (0, .985, .72)):  # the lower row shows between the upper one
        f = (a * 7 + turn) % 1 - .5; wob = .015 * np.sin((np.floor(a * 7 + turn)) * 2.4)
        end = (reach + wob) - .17 * np.abs(f * 2) ** 3
        on = r < end; back = 1 - np.clip((end - r) / .55, 0, 1)
        tt = base + .3 * back - .22 * np.abs(f * 2) ** 3
        tt += .14 * np.exp(-(((end - r - .06) / .04) ** 2)) - .2 * np.exp(-(((end - r) / .02) ** 2))
        if turn == .5: tt -= .12
        t = np.where(on, tt, np.where(turn == .5, t, t - .3 * np.exp(-np.clip(r - end, 0, 1) / .05)))
    t -= .5 * np.clip((.8 - r) / .22, 0, 1)  # the shade of the shelf above
    t = np.where(r > .99, .08, t)
    green = ramp(t)
    k = np.floor(a * 7 + .5); f = (a * 7 + .5) % 1 - .5
    hem = .755 + .02 * np.sin(k * 2.9 + .6) + .07 * (np.sqrt(np.clip(1 - (f * 2) ** 2, 0, 1)) - .75)
    cover = (r < hem).astype(float)
    lit = .2 + .8 * np.clip((hem - r) / .13, 0, 1) ** .7 - .6 * np.clip((.58 - r) / .3, 0, 1) - .12 * np.abs(f * 2) ** 4
    return shrink(green), shrink(on_snow(green * lin('#3b8858'), cover, lit))

def paint_leafy():
    """The berry bush from above: rows of pointed leaves that hang over each other, each with a light midrib."""
    N = TILE * SS; D, th, phi = tile_dirs(N); u = phi / 6.28318 % 1
    t = np.zeros((N, N)) + .05
    rows = [(1.95, 1.15, 11, .0, .3), (1.6, .85, 11, .5, .42), (1.25, .55, 10, .1, .56), (.88, .22, 8, .6, .7), (.5, 0., 6, .2, .82)]
    for tip, root, n, turn, base in rows:
        k = np.floor(u * n + turn); f = (u * n + turn) % 1 - .5
        tipk = tip + .1 * np.sin(k * 5.1); s = (th - root) / (tipk - root)
        w = .62 * np.clip(np.sin(np.clip(s, 0, 1) ** .8 * math.pi * .93 + .25), 0, 1) ** .8 * np.where(s > .55, np.clip((1 - s) / .45, 0, 1) ** .6, 1)
        w = np.where(s < .5, np.maximum(w, .5), w); on = (s < 1) & (th > root * .9) & (np.abs(f) < w)
        shadow = np.clip(1 - np.maximum((th - tipk) / .1, 0), 0, 1) * (np.abs(f) < .5)
        leaf = base + .16 * np.clip(s, 0, 1) - .16 * (f > 0) + .14 * np.exp(-((f / .045) ** 2)) - .3 * np.clip((np.abs(f) - w + .1) / .1, 0, 1) + .06 * np.sin(k * 3.3)
        t = np.where(on, leaf, t - .16 * shadow * (s > .6))
    green = ramp(t)
    k = np.floor(u * 8); f = (u * 8) % 1 - .5; hem = .92 + .09 * np.sin(k * 2.3) - .16 * np.abs(f * 2) ** 2
    cover = (th < hem).astype(float)
    return shrink(green), shrink(on_snow(green * lin('#64af4a'), cover, .15 + .9 * np.clip((hem - th) / .3, 0, 1)))

def noise1(x, k, seed):
    g = np.random.default_rng(seed).uniform(-1, 1, k + 1); g[-1] = g[0]; x = (x % 1) * k; i = np.floor(x).astype(int); f = x - i; f = f * f * (3 - 2 * f)
    return g[i] * (1 - f) + g[(i + 1) % (k + 1)] * f

def paint_bark(birch):
    """Bark: across = round the trunk, down = from the top to the foot. Brown: soft grooves (no knot: the owner, 25 Dec). Birch: white with dark dashes."""
    N = TILE * SS; v = (np.arange(N) + .5) / N; U, V = np.meshgrid(v, v)
    if birch:
        k = .9 + .07 * noise1(U + .06 * V, 9, 3) - .22 * np.clip((V - .82) / .18, 0, 1)
        g = np.random.default_rng(8)
        for i in range(20):
            cu, cv = (i * .381) % 1, .05 + i * .045; w, h = g.uniform(.05, .13), g.uniform(.008, .015)
            du = np.minimum(abs(U - cu), 1 - abs(U - cu)); e = (du / w) ** 2 + ((V - cv + du * .12) / (h * np.maximum(.3, 1 - du / w))) ** 2
            k = np.where(e < 1, .24 + .1 * e, k)
        return shrink(np.stack([k, k * .985, k * .96], -1))
    U2 = U + .02 * np.sin(V * 9) ; g = noise1(U2, 9, 5) + .45 * noise1(U2 + .3, 19, 6)
    k = .78 + .13 * g - .3 * np.clip(.18 - abs(noise1(U2, 7, 9)), 0, 1) / .18 * .8 - .22 * np.clip((V - .74) / .26, 0, 1) - .3 * np.clip((.16 - V) / .16, 0, 1)
    out = np.stack([k, k * (.9 + .1 * k), k * (.8 + .2 * k)], -1)
    return shrink(np.clip(out, 0.02, 1.2)) / 1.2

# ---------- the low meshes ----------
# Rings round the crown (how far each lies from straight up, how many corners): an even net keeps the outline round, where Blender's decimate left points.
RINGS = [
    ((.34, .68, 1.0, 1.3, 1.6, 1.88, 2.14, 2.4), (7, 14, 20, 24, 25, 24, 17, 8)),
    ((.52, 1.0, 1.42, 1.8, 2.14), (7, 12, 16, 16, 8)),
    ((.62, 1.25, 1.88), (5, 10, 8)),
    ((.8, 1.8), (6, 7)),
]
# The apple carries fruit: a lighter crown.
LIGHT = {('apple', 1): ((.6, 1.2, 1.72, 2.12), (6, 12, 12, 6))}
def low_mesh(name, c, lod):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1)
    me = bpy.context.object.data; n = len(me.vertices)
    P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); D = P / np.linalg.norm(P, axis=1)[:, None]
    R, _, _ = c.cast(D)
    E = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    deg = np.bincount(E.ravel(), minlength=n)
    def smooth(a, times):
        for _ in range(times):
            s = np.bincount(E[:, 0], a[E[:, 1]], n) + np.bincount(E[:, 1], a[E[:, 0]], n); a = a * .4 + .6 * s / deg
        return a
    # Round off what a triangle of this size cannot show; the closest one swells back so its outline keeps the lumps.
    Rs = smooth(R, (26, 40, 90, 160)[lod])
    if lod < 2: Rs = Rs + (.35, .3)[lod] * (Rs - smooth(Rs, (40, 80)[lod]))
    F = np.empty(len(me.polygons) * 3, int); me.polygons.foreach_get('vertices', F); F = F.reshape(-1, 3)
    Q = D * smooth(R, 60)[:, None]; fn = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
    nn = np.zeros((n, 3)); [np.add.at(nn, F[:, i], fn) for i in range(3)]; nn /= np.linalg.norm(nn, axis=1)[:, None]
    ths, counts = LIGHT.get((name, lod), RINGS[lod])
    d = [(0, 1, 0)]; first = []; T = []
    for i, (t, k) in enumerate(zip(ths, counts)):
        first.append(len(d)); a = (np.arange(k) + (.5 if i % 2 else 0)) / k * 2 * math.pi + .3 * i
        d += [(math.sin(t) * math.cos(x), math.cos(t), math.sin(t) * math.sin(x)) for x in a]
    d.append((0, -1, 0)); d = np.array(d)
    around = lambda i: [first[i] + j for j in range(counts[i])]
    ang = lambda v: math.atan2(d[v][2], d[v][0]) % (2 * math.pi)
    T += [(0, *e) for e in zip(around(0), around(0)[1:] + around(0)[:1])]
    T += [(len(d) - 1, *e) for e in zip(around(-1 % len(counts)), around(-1 % len(counts))[1:] + around(-1 % len(counts))[:1])]
    for i in range(len(counts) - 1):  # sew two rings together: always the shorter step first
        A, B = (sorted(around(j), key=ang) for j in (i, i + 1)); x = y = 0
        at = lambda L, j: ang(L[j % len(L)]) + 2 * math.pi * (j // len(L))
        while x < len(A) or y < len(B):
            if y >= len(B) or (x < len(A) and at(A, x + 1) < at(B, y + 1)): T.append((A[x % len(A)], A[(x + 1) % len(A)], B[y % len(B)])); x += 1
            else: T.append((A[x % len(A)], B[y % len(B)], B[(y + 1) % len(B)])); y += 1
    T = np.array(T); near = np.argmax(d @ D.T, axis=1)
    V = d * Rs[near][:, None] * (1.02, 1.03, 1.05, 1.08)[lod]  # triangles cut corners: half in, half out
    V[0] *= .94  # a round top, no point
    ell = d / np.array([1, .8, 1]); ell /= np.linalg.norm(ell, axis=1)[:, None]
    N = nn[near] * .6 + ell * .4; N /= np.linalg.norm(N, axis=1)[:, None]
    # All triangles look outward, and a corner normal never turns away from its own triangle.
    g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); inward = (g * V[T].mean(1)).sum(1) < 0
    T[inward] = T[inward][:, [0, 2, 1]]; g[inward] *= -1; g /= np.linalg.norm(g, axis=1)[:, None] + 1e-9
    for i in range(3):
        bad = (N[T[:, i]] * g).sum(1) < .08
        np.add.at(N, T[bad, i], g[bad] * .5)
    N /= np.linalg.norm(N, axis=1)[:, None]
    return V + c.c, N, T

def png(path, a):
    a = np.clip(a, 0, 1); a = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055); a = (a * 255 + .5).astype(np.uint8)
    h, w, _ = a.shape
    # Every row as the difference with the row above (filter 2) or its left neighbour (1), whichever is calmer: a third smaller.
    b = a.astype(np.int16); up = b.copy(); up[1:] -= b[:-1]; left = b.copy(); left[:, 1:] -= b[:, :-1]
    cost = lambda d: np.abs(d.astype(np.int8).astype(int)).reshape(h, -1).sum(1); pick = cost(up) <= cost(left)
    raw = np.concatenate([np.where(pick, 2, 1)[:, None].astype(np.uint8), np.where(pick[:, None, None], up, left).astype(np.uint8).reshape(h, -1)], 1).tobytes()
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))

S = shapes(); order = list(S) + ['fir', 'leafy', 'bark', 'birchbark']
# Rows 0..2 = summer, rows 3..5 = the same tiles under snow (half the picture lower: foliage.ts WINTER). Bark has no winter (plain green there: 'no snow').
atlas = np.ones((TILE * 6, TILE * GRID, 3)); rows = []
for i, name in enumerate(order):
    if name in ('bark', 'birchbark'): img, cold = paint_bark(name == 'birchbark'), np.array([0, .5, 0])
    else: img, cold = paint_crown(S[name]) if name in S else paint_fir() if name == 'fir' else paint_leafy()
    y, x = divmod(i, GRID)
    for k, pic in ((0, img), (3, cold)): atlas[(y + k) * TILE:(y + k + 1) * TILE, x * TILE:(x + 1) * TILE] = pic
atlas[:16, :16] = 1  # plain white: everything without a picture (a whole webp block, so no colour bleeds into the corner)
# The game reads leaves.webp: node art-src/blender/leaves-webp.mjs client/src/assets/models/leaves.png (quality 92, checks the white corner), then remove the PNG.
png(os.path.join(CLIENT, 'assets', 'models', 'leaves.png'), atlas)
for name, c in S.items():
    for lod in range(4):
        V, N, T = low_mesh(name, c, lod)
        q = np.concatenate([np.round(V * 4000), np.round(N * 32000)], 1).astype('<i2')
        rows.append(f"  '{name}{lod}': ['{base64.b64encode(q.tobytes()).decode()}', '{base64.b64encode(T.astype(np.uint8).tobytes()).decode()}'],")
        assert len(V) < 256; print(name, lod, len(T), len(V), V.min(0).round(2), V.max(0).round(2))
with open(os.path.join(CLIENT, 'three', 'nature', 'crownShapes.ts'), 'w', newline='\n') as f:
    f.write("// MADE BY art-src/blender/build_trees.py: do not edit by hand. Low crown meshes: base64 of int16 x 6 a corner (place x 4000, normal x 32000) and uint8 corners a triangle.\n")
    f.write('export const TILES = ' + repr(order) + ' as const;\nexport type Tile = (typeof TILES)[number];\n')
    f.write('/** The middle every crown was painted from. */\nexport const CORE = {' + ', '.join(f"{n}: [{', '.join(str(float(v)) for v in c.c)}]" for n, c in S.items()) + '} as const;\nexport type CrownShape = keyof typeof CORE;\n')
    f.write('export const MESHES: Readonly<Record<string, readonly [string, string]>> = {\n' + '\n'.join(rows) + '\n};\n')
