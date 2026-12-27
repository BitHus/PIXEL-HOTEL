# PocketBarrel THE SMITH'S HEARTH AND ANVIL, close by (27 Dec, model sheet Desktop/Bladen/smidshaard.png). Original design. Headless, reproducible:
#   "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe" -b --factory-startup --python art-src/blender/build_forge.py
# Output: client/src/assets/models/forge.glb: 'forgeStone' (hearth, bellows: lit by the game), 'forgeIron' (the anvil) and 'forgeEmber' (the sooty hollow
# and the coals: drawn in the fire's own light). Vertex colours only.
#
# Shapes, big to small: a plinth of two courses, a slab, a beehive that runs into a square neck, an iron collar (the town's brick chimney goes on from there).
# Every stone is a bevelled block bent over that surface, so the outline is round and each joint is a real groove. Coordinates are the stall's frame, three.js
# units (x along the counter, y up, +z to the player); the town's light copy of the same shape is square/stallModels3d.ts and lies just inside this one.
import bpy, bmesh, json, math, os, random, struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'client', 'src', 'assets', 'models', 'forge.glb')
random.seed(27)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

FX, FZ = 2.38, 0.88           # the middle of the hearth
MOUTH_Z, FLOOR = 1.415, 0.83  # the front of the arch, the hearth's floor (stallMarks.ts FIRE.y)
R_IN, JAMB = 0.262, 0.15      # the opening: a half circle on two short jambs
FIRE = Vector((FX, FLOOR + 0.1, 1.17))
AX, AZ = 2.36, 1.82           # the anvil's middle (stallMarks.ts ANVIL)

def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Vector([c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v])
STONES = [lin(c) for c in ('#7d8189', '#8c9097', '#73777f', '#969a9f', '#84878e')]
PALE, SLAB, MORTAR = [lin(c) for c in ('#b3b0ac', '#aaa7a3', '#bcbbb6')], lin('#b9b6b1'), lin('#a5a39f')
IRON, OAK, OAK_D, LEATHER = lin('#565a63'), lin('#96683f'), lin('#7b5334'), lin('#713236')

parts = {'forgeStone': [], 'forgeIron': [], 'forgeEmber': []}
def put(group, verts, faces, col, smooth=True, sharp=0.9, ao=1.0):
    parts[group].append(dict(v=[Vector(p) for p in verts], f=faces, c=col, s=smooth, sharp=sharp, ao=ao))

# ---------- the surface: half width and depth, and how square, at a height ----------
def knots(tab, y):
    for (a, *p), (b, *q) in zip(tab, tab[1:]):
        if y <= b:
            t = max(0.0, (y - a) / (b - a)); return [u + (w - u) * t for u, w in zip(p, q)]
    return list(tab[-1][1:])
def smooth_knots(tab, y, w=0.05):
    r = [knots(tab, min(max(y + k * w, tab[0][0]), tab[-1][0])) for k in (-1, -.5, 0, .5, 1)]
    return [sum(c) / 5 for c in zip(*r)]
DOME = [(0.80, .448, .462, 2.6), (0.98, .462, .47, 2.4), (1.14, .448, .455, 2.3), (1.28, .405, .41, 2.3), (1.40, .335, .34, 2.6), (1.50, .262, .27, 3.2), (1.60, .226, .232, 5), (1.72, .215, .22, 7)]
PLINTH = [(0.0, .425, .47, 9), (0.70, .392, .44, 9)]
def surface(tab, a, y, out=0.0):
    """The point at angle a (0 = the front, going to +x) and height y, `out` in front of the wall."""
    rx, rz, p = smooth_knots(tab, y) if tab is DOME else knots(tab, y)
    s, c = math.sin(a), math.cos(a)
    k = (abs(s / (rx + out)) ** p + abs(c / (rz + out)) ** p) ** (-1 / p)
    return Vector((FX + s * k, y, FZ + c * k))

