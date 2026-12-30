# THE AQUARIUMS (30 Dec, owner: "only the aquarium is no longer on that level", "a few good sizes and shapes, something for everyone"). Five tanks out of one
# drawn sheet (Desktop/Bladen/aquarium-familie.png): the standard tank, a bowl on a stool, a tall column, a porthole for the wall and a long tank on a stand.
# Built here from rounded beams, turned shapes, stones, corals and leaves; the paint is nine drawn swatches (art-src/aquarium/stoffen.png) on ONE picture.
# 30 Dec, evening (owner: the fish are too small and a post hides them): no post and no beam above the foot any more, thick clear glass instead, and every
# tank uses its whole cell, so a fish of twice the size can turn round in it. What stands in the water stays low or in the corners: the fish swim above it.
# Run: blender -b --python-exit-code 1 -P art-src/blender/build_aquariums.py -- client/src/assets/models/aquariums.glb
# Axes of the game: x right, y up, z = the front. Units are cells (a doll is 1.32). For each tank three meshes (client models/aquariums.ts gives each its material):
#   <id>        wood, iron, stone: lit by the room like any furniture
#   in_<id>     sand, stones, corals, plants: with a light of their own. Colour alpha = 1 - 0.3 x how far this point waves in the water
#   glass_<id>  glass, water, light shafts, bubbles: colour with alpha. uv.x says what moves: 0 nothing, 1.x a bubble (x = its moment, uv.y = how high it
#               goes), 2 the water's surface, 3.x a light shaft
import bpy, bmesh, sys, os, math, json, struct, random
import numpy as np
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index('--') + 1]
HERE = os.path.dirname(os.path.abspath(__file__))
R = random.Random(7)
V = Vector
SW = {n: (i % 3, i // 3) for i, n in enumerate(['oak', 'teal', 'iron', 'planks', 'rock', 'brass', 'sand', 'leaf', 'coral'])}
nodes = {}


def lerp(a, b, k): return a + (b - a) * k
def clamp(x, a=0.0, b=1.0): return min(max(x, a), b)


class Part:
    def __init__(self): self.p, self.n, self.uv, self.c, self.t, self.seen = [], [], [], [], [], {}

    def corner(self, p, n, uv, c):
        k = tuple(round(x, 4) for x in (*p, *n, *uv, *c))
        i = self.seen.get(k)
        if i is None:
            i = self.seen[k] = len(self.p)
            self.p.append(p); self.n.append(n); self.uv.append(uv); self.c.append(c)
        return i


def node(name): return nodes.setdefault(name, Part())


def into(name, bm, sw, grain=(1, 0, 0), smooth=True, tone=1.0, edge=1.0, tint=(1, 1, 1), wave=None, span=1.1, box=None, uvw=None, shade=None):
    """A shape into a mesh, painted with swatch `sw`: the grain runs along `grain`; bevels a little lighter (worn), the foot a little darker."""
    out = node(name)
    bm.normal_update()
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    g = V(grain).normalized()
    wide = {}
    for v in bm.verts:       # weighed by area: the flat of a beam stays flat, only its bevel turns
        s = V()
        for f in v.link_faces: s += f.normal * f.calc_area()
        wide[v] = s.normalized() if s.length > 1e-9 else V((0, 1, 0))
    lo = [min(v.co[a] for v in bm.verts) for a in range(3)]; hi = [max(v.co[a] for v in bm.verts) for a in range(3)]
    ou, ov = R.random(), R.random(); tone *= R.uniform(0.94, 1.05)
    col, row = SW[sw]
    for f in bm.faces:
        fn = f.normal
        side = g.cross(fn)
        if side.length < 0.35: side = g.orthogonal()
        side.normalize(); along = g if abs(fn.dot(g)) < 0.9 else fn.orthogonal().normalized()
        flat = max(abs(x) for x in fn) > 0.97
        ids = []
        for l in f.loops:
            p = l.vert.co
            if uvw: u, v = uvw(p, fn, l)
            else:
                cu, cv = p.dot(along), p.dot(side)
                eu = max(sum(abs(along[a]) * (hi[a] - lo[a]) for a in range(3)), 1e-3); ev = max(sum(abs(side[a]) * (hi[a] - lo[a]) for a in range(3)), 1e-3)
                mu = sum(min(along[a] * lo[a], along[a] * hi[a]) for a in range(3)); mv = sum(min(side[a] * lo[a], side[a] * hi[a]) for a in range(3))
                su, sv = max(eu, span), max(ev, span * 0.67)
                u = (cu - mu) / su + ou * (1 - eu / su); v = (cv - mv) / sv + ov * (1 - ev / sv)
            u, v = clamp(u, 0.012, 0.988), clamp(v, 0.015, 0.985)
            k = tone * (1 if flat else edge)
            if shade: k *= shade(p)
            c = [clamp(k * t) for t in tint]
            ids.append(out.corner(tuple(p), tuple(wide[l.vert] if smooth else fn), ((col + u) / 3, (row + v) / 3), (*c, 1 - 0.3 * clamp(wave(p)) if wave else 1.0)))
        for i in range(1, len(ids) - 1): out.t.append((ids[0], ids[i], ids[i + 1]))
    bm.free()


# ---- shapes --------------------------------------------------------------------------------------------------------------------------------
def beam(name, x0, y0, z0, x1, y1, z1, sw='oak', grain=None, r=0.022, jig=0.004, m=None, **k):
    """A sawn beam with worn round edges."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    s = (x1 - x0, y1 - y0, z1 - z0); c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    for v in bm.verts: v.co = V([v.co[a] * s[a] + R.uniform(-jig, jig) for a in range(3)])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(s) * 0.4), segments=1, affect='EDGES', profile=0.5)
    g = grain or [(1, 0, 0), (0, 1, 0), (0, 0, 1)][s.index(max(s))]
    if m: bm.transform(m); g = (m.to_3x3() @ V(g))[:]
    else: bm.transform(Matrix.Translation(c))
    into(name, bm, sw, g, edge=1.32 if sw in ('oak', 'planks') else 1.2, **{'tone': 0.76, **k})


def lathe(name, prof, sw, n=16, axis='y', at=(0, 0, 0), smooth=True, repeat=2, **k):
    """A turned shape: (radius, height) from below; `repeat` = how often the swatch goes round."""
    bm = bmesh.new(); rings = []
    for r, h in prof:
        rings.append([bm.verts.new((math.sin(a * 2 * math.pi / n) * r, h, math.cos(a * 2 * math.pi / n) * r)) for a in range(n)] if r > 1e-4 else [bm.verts.new((0, h, 0))])
    tot = sum(math.dist(a, b) for a, b in zip(prof, prof[1:])); run = 0; lay = {}
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        d = math.dist(prof[i], prof[i + 1])
        for j in range(n):
            q = (j + 1) % n
            vs = [a[j], a[q], b[q], b[j]] if len(a) > 1 and len(b) > 1 else ([a[j], a[q], b[0]] if len(a) > 1 else [a[0], b[q], b[j]])
            f = bm.faces.new(vs)
            t = [run / tot, run / tot, (run + d) / tot, (run + d) / tot] if len(vs) == 4 else ([run / tot] * 2 + [(run + d) / tot] if len(a) > 1 else [run / tot] + [(run + d) / tot] * 2)
            w = [j, j + 1, j + 1, j] if len(vs) == 4 else ([j, j + 1, j + .5] if len(a) > 1 else [j + .5, j + 1, j])
            for l, tt, ww in zip(f.loops, t, w): lay[l] = (abs(((ww / n * repeat) % 2) - 1) if False else ww / n * repeat, tt)
        run += d
    def uvw(p, fn, l):
        u, v = lay[l]; j = l.face.index
        base = math.floor(min(lay[x][0] for x in l.face.loops) + 1e-6)
        return u - base, v
    bm.faces.index_update()
    if axis == 'z': bm.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    bm.transform(Matrix.Translation(at))
    into(name, bm, sw, smooth=smooth, uvw=uvw, **{'tone': 0.8, 'edge': 1.18, **k})


def tube(name, pts, rad, sw, n=6, tip=True, twist=0.0, wave=None, stretch=1.0, strand=False, **k):
    bm = bmesh.new(); rings = []; pts = [V(p) for p in pts]
    up = V((0, 0, 1)); lay = {}
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.cross(up); a = a.normalized() if a.length > 0.1 else d.cross(V((1, 0, 0))).normalized(); b = d.cross(a)
        r = rad[i] if isinstance(rad, (list, tuple)) else rad
        ring = [bm.verts.new(p + (a * math.cos(q) + b * math.sin(q)) * r) for q in [j / n * 2 * math.pi + twist * i for j in range(n)]]
        for j, v in enumerate(ring): lay[v] = (i / (len(pts) - 1) * stretch, abs(j / n * 2 - 1))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(n): bm.faces.new([a[j], b[j], b[(j + 1) % n], a[(j + 1) % n]])
    if tip:
        for ring, s in ((rings[0], -1), (rings[-1], 1)):
            i = 0 if s < 0 else -1; j = 1 if s < 0 else -2
            c = bm.verts.new(pts[i] + (pts[i] - pts[j]).normalized() * (rad[i] if isinstance(rad, (list, tuple)) else rad) * 0.7); lay[c] = (0 if s < 0 else 1, 0.5)
            for q in range(n): bm.faces.new([ring[q], ring[(q + 1) % n], c][::1 if s > 0 else -1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if strand:       # a laid rope: dark grooves that run round it
        dark = {tuple(round(x, 4) for x in v.co): 0.5 if (i + j) % 3 == 0 else 1.0 for i, ring in enumerate(rings) for j, v in enumerate(ring)}
        k['shade'] = lambda p: dark[tuple(round(x, 4) for x in p)]
    into(name, bm, sw, wave=wave, uvw=lambda p, fn, l: lay[l.vert], **k)


def stone(name, x, y, z, r, flat=0.75, det=1, seed=0, sw='rock', tint=(1, 1, 1), smooth=False, tone=1.0):
    q = random.Random(seed * 31 + 5); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=det, radius=1)
    yaw = Matrix.Rotation(q.uniform(0, 6), 3, 'Y')
    for v in bm.verts:
        d = v.co.normalized(); k = 1 + 0.13 * math.sin(d.x * 3.1 + seed) * math.cos(d.z * 2.7 + seed * 2) + q.uniform(-0.05, 0.05)
        v.co = yaw @ V((d.x * 1.12, d.y * flat, d.z * 0.92)) * r * k + V((x, y + r * flat * 0.62, z))
    into(name, bm, sw, smooth=smooth, tone=tone, tint=tint, span=0.5)


def pebble(name, x, y, z, r, i):
    tints = [(1, 1, 1), (0.8, 0.86, 1), (1, 0.97, 0.9), (0.72, 0.74, 0.8)]
    stone(name, x, y - r * 0.25, z, r, 0.7, 1 if r > 0.05 else 0, i, tint=tints[i % 4], smooth=True, tone=1.0)


def leaf(name, x, y, z, h, w, yaw, lean=0.3, curl=0.0, n=5, tone=1.0, tint=(1, 1, 1), reach=1.0):
    """One broad water leaf: a folded blade that bends over; it waves more towards its tip."""
    bm = bmesh.new(); rows = []; d = V((math.sin(yaw), 0, math.cos(yaw))); s = V((math.cos(yaw), 0, -math.sin(yaw))); lay = {}
    for i in range(n + 1):
        t = i / n
        b = V((x, y, z)) + V((0, h * (t - 0.12 * t * t * lean), 0)) + d * (h * lean * t * t) + s * (math.sin(t * 5.2 + yaw) * curl * t)
        ww = w * 1.3 * (math.sin(math.pi * clamp(0.16 + 0.8 * t)) ** 0.8) if i < n else 0
        row = [bm.verts.new(b - s * ww / 2), bm.verts.new(b - d * ww * 0.22 + V((0, 0, 0))), bm.verts.new(b + s * ww / 2)] if i < n else [bm.verts.new(b)]
        for v, q in zip(row, (0.1, 0.5, 0.9) if len(row) > 1 else (0.5,)): lay[v] = (0.05 + t * 0.9, q)
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        if len(b) == 3:
            bm.faces.new([a[0], a[1], b[1], b[0]]); bm.faces.new([a[1], a[2], b[2], b[1]])
        else: bm.faces.new([a[0], a[1], b[0]]); bm.faces.new([a[1], a[2], b[0]])
    into(name, bm, 'leaf', tone=tone, tint=tint, uvw=lambda p, fn, l: lay[l.vert], wave=lambda p: clamp((p.y - y) / h) ** 1.4 * reach, shade=lambda p: lerp(0.62, 1.08, clamp((p.y - y) / h)))


def bush(name, x, y, z, h, count, w=0.09, seed=0, lean=0.45, **k):
    q = random.Random(seed + 77)
    for i in range(count):
        a = i / count * 2 * math.pi + q.uniform(-0.3, 0.3)
        leaf(name, x + math.sin(a) * 0.02, y - 0.01, z + math.cos(a) * 0.02, h * q.uniform(0.62, 1.05), w * q.uniform(0.85, 1.1), a, lean * q.uniform(0.6, 1.2), 0.02, 4, q.uniform(0.85, 1.05), (1, 1, q.uniform(0.7, 1.4)), **k)


def coral(name, x, y, z, h, seed=0, tint=(1, 1, 1)):
    q = random.Random(seed + 3)
    def branch(p, d, l, r, left):
        e = p + d * l
        tube(name, [p, e], [r, r * 0.86], 'coral', 5, tip=True, tint=tint, tone=0.97)
        if left:
            a = q.uniform(0, 6)
            for s in ((-1, 1) if left > 1 else (-1, 1)):
                n = (d + V((math.cos(a) * 0.75 * s, 0.35, math.sin(a) * 0.45 * s))).normalized()
                branch(e - d * r * 0.6, n, l * q.uniform(0.7, 0.9), r * 0.82, left - 1)
    branch(V((x, y - 0.01, z)), V((0, 1, 0)), h * 0.40, h * 0.095, 2)


def sand(name, hx, hz, y0, y1, round_=False, nx=8, nz=4, bump=0.018):
    """The bed: a soft top and sides down behind the glass."""
    bm = bmesh.new()
    def top(x, z): return y1 + bump * (math.sin(x * 9 + 1) + math.cos(z * 11 + x * 5)) * 0.7 + 0.35 * bump * abs(z) / hz
    if round_:
        n = 14; c = bm.verts.new((0, top(0, 0) + bump, 0)); prev = None; rings = []
        for k in (0.55, 1.0): rings.append([bm.verts.new((math.sin(a / n * 2 * math.pi) * hx * k, top(math.sin(a / n * 2 * math.pi) * hx * k, 0), math.cos(a / n * 2 * math.pi) * hx * k)) for a in range(n)])
        low = [bm.verts.new((v.co.x * round_, y0, v.co.z * round_)) for v in rings[1]]
        for j in range(n):
            q = (j + 1) % n
            bm.faces.new([c, rings[0][j], rings[0][q]]); bm.faces.new([rings[0][j], rings[1][j], rings[1][q], rings[0][q]]); bm.faces.new([rings[1][j], low[j], low[q], rings[1][q]])
    else:
        g = [[bm.verts.new((lerp(-hx, hx, i / nx), top(lerp(-hx, hx, i / nx), lerp(-hz, hz, j / nz)), lerp(-hz, hz, j / nz))) for j in range(nz + 1)] for i in range(nx + 1)]
        for i in range(nx):
            for j in range(nz): bm.faces.new([g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]])
        edge = [g[i][nz] for i in range(nx + 1)] + [g[nx][j] for j in range(nz - 1, -1, -1)] + [g[i][0] for i in range(nx - 1, -1, -1)] + [g[0][j] for j in range(1, nz)]
        low = [bm.verts.new((v.co.x, y0, v.co.z)) for v in edge]
        for j in range(len(edge)): q = (j + 1) % len(edge); bm.faces.new([edge[j], low[j], low[q], edge[q]])
    into(name, bm, 'sand', tone=0.62, span=max(1.1, hx * 2))


def rivet(name, p, n, r=0.02, sw='iron'):
    bm = bmesh.new(); n = V(n); a = n.orthogonal().normalized(); b = n.cross(a); p = V(p)
    ring = lambda k, h: [bm.verts.new(p + (a * math.cos(q * math.pi / 3) + b * math.sin(q * math.pi / 3)) * r * k + n * r * h) for q in range(6)]
    low, mid = ring(1, 0), ring(0.72, 0.42); bm.faces.new(mid)
    for j in range(6): bm.faces.new([low[j], low[(j + 1) % 6], mid[(j + 1) % 6], mid[j]])
    into(name, bm, sw, tone=1.0 if sw == 'brass' else 1.0, tint=(1, 1, 1) if sw == 'brass' else (1, 1, 1), span=0.4)


# ---- glass and water ------------------------------------------------------------------------------------------------------------------------
WATER, DEEP, PANE, LINE, SHINE = (0.03, 0.46, 0.60, 0.32), (0.0, 0.22, 0.38, 0.46), (0.80, 0.95, 1.0, 0.07), (0.72, 0.95, 1.0, 0.70), (1.0, 1.0, 1.0, 0.42)
SURF = (0.06, 0.55, 0.68, 0.40)


def face(g, pts, cols, uv=(0, 0), uvs=None):
    pts = [V(p) for p in pts]; n = (pts[1] - pts[0]).cross(pts[2] - pts[0]); n = n.normalized() if n.length > 1e-9 else V((0, 1, 0))
    ids = [g.corner(tuple(p), tuple(n), uvs[i] if uvs else uv, c) for i, (p, c) in enumerate(zip(pts, cols if isinstance(cols, list) else [cols] * len(pts)))]
    for i in range(1, len(ids) - 1): g.t.append((ids[0], ids[i], ids[i + 1]))


def surface(g, ring, y, line=None):
    """The water's skin from above: a bright line along the glass, clear in the middle (the fish must show through)."""
    n = len(ring); c = (sum(p[0] for p in ring) / n, sum(p[1] for p in ring) / n)
    dmin = min(math.hypot(p[0] - c[0], p[1] - c[1]) for p in ring)
    def shrink(p, d): L = math.hypot(p[0] - c[0], p[1] - c[1]); k = 1 - d / dmin; return (c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k)
    a = ring; b = [shrink(p, 0.018) for p in ring]; e = [shrink(p, dmin * 0.4) for p in ring]
    P = lambda p, dy=0: (p[0], y + dy, p[1])
    for j in range(n):
        q = (j + 1) % n
        face(g, [P(a[j]), P(a[q]), P(b[q]), P(b[j])], line or LINE)
        soft = (0.25, 0.75, 0.85, 0.5)
        face(g, [P(b[j]), P(b[q]), P(e[q]), P(e[j])], [soft, soft, SURF, SURF], (2, 0))
        face(g, [P(e[j]), P(e[q]), P(c)], SURF, (2, 0))


def bubbles(g, spots, y0, y1):
    for i, (x, z, r) in enumerate(spots):
        for k in range(2 if i % 2 == 0 else 1):
            bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1 if r > 0.017 else 0, radius=r * (1 - 0.3 * k)); bm.normal_update()
            off = V((x + 0.012 * k, y0 + 0.02, z)); ph = (0.13 + i * 0.29 + k * 0.45) % 1 * 0.9
            for f in bm.faces: face(g, [v.co + off for v in f.verts], [(1, 1, 1, clamp(0.45 + 0.5 * v.co.normalized().y, 0.2, 0.9)) for v in f.verts], (1 + ph, y1 - y0 - 0.02))
            bm.free()


def shafts(g, xs, z, y0, y1, w=0.09):
    for i, x in enumerate(xs):
        top, low = (0.8, 1.0, 1.0, 0.14), (0.95, 1.0, 1.0, 0.0)
        for s in (1, -1):
            p = [(x - w / 2, y1, z), (x + w / 2, y1, z), (x + w * 0.9 + 0.05, y0, z + 0.02), (x - w * 0.4 + 0.05, y0, z + 0.02)]
            c = [top, top, low, low]
            face(g, p[::s], c[::s], (3 + (i * 0.37) % 0.9, 0))


def boxglass(name, hx, hz, y0, yw, y1, shaft, bub, streak=True):
    g = node('glass_' + name); c = [(-hx, hz), (hx, hz), (hx, -hz), (-hx, -hz)]
    for j in range(4):
        a, b = c[j], c[(j + 1) % 4]; P = lambda p, y: (p[0], y, p[1])
        face(g, [P(a, y0), P(b, y0), P(b, yw), P(a, yw)], [DEEP, DEEP, WATER, WATER]); face(g, [P(a, yw), P(b, yw), P(b, y1), P(a, y1)], PANE)
        n = V((b[1] - a[1], 0, a[0] - b[0])).normalized() * -0.004; n = V((-(b[1] - a[1]), 0, (b[0] - a[0]))).normalized() * 0.004
        if V((n.x, 0, n.z)).dot(V((a[0] + b[0], 0, a[1] + b[1]))) < 0: n = -n
        H = y1 - y0; L = math.dist(a, b); d = V(((b[0] - a[0]) / L, 0, (b[1] - a[1]) / L)); o = V((a[0], 0, a[1])) + n
        if streak:
            for s0, w, al in ((0.10, 0.055, 0.28), (0.20, 0.022, 0.22)):
                q = [(s0, 0.42), (s0 + w, 0.42), (s0 + w + 0.24 * H / 0.5, 0.93), (s0 + 0.24 * H / 0.5, 0.93)]
                face(g, [o + d * s + V((0, y0 + H * t, 0)) for s, t in q], [(1, 1, 1, 0.04), (1, 1, 1, 0.04), (1, 1, 1, al), (1, 1, 1, al)])
    # Thick glass: a light line up every corner and round the top, seen from inside and out.
    e = 0.02; edge = (0.88, 0.98, 1.0, 0.5); brass = (0.78, 0.55, 0.25, 0.96)     # a thin warm band round the top, no higher than the glass edge was
    for j in range(4):
        a, b = c[j], c[(j + 1) % 4]; L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); P = lambda t, y: (a[0] + d[0] * t, y, a[1] + d[1] * t)
        for q in ([P(0, y0), P(e, y0), P(e, y1 - e), P(0, y1 - e)], [P(L - e, y0), P(L, y0), P(L, y1 - e), P(L - e, y1 - e)]): face(g, q, edge)
        face(g, [P(0, y1 - e), P(L, y1 - e), P(L, y1), P(0, y1)], brass)
        i = (a[0] - math.copysign(e, a[0]), a[1] - math.copysign(e, a[1])); k = (b[0] - math.copysign(e, b[0]), b[1] - math.copysign(e, b[1]))
        face(g, [(a[0], y1, a[1]), (b[0], y1, b[1]), (k[0], y1, k[1]), (i[0], y1, i[1])], (0.92, 0.70, 0.36, 0.96))
    m = 3 if hx > 0.6 else 1
    ring = [(-hx, hz)] + [(lerp(-hx, hx, (i + 1) / (m + 1)), hz) for i in range(m)] + [(hx, hz), (hx, 0), (hx, -hz)] + [(lerp(hx, -hx, (i + 1) / (m + 1)), -hz) for i in range(m)] + [(-hx, -hz), (-hx, 0)]
    surface(g, ring, yw); shafts(g, shaft, -hz * 0.45, y0 + 0.05, yw - 0.005); bubbles(g, bub, y0 + 0.05, yw - 0.01)


