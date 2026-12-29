# THE GRAND HOTEL (29 Dec, owner: "the hotel needs a rework too, it stands out now beside the castle"). The house was drawn from the castle's own
# picture and modelled by Meshy; this script closes its holes, turns faces that lie inside out, brings stone, slate and oak to the castle's colours
# and adds what says HOTEL without a word on it: a striped awning, hanging lanterns, two plain flags, a guest's luggage.
# Run: blender -b -P art-src/blender/build_hotel.py -- <source dir> <out.glb> <castle.glb>      Source dir: ruw/hotel.glb
# Blender axes: x right, -y = the town side (three +z), z up. The middle of the DOOR stands on x 0; y 0 = the front of the stone wall.
# Out: 'hotel' (sinks with the castle), 'hotel_ver' (the same with far fewer triangles, for a phone that is zoomed out) and 'hotel_voet' (the low
# foot that stands in while it is sunk).
TRIS, FAR_TRIS = 2200, 800
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

SRC, OUT, CASTLE = sys.argv[sys.argv.index('--') + 1:][:3]
HEIGHT = 8.4      # cells to the chimney tops; the gatehouse is 7.0, the keep 11.8
FOOT = 0.6        # what stays while the castle side is sunk: over the castle's own low wall (0.55) that runs through it
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=f'{SRC}/ruw/hotel.glb')
o = next(x for x in S.objects if x.type == 'MESH')
o.data.transform(o.matrix_world); o.parent = None; o.matrix_world.identity(); o.name = 'hotel'
img = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
low = min(v.co.z for v in o.data.vertices)
bm = bmesh.new(); bm.from_mesh(o.data)
for v in bm.verts: v.co.z -= low
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
uvl = bm.loops.layers.uv[0]


def face(pts, uvs, out):
    """A new face looking towards `out`."""
    f = bm.faces.new([bm.verts.new(p) for p in pts])
    for l, u in zip(f.loops, uvs): l[uvl].uv = u
    f.normal_update()
    if f.normal.dot(Vector(out)) < 0: f.normal_flip()
    return f


# ---- Holes -------------------------------------------------------------------------------------------------------------------------------
# The outer bays of the second floor lost their wall and window: the middle bay, whole and painted on one flat piece, stands in.
gone = [f for f in bm.faces if abs(f.normal.y) > 0.99 and all(0.468 < v.co.z < 0.626 and min(abs(v.co.y + 0.212), abs(v.co.y - 0.285)) < 0.002 for v in f.verts)
        and abs(f.calc_center_median().x) > 0.14]
print('BAYS out', len(gone)); bmesh.ops.delete(bm, geom=gone, context='FACES')
for y, u0, du, v0, n in ((-0.212, 0.124, -0.3214, 0.68, -1), (0.285, 0.501, 0.3214, 0.661, 1)):
    for c in (-0.2495, 0.2495):
        a = [(-0.139, 0.469), (0.139, 0.469), (0.139, 0.623), (-0.139, 0.623)]
        face([(c + x, y, z) for x, z in a], [(u0 + du * x, v0 - (z - 0.469) * 0.3226) for x, z in a], (0, n, 0))
# The plaster of the big gable stops short of its boards: a plain panel just behind it fills the slits (one spot of its own plaster).
face([(-0.172, -0.2095, 0.634), (0.172, -0.2095, 0.634), (0.03, -0.2095, 0.87), (-0.03, -0.2095, 0.87)], [(0.500, 0.832), (0.503, 0.832), (0.503, 0.829), (0.500, 0.829)], (0, -1, 0))
# The front of the roof has a gap above the gable.
edge = [v for v in bm.verts if v.co.z > 0.88 and v.co.y < 0.06 and abs(v.co.x) < 0.2 and any(e.is_boundary for e in v.link_edges)]
for v in edge: print('RIDGE', [round(c, 3) for c in v.co])
ridge = sorted((v for v in edge if v.co.z > 0.97), key=lambda v: v.co.x)
if len(ridge) > 1:
    a, b = ridge[0].co.copy(), ridge[-1].co.copy()
    # slates: the same patch the back of the roof has there (u 0.091 .. 0.187, v 0.342 at the ridge, 0.37 one course lower)
    lower = [(0.15, -1), (-0.15, -1)]
    dz = 0.085; dy = -dz * 0.8
    face([a, b, (b.x * 0.1, b.y + dy, b.z + 0.002 - dz), (a.x * 0.1, a.y + dy, a.z + 0.002 - dz)], [(0.093, 0.342), (0.184, 0.342), (0.143, 0.376), (0.134, 0.376)], (0, -0.6, 0.8))

