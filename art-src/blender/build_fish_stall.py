# THE FISHMONGER'S STALL (29 Dec, owner: "the fish stall is not nice", "the fish do not look even a little like our fish"). The stall was drawn first and modelled
# by Meshy; its landing net barrel, weighing stand, bucket, buoy and gull come from the tackle set. EVERY FISH ON IT IS ONE OF THE FISH BOOK
# (client/src/assets/models/fish/<id>.glb with its own picture, fewer triangles): the made-up fish of the tackle set are cut out.
# Run: blender -b --python-exit-code 1 -P art-src/blender/build_fish_stall.py -- <stall.glb> <tackle dir> <out.glb>
# Blender axes: x right, -y = the customer (three +z), z up. One mesh, one picture (2048 x 1024: stall 1024, goods 512 x 384 each, fish 256 x 128).
# The right half of the drawn frame came out skewed with a post too many: the good left half is mirrored.
import bpy, bmesh, sys, os, math, json, struct
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

STALL, TACKLE, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
FISH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'src', 'assets', 'models', 'fish')
W, H = 2048, 1024
FRAME_K, COUNTER_K = 1.85, 1.62   # cells per file unit: posts 2.5 cells (1.9 dolls), counter top 0.85
BACK_Y = 1.2                      # the back wall's outside, cells behind the stall's middle
rad = math.radians
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
atlas = np.zeros((H, W, 3), 'f') + 0.4
parts = []


def read(path):
    was = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in was]
    o = next(x for x in new if x.type == 'MESH')
    img = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    for x in new: bpy.data.objects.remove(x)
    return bm, img


def pixels(img):
    a = np.empty(img.size[0] * img.size[1] * 4, 'f'); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)[..., :3]


def place(img, x, y, w, h, gamma=1.0):
    """The picture at (x, y), w x h of the atlas (y from below). `gamma` under 1 lifts the dark (oak, teal, stone go near black in the park's light)."""
    c = img.copy(); c.scale(w, h); a = np.clip(pixels(c), 0, 1); g = a.mean(2, keepdims=True)
    atlas[y:y + h, x:x + w] = np.clip(a * np.maximum(g, 0.02) ** (gamma - 1), 0, 1)
    return (x / W, y / H, w / W, h / H)


def cut(bm, co, no, geom=None):
    """Keeps what lies behind the plane."""
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)


def islands(bm):
    seen, out = set(), []
    for v in bm.verts:
        if v in seen: continue
        seen.add(v); st, g = [v], [v]
        while st:
            for e in st.pop().link_edges:
                for b in e.verts:
                    if b not in seen: seen.add(b); st.append(b); g.append(b)
        out.append(g)
    return out


def fewer(bm, tris, keep=None):
    """Decimate to `tris`; `keep(v)` = points that stay (a seam)."""
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); o = bpy.data.objects.new('t', me); S.collection.objects.link(o)
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    if n > tris:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True
        if keep:
            g = o.vertex_groups.new(name='k'); g.add([v.index for v in me.vertices if not keep(v.co)], 1, 'REPLACE'); m.vertex_group = 'k'
    dg = bpy.context.evaluated_depsgraph_get()
    out = bmesh.new(); out.from_mesh(o.evaluated_get(dg).to_mesh()); bpy.data.objects.remove(o)
    return out


def add(bm, box, m=Matrix(), flat=False):
    """Into the stall, its uv into its place of the atlas."""
    bm = bm.copy(); uv = bm.loops.layers.uv[0]; bm.transform(m)
    if m.determinant() < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    x, y, w, h = box
    for f in bm.faces:
        f.smooth = not flat
        for l in f.loops: l[uv].uv = (x + min(max(l[uv].uv.x, 0), 1) * w, y + min(max(l[uv].uv.y, 0), 1) * h)
    me = bpy.data.meshes.new('part'); bm.to_mesh(me)
    if me.uv_layers[0].name != 'UVMap': me.uv_layers[0].name = 'UVMap'
    o = bpy.data.objects.new('part', me); S.collection.objects.link(o); parts.append(o)
    return len(bm.faces)


