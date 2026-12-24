# PocketBarrel TREE CROWNS (24 Dec, model sheet v3-bomen): soft scalloped leaf crowns for phones. Original design. Headless, reproducible:
#   "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe" -b --factory-startup --python art-src/blender/build_trees.py
# Output: client/src/assets/models/leaves.png (one 1024 atlas) and client/src/three/nature/crownShapes.ts (the low meshes).
#
# How: a crown is sculpted as a heap of soft lobes (ellipsoids): clumps with a darker skirt of lobes and a light scalloped cap on top. Seen from
# the crown's own middle every direction hits one lobe: that gives a radius and a painted colour (light cap, dark gaps, darker belly) per
# direction. The picture goes into the atlas as a flat "map from above" (crownUv in foliage.ts is the same formula), so one tile serves every
# level of detail; the low meshes are the same surface, smoothed and decimated by Blender, with the smooth normals of the dense one.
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
    def __init__(self, c, floor=0.0):
        self.c = np.array(c, float); self.lobes = []
    def lobe(self, p, r, up, tone):
        self.lobes.append((*p, r, up, tone))
    def clump(self, p, r, n=5, flat=0.8, tone=0.0, cap=True):
        """A clump at p, half as wide as r: a skirt of n darker lobes, on it a light cap with its own scalloped rim."""
        p = np.array(p, float); out = p - self.c; out[1] = 0
        d = np.linalg.norm(out); out = out / d if d > 1e-3 else np.zeros(3)
        a0 = rng.uniform(0, 6.28); r = r * rng.uniform(.93, 1.12); tone = tone + rng.uniform(-.11, .08)
        self.lobe(p + [0, -0.05 * r, 0], r * 0.8, r * 0.8 * flat, tone + 0.5)
        for i in range(n):
            a = a0 + (i + rng.uniform(-.12, .12)) / n * 6.283; k = rng.uniform(.92, 1.08)
            self.lobe(p + np.array([math.cos(a) * r * .56, -r * .2 * flat, math.sin(a) * r * .56]) , r * .52 * k, r * .56 * flat * k, tone + 0.46 + rng.uniform(-.06, .06))
        if not cap: return
        q = p + out * r * .17 + [0, r * .24 * flat, 0]
        self.lobe(q + [0, r * .1 * flat, 0], r * .74, r * .64 * flat, tone + 0.8)
        a1 = a0 + math.pi / n
        for i in range(n):
            a = a1 + (i + rng.uniform(-.14, .14)) / n * 6.283; k = rng.uniform(.86, 1.12)
            self.lobe(q + np.array([math.cos(a) * r * .5, -r * .08 * flat, math.sin(a) * r * .5]), r * .4 * k, r * .5 * flat * k, tone + 0.76 + rng.uniform(-.05, .05))
    def ring(self, count, R, y, r, turn=0, rz=None, **k):
        for i in range(count):
            a = turn + (i + rng.uniform(-.13, .13)) / count * 6.283; q = rng.uniform(.92, 1.1)
            self.clump([self.c[0] + math.cos(a) * R, y + rng.uniform(-.06, .06), self.c[2] + math.sin(a) * (rz or R)], r * q, **k)
    def cast(self, D):
        """For directions D: how far the outermost lobe reaches, its tone and its normal's height."""
        best = np.full(len(D), 1e-3); tone = np.zeros(len(D)); ny = np.zeros(len(D)); 
        for x, y, z, r, up, t in self.lobes:
            s = np.array([1 / r, 1 / up, 1 / r]); o = (self.c - [x, y, z]) * s; d = D * s
            A = (d * d).sum(1); B = d @ o; C = o @ o - 1; q = B * B - A * C
            hit = np.where(q > 0, (-B + np.sqrt(np.maximum(q, 0))) / A, -1)
            m = hit > best; best[m] = hit[m]; tone[m] = t
            nn = (o + d * hit[:, None]) * s; nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-9
            ny[m] = nn[m, 1]
        return best, tone, ny