def roundglass(name, prof, yw, shaft, bub, y0, n=18, rim=None, line=None):
    """Turned glass: (radius, height); the water stands to yw."""
    g = node('glass_' + name); pts = []
    for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
        pts.append((r0, h0))
        if h0 < yw < h1: pts.append((lerp(r0, r1, (yw - h0) / (h1 - h0)), yw));
    pts.append(prof[-1]); lo = prof[0][1]
    def P(r, h, j): a = j / n * 2 * math.pi; return (math.sin(a) * r, h, math.cos(a) * r)
    for (r0, h0), (r1, h1) in zip(pts, pts[1:]):
        wet = h1 <= yw + 1e-6
        def C(h): k = clamp((h - lo) / (yw - lo)); return tuple(lerp(DEEP[i], WATER[i], k) for i in range(4)) if wet else PANE
        for j in range(n): face(g, [P(r0, h0, j), P(r0, h0, j + 1), P(r1, h1, j + 1), P(r1, h1, j)], [C(h0), C(h0), C(h1), C(h1)])
    # The shine: two curved streaks left of the front, and one at the back so every side has one.
    for mid in (-2.2, 6.6, -9.6 + n):
        for wj, al in ((1.1, 0.34),):
            hs = [h for _, h in pts if h > lo + (yw - lo) * 0.38]
            for (r0, h0), (r1, h1) in zip(pts, pts[1:]):
                if h0 < lo + (yw - lo) * 0.36 or h1 > pts[-1][1] - 0.02: continue
                k0, k1 = [clamp(math.sin(math.pi * clamp((h - lo - (yw - lo) * 0.3) / ((yw - lo) * 0.85)))) for h in (h0, h1)]
                e = 1.012
                face(g, [P(r0 * e, h0, mid - wj * k0 / 2), P(r0 * e, h0, mid + wj * k0 / 2), P(r1 * e, h1, mid + wj * k1 / 2), P(r1 * e, h1, mid - wj * k1 / 2)], (1, 1, 1, al))
    if rim:
        R0, h, t = rim; m = 5
        for j in range(n):
            for i in range(m):
                def Q(jj, ii): a = ii / m * 2 * math.pi; return P(R0 + math.cos(a) * t, h + math.sin(a) * t, jj)
                c0 = (0.86, 0.98, 1, 0.5 if i in (0, 1) else 0.3)
                face(g, [Q(j, i), Q(j + 1, i), Q(j + 1, i + 1), Q(j, i + 1)], c0)
    rw = next(r for r, h in pts if abs(h - yw) < 1e-6) - 0.004
    surface(g, [(math.sin(j / n * 2 * math.pi) * rw, math.cos(j / n * 2 * math.pi) * rw) for j in range(n)], yw, line=line)
    if shaft: shafts(g, shaft, -0.05, y0 + 0.03, yw - 0.005, 0.07)
    bubbles(g, bub, y0 + 0.03, yw - 0.01)