def T(x, y, z): return Matrix.Translation((x, y, z))
def R(deg, axis): return Matrix.Rotation(rad(deg), 4, axis)


# ---- THE STALL -----------------------------------------------------------------------------------------------------------------------------
stall, img = read(STALL)
low = min(v.co.z for v in stall.verts)
for v in stall.verts: v.co.z -= low
groups = sorted(islands(stall), key=len, reverse=True)
counterV = set(min(groups[:2], key=lambda g: min(v.co.y for v in g)))
BOX = place(img, 0, 0, 1024, 1024, 0.76)


def only(bm, verts):
    """A copy of bm with these points only."""
    idx = {v.index for v in verts}; c = bm.copy(); c.verts.ensure_lookup_table()
    bmesh.ops.delete(c, geom=[v for v in c.verts if v.index not in idx], context='VERTS')
    return c


stall.verts.index_update()
counter = only(stall, counterV)
frame = only(stall, {v for v in stall.verts if v not in counterV})

# The lantern on its bracket, off the skewed right post.
lamp = frame.copy()
cut(lamp, (0, -0.425, 0), (0, 1, 0))
bmesh.ops.delete(lamp, geom=[v for v in lamp.verts if v.co.z < 0.75 or v.co.x < 0.6], context='VERTS')

XM = -0.012
cut(frame, (XM, 0, 0), (1, 0, 0))
for g in islands(frame):
    if len(g) < 60: bmesh.ops.delete(frame, geom=g, context='VERTS')


def ease(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)


for v in frame.verts:
    k = min(max((0.72 - v.co.y) / 0.66, 0), 1.2)             # 0 at the back wall, 1 at the front edge
    along = max(v.co.x + 0.66, 0) / (0.66 + XM)
    if v.co.x > -0.66 and v.co.z > 0.62:                      # the cloth and the rail ran forward to the right: straight again
        v.co.y += 0.115 * along * k
        v.co.x += 0.045 * along * k * (1 - along)
    # The roof is less deep than drawn: only the piece between the posts gets shorter, the posts keep their shape.
    y = v.co.y
    v.co.y = y if y > 0.62 else (0.62 - (0.62 - y) * 0.42 if y > 0.30 else y + 0.32 * 0.58)