def pillow(mapf, cols, rows, thick, col, edge=0.02, group='forgeStone', segs=2, keep_back=False, **kw):
    """A bevelled block in (u, v, w) of 0..1, 0..1, 0..thick, bent by mapf; its back is left out."""
    bm = bmesh.new(); L = mapf.size
    grid = lambda n, l: [l * i / n for i in range(n + 1)]
    us, vs = grid(cols, L[0]), grid(rows, L[1])
    fr = [[bm.verts.new((u, v, thick)) for u in us] for v in vs]
    bk = [[bm.verts.new((u, v, 0)) for u in us] for v in vs]
    for j in range(rows):
        for i in range(cols):
            bm.faces.new((fr[j][i], fr[j][i + 1], fr[j + 1][i + 1], fr[j + 1][i])); bm.faces.new((bk[j][i], bk[j + 1][i], bk[j + 1][i + 1], bk[j][i + 1]))
    for i in range(cols):
        bm.faces.new((bk[0][i], bk[0][i + 1], fr[0][i + 1], fr[0][i])); bm.faces.new((fr[rows][i], fr[rows][i + 1], bk[rows][i + 1], bk[rows][i]))
    for j in range(rows):
        bm.faces.new((bk[j][0], fr[j][0], fr[j + 1][0], bk[j + 1][0])); bm.faces.new((fr[j][cols], bk[j][cols], bk[j + 1][cols], fr[j + 1][cols]))
    bm.normal_update()
    bev = [e for e in bm.edges if len(e.link_faces) == 2 and e.link_faces[0].normal.dot(e.link_faces[1].normal) < 0.5 and (keep_back or max(v.co.z for v in e.verts) > 1e-6)]
    bmesh.ops.bevel(bm, geom=bev, offset=edge, segments=segs, profile=0.6, affect='EDGES')
    if not keep_back: bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.co.z < 1e-5 for v in f.verts)], context='FACES')
    bm.verts.index_update()
    put(group, [mapf(v.co.x, v.co.y, v.co.z) for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], col, **kw)
    bm.free()

def tone(c): return c * random.uniform(0.93, 1.07)

# ---------- walls of stones ----------
def lengths(tab, y, n=720):
    pts = [surface(tab, 2 * math.pi * i / n, y) for i in range(n + 1)]; acc = [0]
    for a, b in zip(pts, pts[1:]): acc.append(acc[-1] + (b - a).length)
    return acc
def angle_at(acc, s):
    s = s % acc[-1]; lo = 0
    while acc[lo + 1] < s: lo += 1
    return 2 * math.pi * (lo + (s - acc[lo]) / (acc[lo + 1] - acc[lo])) / (len(acc) - 1)
def course(tab, y0, y1, n, turn, gap, out, edge=0.034, half=0.0, cols=2, rows=1):
    """One ring of n stones from y0 to y1; `half` = the half width at the front that stays open for the mouth."""
    acc = lengths(tab, (y0 + y1) / 2); total = acc[-1]
    start, span = (half, total - 2 * half) if half else (turn, total)
    w = [random.uniform(0.82, 1.18) for _ in range(n)]; k = span / sum(w); at = start
    for i in range(n):
        a, b = at + gap / 2, at + w[i] * k - gap / 2; at += w[i] * k
        up, dn = random.uniform(-.006, .006), random.uniform(-.006, .006); o = out + random.uniform(-.005, .006)
        def m(u, v, z, a=a, up=up, dn=dn):
            y = y0 + gap / 2 + dn + v * (1 + (up - dn) / (y1 - y0))
            return surface(tab, angle_at(acc, a + u), y, z - 0.03)
        m.size = (b - a, y1 - y0 - gap)
        front = math.cos(angle_at(acc, (a + b) / 2)) > -0.35 # the back is never seen this near
        pillow(m, cols, rows, 0.03 + o, tone(random.choice(STONES)), edge, segs=2 if front else 1)
def bed(tab, ys, n, half, inset):
    """The mortar the stones lie in: the same surface a little further in."""
    v, f = [], []
    for y in ys:
        hw = half(y); a0 = math.asin(min(1, hw / (smooth_knots(tab, y)[0])))
        v += [surface(tab, a0 + (2 * math.pi - 2 * a0) * i / n, y, -inset) for i in range(n + 1)]
    for j in range(len(ys) - 1):
        for i in range(n): f.append((j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i))
    put('forgeStone', v, f, MORTAR)