# ---- The awning: a cloth that shades the door and does not hide it (the camera looks down) --------------------------------------------------
seen, cloth = set(), []
for v0 in bm.verts:
    if v0 in seen: continue
    piece, todo = [], [v0]; seen.add(v0)
    while todo:
        v = todo.pop(); piece.append(v)
        for e in v.link_edges:
            w = e.other_vert(v)
            if w not in seen: seen.add(w); todo.append(w)
    x0, x1 = min(v.co.x for v in piece), max(v.co.x for v in piece); y0 = min(v.co.y for v in piece)
    z0, z1 = min(v.co.z for v in piece), max(v.co.z for v in piece)
    if y0 < -0.255 and z1 < 0.3: print('PIECE front', [round(c, 3) for c in (x0, x1, y0, max(v.co.y for v in piece), z0, z1)], len(piece))
    if y0 < -0.29 and 0.15 < z0 and z1 < 0.29: cloth += piece
wall_y = -0.222
if cloth:
    top = max(v.co.z for v in cloth)
    for v in cloth: v.co.y = wall_y + (v.co.y - wall_y) * 0.6; v.co.z = top - (top - v.co.z) * 0.8

# ---- Inside out and never seen ---------------------------------------------------------------------------------------------------------------
bm.normal_update(); bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)
dirs = [Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) for e in (0.05, 0.35, 0.65, 0.95, 1.2) for a in [i * math.pi / 12 for i in range(24)]]
flip, dead = [], []
for f in bm.faces:
    c = f.calc_center_median(); spots = [c] + [c.lerp(v.co, 0.75) for v in f.verts]; hits = {}
    for s in (1, -1):
        n = f.normal * s
        hits[s] = sum(n.dot(d) > 0.05 and tree.ray_cast(p + n * 1e-4 + d * 1e-4, d)[0] is None for p in spots for d in dirs)
    if hits[1] + hits[-1] == 0: dead.append(f)
    elif hits[-1] > hits[1] * 3: flip.append(f)
print('FLIP', len(flip), 'UNSEEN', len(dead), 'of', len(bm.faces))
bmesh.ops.reverse_faces(bm, faces=flip); bmesh.ops.delete(bm, geom=dead, context='FACES')
k = HEIGHT / max(v.co.z for v in bm.verts)
for v in bm.verts: v.co = Vector((v.co.x * k, (v.co.y - wall_y) * k, v.co.z * k))

# ---- Beside the gate tower ---------------------------------------------------------------------------------------------------------------------------
# The gate tower stands where the right bay would be: that bay goes, the corner and the hip of the roof move up to the middle bay.
STEP = 1.6
def pieces():
    seen, out = set(), []
    for v0 in bm.verts:
        if v0 in seen: continue
        piece, todo = [], [v0]; seen.add(v0)
        while todo:
            v = todo.pop(); piece.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in seen: seen.add(w); todo.append(w)
        out.append(piece)
    return out
roof, wall_, back_, rest = [], [], [], []
for p in pieces():
    lo = [min(v.co[i] for v in p) for i in range(3)]; hi = [max(v.co[i] for v in p) for i in range(3)]
    if lo[2] > 7.4 and hi[0] > 0.6 and hi[1] > 1: roof += {x for v in p for x in v.link_faces}; continue             # the top course and the ridge
    if hi[0] < 0.6 or (lo[0] > -1.6 and hi[0] < 1.6 and (lo[0] + hi[0]) < 0.5): continue                      # left of it, or the middle's own
    if lo[2] > 5.2 and hi[1] < 2 and lo[0] < 0.6 and hi[0] < 1.75: continue                                      # the big gable
    if lo[2] > 5.2 and hi[0] - lo[0] > 0.6 and hi[2] > 6: print('ROOF', [round(c, 2) for c in lo + hi], len(p))
    f = {x for v in p for x in v.link_faces}
    if lo[1] > 3.5 and lo[0] > 1.4 and hi[0] < 2.8 and lo[2] > 0.8 and hi[2] < 2.3: bmesh.ops.delete(bm, geom=list(f), context='FACES'); continue   # a window at the back
    if lo[2] > 5.2 and lo[0] > 1.2 and hi[0] < 2.75 and hi[1] < 2.2: bmesh.ops.delete(bm, geom=list(f), context='FACES'); continue   # the right dormer
    if hi[2] > 5.9 and lo[0] < 1.2 and hi[2] - lo[2] > 1: roof += f
    elif lo[2] > 5.2 and lo[0] > 2.2: rest += f                                                                    # the chimney: moves whole
    else: wall_ += [x for x in f if x.calc_center_median().z > 2.2 or x.calc_center_median().y < 2]; back_ += [x for x in f if not (x.calc_center_median().z > 2.2 or x.calc_center_median().y < 2)]