def corner_irons(name, hx, hz, t, y0, y1, out=0.014, grow=0.0):
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (hx - t / 2), sz * (hz - t / 2); s = t / 2 + out
            beam(name, x - s, y0, z - s, x + s, y1, z + s, 'iron', (1, 0, 0), 0.024, 0.003, tone=0.95)
            m = (y0 + y1) / 2
            rivet(name, (x, m, z + sz * s), (0, 0, sz), 0.026); rivet(name, (x + sx * s, m, z), (sx, 0, 0), 0.026)


# ---- 1. THE FISH TANK -----------------------------------------------------------------------------------------------------------------------
T = 'fish_tank'; HX, HZ = 0.468, 0.455
for sx in (-1, 1):
    for sz in (-1, 1): beam(T, sx * 0.34 - 0.1, 0, sz * 0.335 - 0.085, sx * 0.34 + 0.1, 0.07, sz * 0.335 + 0.085, tone=0.6)
for sz in (-1, 1): beam(T, -HX, 0.05, sz * HZ - (0.1 if sz > 0 else 0), HX, 0.175, sz * HZ + (0 if sz > 0 else 0.1))
for sx in (-1, 1): beam(T, sx * HX - (0.1 if sx > 0 else 0), 0.052, -HZ + 0.05, sx * HX + (0 if sx > 0 else 0.1), 0.172, HZ - 0.05)
corner_irons(T, HX, HZ, 0.1, 0.052, 0.188)
I = 'in_' + T; gx, gz = HX - 0.036, HZ - 0.036
sand(I, gx - 0.006, gz - 0.006, 0.13, 0.205)
for i, (x, z, r) in enumerate([(0.05, 0.25, 0.06), (0.14, 0.28, 0.04), (-0.06, 0.29, 0.035), (0.30, 0.3, 0.035), (-0.30, 0.3, 0.04), (-0.2, 0.33, 0.022), (0.02, -0.27, 0.05)]): pebble(I, x, 0.21, z, r, i)
stone(I, 0.17, 0.19, -0.25, 0.115, 0.85, 1, 3); stone(I, 0.03, 0.19, -0.3, 0.08, 0.8, 1, 5)
bush(I, -0.31, 0.2, -0.28, 0.40, 6, 0.09, 1, 0.25); bush(I, 0.34, 0.2, -0.32, 0.28, 4, 0.07, 2, 0.25)
leaf(I, -0.2, 0.2, -0.35, 0.32, 0.08, 0.4, 0.08, 0.05, 6); leaf(I, -0.37, 0.2, -0.17, 0.34, 0.07, 1.4, 0.06, -0.04, 6)
coral(I, 0.34, 0.2, 0.2, 0.17, 1)
boxglass(T, gx, gz, 0.17, 0.735, 0.80, [-0.2, 0.02, 0.22], [(0.18, -0.2, 0.018), (-0.08, 0.28, 0.014), (0.35, 0.05, 0.016), (-0.34, 0.14, 0.013)])