bmesh.ops.triangulate(frame, faces=frame.faces)
# The cloth goes (its hem came out torn): blue or white faces above the rail. A clean one is laid below, in its own paint.
px = pixels(img); fuv = frame.loops.layers.uv[0]
def paint(f):
    u = sum((l[fuv].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
    return px[int(u.y * px.shape[0]) % px.shape[0], int(u.x * px.shape[1]) % px.shape[1]], u
cloth = [(f, *paint(f)) for f in frame.faces if f.calc_center_median().z > 0.98 and f.calc_center_median().x > -0.68]
cloth = [(f, c, u) for f, c, u in cloth if c[2] > c[0] - 0.02 and max(c) > 0.3]
big = lambda want: max(((f.calc_area(), u) for f, c, u in cloth if want(c)), key=lambda t: t[0])[1].copy()
BLUE, WHITE = big(lambda c: c[2] > c[0] + 0.2), big(lambda c: min(c) > 0.62)
ys = [f.calc_center_median() for f, _, _ in cloth]
print('CLOTH', len(cloth), BLUE, WHITE, 'y', min(p.y for p in ys), max(p.y for p in ys), 'z', min(p.z for p in ys), max(p.z for p in ys))
bmesh.ops.delete(frame, geom=[f for f, _, _ in cloth], context='FACES')
for g in islands(frame):
    if len(g) < 12: bmesh.ops.delete(frame, geom=g, context='VERTS')
bmesh.ops.dissolve_degenerate(frame, dist=1e-4, edges=frame.edges)
print("BEFORE", len(frame.faces), "islands", [len(g) for g in islands(frame)])
frame = fewer(frame, 1700)
for v in frame.verts:
    if v.co.x > XM - 0.012: v.co.x = XM
back = max(v.co.y for v in frame.verts)
print('FRAME', len(frame.faces), 'back', round(back, 3), 'front', round(min(v.co.y for v in frame.verts), 3), 'x', round(min(v.co.x for v in frame.verts), 3))
F = Matrix.Scale(FRAME_K, 4) @ T(-XM, -back, 0)
F = T(0, BACK_Y, 0) @ F
add(frame, BOX, F)
add(frame, BOX, Matrix.Scale(-1, 4, (1, 0, 0)) @ F)
half = (XM + 0.72) * FRAME_K          # the middle of a post
postFront = min((F @ v.co).y for v in frame.verts if v.co.x < -0.7 and v.co.z > 0.9)
# A light behind its panes, like the park's own lamps: the pale texels of the lantern turn warm.
luv = lamp.loops.layers.uv[0]
for f in lamp.faces:
    q = [l[luv].uv for l in f.loops]
    for k in range(1, len(q) - 1):
        for i in range(25):
            for j in range(25 - i):
                u = q[0] * (i / 24) + q[k] * (j / 24) + q[k + 1] * (1 - (i + j) / 24)
                y, x = min(int(u.y * 1024), 1023), min(int(u.x * 1024), 1023)
                if atlas[y, x].min() > 0.42: atlas[y, x] = (1.0, 0.80, 0.36)
lamp = fewer(lamp, 260)
lx = sum(v.co.x for v in lamp.verts) / len(lamp.verts); ly = max(v.co.y for v in lamp.verts); lz = max(v.co.z for v in lamp.verts)
add(lamp, BOX, T(half, postFront + 0.1, 1.98) @ Matrix.Scale(FRAME_K * 1.15, 4) @ T(-lx, -ly, -lz))

# ---- THE CLOTH: nine stripes over the poles, hanging a little in the middle, a scallop on each ----------------------------------------------
N, ROWS, THICK = 9, 5, 0.035
CW, YB, YF, ZB, ZF = half - 0.09, BACK_Y - 0.16, postFront + 0.02, 2.40, 2.12


def lie(x, t):
    """The cloth's top at x, t from the back edge (0) to the front (1)."""
    side = 1 - (x / CW) ** 2
    return Vector((x, YB + (YF - YB) * t, ZB + (ZF - ZB) * t - 0.10 * side * (1 - 0.35 * t) - 0.09 * math.sin(math.pi * t)))


def stripe(i):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
    w = 2 * CW / N; x0 = -CW + i * w
    rows = [[lie(x0 + w * c / 2, t / ROWS) for c in range(3)] for t in range(ROWS + 1)]
    front = rows[-1]; drop = []
    for k in range(7):                                         # the scallop, from left to right
        a = math.pi * k / 6; p = lie(x0 + w * (0.5 - math.cos(a) / 2), 1)
        drop.append(p + Vector((0, -0.05 - 0.02 * math.sin(a), -0.07 - 0.13 * math.sin(a))))
    def sheet(off, flip):
        def face(ps):
            f = bm.faces.new([bm.verts.new(p + off) for p in (reversed(ps) if flip else ps)])
            for l in f.loops:
                c = l.vert.co - off; l[uv].uv = ((c.x - x0) / w, min(max((c.y - YF) / (YB - YF), 0), 1) * 0.7 + (0.3 if c.y >= YF - 1e-6 else 0.3 + (c.z - front[1].z)))
        for a, b in zip(rows, rows[1:]):
            for c in range(2): face([a[c], b[c], b[c + 1], a[c + 1]])
        lip = [front[0], front[1], front[2]]
        for k in range(6):
            top_ = lip[0] if k < 3 else lip[2]
            face([top_, drop[k], drop[k + 1]])
            if k == 2: face([lip[0], drop[3], lip[1]])
            if k == 3: pass
        face([lip[1], drop[3], lip[2]])
    sheet(Vector((0, 0, THICK)), False); sheet(Vector((0, 0.012, 0)), True)
    def edge(a, b):
        o1, o2 = Vector((0, 0, THICK)), Vector((0, 0.012, 0))
        f = bm.faces.new([bm.verts.new(p) for p in (a + o1, a + o2, b + o2, b + o1)])
        for l in f.loops: l[uv].uv = (0.5, 0.4)
    for a, b in zip(drop, drop[1:]): edge(a, b)
    for c in range(2): edge(rows[0][c + 1], rows[0][c])
    if i == 0:
        for a, b in zip(rows, rows[1:]): edge(a[0], b[0])
        edge(rows[-1][0], drop[0])
    if i == N - 1:
        for a, b in zip(rows, rows[1:]): edge(b[2], a[2])
        edge(drop[-1], rows[-1][2])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return bm


for i in range(N):
    c = WHITE if i % 2 else BLUE; q = 0.012
    add(stripe(i), (BOX[0] + (c.x - q / 2) * BOX[2], BOX[1] + (c.y - q / 2) * BOX[3], q * BOX[2], q * BOX[3]))

cx = [min(v.co.x for v in counter.verts), max(v.co.x for v in counter.verts)]; cy = max(v.co.y for v in counter.verts)
counter = fewer(counter, 1650)
CX = -0.24
C = T(CX, -0.28, 0) @ Matrix.Scale(COUNTER_K, 4) @ T(-sum(cx) / 2, -cy, 0)
add(counter, BOX, C)
print('COUNTER', len(counter.faces), 'front', round(min((C @ v.co).y for v in counter.verts), 2), 'width', round((cx[1] - cx[0]) * COUNTER_K, 2), 'top', round(max((C @ v.co).z for v in counter.verts), 2))


cw = counter.copy(); cw.transform(C); tree = BVHTree.FromBMesh(cw)


def top(x, y): return tree.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))[0].z