def shorten(faces, a):
    faces = [f for f in faces if f.is_valid]
    if not faces: return
    new = bmesh.ops.split(bm, geom=faces)['geom']; faces = [q for q in new if isinstance(q, bmesh.types.BMFace)]
    for x in (a, a + STEP):
        g = faces + list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts})
        faces = [q for q in bmesh.ops.bisect_plane(bm, geom=g, plane_co=(x, 0, 0), plane_no=(1, 0, 0), dist=1e-5)['geom'] if isinstance(q, bmesh.types.BMFace)]
    mid = [f for f in faces if a < f.calc_center_median().x < a + STEP]; right = [f for f in faces if f.calc_center_median().x > a + STEP]
    moved = bmesh.ops.split(bm, geom=right)['geom']
    for v in moved:
        if isinstance(v, bmesh.types.BMVert): v.co.x -= STEP
    bmesh.ops.delete(bm, geom=mid, context='FACES'); print('SHORTER at', a, 'out', len(mid), 'moved', len(right))
def of_gable(f):
    c, n = f.calc_center_median(), f.normal
    return abs(c.x) < 1.75 and ((c.y < 0.15 and c.z > 5.62) or (c.y < 2.4 and abs(n.x) > 0.3 and c.z > 5.3))
bm.normal_update(); big = [f for f in roof if f.is_valid and of_gable(f)]; print('GABLE keeps', len(big)); roof = [f for f in roof if f.is_valid and not of_gable(f)]
shorten(roof, 0.3)
# What moved up now runs in front of the gable's plaster: it stops at the gable's own right edge.
bm.normal_update()
pic0 = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(pic0); pic0 = pic0.reshape(img.size[1], img.size[0], 4)
def slate(f):
    u = sum((l[uvl].uv for l in f.loops), Vector((0, 0))) / len(f.loops); q = pic0[int(u.y % 1 * img.size[1]) % img.size[1], int(u.x % 1 * img.size[0]) % img.size[0]]
    return q[1] > q[0] * 1.2 and q[2] > q[0] * 1.2
over = [f for f in bm.faces if f not in set(big) and slate(f) and 0.28 < f.calc_center_median().x < 1.9 and f.calc_center_median().z > 5.2 and f.calc_center_median().y < 2.3 and abs(f.normal.x) < 0.3
        and (f.normal.y < -0.3 or f.calc_center_median().y < 0.3) and not any(v.co.x < 0.28 for v in f.verts)]
g = over + list({e for f in over for e in f.edges}) + list({v for f in over for v in f.verts})
bmesh.ops.bisect_plane(bm, geom=g, plane_co=(1.42, 0, 5.33), plane_no=Vector((2.22, 0, 1.37)).normalized(), clear_inner=True); print('OVER', len(over))
shorten(wall_, 1.32); shorten(back_, 0.7); shorten(rest, 0.5)
bm.normal_update()
wrong = [f for f in bm.faces if f.normal.z < -0.15 and f.calc_area() > 0.12 and f.calc_center_median().z > 5.7]
print('ROOF turned', len(wrong)); bmesh.ops.reverse_faces(bm, faces=wrong)
# Meshy painted the door on the far wall inside: it comes forward into the arch, and the empty passage behind it goes.
deep = [f for f in bm.faces if f.normal.y < -0.9 and 3.3 < f.calc_center_median().y < 3.9 and all(v.co.z < 2.2 and abs(v.co.x) < 1 for v in f.verts)]; print('DOOR faces', len(deep))
door = [q for q in bmesh.ops.split(bm, geom=deep)['geom'] if isinstance(q, bmesh.types.BMVert)]
for v in door: v.co.y = 0.2
held = set(door)
deep = list({f for v in door for f in v.link_faces})
inside = [v for v in bm.verts if v not in held and abs(v.co.x) < 0.86 and 0.02 < v.co.z < 1.75 and 0.28 < v.co.y < 1.8]
for v in inside: v.co.y = 0.28
# How the door lies in the picture: (x, z) to uv.
q = sorted((l for f in deep for l in f.loops), key=lambda l: l.vert.co.x + l.vert.co.z); A = np.array([[l.vert.co.x, l.vert.co.z, 1] for l in q]); B = np.array([list(l[uvl].uv) for l in q])
DOOR = np.linalg.lstsq(A, B, rcond=None)[0]