# ---- 2. THE BOWL ON ITS STOOL ----------------------------------------------------------------------------------------------------------------
B = 'fish_bowl'; ST = 0.315       # the top of its stool
lathe(B, [(0, ST - 0.107), (0.27, ST - 0.107), (0.305, ST - 0.08), (0.305, ST - 0.032), (0.28, ST - 0.002), (0, ST)], 'planks', 20, repeat=2)
for i in range(3):
    a = i / 3 * 2 * math.pi + math.pi / 3
    d = V((math.sin(a), 0, math.cos(a)))
    tube(B, [d * 0.265 + V((0, 0.012, 0)), d * 0.215 + V((0, ST - 0.09, 0))], [0.06, 0.066], 'oak', 8, tip=False, tone=0.78, stretch=0.5)
    tube(B, [d * 0.258 + V((0, 0.05, 0)), d * 0.25 + V((0, 0.095, 0))], [0.073, 0.072], 'iron', 8, tip=True, tone=0.95, stretch=0.3)
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=8, radius=0.06); bm.transform(Matrix.Translation(d * 0.266 + V((0, 0.001, 0))) @ Matrix.Rotation(math.pi / 2, 4, 'X')); into(B, bm, 'oak', tone=0.5)
I = 'in_' + B; c = 0.645; rb = 0.36
prof = [(math.cos(a) * rb, c + math.sin(a) * rb * 0.93) for a in [math.radians(q) for q in (-72, -55, -36, -18, 0, 18, 36, 50)]]
prof[0] = (0.15, ST + 0.001)
bm = None
def bowl_r(y): return max(0.0, rb * math.sqrt(max(0, 1 - ((y - c) / (rb * 0.93)) ** 2)))
SB = 0.425; sand(I, bowl_r(SB) - 0.012, bowl_r(SB) - 0.012, ST + 0.008, SB, round_=0.6, bump=0.012)
for i, (x, z, r) in enumerate([(0.0, 0.17, 0.045), (0.1, 0.14, 0.032), (-0.1, 0.16, 0.026), (0.02, -0.16, 0.05)]): pebble(I, x, SB + 0.005, z, r, i + 1)
bush(I, -0.14, SB, -0.1, 0.24, 5, 0.065, 4, 0.2, reach=0.6); coral(I, 0.17, SB, -0.05, 0.13, 2)
roundglass(B, prof, 0.85, None, [(0.06, 0.1, 0.014), (-0.1, 0.12, 0.011), (0.13, -0.1, 0.012)], SB + 0.01, 18, rim=(0.236, 0.910, 0.024), line=(0.25, 0.75, 0.85, 0.5))  # a soft water line: a bright one read as a second rim