course(PLINTH, 0.0, 0.36, 7, 0.16, 0.018, 0.016, 0.044, cols=3)
course(PLINTH, 0.36, 0.71, 8, 0.0, 0.018, 0.016, 0.044, cols=3)
bed(PLINTH, [0.0, 0.7], 40, lambda y: 0, 0.012)
R_OUT = 0.405
def open_half(y):
    if y < FLOOR + JAMB: return 0.33
    h = y - FLOOR - JAMB
    return math.sqrt(max(0, 0.33 ** 2 - h * h))
course(DOME, 0.82, 0.995, 8, 0, 0.014, 0.018, half=0.36)
course(DOME, 0.995, 1.17, 7, 0, 0.014, 0.018, half=0.34)
course(DOME, 1.17, 1.335, 7, 0, 0.014, 0.018, half=0.25)
course(DOME, 1.335, 1.475, 6, 0.12, 0.014, 0.017)
course(DOME, 1.475, 1.62, 4, 0.02, 0.014, 0.015, cols=3)
bed(DOME, [0.80, 0.98, 1.08, 1.16, 1.22, 1.26, 1.30, 1.38, 1.46, 1.54, 1.64], 40, open_half, 0.012)

# ---------- plain blocks ----------
def block(c, size, col, edge, group='forgeStone', cols=1, segs=2, rot=None, sag=None, **kw):
    w, h, d = size
    def m(u, v, z):
        p = Vector((u - w / 2, v - h / 2, z - d / 2))
        if sag: p = sag(p)
        if rot: p = rot @ p
        return p + Vector(c)
    m.size = (w, h)
    pillow(m, cols, 1, d, col, edge, group, segs, keep_back=True, **kw)
wave = lambda p: Vector((p.x * (1 + 0.012 * math.sin(p.z * 9 + 1)), p.y + 0.004 * math.sin(p.x * 11), p.z * (1 + 0.012 * math.sin(p.x * 8))))
block((FX, 0.762, FZ + 0.035), (0.95, 0.136, 1.075), SLAB, 0.045, cols=5, segs=3, sag=wave)
block((FX, 1.665, FZ), (0.52, 0.115, 0.53), IRON, 0.022, segs=2)

# ---------- the arch: seven wedges on two jamb stones a side ----------
def wedge(a0, a1, r1, front, col):
    g = 0.010
    def m(u, v, z):
        r = R_IN + v; a = a0 + (a1 - a0) * (u / m.size[0]); mid = (a0 + a1) / 2
        a = mid + (a - mid) * (1 - g / (abs(a1 - a0) * r / 2))
        return Vector((FX - math.cos(a) * r, FLOOR + JAMB + math.sin(a) * r, front - DEEP + z))
    m.size = ((a1 - a0) * (R_IN + r1) / 2, r1 - R_IN)
    pillow(m, 3, 1, DEEP, col, 0.022)
DEEP = 0.24
for i in range(7):
    key = i == 3
    wedge(math.pi * i / 7, math.pi * (i + 1) / 7, R_OUT + (0.03 if key else random.uniform(-.006, .008)), MOUTH_Z + (0.02 if key else random.uniform(-.004, .006)), tone(PALE[i % 2]))