# ---- Colours: the castle's (see build_castle.py), slate in the hotel's own sea green -------------------------------------------------------------
W, HH = img.size; px = np.empty(W * HH * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(HH, W, 4)
c = px[..., :3]; mx, mn = c.max(-1), c.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-4); r, g, b = c[..., 0], c[..., 1], c[..., 2]
hue = (g - b) / np.maximum(r - b, 1e-4)
warm = (r >= g) & (g >= b); pane = warm & (sat > 0.8) & (mx > 0.55)
teal = (g > r * 1.35) & (b > r * 1.35) & (b > g * 0.75)
cloth_ = (r > g * 2.6) & (r > b * 1.7) & (mx > 0.25) & ~pane
leaf = (g > r * 1.15) & (g > b * 1.5)
grey = c @ np.array([0.3, 0.55, 0.15], np.float32)
kk = np.where(teal | pane | cloth_ | leaf, 0, np.clip((np.where(mx > 0.5, 0.5, 0.36) - sat) / 0.13, 0, 1))
stone = (kk > 0.6) & (grey > 0.2) & (grey < 0.72); oak = warm & (kk < 0.3) & ~pane & ~cloth_ & (mx > 0.12) & (hue > 0.3)
m = lambda w: [round(float(x), 3) for x in c[w].mean(0)]
print('MEAN stone', m(stone), 'teal', m(teal), 'oak', m(oak), 'cloth', m(cloth_))
lift = 0.68 / float(grey[stone].mean())
neutral = np.clip(np.clip(grey, 0, 1) ** (1 / max(1, lift ** 1.4)) * 1.02, 0, 0.97)[..., None] * np.array([0.985, 0.995, 1.02], np.float32)
own = c.copy()
own[teal] = np.clip(own[teal] * (np.array([0.18, 0.43, 0.44], np.float32) / c[teal].mean(0)), 0, 1)
own[oak] *= np.array([0.50, 0.33, 0.22], np.float32) / c[oak].mean(0)
own[cloth_] *= np.array([0.60, 0.075, 0.10], np.float32) / c[cloth_].mean(0)
kk = (kk * 0.93)[..., None]
px[..., :3] = np.clip(own * (1 - kk) + neutral * kk, 0, 1); px[..., 3] = 1
pic = bpy.data.images.new('hotel', W, HH, alpha=False); pic.pixels.foreach_set(px.ravel()); pic.scale(1536, 1536); pic.update(); pic.pack()