# ---- 3. THE TALL COLUMN ----------------------------------------------------------------------------------------------------------------------
C = 'column_tank'
lathe(C, [(0, 0), (0.430, 0), (0.445, 0.02), (0.445, 0.10), (0.425, 0.125), (0.295, 0.126)], 'rock', 20, repeat=3, tint=(0.62, 0.62, 0.68))
lathe(C, [(0.395, 0.12), (0.425, 0.135), (0.425, 0.205), (0.405, 0.225), (0.295, 0.226)], 'planks', 20, repeat=3)
lathe(C, [(0.355, 0.222), (0.385, 0.232), (0.385, 0.275), (0.370, 0.29), (0.295, 0.291)], 'iron', 20, repeat=3)
lathe(C, [(0.295, 1.545), (0.380, 1.545), (0.400, 1.56), (0.400, 1.65), (0.385, 1.665), (0.295, 1.666)], 'iron', 20, repeat=3)
lathe(C, [(0.365, 1.66), (0.370, 1.735), (0.345, 1.765), (0, 1.775)], 'planks', 20, repeat=2)
for i in range(8): a = (i + 0.5) / 8 * 2 * math.pi; rivet(C, (math.sin(a) * 0.398, 1.605, math.cos(a) * 0.398), (math.sin(a), 0, math.cos(a)), 0.026)
I = 'in_' + C; rc = 0.345
sand(I, rc - 0.008, rc - 0.008, 0.285, 0.36, round_=1.0, bump=0.014)
stone(I, 0.09, 0.345, -0.13, 0.12, 0.8, 1, 2); stone(I, 0.12, 0.47, -0.14, 0.085, 0.75, 1, 4); stone(I, 0.1, 0.56, -0.13, 0.055, 0.75, 1, 6)
for i, (x, z, r) in enumerate([(0.07, 0.2, 0.05), (-0.05, 0.24, 0.035), (0.18, 0.15, 0.034), (-0.17, 0.16, 0.03)]): pebble(I, x, 0.365, z, r, i)
for i, (x, z, h, w, a) in enumerate([(-0.21, -0.17, 1.02, 0.085, 0.5), (-0.08, -0.27, 1.10, 0.085, 2.4), (-0.27, -0.05, 0.55, 0.075, 1.5), (0.27, -0.06, 0.62, 0.075, 4.2), (0.17, -0.23, 0.88, 0.08, 3.6), (-0.21, 0.14, 0.28, 0.065, 0.2)]):
    leaf(I, x, 0.35, z, h, w, a, 0.02, 0.03 * (1 if i % 2 else -1), 9 if h > 0.6 else 6, 0.95 + 0.03 * i, (1, 1, 1 + 0.12 * (i % 3)), reach=0.6)