# The step the seller stands on: planks of the counter's own top.
def planks(x0, x1, y0, y1, z, u=(0.0, 0.0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, verts=bm.verts, vec=(x1 - x0, y1 - y0, z)); bmesh.ops.translate(bm, verts=bm.verts, vec=((x0 + x1) / 2, (y0 + y1) / 2, z / 2))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9], context='FACES_ONLY')
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return bm


# ---- THE TACKLE ----------------------------------------------------------------------------------------------------------------------------
def tackle(name, slot, tris, trim=None):
    bm, im = read(f'{TACKLE}/{name}.glb')
    px = pixels(im); uv = bm.loops.layers.uv[0]
    def colour(f):
        u = sum((l[uv].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
        return px[int(min(max(u.y, 0), .999) * px.shape[0]), int(min(max(u.x, 0), .999) * px.shape[1])]
    if trim: trim(bm, colour)
    if tris: bm = fewer(bm, tris)
    return bm, place(im, 1024 + 512 * (slot % 2), 640 - 384 * (slot // 2), 512, 384, 0.7)


PAINT = {}      # a spot of a tackle picture: brass for the pan, oak for the rim


def spot(bm, f, name, size=0.012):
    uv = bm.loops.layers.uv[0]; u = sum((l[uv].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
    PAINT[name] = (u.x - size / 2, u.y - size / 2, size, size)


def paint_box(name, box):
    x, y, w, h = PAINT[name]
    return (box[0] + x * box[2], box[1] + y * box[3], w * box[2], h * box[3])


def no_fish_scale(bm, colour):
    """The made-up fish goes with all it is one skin with (pan, bow, legs): the beam, its iron and the hook stay."""
    mid = lambda f: f.calc_center_median()
    brass = [f for f in bm.faces if mid(f).z < 0.12 and abs(mid(f).x) < 0.09 and (lambda c: c[0] > 0.4 and c[0] > c[2] + 0.2 and c[1] > c[0] * 0.65)(colour(f))]
    spot(bm, max(brass, key=lambda f: f.calc_area()), 'brass')
    leg = [f for f in bm.faces if 0.06 < mid(f).z < 0.24 and abs(mid(f).x) > 0.115 and abs(mid(f).normalized().z) < 1 and colour(f)[0] > 0.25]
    spot(bm, max(leg, key=lambda f: f.calc_area()), 'leg', 0.04)
    cut(bm, (0, 0, 0.232), (0, 0, -1))


def no_fish_bucket(bm, colour):
    """Fish heads, handle and rim go: what is left is a tub, with a rim of its own."""
    oak = [f for f in bm.faces if 0.06 < f.calc_center_median().z < 0.14 and (lambda c: c[0] > 0.3 and c[0] > c[2] + 0.12)(colour(f))]
    spot(bm, max(oak, key=lambda f: f.calc_area()), 'oak')
    cut(bm, (0, 0, 0.165), (0, 0, 1))


def lathe(rows, n, close=False):
    """Turned round z: rows of (radius, z)."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
    g = [[bm.verts.new((math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r, z)) for i in range(n)] for r, z in rows]
    for k, (a, b) in enumerate(zip(g, g[1:])):
        for i in range(n):
            f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
            for l, c in zip(f.loops, ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))): l[uv].uv = (c[0] / n, c[1] / len(rows))
    return bm


def rod(points, r):
    """A thin round bar through the points."""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap'); rings = []
    for k, p in enumerate(points):
        d = (points[min(k + 1, len(points) - 1)] - points[max(k - 1, 0)]).normalized(); a = d.orthogonal().normalized(); a = (Vector((0, 1, 0)) - d * d.y).normalized(); b = d.cross(a)
        rings.append([bm.verts.new(p + (a * math.cos(i / 5 * math.tau) + b * math.sin(i / 5 * math.tau)) * r) for i in range(5)])
    for a, b in zip(rings, rings[1:]):
        for i in range(5):
            f = bm.faces.new((a[i], a[(i + 1) % 5], b[(i + 1) % 5], b[i]))
            for l in f.loops: l[uv].uv = (0.5, 0.5)
    return bm


def gull_only(bm, colour):
    cut(bm, (0, 0, 0.232), (0, 0, -1))


def ice_disc(r, z, box=(0, 0, 1, 1)):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
    c = bm.verts.new((0, 0, z + r * 0.25)); ring = [bm.verts.new((math.cos(i / 9 * math.tau) * r, math.sin(i / 9 * math.tau) * r, z)) for i in range(9)]
    for i in range(9):
        f = bm.faces.new((c, ring[i], ring[(i + 1) % 9]))
        for l in f.loops: l[uv].uv = (0.5 + l.vert.co.x / r * 0.45, 0.5 + l.vert.co.y / r * 0.45)
    return bm


# A square of the counter's own ice and of its wood in the atlas, for the bucket and the step.
def patch(p, size, d=(0, 0, -1)):
    """The atlas box round the texel that a ray at p meets: (x, y, w, h)."""
    hit, _, i, _ = tree.ray_cast(Vector(p), Vector(d)); f = cw.faces[i]; uv = cw.loops.layers.uv[0]
    u = sum((l[uv].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
    return (BOX[0] + (u.x - size / 2) * BOX[2], BOX[1] + (u.y - size / 2) * BOX[3], size * BOX[2], size * BOX[3])


cw.faces.ensure_lookup_table()
ICE = patch((CX - 0.5, -0.7, 3), 0.02)

barrel, bBox = tackle('harpoenvat', 0, 620)
scale_, sBox = tackle('visweegschaal', 1, 600, no_fish_scale)
bucket, kBox = tackle('emmer-vis', 2, 460, no_fish_bucket)
gull, gBox = tackle('meerpaal', 3, 380, gull_only)
SC = T(1.98, -0.52, 0) @ R(-14, 'Z') @ Matrix.Scale(3.0, 4)     # 1.0 high, up to a doll's shoulder
caps = [v.co.y for v in scale_.verts if abs(v.co.x) > 0.11]       # the beam lies behind the middle of the file
SC = SC @ T(0, -(min(caps) + max(caps)) / 2, 0)
add(scale_, sBox, SC)
SC = SC @ T(0, (min(caps) + max(caps)) / 2, 0)
BR, LEG = paint_box('brass', sBox), paint_box('leg', sBox)
for sx in (-1, 1):
    add(lathe([(0.036, 0), (0.028, 0.262)], 4), LEG, SC @ T(sx * 0.136, 0, 0) @ R(-sx * 3, 'Y') @ R(45, 'Z'), flat=True)
    add(lathe([(0.062, 0), (0.054, 0.045), (0.02, 0.05)], 4), LEG, SC @ T(sx * 0.136, 0, 0) @ R(45, 'Z'), flat=True)
add(lathe([(0.02, 0.066), (0.055, 0.076), (0.088, 0.104), (0.096, 0.122), (0.088, 0.122), (0.05, 0.09), (0.0, 0.082)], 12), BR, SC)
add(rod([Vector((math.cos(a) * 0.09, 0, 0.12 + math.sin(a) * 0.115)) for a in (i / 8 * math.pi for i in range(9))], 0.0085), BR, SC)
add(barrel, bBox, T(1.98, 0.42, 0) @ R(18, 'Z') @ Matrix.Scale(3.4, 4))
BK = T(1.27, -0.86, 0) @ R(-25, 'Z') @ Matrix.Scale(1.7, 4)
add(bucket, kBox, BK)
RIM = max(v.co.xy.length for v in bucket.verts if v.co.z > 0.15)
add(lathe([(RIM + 0.004, 0.15), (RIM + 0.01, 0.182), (RIM - 0.018, 0.182), (RIM - 0.02, 0.155)], 12), paint_box('oak', kBox), BK)
add(ice_disc(RIM - 0.016, 0.163), ICE, BK)
capTop = max((F @ v.co).z for v in frame.verts if v.co.x < -0.66 and v.co.y > 0.6)
gx = [sum(v.co[i] for v in gull.verts) / len(gull.verts) for i in range(2)]
add(gull, gBox, T(-half, BACK_Y - 0.24, capTop - 0.03) @ R(-20, 'Z') @ Matrix.Scale(2.3, 4) @ T(-gx[0], -gx[1], -min(v.co.z for v in gull.verts)))
add(planks(-0.42, 0.42, -0.24, 0.3, 0.15), patch((CX - 1.18, -0.75, 3), 0.03), flat=True)

# ---- OUR OWN FISH --------------------------------------------------------------------------------------------------------------------------
# In the file a fish is 1 long, nose to +x, back to +z, its flanks look to -y and +y.
IDS = ['lantern_carp', 'pebble_perch', 'stripe_pike', 'copper_trout', 'silver_dace', 'glowgill', 'sunspot_bream', 'northlight_char']
fish = {}
for i, id in enumerate(IDS):
    bm, im = read(f'{FISH}/{id}.glb')
    fish[id] = (bm, place(im, 1024 + 256 * (i % 4), 128 - 128 * (i // 4), 256, 128))
used = {}


def put(id, m, tris):
    bm, box = fish[id]
    c = [(max(v.co[i] for v in bm.verts) + min(v.co[i] for v in bm.verts)) / 2 for i in range(3)]
    key = (id, tris)
    if key not in used: used[key] = fewer(bm, tris)
    add(used[key], box, m @ T(*[-k for k in c]))


def on_ice(id, x, y, size, turn, tris=240):
    """On its flank on the slanted ice: nose turned `turn` degrees from +x (seen from above), its back away from the customer."""
    z = (top(x - 0.08, y) + top(x + 0.08, y) + top(x, y + 0.08) + top(x, y - 0.08)) / 4
    slope = math.atan2(top(x, y + 0.15) - top(x, y - 0.15), 0.3)
    thick = max(v.co.y for v in fish[id][0].verts) - min(v.co.y for v in fish[id][0].verts)
    put(id, T(x, y, z + thick * size * 0.28) @ Matrix.Rotation(min(slope, 0.4), 4, 'X') @ R(turn, 'Z') @ R(-90, 'X') @ Matrix.Scale(size, 4), tris)


# (R(-90, X) lays the back, +z, to +y: away from the customer.)
L, Rr = CX - 0.5, CX + 0.5
on_ice('lantern_carp', L - 0.03, -0.55, 0.74, 172)
on_ice('sunspot_bream', L + 0.05, -0.87, 0.6, 188)
for i, id in enumerate(['pebble_perch', 'copper_trout', 'pebble_perch', 'silver_dace']): on_ice(id, Rr - 0.29 + i * 0.2, -0.7, 0.56, 78 + i * 3, 220)


def hang(id, x, y, z, size, turn):
    """By the mouth from a hook at (x, y, z), a flank to the customer."""
    put(id, T(x, y, z - size * 0.47) @ R(turn, 'Z') @ R(-90, 'Y') @ Matrix.Scale(size, 4), 220)


rail = [(-1.0, 'stripe_pike', 0.78), (1.0, 'northlight_char', 0.66), (0.55, 'silver_dace', 0.56), (-0.55, 'copper_trout', 0.6)]
hooks = [F @ v.co for v in frame.verts if 0.85 < v.co.z < 1.05 and v.co.x > -0.62 and v.co.y < 0.42]
hz = min(p.z for p in hooks); hy = sum(p.y for p in hooks) / len(hooks)
print('HOOKS z', round(hz, 2), 'y', round(hy, 2), 'x', sorted({round(p.x, 1) for p in hooks if p.z < hz + 0.08}))
for x, id, size in rail: hang(id, x, hy, hz + 0.05, size, 8 * (1 if x > 0 else -1))
panz = 0.098 * 3
put('glowgill', SC @ T(0, -0.012, 0.15) @ R(8, 'Y') @ Matrix.Scale(0.21, 4), 240)
for i, (id, a) in enumerate([('pebble_perch', 100), ('stripe_pike', 215), ('lantern_carp', 335)]):
    put(id, BK @ T(math.cos(rad(a)) * 0.055, math.sin(rad(a)) * 0.055, 0.21) @ R(a, 'Z') @ R(-72, 'Y') @ Matrix.Scale(0.27, 4), 160)

# ---- SNOW (its own mesh 'snow', shown in the town's snow only): a drift on the back of the cloth, caps on the posts, the counter's ends, the stand -----
snow = bmesh.new()


def drift(at, nx, ny, thick):
    """A soft cap over at(u, v) (0..1 both ways): a thick middle, its rim on the surface."""
    g = [[None] * (ny + 1) for _ in range(nx + 1)]
    for i in range(nx + 1):
        for j in range(ny + 1):
            rim = i in (0, nx) or j in (0, ny)
            g[i][j] = snow.verts.new(at(i / nx, j / ny) + Vector((0, 0, -0.01 if rim else thick * (0.85 + 0.3 * math.sin(i * 2.1 + j * 1.7)))))
    for i in range(nx):
        for j in range(ny): snow.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))


drift(lambda u, v: lie((u * 2 - 1) * CW, (1 - v) * (0.50 + 0.10 * math.sin(u * 9 + 1) + 0.05 * math.sin(u * 23))) + Vector((0, 0.02 * v, THICK)), 14, 4, 0.07)


def cap(x, y, z, w, d, thick=0.1):
    rings = [[snow.verts.new((x + math.cos(i / 8 * math.tau + 0.39) * w * 0.6 * k, y + math.sin(i / 8 * math.tau + 0.39) * d * 0.6 * k, z + h * thick)) for i in range(8)] for k, h in ((1, -0.15), (0.92, 0.55), (0.55, 0.95))]
    tip = snow.verts.new((x, y, z + thick * 1.05))
    for i in range(8):
        j = (i + 1) % 8
        for a, b in zip(rings, rings[1:]): snow.faces.new((a[i], a[j], b[j], b[i]))
        snow.faces.new((rings[2][i], rings[2][j], tip))


fz = lambda x, y: ftree.ray_cast(Vector((x, y, 4)), Vector((0, 0, -1)))[0]
fw = frame.copy(); fw.transform(F); ftree = BVHTree.FromBMesh(fw)
for sx in (-1, 1):
    for y in (BACK_Y - 0.26, postFront + 0.13):
        if sx < 0 and y > 0: continue                          # the gull sits there
        p = fz(-half, y); cap(sx * half, y, p.z, 0.26, 0.25)
for x in (CX - 1.13, CX + 1.13): cap(x, -0.7, top(x, -0.7), 0.2, 0.6, 0.05)
cap(1.98, -0.52, max((SC @ v.co).z for v in scale_.verts if abs(v.co.x) < 0.05) - 0.01, 0.34, 0.16, 0.05)
for f in snow.faces: f.smooth = True
bmesh.ops.recalc_face_normals(snow, faces=snow.faces)
if sum(f.normal.z for f in snow.faces) < 0: bmesh.ops.reverse_faces(snow, faces=snow.faces)
me = bpy.data.meshes.new('snow'); snow.to_mesh(me); snowO = bpy.data.objects.new('snow', me); S.collection.objects.link(snowO)
sm = bpy.data.materials.new('snow'); sm.use_nodes = True; sm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.72, 0.78, 0.86, 1); sm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
me.materials.append(sm)

# ---- SMOKED FISH (its own mesh 'smoked', drawn only at the smoke hut of South Beach): one silver dace hanging by the mouth from (0, 0, 0), 0.62 long ---------
bm, box = fish['silver_dace']
c = [(max(v.co[i] for v in bm.verts) + min(v.co[i] for v in bm.verts)) / 2 for i in range(3)]
was, parts = parts, []
add(fewer(bm, 220), box, T(0, 0, -0.62 * 0.5) @ R(-90, 'Y') @ Matrix.Scale(0.62, 4) @ T(*[-k for k in c]))
smokedO, parts = parts[0], was
smokedO.name = smokedO.data.name = 'smoked'

# ---- ONE MESH, ONE PICTURE -----------------------------------------------------------------------------------------------------------------
pic = bpy.data.images.new('fish-stall', W, H)
a = np.ones((H, W, 4), 'f'); a[..., :3] = atlas; pic.pixels.foreach_set(a.ravel()); pic.pack()
mat = bpy.data.materials.new('fish-stall'); mat.use_nodes = True; nt = mat.node_tree; b = nt.nodes['Principled BSDF']
t = nt.nodes.new('ShaderNodeTexImage'); t.image = pic; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
b.inputs['Roughness'].default_value = 0.86; b.inputs['Metallic'].default_value = 0; mat.use_backface_culling = True
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.data.materials.clear(); o.data.materials.append(mat); o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
bpy.ops.object.shade_smooth_by_angle(angle=rad(48))
o = bpy.context.view_layer.objects.active; o.name = o.data.name = 'fish-stall'
pts = [v.co for v in o.data.vertices]
snowO.select_set(True)
smokedO.data.materials.clear(); smokedO.data.materials.append(mat); smokedO.select_set(True)
print('SNOW tris', len(snowO.data.polygons) * 2)
print('STALL tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'x', *(round(f(p.x for p in pts), 2) for f in (min, max)), 'y', *(round(f(p.y for p in pts), 2) for f in (min, max)), 'z', *(round(f(p.z for p in pts), 2) for f in (min, max)))
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_image_format='WEBP', export_image_quality=74, export_yup=True, export_animations=False)


def lighter(path):
    """Normals in bytes and picture places in shorts (KHR_mesh_quantization, which the loader reads by itself): a third off the points."""
    raw = open(path, 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]
    j = json.loads(raw[20:20 + n]); body = raw[28 + n:]
    kind = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items(): kind[a] = k
    views = {}
    for i, a in enumerate(j['accessors']):
        v = j['bufferViews'][a['bufferView']]; d = body[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        if kind.get(i) == 'NORMAL':
            q = np.round(np.frombuffer(d, 'f').reshape(-1, 3) * 127).astype('i1'); d = np.pad(q, ((0, 0), (0, 1))).tobytes()
            a.update(componentType=5120, normalized=True); v['byteStride'] = 4
        elif kind.get(i, '').startswith('TEXCOORD'):
            d = np.round(np.clip(np.frombuffer(d, 'f'), 0, 1) * 65535).astype('u2').tobytes(); a.update(componentType=5123, normalized=True); v['byteStride'] = 4
        if kind.get(i) in ('NORMAL',) or kind.get(i, '').startswith('TEXCOORD'): a.pop('min', None); a.pop('max', None)
        views[a['bufferView']] = d
    out = b''
    for i, v in enumerate(j['bufferViews']):
        d = views.get(i, body[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
        v['byteOffset'], v['byteLength'] = len(out), len(d); out += d + b'\0' * (-len(d) % 4)
    j['buffers'][0]['byteLength'] = len(out)
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted({*j.get(k, []), 'KHR_mesh_quantization'})
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(t) + len(out), len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + out)


lighter(OUT)
print('OUT', os.path.getsize(OUT) // 1024, 'KB')