def patch(want, size=24):
    """The middle (uv) of the most even square in the picture that comes closest to a colour: the small parts are painted from it."""
    q = px[:HH // size * size, :W // size * size, :3].reshape(HH // size, size, W // size, size, 3)
    score = np.abs(q.mean((1, 3)) - np.array(want)).sum(-1) + q.std((1, 3)).sum(-1) * 1.5
    y, x = np.unravel_index(score.argmin(), score.shape); print('PATCH', want, [round(float(t), 2) for t in q.mean((1, 3))[y, x]])
    return ((x + 0.5) * size / W, (y + 0.5) * size / HH, size * 0.4 / W)


OAK, RED, WHITE, SEA, STONE = patch((0.5, 0.33, 0.22)), patch((0.6, 0.08, 0.1)), patch((0.93, 0.93, 0.93)), patch((0.18, 0.43, 0.44)), patch((0.68, 0.68, 0.69), 48)
DARK, GLASS, COPPER, TAN = patch((0.2, 0.2, 0.22), 12), patch((0.95, 0.5, 0.05), 6), patch((0.85, 0.5, 0.4), 12), patch((0.42, 0.26, 0.17), 16)
for f in bm.faces:
    if all((v.co - Vector((0, -0.35, 7.86))).length < 0.3 for v in f.verts):
        for l in f.loops: l[uvl].uv = (COPPER[0] + l.vert.co.x * COPPER[2], COPPER[1] + (l.vert.co.z - 7.8) * COPPER[2])
extra = {'house': [], 'foot': []}


def add(where, tint, build, at=(0, 0, 0), turn=0.0, tilt=0.0):
    """A small part of its own: build(bm) makes it round the origin, painted from one patch (its own grain, light above, dark below)."""
    t = bmesh.new(); build(t); t.normal_update(); u = t.loops.layers.uv.new('UVMap')
    lo = [min(v.co[i] for v in t.verts) for i in range(3)]; hi = [max(v.co[i] for v in t.verts) for i in range(3)]
    for f in t.faces:
        ax = 0 if abs(f.normal.x) < 0.7 else 1
        for l in f.loops:
            p = l.vert.co; a_ = (p[ax] - lo[ax]) / max(hi[ax] - lo[ax], 1e-4); b_ = (p.z - lo[2]) / max(hi[2] - lo[2], 1e-4)
            l[u].uv = (tint[0] + (a_ * 2 - 1) * tint[2], tint[1] + (b_ * 2 - 1) * tint[2])
    t.transform(Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X'))
    me = bpy.data.meshes.new('part'); t.to_mesh(me); t.free(); extra[where].append(me)


def box(w, d, h, bev=0.03, z=0.0, seg=1):
    def f(t):
        bmesh.ops.create_cube(t, size=1); t.transform(Matrix.Translation((0, 0, z + h / 2)) @ Matrix.Diagonal((w, d, h, 1)))
        if bev: bmesh.ops.bevel(t, geom=t.edges[:], offset=bev, segments=seg, affect='EDGES')
    return f


def turned(prof, n=10, x=1.0):
    """A turned shape from (radius, height) pairs."""
    def f(t):
        rows = [[t.verts.new((rr * math.cos(2 * math.pi * i / n) * x, rr * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for rr, z in prof]
        for p, q in zip(rows, rows[1:]):
            for i in range(n): t.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]))
        t.faces.new(rows[-1]); t.faces.new(rows[0][::-1])
    return f


def lid(w, d, h, z, n=6):
    """The round lid of a trunk, along x."""
    def f(t):
        ends = [[t.verts.new((s * w / 2, -d / 2 * math.cos(math.pi * i / n), z + h * math.sin(math.pi * i / n))) for i in range(n + 1)] for s in (-1, 1)]
        for i in range(n): t.faces.new((ends[0][i], ends[1][i], ends[1][i + 1], ends[0][i + 1]))
        t.faces.new(ends[0][::-1]); t.faces.new(ends[1])
        bmesh.ops.recalc_face_normals(t, faces=t.faces[:])
    return f


def lantern(x, y, z, where='house'):
    add(where, DARK, box(0.07, 0.62, 0.07, 0.015), (x, y + 0.24, z + 0.62))
    add(where, DARK, box(0.04, 0.04, 0.2, 0), (x, y, z + 0.44))
    add(where, DARK, turned([(0.19, 0.3), (0.05, 0.46)], 6), (x, y, z))
    add(where, GLASS, turned([(0.1, 0.02), (0.145, 0.3)], 6), (x, y, z))
    add(where, DARK, turned([(0.09, -0.06), (0.13, 0.03)], 6), (x, y, z))


for s in (-1, 1): lantern(s * 1.37, -0.52, 1.62)


def flag(x, y, z, high):
    """A plain forked flag on a straight pole on the ridge: seen from every side."""
    def pole(t): turned([(0.055, -0.3), (0.04, high)], 6)(t); t.transform(Matrix.Translation((x, y, z)))
    add('house', OAK, pole)
    def knob(t): bmesh.ops.create_icosphere(t, subdivisions=1, radius=0.1, matrix=Matrix.Translation((x, y, z + high)))
    add('house', COPPER, knob)
    cols, long_ = 5, 1.25
    at = lambda i: Vector((x - 0.72 * long_ * i / cols, y - 0.69 * long_ * i / cols - 0.09 * math.sin(i * 1.5), z + high - 0.12 - 0.05 * i + 0.04 * math.sin(i * 1.5)))
    def strip(i0, i1):
        def f(t):
            for side in (1,):   # one leaf: the game draws both sides
                rows = []
                for i in range(i0, i1 + 1):
                    p = at(i); h = 0.62 - 0.03 * i; mid = p - Vector((0, 0, h / 2))
                    if i == cols: mid = at(i - 0.7) - Vector((0, 0, h / 2))
                    rows.append([t.verts.new(p), t.verts.new(mid), t.verts.new(p - Vector((0, 0, h)))])
                for p, q in zip(rows, rows[1:]):
                    for j in (0, 1): t.faces.new([p[j], q[j], q[j + 1], p[j + 1]][::1 if side else -1])
        return f
    add('house', RED, strip(0, 3)); add('house', WHITE, strip(3, cols))


ry = (0.015 + 0.222) * HEIGHT + 0.12
flag(-1.85, ry, 8.2, 1.7); flag(0.3, ry, 8.2, 1.7)
# A guest has just arrived: a round-lidded trunk, a case and a hat box on top, a bag beside it. Left of the door, on cells nobody walks on.
tx, ty = -2.2, -0.42
add('foot', TAN, box(0.95, 0.56, 0.4, 0.03), (tx, ty, 0.02)); add('foot', OAK, lid(0.93, 0.55, 0.22, 0.42), (tx, ty, 0))
for q in (-0.28, 0.28):
    add('foot', DARK, box(0.08, 0.6, 0.42, 0), (tx + q, ty, 0.02)); add('foot', DARK, lid(0.08, 0.59, 0.24, 0.43), (tx + q, ty, 0))
add('foot', COPPER, box(0.12, 0.05, 0.13, 0), (tx, ty - 0.29, 0.34))
add('foot', RED, box(0.62, 0.36, 0.2, 0.04), (tx - 0.05, ty, 0.62), 0.16)
add('foot', TAN, box(0.07, 0.38, 0.22, 0), (tx - 0.2, ty - 0.025, 0.61), 0.16); add('foot', TAN, box(0.07, 0.38, 0.22, 0), (tx + 0.1, ty + 0.024, 0.61), 0.16)
add('foot', SEA, turned([(0.19, 0), (0.19, 0.17)], 12), (tx - 0.02, ty, 0.82)); add('foot', WHITE, turned([(0.21, 0.13), (0.21, 0.21), (0.18, 0.24)], 12), (tx - 0.02, ty, 0.82))
add('foot', SEA, box(0.46, 0.28, 0.42, 0.07), (tx + 0.78, ty - 0.06, 0), -0.25)
add('foot', TAN, box(0.48, 0.3, 0.07, 0), (tx + 0.78, ty - 0.06, 0.25), -0.25)
add('foot', TAN, box(0.2, 0.05, 0.1, 0), (tx + 0.78, ty - 0.06, 0.4), -0.25)

# ---- The foot: the lowest slice of the house, closed on top -------------------------------------------------------------------------------------
fm = bm.copy(); fu = fm.loops.layers.uv[0]
# The house itself stands open: the two leaves swung out, the warm hall behind them (one glowing panel; hotelModel3d.ts lights it).
bmesh.ops.delete(bm, geom=[f for f in deep if f.is_valid], context='FACES')
ARCH = [(0.79, 0.94), (0.77, 1.13), (0.7, 1.33), (0.54, 1.5), (0.37, 1.585), (0.2, 1.64), (0, 1.66)]
hall = bm.faces.new([bm.verts.new((x, 0.2, z)) for x, z in [(-0.82, 0.0), (0.82, 0.0)] + [(x + 0.03, z + 0.02) for x, z in ARCH[:-1]] + [(0, 1.69)] + [(-x - 0.03, z + 0.02) for x, z in ARCH[-2::-1]]])
for l in hall.loops: l[uvl].uv = GLASS[:2]
for sd in (-1, 1):
    pts = [(0.01, 0.04), (0.78, 0.04)] + [(x - 0.01, z - 0.02) for x, z in ARCH[:-1]] + [(0.01, 1.64)]
    turn_ = Matrix.Translation((sd * 0.79, 0.04, 0)) @ Matrix.Rotation(sd * math.radians(74), 4, 'Z') @ Matrix.Translation((-sd * 0.79, 0, 0))
    uv_ = lambda x, z: tuple(float(t) for t in np.array([x, z, 1]) @ DOOR)
    rows = [[bm.verts.new(turn_ @ Vector((sd * x, y, z))) for x, z in pts] for y in (-0.04, 0.04)]
    for row, want in zip(rows, (-1, 1)):
        f = bm.faces.new(row); f.normal_update()
        if f.normal.dot(turn_.to_3x3() @ Vector((0, want, 0))) < 0: f.normal_flip()
        for l in f.loops: x, z = pts[row.index(l.vert)]; l[uvl].uv = uv_(sd * x, z)
    mid = turn_ @ Vector((sd * 0.4, 0, 0.8))
    for i in range(len(pts)):
        j = (i + 1) % len(pts); f = bm.faces.new((rows[0][i], rows[0][j], rows[1][j], rows[1][i])); f.normal_update()
        if f.normal.dot(f.calc_center_median() - mid) < 0: f.normal_flip()
        for l in f.loops: l[uvl].uv = OAK[:2]
cut = bmesh.ops.bisect_plane(fm, geom=fm.verts[:] + fm.edges[:] + fm.faces[:], plane_co=(0, 0, FOOT), plane_no=(0, 0, 1), clear_outer=True)
xs = [v.co.x for v in fm.verts if v.co.z > FOOT - 0.01]; ys = [v.co.y for v in fm.verts if v.co.z > FOOT - 0.01 and v.co.x < -1.3]
x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); print('FOOT', x0, x1, y0, y1)
# The cap wears the side wall's stones: their patch is found by looking straight at the wall.
side = max((f for f in fm.faces if f.normal.x > 0.95), key=lambda f: f.calc_area())
l3 = [l for l in side.loops][:3]; P = [Vector((l.vert.co.y, l.vert.co.z)) for l in l3]; U = [l[fu].uv.copy() for l in l3]
M = Matrix((P[1] - P[0], P[2] - P[0])).transposed().inverted(); D1, D2 = U[1] - U[0], U[2] - U[0]
def stones(a, b_):
    s = M @ (Vector((a, b_)) - P[0]); return U[0] + D1 * s.x + D2 * s.y
ym, zs = (y0 + y1) / 2, 0.5
nx = max(1, round((x1 - x0) / (FOOT - 0.06)));
for i in range(nx):
    a, b_ = x0 + (x1 - x0) * i / nx, x0 + (x1 - x0) * (i + 1) / nx
    front = 0.4 if a < 0.85 and b_ > -0.85 else y0
    f = fm.faces.new([fm.verts.new(p) for p in ((a, front, FOOT - 0.004), (b_, front, FOOT - 0.004), (b_, y1, FOOT - 0.004), (a, y1, FOOT - 0.004))])
    q = [(y0 + 0.75, 0.03), (y0 + 0.75, FOOT - 0.03), (y1 - 0.75, FOOT - 0.03), (y1 - 0.75, 0.03)]
    for l, (yy, zz) in zip(f.loops, q): l[fu].uv = stones(yy, zz)

final = bpy.data.materials.new('hotel'); final.use_nodes = True
p = final.node_tree.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = 0.9; p.inputs['Metallic'].default_value = 0
t = final.node_tree.nodes.new('ShaderNodeTexImage'); t.image = pic; final.node_tree.links.new(t.outputs[0], p.inputs['Base Color']); final.use_backface_culling = True


def done(name, b_, parts):
    for me in parts: b_.from_mesh(me)
    me = bpy.data.meshes.new(name); b_.to_mesh(me); b_.free()
    while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[1])
    for f in me.polygons: f.material_index = 0
    q = bpy.data.objects.new(name, me); S.collection.objects.link(q); me.materials.append(final)
    bpy.ops.object.select_all(action='DESELECT'); q.select_set(True); bpy.context.view_layer.objects.active = q
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    print('PART', name, 'tris', sum(len(f.vertices) - 2 for f in me.polygons), 'box', [round(min(v.co[i] for v in me.vertices), 2) for i in range(3)], [round(max(v.co[i] for v in me.vertices), 2) for i in range(3)])