coral(I, 0.2, 0.36, 0.08, 0.17, 3)
roundglass(C, [(rc, 0.28), (rc, 0.7), (rc, 1.1), (rc, 1.55)], 1.47, [-0.08, 0.08], [(-0.03, 0.2, 0.02), (0.2, 0.12, 0.016), (-0.2, -0.08, 0.015), (0.02, -0.2, 0.013), (0.24, -0.08, 0.018)], 0.37, 18)

# ---- 4. THE PORTHOLE FOR THE WALL -------------------------------------------------------------------------------------------------------------
P = 'porthole_tank'; cy = 0.79; DZ = 0.10
at = (0, cy, 0)
lathe(P, [(0.44, -0.06), (0.538, -0.06), (0.538, 0.16 + DZ), (0.515, 0.195 + DZ), (0.46, 0.197 + DZ)], 'planks', 24, 'z', at, repeat=4)
lathe(P, [(0.505, 0.19 + DZ), (0.5, 0.22 + DZ), (0.485, 0.232 + DZ), (0.452, 0.232 + DZ), (0.436, 0.22 + DZ), (0.432, 0.12 + DZ)], 'brass', 24, 'z', at, repeat=3, tone=0.92, edge=1.08)
for i in range(8): a = (i + 0.5) / 8 * 2 * math.pi; rivet(P, (math.sin(a) * 0.469, cy + math.cos(a) * 0.469, 0.23 + DZ), (0, 0, 1), 0.024, 'brass')
I = 'in_' + P; ri = 0.45
# The back wall of the tank: water getting darker to the bottom (a wall hangs behind it, so nothing shows through).
bm = bmesh.new(); rings = [[bm.verts.new((math.sin(j / 20 * 2 * math.pi) * ri * k, cy + math.cos(j / 20 * 2 * math.pi) * ri * k, -0.045)) for j in range(20)] for k in (1.0, 0.5)]; mid = bm.verts.new((0, cy, -0.045))
for j in range(20): q = (j + 1) % 20; bm.faces.new([rings[0][j], rings[1][j], rings[1][q], rings[0][q]]); bm.faces.new([rings[1][j], mid, rings[1][q]])
out = node(I); bm.normal_update(); wc = (2.5 / 3, 2.02 / 3)
for f in bm.faces:
    ids = []
    for v in reversed(f.verts) if f.normal.z < 0 else f.verts:
        k = clamp((v.co.y - cy + ri) / (2 * ri)); a, b = (0.02, 0.17, 0.27), (0.13, 0.55, 0.66)
        ids.append(out.corner(tuple(v.co), (0, 0, 1), (-1, -1), (*[lerp(a[i], b[i], k) for i in range(3)], 1.0)))
    for i in range(1, len(ids) - 1): out.t.append((ids[0], ids[i], ids[i + 1]))
bm.free()
# Sand along the round bottom.
bm = bmesh.new(); ys = cy - 0.27; half = math.sqrt(ri ** 2 - 0.27 ** 2) - 0.004; n = 8
row = lambda z, dy: [bm.verts.new((lerp(-half, half, i / n), ys + dy + 0.012 * math.sin(i * 1.7), z)) for i in range(n + 1)]
arc = lambda z: [bm.verts.new((lerp(-half, half, i / n), cy - math.sqrt(max(0, ri ** 2 - lerp(-half, half, i / n) ** 2)), z)) for i in range(n + 1)]
b0, f0, f1 = row(-0.044, 0.035), row(0.15 + DZ, 0), arc(0.15 + DZ)
for i in range(n): bm.faces.new([b0[i], f0[i], f0[i + 1], b0[i + 1]]); bm.faces.new([f0[i], f1[i], f1[i + 1], f0[i + 1]])
into(I, bm, 'sand', tone=0.62)
for i, (x, z, r) in enumerate([(0.03, 0.17, 0.05), (0.11, 0.19, 0.035), (-0.06, 0.2, 0.03), (0.22, 0.17, 0.028)]): pebble(I, x, ys + 0.02, z, r, i + 1)
stone(I, 0.0, ys, 0.03, 0.075, 0.9, 1, 9); bush(I, -0.25, ys + 0.01, 0.02, 0.32, 5, 0.075, 6, 0.12, reach=0.5); leaf(I, 0.31, ys + 0.01, 0.0, 0.3, 0.065, 0.3, 0.06, 0.03, 5); coral(I, 0.2, ys + 0.01, 0.04, 0.15, 4)
g = node('glass_' + P); N = 20; dome = [(ri * 0.985, 0.13 + DZ), (ri * 0.9, 0.195 + DZ), (ri * 0.66, 0.245 + DZ), (ri * 0.34, 0.27 + DZ), (0, 0.278 + DZ)]
def D(r, z, j): a = j / N * 2 * math.pi; return (math.sin(a) * r, cy + math.cos(a) * r, z)
def tone_at(p): k = clamp((p[1] - cy + ri) / (2 * ri)); wet = p[1] < cy + 0.29; return tuple(lerp(DEEP[i], WATER[i], k) for i in range(4)) if wet else (*PANE[:3], 0.16)
for (r0, z0), (r1, z1) in zip(dome, dome[1:]):
    for j in range(N):
        p = [D(r0, z0, j + 1), D(r0, z0, j), D(r1, z1, j), D(r1, z1, j + 1)] if r1 > 0 else [D(r0, z0, j + 1), D(r0, z0, j), D(0, z1, j)]
        face(g, p, [tone_at(q) for q in p])