def shapes():
    S = {}
    c = Crown([0, 1.95, 0])  # OAK: a broad dome, wider than high
    c.lobe([0, 1.95, 0], 1.0, .58, .3)
    c.ring(8, 1.0, 1.66, .44, .2, n=5, tone=-.05); c.ring(6, .78, 2.12, .47, .6, n=5); c.ring(3, .32, 2.46, .5, .1, n=6, tone=.05)
    S['oak'] = c
    c = Crown([0, 2.2, 0])  # ELM: an upright egg of three storeys
    c.lobe([0, 2.3, 0], .62, .9, .3)
    c.ring(4, .28, 1.42, .38, .5, n=5, tone=-.12); c.ring(6, .56, 1.68, .42, .2, n=5, tone=-.08); c.ring(5, .58, 2.12, .45, .8, n=5, tone=-.02); c.ring(4, .38, 2.66, .43, .3, n=5, tone=.02); c.clump([.02, 3.02, 0], .4, n=5, tone=.05)
    S['elm'] = c
    c = Crown([0, 2.15, 0])  # BIRCH: a slim tall oval of small clumps
    c.lobe([0, 2.3, 0], .5, .8, .32)
    c.ring(4, .2, 1.38, .3, .5, n=4, tone=-.1); c.ring(6, .42, 1.62, .32, .2, n=4, tone=-.06); c.ring(6, .5, 1.95, .34, .7, n=4); c.ring(5, .42, 2.42, .33, .3, n=4, tone=.02); c.ring(3, .2, 2.82, .3, .9, n=4, tone=.04); c.clump([0, 3.05, 0], .26, n=4, tone=.06)
    S['birch'] = c
    c = Crown([.1, 1.72, .04])  # APPLE: low, broad and lopsided over a crooked trunk
    c.lobe([.1, 1.72, .04], .85, .45, .32)
    c.ring(7, .84, 1.5, .4, .1, n=5, tone=-.05); c.ring(5, .55, 1.88, .44, .5, n=5, tone=.02); c.clump([.24, 2.14, .02], .46, n=6, tone=.05)
    c.clump([.86, 1.46, .28], .36, n=5)
    S['apple'] = c
    c = Crown([0, 1.7, 0])  # PARASOL: a flat wide table (plum, the leaning tree)
    c.lobe([0, 1.7, 0], .95, .3, .32)
    c.ring(8, .95, 1.62, .36, .1, n=5, flat=.75, tone=-.04); c.ring(5, .5, 1.86, .42, .5, n=5, flat=.7, tone=.03); c.clump([0, 1.96, 0], .4, n=5, flat=.7, tone=.05)
    S['parasol'] = c
    c = Crown([0, 2.75, 0])  # GIANT: the old hollow tree, many clumps
    c.lobe([0, 2.75, 0], 1.35, .85, .3)
    c.ring(9, 1.42, 2.25, .52, .2, n=5, tone=-.08); c.ring(8, 1.25, 2.8, .54, .5, n=5, tone=-.02); c.ring(6, .82, 3.28, .54, .1, n=5, tone=.02); c.ring(3, .3, 3.6, .5, .4, n=5, tone=.05)
    S['giant'] = c
    c = Crown([0, .22, 0])  # BUSH: a low round heap that sits on the ground
    c.lobe([0, .2, 0], .4, .36, .32)
    c.ring(6, .36, .16, .24, .2, n=5, flat=.9, tone=-.03); c.ring(3, .16, .42, .25, .6, n=5, flat=.85, tone=.04); c.clump([.3, .2, .24], .24, n=5, flat=.9)
    S['bush'] = c
    c = Crown([0, .0, 0])  # CLUMP: one loose clump, middle (0, 0, 0), 1 wide and 1 high each way: bushes, saplings, moss, hedges
    c.lobe([0, -.1, 0], .82, .82, .4)
    for i in range(6): a = i / 6 * 6.283 + .2; c.lobe([math.cos(a) * .55, -.22, math.sin(a) * .55], .47, .55, .34 + .05 * (i % 2))
    for i in range(5): a = i / 5 * 6.283 + .5; c.lobe([math.cos(a) * .47, .22, math.sin(a) * .47], .42, .5, .74 + .05 * (i % 2))
    c.lobe([0, .4, 0], .6, .6, .84)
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

def paint_crown(c):
    N = TILE * SS
    D, th, _ = tile_dirs(N)
    R, tone, ny = (v.reshape(N, N) for v in c.cast(D.reshape(-1, 3)))
    size = np.median(R)
    # Gaps: the surface lies deeper than what is round it. Two widths: a soft one and a crisp line where a lobe lies on the next.
    wide = np.clip((blur(R, 14) - R) / size, 0, .2) / .2
    line = np.clip((blur(R, 4) - R) / size, 0, .06) / .06
    edge = np.clip((R - blur(R, 5)) / size, 0, .05) / .05
    y = c.c[1] + D[..., 1] * R; lo, hi = y.min(), y.max(); lift = (y - lo) / (hi - lo)
    t = tone + .34 * (ny - .4) - .26 * wide - .15 * line + .08 * edge + .2 * (lift - .62) - .3 * np.clip((th - 1.75) / .6, 0, 1)
    return shrink(ramp(t))