bpy.data.objects.remove(o)
done('hotel_voet', fm, extra['foot'])
done('hotel', bm, [])
los = bmesh.new(); los.loops.layers.uv.new('UVMap'); done('klein', los, extra['house'] + extra['foot'])
# ---- What nobody can ever see goes: the camera turns freely but keeps its tilt, and from behind the whole house sinks (northBacks.ts LOOKS). The house
# itself and the castle's gate and wall stand in the way.
rays = [Vector((math.sin(a) * math.sqrt(1 - up * up), -math.cos(a) * math.sqrt(1 - up * up), up)) for up in (0.38, 0.5, 0.68) for a in [(i - 9) / 9 * math.radians(96) for i in range(19)]]
bpy.ops.import_scene.gltf(filepath=CASTLE); full = bmesh.new()
for n, at_ in (('hotel', Matrix()), ('klein', Matrix()), ('poort', Matrix.Translation((5, 0.55, 0))), ('muur_west', Matrix.Translation((-19, 0.7, 0)))):   # castleModel3d.ts CASTLE_PLACES, from the door
    q = bpy.data.objects[n]; me = q.data.copy(); me.transform(at_ @ q.matrix_world); full.from_mesh(me)
full.normal_update(); way = BVHTree.FromBMesh(full); full.free()
def seen_(f):
    c_, vs, n_ = f.calc_center_median(), [v.co for v in f.verts], f.normal
    k0 = max(2, math.ceil(math.sqrt(f.calc_area()) / 0.18))   # a big face is looked at in many spots
    spots = [c_] + [c_.lerp(a.lerp(b_, j / k0), i / k0 * 0.96) for a, b_ in zip(vs, vs[1:] + vs[:1]) for i in range(1, k0 + 1) for j in range(k0)]
    for d in rays:
        k_ = n_.dot(d)
        if abs(k_) > 0.03 and any(way.ray_cast(p_ + n_ * math.copysign(0.004, k_) + d * 0.004, d)[0] is None for p_ in spots): return True
    return False