yw = cy + 0.29; hw = math.sqrt(ri ** 2 - 0.29 ** 2) - 0.008
surface(g, [(-hw, 0.15 + DZ), (0, 0.17 + DZ), (hw, 0.15 + DZ), (hw, 0.1), (hw, -0.04), (0, -0.04), (-hw, -0.04), (-hw, 0.1)], yw)
face(g, [(-hw, yw - 0.006, 0.155 + DZ), (hw, yw - 0.006, 0.155 + DZ), (hw, yw + 0.006, 0.155 + DZ), (-hw, yw + 0.006, 0.155 + DZ)], LINE)
for a0, a1, r0, al in ((-1.15, -0.35, 0.78, 0.5), (-1.3, -1.2, 0.78, 0.4)):
    m = 6
    for i in range(m):
        q0, q1 = lerp(a0, a1, i / m), lerp(a0, a1, (i + 1) / m); w0, w1 = [0.05 * math.sin(math.pi * k / m) if a1 - a0 > 0.3 else 0.03 for k in (i, i + 1)]
        def S(a, r): return (math.sin(a) * ri * r, cy + math.cos(a) * ri * r, lerp(0.278, 0.19, (r / 0.9) ** 2.6) + 0.006 + DZ)
        face(g, [S(q0, r0 + w0), S(q0, r0 - w0), S(q1, r0 - w1), S(q1, r0 + w1)], (1, 1, 1, al))
bubbles(g, [(0.1, 0.2, 0.017), (-0.12, 0.2, 0.013), (0.27, 0.08, 0.014)], ys + 0.05, yw - 0.01); shafts(g, [-0.1, 0.08], 0.0, ys + 0.03, yw - 0.004)

# The water stands clear of the wall and of a post in it.
for k in ('in_' + P, 'glass_' + P): nodes[k].p = [(x, y, z + 0.075) for x, y, z in nodes[k].p]; nodes[k].seen = {}

# ---- 5. THE LONG TANK -------------------------------------------------------------------------------------------------------------------------
L = 'long_tank'; HX, HZ = 0.955, 0.462
for sx in (-1, 1):
    for sz in (-1, 1): beam(L, sx * 0.865 - 0.09, 0, sz * 0.375 - 0.085, sx * 0.865 + 0.09, 0.07, sz * 0.375 + 0.085, tone=0.6)
for sz in (-1, 1):
    # The painted boards, a hand's breadth back from the beams.
    z = sz * (HZ - 0.05)
    beam(L, -HX + 0.05, 0.05, z - 0.025, HX - 0.05, 0.25, z + 0.025, 'teal', (1, 0, 0), 0.01, 0.0, tone=0.95, span=1.7)
    beam(L, -HX - 0.004, 0.228, z - 0.055, HX + 0.004, 0.318, z + 0.055); beam(L, -HX + 0.06, 0.045, sz * (HZ - 0.045) - 0.045, HX - 0.06, 0.095, sz * (HZ - 0.045) + 0.045, tone=0.66)
for sx in (-1, 1):
    x = sx * (HX - 0.05)
    beam(L, x - 0.025, 0.05, -HZ + 0.05, x + 0.025, 0.25, HZ - 0.05, 'teal', (0, 0, 1), 0.01, 0.0, tone=0.95, span=1.7)
    beam(L, x - 0.055, 0.23, -HZ + 0.06, x + 0.055, 0.316, HZ - 0.06)
    for sz in (-1, 1):
        z = sz * (HZ - 0.05)
        beam(L, x - 0.058, 0.065, z - 0.058, x + 0.058, 0.24, z + 0.058, 'iron', (0, 1, 0), 0.02, 0.003, tone=0.95)
        for y in (0.105, 0.2): rivet(L, (x, y, z + sz * 0.057), (0, 0, sz), 0.024); rivet(L, (x + sx * 0.057, y, z), (sx, 0, 0), 0.024)
# The rope: a square strand that turns, hanging a little between the irons.
for a, b, n in (((-0.86, HZ - 0.015), (0.86, HZ - 0.015), 34), ((0.86, -HZ + 0.015), (-0.86, -HZ + 0.015), 34), ((HX - 0.015, 0.36), (HX - 0.015, -0.36), 14), ((-HX + 0.015, -0.36), (-HX + 0.015, 0.36), 14)):
    pts = [(lerp(a[0], b[0], i / n), 0.182 - 0.025 * math.sin(math.pi * i / n) * (n / 34), lerp(a[1], b[1], i / n)) for i in range(n + 1)]
    tube(L, pts, 0.026, 'sand', 6, tip=False, strand=True, tint=(0.86, 0.68, 0.46), tone=1.0, stretch=1.0)
I = 'in_' + L; gx, gz = HX - 0.04, HZ - 0.04
sand(I, gx - 0.006, gz - 0.006, 0.27, 0.35, nx=12)
for i in range(7):       # the arch of loose stones, low against the back
    a = lerp(-0.08, math.pi + 0.08, i / 6); r = 0.15
    p = V((-0.03 - math.cos(a) * r * 1.3, 0.34 + math.sin(a) * r, -0.29)); s = 0.8 * R.uniform(0.9, 1.1) * (1.15 if i in (0, 6) else 1)
    beam(I, -0.065 * s, -0.062 * s, -0.08, 0.065 * s, 0.062 * s, 0.08, 'rock', (1, 0, 0), 0.028, 0.01, m=Matrix.Translation(p) @ Matrix.Rotation(-a + math.pi / 2, 4, 'Z') @ Matrix.Rotation(R.uniform(-0.15, 0.15), 4, 'Y'), tone=1.0, span=0.5)
for i, (x, z, r) in enumerate([(-0.33, 0.2, 0.06), (-0.24, 0.27, 0.04), (0.27, 0.22, 0.055), (0.17, 0.29, 0.035), (-0.5, 0.3, 0.035), (0.5, 0.31, 0.04), (0.75, 0.29, 0.04), (-0.75, 0.27, 0.045), (-0.05, 0.32, 0.026), (0.38, 0.32, 0.024)]): pebble(I, x, 0.355, z, r, i)
tube(I, [(0.30, 0.345, -0.24), (0.42, 0.40, -0.27), (0.56, 0.43, -0.3), (0.68, 0.51, -0.32), (0.76, 0.62, -0.32)], [0.05, 0.048, 0.042, 0.032, 0.02], 'oak', 6, tone=0.72)
tube(I, [(0.53, 0.42, -0.29), (0.64, 0.41, -0.2), (0.76, 0.355, -0.14)], [0.036, 0.034, 0.024], 'oak', 6, tone=0.72)
bush(I, -0.62, 0.345, -0.29, 0.40, 7, 0.095, 11, 0.25); bush(I, 0.33, 0.345, -0.33, 0.28, 5, 0.08, 12, 0.2); bush(I, -0.36, 0.345, -0.34, 0.25, 4, 0.075, 13, 0.2)
for i, (x, z, h) in enumerate([(-0.84, -0.27, 0.36), (-0.76, -0.35, 0.32), (0.85, -0.29, 0.36), (0.77, -0.36, 0.30), (0.87, -0.14, 0.24)]): leaf(I, x, 0.345, z, h, 0.08, i * 1.3, 0.05, 0.04 * (1 if i % 2 else -1), 6, 1.0)
coral(I, -0.80, 0.345, 0.17, 0.17, 5); coral(I, 0.80, 0.345, 0.2, 0.14, 6, (1, 0.75, 0.55))
boxglass(L, gx, gz, 0.31, 0.925, 0.99, [-0.6, -0.33, 0.12, 0.45, 0.62], [(-0.5, -0.2, 0.018), (0.02, 0.27, 0.015), (0.2, -0.25, 0.018), (0.8, 0.08, 0.016), (-0.8, 0.0, 0.014)])