def paint_fir():
    """One shelf of the fir from above: 7 rounded boughs that overlap, light on the back, a dark seam between, the shade of the shelf above."""
    N = TILE * SS; v = (np.arange(N) + .5) / N - .5; X, Z = np.meshgrid(v, v)
    r = np.hypot(X, Z) / RIM; a = (np.arctan2(Z, X) / 6.28318) % 1
    t = np.zeros((N, N)) + .1
    for turn, reach, base in ((.5, 1.02, .36), (0, .985, .62)):  # the lower row shows between the upper one
        f = (a * 7 + turn) % 1 - .5; wob = .015 * np.sin((np.floor(a * 7 + turn)) * 2.4)
        end = (reach + wob) - .17 * np.abs(f * 2) ** 3
        on = r < end; back = 1 - np.clip((end - r) / .55, 0, 1)
        tt = base + .3 * back - .28 * np.abs(f * 2) ** 3 - .1 * np.exp(-((f / .07) ** 2)) * back
        tt += .16 * np.exp(-(((end - r - .05) / .035) ** 2)) - .2 * np.exp(-(((end - r) / .02) ** 2))
        if turn == .5: tt -= .12
        t = np.where(on, tt, np.where(turn == .5, t, t - .3 * np.exp(-np.clip(r - end, 0, 1) / .05)))
    t -= .42 * np.clip((.42 - r) / .3, 0, 1)
    t = np.where(r > .99, .08, t)
    return shrink(ramp(t))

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
    return shrink(ramp(t))

def noise1(x, k, seed):
    g = np.random.default_rng(seed).uniform(-1, 1, k + 1); g[-1] = g[0]; x = (x % 1) * k; i = np.floor(x).astype(int); f = x - i; f = f * f * (3 - 2 * f)
    return g[i] * (1 - f) + g[(i + 1) % (k + 1)] * f

def paint_bark(birch):
    """Bark: across = round the trunk, down = from the top to the foot. Brown: soft grooves, a sawn knot. Birch: white with dark dashes, one eye."""
    N = TILE * SS; v = (np.arange(N) + .5) / N; U, V = np.meshgrid(v, v)
    if birch:
        k = .9 + .07 * noise1(U + .06 * V, 9, 3) - .22 * np.clip((V - .82) / .18, 0, 1)
        g = np.random.default_rng(8)
        for i in range(20):
            cu, cv = (i * .381) % 1, .05 + i * .045; w, h = g.uniform(.05, .13), g.uniform(.008, .015)
            du = np.minimum(abs(U - cu), 1 - abs(U - cu)); e = (du / w) ** 2 + ((V - cv + du * .12) / (h * np.maximum(.3, 1 - du / w))) ** 2
            k = np.where(e < 1, .24 + .1 * e, k)
        e = np.hypot((U - .3) / .1, (V - .42) / .055); k = np.where(e < 1, .16 + .14 * (np.sin(e * 9) > .2), np.where(e < 1.35, .5, k))
        return shrink(np.stack([k, k * .985, k * .96], -1))
    U2 = U + .02 * np.sin(V * 9) ; g = noise1(U2, 9, 5) + .45 * noise1(U2 + .3, 19, 6)
    k = .78 + .13 * g - .3 * np.clip(.18 - abs(noise1(U2, 7, 9)), 0, 1) / .18 * .8 - .22 * np.clip((V - .74) / .26, 0, 1) - .3 * np.clip((.16 - V) / .16, 0, 1)
    out = np.stack([k, k * (.9 + .1 * k), k * (.8 + .2 * k)], -1)
    e = np.hypot((U - .3) / .085, (V - .42) / .06)
    rings = 1.12 + .1 * np.sin(e * 15)
    out = np.where((e < 1)[..., None], np.stack([rings * 1.05, rings * .98, rings * .84], -1), np.where((e < 1.4)[..., None], out * .62, out))
    return shrink(np.clip(out, 0.02, 1.2)) / 1.2