def tidy(name, want=None, of=None):
    q = bpy.data.objects[of or name]
    if of: q = q.copy(); q.data = q.data.copy(); q.name = q.data.name = name; S.collection.objects.link(q)
    n = lambda: sum(len(f.vertices) - 2 for f in q.data.polygons); was = n()
    t = bmesh.new(); t.from_mesh(q.data); t.normal_update()
    if not of:
        bmesh.ops.delete(t, geom=[f for f in t.faces if not seen_(f)], context='FACES')
        bmesh.ops.remove_doubles(t, verts=t.verts, dist=0.004)
        bmesh.ops.dissolve_limit(t, angle_limit=math.radians(2), verts=t.verts, edges=t.edges, delimit={'UV', 'MATERIAL'}); bmesh.ops.triangulate(t, faces=t.faces)
    t.to_mesh(q.data); t.free(); print('PART seen', name, was, n())
    bpy.ops.object.select_all(action='DESELECT'); q.select_set(True); bpy.context.view_layer.objects.active = q
    if want and n() > want:
        g = q.vertex_groups.new(name='free')   # the flowers on the balcony are looked at from close by: they keep their leaves
        flowers = [v.index for v in q.data.vertices if v.co.y < -0.12 and 2.72 < v.co.z < 3.3 and abs(v.co.x) < 1.0]
        g.add(list(set(range(len(q.data.vertices))) - (set(flowers) if name == 'hotel_' else set())), 1.0, 'REPLACE'); print('PART flowers', len(flowers))
        d = q.modifiers.new('d', 'DECIMATE'); d.ratio = want / n(); d.vertex_group = 'free'; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35)); print('PART', name, n()); return n()
def put_on(name, small):
    bpy.ops.object.select_all(action='DESELECT'); bpy.data.objects[small].select_set(True); q = bpy.data.objects[name]; q.select_set(True); bpy.context.view_layer.objects.active = q; bpy.ops.object.join()
bits = tidy('klein'); tidy('hotel'); far = tidy('klein_ver', 200, 'klein')
tidy('hotel_ver', FAR_TRIS - far, 'hotel'); tidy('hotel_', TRIS - bits, 'hotel')
bpy.data.objects.remove(bpy.data.objects['hotel']); bpy.data.objects['hotel_'].name = 'hotel'
put_on('hotel_ver', 'klein_ver'); put_on('hotel', 'klein')
for x in list(bpy.data.objects):
    if x.name not in ('hotel', 'hotel_voet', 'hotel_ver'): bpy.data.objects.remove(x)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_yup=True, export_apply=True)
print('OUT', OUT)