for s in (-1, 1):
    # One stout jamb stone a side: it stands on the slab and carries the first wedge.
    block((FX + s * (R_IN + 0.073), FLOOR + JAMB / 2 - 0.003, MOUTH_Z - DEEP / 2 + 0.004), (0.146, JAMB - 0.004, DEEP), tone(PALE[(s + 1) // 2]), 0.022)

# The mortar the wedges lie in: the same ring a little smaller, from the front back into the dome.
v, f, K = [], [], 18
zf, zb, ri, ro = MOUTH_Z - 0.016, MOUTH_Z - 0.36, R_IN + 0.012, R_OUT - 0.014
for i in range(K + 1):
    a = math.pi * i / K; c, q = -math.cos(a), math.sin(a)
    v += [(FX + c * r_, FLOOR + JAMB + q * r_, z) for r_, z in ((ri, zf - .1), (ri, zf), (ro, zf), (ro, zb))]
for i in range(K):
    for j in range(3): f.append((i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + j + 1, i * 4 + j + 1))
put('forgeStone', v, f, MORTAR, sharp=.6)

# ---------- the hollow and the coals, in the fire's own light ----------
SOOT, WARM = lin('#2a1a18'), lin('#c9501c')
def heat(p, k=1.0):
    d = (Vector(p) - FIRE).length
    t = k * max(0.0, 1 - d / 0.42) ** 1.7
    return SOOT.lerp(WARM, min(0.34, .5 * t))
N = 14
def outline(z, r):
    pts = [(FX - r, FLOOR - 0.012, z)]
    pts += [(FX - math.cos(math.pi * i / N) * r, FLOOR + JAMB + math.sin(math.pi * i / N) * r, z) for i in range(N + 1)]
    return pts + [(FX + r, FLOOR - 0.012, z)]
v, f, zs = [], [], [(MOUTH_Z - DEEP + 0.03, R_IN + 0.004), (1.10, R_IN), (1.0, R_IN - 0.01), (0.90, R_IN - 0.05), (0.84, R_IN - 0.12)]
for z, r in zs: v += outline(z, r)
M_ = N + 3
for j in range(len(zs) - 1):
    for i in range(M_ - 1): f.append((j * M_ + i, j * M_ + i + 1, (j + 1) * M_ + i + 1, (j + 1) * M_ + i))
f.append(tuple((len(zs) - 1) * M_ + i for i in range(M_)))
f = [tuple(reversed(q)) for q in f]
put('forgeEmber', v, f, heat)
put('forgeEmber', [(FX - .27, FLOOR + .004, MOUTH_Z - .02), (FX + .27, FLOOR + .004, MOUTH_Z - .02), (FX + .27, FLOOR + .004, 0.84), (FX - .27, FLOOR + .004, 0.84)], [(0, 1, 2, 3)], lambda p: SOOT.lerp(WARM, .10))
CHAR = [lin(c) for c in ('#37343a', '#423e44', '#2d2a30')]
def coal(x, y, z, r, hot):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    q = Vector((random.random(), random.random(), random.random())).normalized().to_track_quat('X', 'Y')
    j = [random.uniform(.9, 1.08) for _ in bm.verts]
    pts = [Vector((x, y, z)) + (q @ (p.co * j[i])) * r * 1.0 for i, p in enumerate(bm.verts)]
    pts = [Vector((p.x, y + (p.y - y) * 0.8, p.z)) for p in pts]
    base = random.choice(CHAR); red, orange = lin('#cf3a14'), lin('#ff8a34')
    def c(p, n=None):
        up = 0.5 + 0.5 * (n.y if n else 0)
        toward = max(0.0, 1 - (Vector(p) - FIRE).length / 0.30)
        cold = base * (0.55 + 0.75 * up) + WARM * 0.13 * toward * (1 - up * .4)
        glow = red.lerp(orange, up) * (0.8 + 0.3 * up)
        return cold.lerp(glow, hot)
    put('forgeEmber', pts, [[w.index for w in fc.verts] for fc in bm.faces], c, smooth=False)
    bm.free()
for ring, n, r, lift, hot in ((0, 1, .088, .092, 1), (.10, 5, .078, .066, .9), (.185, 9, .066, .036, .1)):
    for i in range(n):
        a = 2 * math.pi * (i + (0.35 if n == 9 else 0)) / n + random.uniform(-.12, .12)
        h = hot if n != 5 else (0.95 if i % 2 else 0.6)
        coal(FX + math.sin(a) * ring * 1.05 + random.uniform(-.006, .006), FLOOR + lift, FIRE.z + math.cos(a) * ring * 0.92, r * random.uniform(.88, 1.12), h)

# ---------- the bellows on the back bench, its nozzle in the hearth's side ----------
B0, B1 = Vector((1.30, 0.99, 0.21)), Vector((2.08, 0.95, 0.55))   # the handle's end, the nozzle's tip
ax = (B1 - B0).normalized(); up = (Vector((0, 1, 0)) - ax * ax.y).normalized(); sd = ax.cross(up).normalized()
place = lambda l, s, h: B0 + ax * l + sd * s + up * h
def pear(t):   # the half width along the boards, 0 = the round end, 1 = the nozzle
    return 0.165 * math.sqrt(max(0, 1 - ((t - .34) / .34) ** 2)) if t < .34 else 0.165 + (0.036 - 0.165) * (3 * ((t - .34) / .66) ** 2 - 2 * ((t - .34) / .66) ** 3)
L0, L1 = 0.13, 0.62
def rim(k, n=11):
    ts = [(1 - math.cos(math.pi * i / n * .5)) * .5 for i in range(n // 2 + 1)] + [.5 + .5 * (i + 1) / (n // 2) for i in range(n // 2)]
    side = [(L0 + (L1 - L0) * t, pear(t) * k) for t in ts]
    return side + [(l, -s) for l, s in reversed(side) if abs(s) > 1e-4]
def slab_of(h0, h1, k, col, e=0.010):
    o, i = rim(k), rim(k * .94); n = len(o)
    v = [place(l, s, h0) for l, s in i] + [place(l, s, h0 + e) for l, s in o] + [place(l, s, h1 - e) for l, s in o] + [place(l, s, h1) for l, s in i]
    n2 = len(i); assert n == n2
    f = [(j * n + a, j * n + (a + 1) % n, (j + 1) * n + (a + 1) % n, (j + 1) * n + a) for j in range(3) for a in range(n)]
    f = [tuple(reversed(q)) for q in f] + [tuple(range(n)), tuple(reversed(range(3 * n, 4 * n)))]
    put('forgeStone', v, f, col, sharp=.6)
fan = lambda h: (lambda l: h * (0.35 + 0.65 * (1 - (l - L0) / (L1 - L0))))
v, rows_ = [], [(-.082, .8), (-.054, 1.02), (-.027, .74), (0.0, 1.03), (.027, .74), (.054, 1.02), (.082, .8)]
for h, k in rows_: v += [place(l, s, h) for l, s in rim(k)]
n = len(rim(1)); f = [((j + 1) * n + a, (j + 1) * n + (a + 1) % n, j * n + (a + 1) % n, j * n + a) for j in range(len(rows_) - 1) for a in range(n)]
put('forgeStone', v, f, LEATHER, sharp=1.2)
slab_of(.078, .118, 1.06, OAK); slab_of(-.118, -.078, 1.06, OAK_D)
def rod(a, b, r0, r1, col, n=10, group='forgeStone', caps=True):
    d = (b - a).normalized(); x = d.orthogonal().normalized(); y = d.cross(x); L = (b - a).length; e = min(r0, r1) * .35
    rings = [(0, r0 - e), (e, r0), (L - e, r1), (L, r1 - e)]
    v = [a + d * t + (x * math.cos(2 * math.pi * i / n) + y * math.sin(2 * math.pi * i / n)) * r for t, r in rings for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)]
    put(group, v, f + [tuple(reversed(range(n))), tuple(range(3 * n, 4 * n))], col)
rod(place(.0, 0, .10), place(.17, 0, .10), .026, .022, OAK)
rod(place(.59, 0, 0), place(.88, 0, 0), .058, .034, IRON)
# The trestle: two splayed pairs of legs and a cross bar, on the bench (its top at 0.62).
for l in (.22, .46):
    foot = place(l, 0, 0)
    for s in (-1, 1):
        t = Vector((foot.x, foot.y - .10, foot.z)) + sd * s * .055; b = Vector((foot.x, 0.62, foot.z)) + sd * s * .125
        rod(b, t, .026, .024, OAK_D, 6)
rod(place(.20, 0, -.13), place(.48, 0, -.13), .028, .028, OAK, 8)

# ---------- the anvil: one forged body with a waist, a hard face, a round horn ----------
C, CL = lin('#666a73'), lin('#8a8e97')
def ring(y, hx, hz, p, dx=0.0, n=24):
    r = []
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n; c, s = math.cos(a), math.sin(a); k = (abs(c) ** p + abs(s) ** p) ** (-1 / p)
        r.append(Vector((AX + dx + c * k * hx, y, AZ + s * k * hz)))
    return r
def loft(rs, col, sharp=.75):
    n = len(rs[0]); f = [((j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n, j * n + i) for j in range(len(rs) - 1) for i in range(n)]
    put('forgeIron', [p for r in rs for p in r], f + [tuple(reversed(range((len(rs) - 1) * n, len(rs) * n)))], col, sharp=sharp)
loft([ring(.418, .305, .172, 8), ring(.43, .318, .184, 8), ring(.462, .318, .184, 8), ring(.474, .305, .172, 8), ring(.478, .272, .150, 7), ring(.508, .262, .144, 6), ring(.528, .205, .128, 4.5), ring(.56, .165, .110, 3.4), ring(.60, .152, .104, 3.2), ring(.64, .175, .112, 3.4, -.01), ring(.68, .245, .128, 4, -.03), ring(.72, .335, .142, 5, -.05), ring(.75, .375, .146, 7, -.06), ring(.77, .39, .147, 8, -.062)], C, 1.3)
loft([ring(.752, .385, .146, 9, -.063), ring(.766, .405, .157, 9, -.063), ring(.842, .405, .157, 9, -.063), ring(.86, .387, .142, 9, -.063)], CL, .55)
v, f, K = [], [], 14
horn = [(.30, .098, .770), (.36, .098, .770), (.44, .087, .780), (.52, .070, .793), (.60, .048, .811), (.665, .024, .829), (.69, .008, .839)]
for x, r, y in horn: v += [Vector((AX + x, y + math.sin(2 * math.pi * i / K) * r * .80, AZ + math.cos(2 * math.pi * i / K) * r * 1.18)) for i in range(K)]
f = [(j * K + i, (j + 1) * K + i, (j + 1) * K + (i + 1) % K, j * K + (i + 1) % K) for j in range(len(horn) - 1) for i in range(K)] + [tuple(reversed(range((len(horn) - 1) * K, len(horn) * K)))]
put('forgeIron', v, f, CL)

# ---------- faces outward, shadow in the joints, out ----------
allv, allf = [], []
for g in ('forgeStone', 'forgeEmber', 'forgeIron'):
    for p in parts[g]:
        o = len(allv); allv += p['v']; allf += [tuple(o + i for i in q) for q in p['f']]
# The stump under the anvil and the ground shade too.
o = len(allv); allv += [Vector(p) for p in ((-2, 0, -2), (6, 0, -2), (6, 0, 6), (-2, 0, 6))]; allf.append((o, o + 1, o + 2, o + 3))
tree = BVHTree.FromPolygons(allv, allf)
DIRS = []
for i in range(56):
    y = (i + .5) / 56; a = i * 2.399963; r = math.sqrt(1 - y * y); DIRS.append(Vector((r * math.cos(a), r * math.sin(a), y)))
def shade_at(p, n):
    q = n.to_track_quat('Z', 'X'); hit = tot = 0
    for d in DIRS:
        w = d.z; tot += w; h = tree.ray_cast(p + n * .004, q @ d, .22)
        if h[0]: hit += w * (1 - h[3] / .22) ** .6
    return 1 - hit / tot
total, meshes = 0, []
for g, ps in parts.items():
    me = bpy.data.meshes.new(g); V, F, S, cols = [], [], [], []
    for p in ps:
        bm = bmesh.new(); bv = [bm.verts.new(c) for c in p['v']]; bm.verts.ensure_lookup_table()
        for q in p['f']: bm.faces.new([bv[i] for i in q])
        bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 4]); bm.normal_update()
        for x in bm.faces: x.smooth = p['s']
        sharp = {e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > p['sharp']}
        bm.verts.index_update(); o = len(V); V += [v.co.copy() for v in bm.verts]
        cache = {}
        for x in bm.faces:
            F.append([o + v.index for v in x.verts]); S.append(p['s'])
            for v in x.verts:
                c = p['c']
                if g == 'forgeEmber': c = c(v.co, x.normal) if c.__code__.co_argcount > 1 else c(v.co)
                else:
                    k = v.index
                    if k not in cache: cache[k] = shade_at(v.co, v.normal)
                    a = cache[k]; c = c * ((0.66 + 0.34 * a) if p['c'] is MORTAR else (0.30 + 0.72 * a))
                    # The fire's light, only on what looks into it: the inside of the arch and the slab before the coals.
                    d = FIRE + Vector((0, .1, 0)) - v.co; near = max(0.0, 1 - d.length / .42)
                    if near > 0 and g == 'forgeStone': c = c.lerp(WARM, min(.55, .9 * near * max(0.0, x.normal.dot(d.normalized()))))
                cols.append((*c, 1))
        for e in sharp: p.setdefault('se', []).append((o + e.verts[0].index, o + e.verts[1].index))
        bm.free()
    me.from_pydata(V, [], F); me.update()
    for i, pl in enumerate(me.polygons): pl.use_smooth = S[i]
    want = {frozenset(e) for p in ps for e in p.get('se', [])}
    for e in me.edges: e.use_edge_sharp = frozenset(e.vertices) in want
    me.calc_loop_triangles(); nor = [Vector(n.vector) for n in me.corner_normals]
    seen, P, N_, C_, I = {}, [], [], [], []
    for t in me.loop_triangles:
        for l in t.loops:
            co = V[me.loops[l].vertex_index]
            key = (tuple(round(x * 4e4) for x in co), tuple(round(x * 127) for x in nor[l]), tuple(round(max(0, min(1, x)) * 65535) for x in cols[l][:3]))
            if key not in seen: seen[key] = len(P); P.append(co); N_.append(key[1]); C_.append(key[2])
            I.append(seen[key])
    meshes.append((g, P, N_, C_, I)); total += len(I) // 3; print('TRIS', g, len(I) // 3, 'corners', len(P))
print('TRIS total', total)

# ---------- a small .glb: places in 16 bits, normals in 8, colours in 16 (KHR_mesh_quantization, which three's loader reads by itself) ----------
bin_, views, acc_, nodes, ms, mats = b'', [], [], [], [], []
def view(data, target, stride=None):
    global bin_
    bin_ += b'\0' * (-len(bin_) % 4)
    views.append(dict(buffer=0, byteOffset=len(bin_), byteLength=len(data), target=target, **({'byteStride': stride} if stride else {}))); bin_ += data
    return len(views) - 1
for g, P, N_, C_, I in meshes:
    lo = [min(p[k] for p in P) for k in range(3)]; size = max(max(p[k] for p in P) - lo[k] for k in range(3))
    q = [[round((p[k] - lo[k]) / size * 65535) for k in range(3)] for p in P]
    a = len(acc_)
    acc_ += [dict(bufferView=view(b''.join(struct.pack('<4H', *p, 0) for p in q), 34962, 8), componentType=5123, normalized=True, count=len(P), type='VEC3', min=[min(p[k] for p in q) for k in range(3)], max=[max(p[k] for p in q) for k in range(3)]),
             dict(bufferView=view(b''.join(struct.pack('<4b', *n, 0) for n in N_), 34962, 4), componentType=5120, normalized=True, count=len(P), type='VEC3'),
             dict(bufferView=view(b''.join(struct.pack('<4H', *c, 0) for c in C_), 34962, 8), componentType=5123, normalized=True, count=len(P), type='VEC3'),
             dict(bufferView=view(struct.pack(f'<{len(I)}H', *I), 34963), componentType=5123, count=len(I), type='SCALAR')]
    ms.append(dict(name=g, primitives=[dict(attributes=dict(POSITION=a, NORMAL=a + 1, COLOR_0=a + 2), indices=a + 3)]))
    nodes.append(dict(name=g, mesh=len(ms) - 1, translation=[float(x) for x in lo], scale=[size] * 3))
bin_ += b'\0' * (-len(bin_) % 4)
js = json.dumps(dict(asset=dict(version='2.0'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=ms, accessors=acc_, bufferViews=views, buffers=[dict(byteLength=len(bin_))]), separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as fh:
    fh.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)
print('SIZE', os.path.getsize(OUT))