# ---------- the low meshes ----------
def low_mesh(c, tris):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1)
    o = bpy.context.object; me = o.data; n = len(me.vertices)
    P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); D = P / np.linalg.norm(P, axis=1)[:, None]
    R, _, _ = c.cast(D)
    E = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    deg = np.bincount(E.ravel(), minlength=n)
    def smooth(a, times):
        for _ in range(times):
            s = np.bincount(E[:, 0], a[E[:, 1]], n) + np.bincount(E[:, 1], a[E[:, 0]], n); a = a * .4 + .6 * s / deg
        return a
    # Round off what a triangle of this size cannot show, then swell back so the outline keeps its lumps.
    # The far ones are plain and round: a lump of two triangles reads as a cut stone, and the painted lobes carry the shape.
    k = 14 if tris > 200 else 26 if tris > 70 else 120
    Rs = smooth(R, k); Rs = Rs + (.5 if tris > 200 else .3 if tris > 70 else 0) * (Rs - smooth(Rs, k * 2))
    # Under the belly the crown closes flat: nobody looks there.
    me.vertices.foreach_set('co', (D * Rs[:, None]).ravel()); me.update()
    F = np.empty(len(me.polygons) * 3, int); me.polygons.foreach_get('vertices', F); F = F.reshape(-1, 3)
    Q = D * smooth(R, 60)[:, None]; fn = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
    nn = np.zeros((n, 3)); [np.add.at(nn, F[:, i], fn) for i in range(3)]; nn /= np.linalg.norm(nn, axis=1)[:, None]
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(me.polygons)
    dg = bpy.context.evaluated_depsgraph_get(); lo = o.evaluated_get(dg).to_mesh(); lo.calc_loop_triangles()
    V = np.array([v.co[:] for v in lo.vertices]); T = np.array([t.vertices[:] for t in lo.loop_triangles])
    d = V / np.linalg.norm(V, axis=1)[:, None]
    near = np.argmax(d @ D.T, axis=1); ell = d / np.array([1, .8, 1]) ; ell /= np.linalg.norm(ell, axis=1)[:, None]
    N = nn[near] * .6 + ell * .4; N /= np.linalg.norm(N, axis=1)[:, None]
    # Lie half way in and out of the round lobes: decimation always cuts corners.
    V = V * 1.025
    # A corner normal never turns away from its own triangle.
    g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); g /= np.linalg.norm(g, axis=1)[:, None] + 1e-9
    for i in range(3):
        bad = (N[T[:, i]] * g).sum(1) < .08
        np.add.at(N, T[bad, i], g[bad] * .5)
    N /= np.linalg.norm(N, axis=1)[:, None]
    return V + c.c, N, T

def png(path, a):
    a = np.clip(a, 0, 1); a = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055); a = (a * 255 + .5).astype(np.uint8)
    h, w, _ = a.shape; raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, -1)], 1).tobytes()
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))

LODS = {'oak': (300, 122, 54, 26), 'elm': (300, 120, 54, 26), 'birch': (300, 126, 50, 24), 'apple': (260, 78, 50, 24), 'parasol': (260, 100, 48, 24), 'giant': (366, 150, 60, 26), 'bush': (150, 84, 48, 24), 'clump': (90, 44, 26, 16)}
S = shapes(); order = list(S) + ['fir', 'leafy', 'bark', 'birchbark']
atlas = np.ones((TILE * GRID, TILE * GRID, 3)); rows = []
for i, name in enumerate(order):
    img = paint_crown(S[name]) if name in S else paint_fir() if name == 'fir' else paint_leafy() if name == 'leafy' else paint_bark(name == 'birchbark')
    y, x = divmod(i, GRID); atlas[y * TILE:(y + 1) * TILE, x * TILE:(x + 1) * TILE] = img
atlas[:4, :4] = 1  # plain white: everything without a picture
png(os.path.join(CLIENT, 'assets', 'models', 'leaves.png'), atlas)
for name, c in S.items():
    for tris in LODS[name]:
        V, N, T = low_mesh(c, tris)
        q = np.concatenate([np.round(V * 4000), np.round(N * 32000)], 1).astype('<i2')
        rows.append(f"  '{name}{LODS[name].index(tris)}': ['{base64.b64encode(q.tobytes()).decode()}', '{base64.b64encode(T.astype(np.uint8).tobytes()).decode()}'],")
        assert len(V) < 256; print(name, tris, len(T), len(V), V.min(0).round(2), V.max(0).round(2))
with open(os.path.join(CLIENT, 'three', 'nature', 'crownShapes.ts'), 'w', newline='\n') as f:
    f.write("// MADE BY art-src/blender/build_trees.py: do not edit by hand. Low crown meshes: base64 of int16 x 6 a corner (place x 4000, normal x 32000) and uint8 corners a triangle.\n")
    f.write('export const TILES = ' + repr(order) + ' as const;\nexport type Tile = (typeof TILES)[number];\n')
    f.write('/** The middle every crown was painted from. */\nexport const CORE = {' + ', '.join(f"{n}: [{', '.join(str(float(v)) for v in c.c)}]" for n, c in S.items()) + '} as const;\nexport type CrownShape = keyof typeof CORE;\n')
    f.write('export const MESHES: Readonly<Record<string, readonly [string, string]>> = {\n' + '\n'.join(rows) + '\n};\n')