# ---- one picture ----------------------------------------------------------------------------------------------------------------------------
S = 1023 // 3 * 3; img = bpy.data.images.load(os.path.join(HERE, '..', 'aquarium', 'stoffen.png')); W0, H0 = img.size
a = np.empty(W0 * H0 * 4, 'f'); img.pixels.foreach_get(a); a = a.reshape(H0, W0, 4)[::-1, :, :3]      # rows from above
atlas = np.zeros((1024, 1024, 3), 'f'); cell = 1024 // 3
def fit(c, w, h):
    ys = (np.arange(h) + 0.5) / h * c.shape[0] - 0.5; xs = (np.arange(w) + 0.5) / w * c.shape[1] - 0.5
    y0 = np.clip(np.floor(ys).astype(int), 0, c.shape[0] - 2); x0 = np.clip(np.floor(xs).astype(int), 0, c.shape[1] - 2); fy = np.clip(ys - y0, 0, 1)[:, None, None]; fx = np.clip(xs - x0, 0, 1)[None, :, None]
    return (c[y0][:, x0] * (1 - fy) + c[y0 + 1][:, x0] * fy) * (1 - fx) + (c[y0][:, x0 + 1] * (1 - fy) + c[y0 + 1][:, x0 + 1] * fy) * fx
LIFT = {'oak': (1.22, 1.20, 1.14), 'planks': (1.2, 1.2, 1.16), 'teal': (1.12, 1.12, 1.12), 'iron': (1.18, 1.2, 1.22), 'rock': (1.16, 1.12, 1.08), 'brass': (1.15, 1.12, 1.0), 'sand': (1.06, 1.06, 1.06), 'leaf': (1.15, 1.08, 1.1), 'coral': (1.1, 1.05, 1.05)}
b = [round(i * 1024 / 3) for i in range(4)]
for n, (c, r) in SW.items():
    m = 5; s = a[r * H0 // 3 + m:(r + 1) * H0 // 3 - m, c * W0 // 3 + m:(c + 1) * W0 // 3 - m]
    if n == 'sand': s = s[14:250, 195:375]      # the piece without painted pebbles (real ones lie on it)
    s = fit(s, b[c + 1] - b[c], b[r + 1] - b[r]) * np.array(LIFT[n])
    if n in ('oak', 'planks'):      # as brown as the fishmonger's stall, with a clearer grain
        g = s.mean(2, keepdims=True); s = g + (s - g) * 0.72; s = (s - s.mean((0, 1))) * 1.35 + s.mean((0, 1))
    atlas[b[r]:b[r + 1], b[c]:b[c + 1]] = np.clip(s, 0, 1)
WHITE = 6; atlas[:WHITE, :WHITE] = 1      # a white corner: colour from the points alone
im = bpy.data.images.new('aq', 1024, 1024); px = np.ones((1024, 1024, 4), 'f'); px[..., :3] = atlas[::-1]; im.pixels.foreach_set(px.ravel())
scene = bpy.context.scene; scene.render.image_settings.file_format = 'WEBP'; scene.render.image_settings.quality = 84; scene.view_settings.view_transform = 'Standard'
tmp = OUT + '.webp'; im.filepath_raw = tmp; im.file_format = 'WEBP'; im.save(filepath=tmp, quality=84); webp = open(tmp, 'rb').read(); os.remove(tmp)

# ---- the file -------------------------------------------------------------------------------------------------------------------------------
blob = bytearray(); views, accs, meshes, gn = [], [], [], []
def view(data, target):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target}); blob.extend(data); return len(views) - 1
def acc(arr, ct, ty, norm=False, box=False, target=34962):
    q = {'bufferView': view(arr.tobytes(), target), 'componentType': ct, 'count': len(arr), 'type': ty}
    if norm: q['normalized'] = True
    if box: q['min'], q['max'] = [float(x) for x in arr.min(0)], [float(x) for x in arr.max(0)]
    accs.append(q); return len(accs) - 1
for name, m in nodes.items():
    p = np.round(np.array(m.p, 'f'), 4).astype('<f4'); n = np.array(m.n, 'f'); n = np.concatenate([np.clip(np.round(n * 127), -127, 127), np.zeros((len(n), 1))], 1).astype('i1')
    uv = np.array([(0.002, 0.002) if u[0] < 0 else u for u in m.uv], 'f'); c = np.clip(np.round(np.array(m.c, 'f') * 255), 0, 255).astype('u1'); t = np.array(m.t, '<u2').reshape(-1, 1)
    glass = name.startswith('glass_')     # its uv is not a place on the picture: whole numbers
    uv = uv.astype('<f4') if glass else np.round(np.clip(uv, 0, 1) * 65535).astype('<u2')
    at = {'POSITION': acc(p, 5126, 'VEC3', box=True), 'TEXCOORD_0': acc(uv, 5126 if glass else 5123, 'VEC2', not glass), 'COLOR_0': acc(c, 5121, 'VEC4', True)}
    k = view(n.tobytes(), 34962); views[k]['byteStride'] = 4; accs.append({'bufferView': k, 'componentType': 5120, 'normalized': True, 'count': len(n), 'type': 'VEC3'}); at['NORMAL'] = len(accs) - 1
    meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': acc(t, 5123, 'SCALAR', target=34963), 'material': 0}]}); gn.append({'name': name, 'mesh': len(meshes) - 1})
    print('NODE', name, len(m.t), 'tris', len(p), 'points', p.min(0).round(3), p.max(0).round(3))
iv = view(webp, 34962); views[iv].pop('target')
doc = {'asset': {'version': '2.0', 'generator': 'build_aquariums.py'}, 'extensionsUsed': ['EXT_texture_webp'], 'scene': 0, 'scenes': [{'nodes': list(range(len(gn)))}], 'nodes': gn, 'meshes': meshes, 'accessors': accs, 'bufferViews': views,
       'materials': [{'name': 'aquariums', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.8}}], 'textures': [{'extensions': {'EXT_texture_webp': {'source': 0}}, 'sampler': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], 'images': [{'mimeType': 'image/webp', 'bufferView': iv}]}
while len(blob) % 4: blob.append(0)
doc['buffers'] = [{'byteLength': len(blob)}]; js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob))); f.write(struct.pack('<II', len(js), 0x4E4F534A) + js); f.write(struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print('FILE', OUT, os.path.getsize(OUT), 'picture', len(webp))
