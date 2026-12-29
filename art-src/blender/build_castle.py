# THE CASTLE (29 Dec, owner: "make the castle again, in Meshy if that helps"): gatehouse, keep and round tower come from Meshy (drawn first, then modelled),
# the wall with its covered walk is built here out of the same drawing. Everything lies on ONE picture, no crenels anywhere: all is under a roof.
# Run: blender -b -P art-src/blender/build_castle.py -- <source dir> <out.glb> [texture size]
# Source dir: ruw/{burcht,poort,toren}.glb, invoer/delen-1.png (the drawn sheet), muur-strook.png (six bays of the wall, made to repeat).
# Blender axes: x right, -y = the town side (three +z), z up. Every object stands with its middle on 0,0,0; the walls carry their town x.
import bpy, bmesh, sys, math
import numpy as np
from mathutils import Vector

SRC, OUT, *REST = sys.argv[sys.argv.index('--') + 1:]
SIZE = int(REST[0]) if REST else 2048
# name: height in cells, triangles it may cost
PARTS = {'poort': (7.0, 2300), 'burcht': (11.8, 2300), 'toren': (7.4, 920), 'toren_ver': (6.4, 400)}   # toren_ver = the far one, on the second wall
BAY, STRIP_PX, STRIP_H, REPS = 1.61, 578, 273, 3   # one bay of the wall in cells; the strip in pixels; how often it lies across the picture
WALL_V = REPS and (STRIP_H / (STRIP_PX * REPS))     # the wall's share of the picture's height
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def image_material(name, img):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    i = t.nodes.new('ShaderNodeTexImage'); i.image = img; i.name = 'src'
    uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'src'
    e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(uv.outputs[0], i.inputs[0]); t.links.new(i.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0])
    return m


def quad(bm, uvl, pts, uvs, mat=0):
    f = bm.faces.new([bm.verts.new(p) for p in pts]); f.material_index = mat
    for l, u in zip(f.loops, uvs): l[uvl].uv = u
    return f


def drop_unseen(bm):
    """Meshy's parts are full of floors and inner walls: a face no camera in the town can see goes (rays from three spots on it, to the sky side only)."""
    from mathutils.bvhtree import BVHTree
    bm.normal_update(); bm.faces.ensure_lookup_table()
    whole = [[v.co.copy() for v in f.verts] for f in bm.faces]
    whole += [[Vector((p.x, -p.y, p.z)) for p in f] for f in whole]
    flat = [p for f in whole for p in f]; idx, n = [], 0
    for f in whole: idx.append(list(range(n, n + len(f)))); n += len(f)
    tree = BVHTree.FromPolygons(flat, idx)
    dirs = [Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) for e in (0.05, 0.35, 0.65, 0.95) for a in [i * math.pi / 12 for i in range(24)]]
    dead = []
    for f in bm.faces:
        c = f.calc_center_median(); spots = [c] + [c.lerp(v.co, 0.8) for v in f.verts]
        if not any(f.normal.dot(d) > 0.05 and tree.ray_cast(p + f.normal * 1e-4 + d * 1e-4, d)[0] is None for p in spots for d in dirs): dead.append(f)
    print('UNSEEN', len(dead), 'of', len(bm.faces)); bmesh.ops.delete(bm, geom=dead, context='FACES')


def lighten(o, img, want, whole=None):
    """Fewer triangles, but the corners of windows and slits stay where they are (they are found by their colour in the picture)."""
    W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
    uv = o.data.uv_layers['src'].data; keep = set()
    for f in o.data.polygons:
        if f.material_index: keep.update(f.vertices); continue
        u = sum((uv[i].uv for i in f.loop_indices), Vector((0, 0))) / len(f.loop_indices)
        q = px[int(u.y * H) % H, int(u.x * W) % W, :3]; hi, lo = float(q.max()), float(q.min())
        if (hi < 0.13 or (hi > 0.55 and lo < hi * 0.2 and q[0] > q[2] * 3 and q[1] > lo * 1.6)) and f.area < 0.004: keep.update(f.vertices)
    if whole: keep.update(v.index for v in o.data.vertices if whole(v.co))
    best = None
    for flip in (False, True):
        only(o); bpy.ops.object.duplicate(); c = bpy.context.view_layer.objects.active
        g = c.vertex_groups.new(name='k'); g.add(list(range(len(c.data.vertices))), 0.0, 'REPLACE'); g.add(list(keep), 1.0, 'REPLACE')
        at = [c.data.vertices[i].co.copy() for i in keep]
        m = c.modifiers.new('d', 'DECIMATE'); m.vertex_group = 'k'; m.invert_vertex_group = flip; m.vertex_group_factor = 60; m.ratio = min(1, want / tris(c))
        bpy.ops.object.modifier_apply(modifier='d')
        now = {tuple(round(x, 4) for x in v.co) for v in c.data.vertices}; stay = sum(tuple(round(x, 4) for x in p) in now for p in at)
        print('KEEP', o.name, flip, stay, 'of', len(at), 'tris', tris(c))
        if best is None or stay > best[0]:
            if best: bpy.data.objects.remove(best[1])
            best = (stay, c)
        else: bpy.data.objects.remove(c)
    o.data = best[1].data; o.vertex_groups.clear(); bpy.data.objects.remove(best[1])


# Where nothing may be simplified: the tower's gallery and slits.
WHOLE = {'toren': lambda x, y, z: 0.2 < z < 0.38 or 0.48 < z < 0.66 or z > 0.95, 'poort': lambda x, y, z: z > 0.95, 'toren_ver': lambda x, y, z: z > 0.9}


def gallery(o, bm, z0):
    """The gatehouse's own galleries came out torn: both get the whole one of the round tower, on their size."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/ruw/toren.glb')
    new = [x for x in bpy.data.objects if x not in before]; t = next(x for x in new if x.type == 'MESH')
    M = t.matrix_world.copy(); P = [M @ v.co for v in t.data.vertices]; low_ = min(p.z for p in P)
    o.data.materials.append(image_material('gallery', next(n.image for n in t.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image))); mat = len(o.data.materials) - 1
    old = [f for f in bm.faces if all(0.45 < v.co.z - z0 < 0.605 and math.hypot(abs(v.co.x) - 0.313, v.co.y) < 0.2 and abs(v.co.x) > 0.132 for v in f.verts)]
    bmesh.ops.delete(bm, geom=old, context='FACES')
    uvl = bm.loops.layers.uv[0]; uv = t.data.uv_layers[0].data; n = 0
    for f in t.data.polygons:
        pts = [P[i] for i in f.vertices]
        zs = [p.z - low_ for p in pts]
        if min(zs) < 0.478 or max(zs) > (0.7 if min(zs) < 0.57 else 0.637) or max(math.hypot(p.x, p.y) for p in pts) > 0.252 or sum(p.y for p in pts) > 0.001: continue
        for c in (-0.313, 0.313):
            quad(bm, uvl, [(c + p.x * 0.735, min(0, p.y * 0.735), z0 + 0.455 + (p.z - low_ - 0.486) * 0.95) for p in pts], [uv[i].uv.copy() for i in f.loop_indices], mat); n += 1
    print('PART gallery out', len(old), 'in', n)
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if any(f.material_index == mat for f in v.link_faces)], dist=1e-5)
    for x in new: bpy.data.objects.remove(x)


def half(name):
    """The town half of a Meshy part, on its own size and light enough; its mirror image makes the back."""
    height, budget = PARTS[name]
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/ruw/{name.split("_")[0]}.glb')
    o = next(x for x in bpy.data.objects if x not in before and x.type == 'MESH')
    o.data.transform(o.matrix_world); o.parent = None; o.matrix_world.identity(); o.name = name
    o.data.uv_layers[0].name = 'src'
    img = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
    o.data.materials.clear(); o.data.materials.append(image_material(name, img))
    z0 = min(v.co.z for v in o.data.vertices); size = max(v.co.z for v in o.data.vertices) - z0
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_outer=True)
    if name == 'burcht':
        # Meshy left the timber storey open at both ends: two drawn panels close it (three bays of the front).
        sheet = bpy.data.images.load(f'{SRC}/invoer/delen-1.png'); o.data.materials.append(image_material('sheet', sheet))
        uvl = bm.loops.layers.uv[0]; W, H = 1536, 1024
        lo, hi = z0 + 0.300, z0 + 0.462
        for x, s in ((-0.4165, -1), (0.2865, 1)):
            a, b = (x, 0, lo), (x, 0, hi); c, d = (x, -0.222, lo), (x, -0.222, hi)
            u0, u1, um = 966 / W, 1230 / W, 1098 / W
            v0, v1 = 1 - 397 / H, 1 - 301 / H
            p, u = ([a, b, d, c], [(um, v0), (um, v1), (u1, v1), (u1, v0)])
            if s > 0: p, u = p[::-1], u[::-1]
            f = quad(bm, uvl, p, u, 1); f.normal_update()
            if f.normal.x * s < 0: f.normal_flip()
        # The corner stones beside the hotel came out ragged: one clean stone pillar in their place, on the block that is already there.
        o.data.materials.append(image_material('strip', bpy.data.images.load(f'{SRC}/muur-strook.png')))
        near = lambda v: v.co.x < -0.345 and v.co.y < -0.155 and 0.085 < v.co.z - z0 < 0.3
        seen_ = [v for v in bm.verts if near(v)]
        X, Y = min(v.co.x for v in seen_ if v.co.z - z0 > 0.12), min(v.co.y for v in seen_ if v.co.z - z0 > 0.12)
        gone = [f for f in bm.faces if all(near(v) for v in f.verts) and f.calc_area() < 0.006]
        print('PART corner', round(X, 3), round(Y, 3), 'out', len(gone)); bmesh.ops.delete(bm, geom=gone, context='FACES')
        w, a, b = 0.07, z0 + 0.07, z0 + 0.3
        for (x0, y0), (x1, y1), u0 in (((X, Y), (X + w, Y), 300), ((X, Y + w), (X, Y), 250), ((X + w, Y), (X + w, Y + w), 200), ((X + w, Y + w), (X, Y + w), 150)):
            quad(bm, uvl, [(x0, y0, a), (x1, y1, a), (x1, y1, b), (x0, y0, b)], [(u0 / 578, 1 - 238 / 273), ((u0 + 50) / 578, 1 - 238 / 273), ((u0 + 50) / 578, 1 - 134 / 273), (u0 / 578, 1 - 134 / 273)], len(o.data.materials) - 1)
    if name == 'poort':
        # The drawn portcullis goes: the game hangs its own one there, up or down.
        seen = set()
        for v0 in list(bm.verts):
            if v0 in seen: continue
            piece, todo = [], [v0]; seen.add(v0)
            while todo:
                v = todo.pop(); piece.append(v)
                for e in v.link_edges:
                    w = e.other_vert(v)
                    if w not in seen: seen.add(w); todo.append(w)
            if all(abs(v.co.x) < 0.15 and 0.17 < v.co.z - z0 < 0.41 for v in piece):
                print('PORTCULLIS piece', len(piece)); bmesh.ops.delete(bm, geom=piece, context='VERTS')
        gallery(o, bm, z0)
    # The knobs on the roofs came out pink: they are turned oak, their picture taken from the brownest beam of the same piece.
    uvl = bm.loops.layers.uv[0]; pics = []
    for m in o.data.materials:
        im = next(n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'); a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); pics.append(a.reshape(im.size[1], im.size[0], -1))
    middle = lambda f: sum((l[uvl].uv for l in f.loops), Vector((0, 0))) / len(f.loops)
    def shade(f):
        a = pics[f.material_index]; u = middle(f); x, y = int(u.x % 1 * a.shape[1]), int(u.y % 1 * a.shape[0]); return a[max(0, y - 3):y + 4, max(0, x - 3):x + 4, :3].mean((0, 1))
    oak = min((f for f in bm.faces if f.calc_area() > 1e-5), key=lambda f: abs(shade(f) - np.array((0.40, 0.24, 0.13))).sum()); u, mi = middle(oak), oak.material_index
    knob = [f for f in bm.faces if f.calc_center_median().z - z0 > 0.9 and shade(f)[0] > shade(f)[2] * 1.2]
    for f in knob:
        f.material_index = mi
        for l in f.loops: l[uvl].uv = u + Vector((l.vert.co.x % 0.1, l.vert.co.y % 0.1)) * 0.03
    print('PART knob', len(knob), 'oak', shade(oak).round(2))
    drop_unseen(bm)
    if name == 'poort':
        # Between the gable's beams Meshy left holes: a plaster panel behind them, its colour from the drawn sheet.
        sheet = bpy.data.images.load(f'{SRC}/invoer/delen-1.png'); o.data.materials.append(image_material('sheet', sheet)); uvl = bm.loops.layers.uv[0]
        pts = [(-0.15, 0.465), (0.15, 0.465), (0.14, 0.545), (0, 0.685), (-0.14, 0.545)]
        quad(bm, uvl, [(x, -0.052, z0 + z) for x, z in pts], [((979 + (x + 0.15) * 23) / 1536, 1 - (366 - (z - 0.465) * 30) / 1024) for x, z in pts], len(o.data.materials) - 1)
    bm.to_mesh(o.data); bm.free()
    lighten(o, img, budget // 2, WHOLE.get(name) and (lambda p: WHOLE[name](p.x, p.y, p.z - z0)))
    k = height / size
    bm = bmesh.new(); bm.from_mesh(o.data)
    for v in bm.verts:
        if any(e.is_boundary for e in v.link_edges) and v.co.y > -0.012: v.co.y = 0
        v.co = Vector((v.co.x * k, v.co.y * k, (v.co.z - z0) * k))
    dead = [f for f in bm.faces if f.calc_area() < 1e-6 or all(v.co.z < 0.02 for v in f.verts)]
    bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.to_mesh(o.data); bm.free()
    o.data.uv_layers.new(name='atlas'); o.data.uv_layers['atlas'].active = True
    return o


objs = [half(n) for n in PARTS]
# ---- One picture: the islands packed above the wall strip, then painted over from the Meshy pictures -------------------------------------
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=False, margin=0.004)
bpy.ops.object.mode_set(mode='OBJECT')
free = 1 - WALL_V
lo = min(l.uv.y for o in objs for l in o.data.uv_layers['atlas'].data); hi = max(l.uv.y for o in objs for l in o.data.uv_layers['atlas'].data)
print('PACK', round(lo, 3), round(hi, 3))
for o in objs:
    for l in o.data.uv_layers['atlas'].data: l.uv.y = WALL_V + 0.003 + l.uv.y * (free - 0.006)
pic = bpy.data.images.new('castle', SIZE, SIZE, alpha=False)
for m in bpy.data.materials:
    if m.node_tree and 'src' in m.node_tree.nodes:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = pic; m.node_tree.nodes.active = t; t.name = 'bake'
S.render.engine = 'CYCLES'; S.cycles.samples = 1; S.cycles.device = 'CPU'
S.render.bake.margin = 6; S.render.bake.use_clear = True
bpy.ops.object.bake(type='EMIT')

px = np.empty(SIZE * SIZE * 4, np.float32); pic.pixels.foreach_get(px); px = px.reshape(SIZE, SIZE, 4)
strip = bpy.data.images.load(f'{SRC}/muur-strook.png')
sp = np.empty(STRIP_PX * STRIP_H * 4, np.float32); strip.pixels.foreach_get(sp); sp = sp.reshape(STRIP_H, STRIP_PX, 4)
rows = int(SIZE * WALL_V)
yy = np.linspace(0, STRIP_H - 1, rows); xx = (np.arange(SIZE) / SIZE * REPS * STRIP_PX) % STRIP_PX
y0 = yy.astype(int); y1 = np.minimum(y0 + 1, STRIP_H - 1); x0 = xx.astype(int); x1 = (x0 + 1) % STRIP_PX
fy, fx = (yy - y0)[:, None, None], (xx - x0)[None, :, None]
px[:rows] = (sp[y0][:, x0] * (1 - fx) + sp[y0][:, x1] * fx) * (1 - fy) + (sp[y1][:, x0] * (1 - fx) + sp[y1][:, x1] * fx) * fy
# TRUE COLOURS (owner: never a yellow cast): the pale stones and the plaster are pulled to neutral, and stone, slate and oak are each brought to the
# colour the town already has (CASTLE in client/src/three/square/buildingParts3d.ts). Cloth and lit panes keep theirs.
for part in (slice(0, rows), slice(rows, SIZE)):
    c = px[part, :, :3]; mx, mn = c.max(-1), c.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-4)
    r_, g_, b_ = c[..., 0], c[..., 1], c[..., 2]
    painted = mx > 0.02
    warm = (r_ >= g_) & (g_ >= b_)
    pane = warm & (sat > 0.8) & (mx > 0.55)
    hue = (g_ - b_) / np.maximum(r_ - b_, 1e-4)   # 1 = yellow, 0 = red
    slate = painted & (b_ > r_ * 1.25) & (b_ >= g_)
    # How much of a pixel is stone or plaster: all of it when pale, none when it is wood.
    k = np.where(slate | pane, 0, np.maximum(np.clip((np.where(hue > 0.56, 0.46, np.where(mx > 0.55, 0.5, 0.36)) - sat) / 0.13, 0, 1), np.where(warm, np.clip((0.82 - sat) / 0.1, 0, 1) * np.clip((mx - 0.62) / 0.1, 0, 1) * np.clip((hue - 0.52) / 0.08, 0, 1), 0)))
    grey = c @ np.array([0.3, 0.55, 0.15], np.float32)
    stone = painted & (k > 0.6) & (grey > 0.2) & (grey < 0.8)
    oak = painted & warm & (k < 0.3) & ~pane & (mx > 0.15) & (hue > 0.3)
    print('MEAN stone', round(float(grey[stone].mean()), 3), 'slate', [round(float(x), 3) for x in c[slate].mean(0)], 'oak', [round(float(x), 3) for x in c[oak].mean(0)])
    lift = 0.68 / float(grey[stone].mean())
    neutral = np.clip(grey, 0, 1) ** (1 / max(1, lift ** 1.6))
    neutral = np.clip(neutral * 1.02, 0, 0.97)[..., None] * np.array([0.985, 0.995, 1.02], np.float32)
    own = c.copy()
    # Every roof the same blue: the slow light and dark that was painted in is evened out, the slates themselves stay.
    lum = np.where(slate, c.mean(-1), 0); w = slate.astype(np.float32)
    def soft(a, r=int(SIZE / 40)):
        for ax in (0, 1):
            t = np.cumsum(np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode='edge').astype(np.float64), ax)
            a = np.take(t, range(2 * r + 1, t.shape[ax]), ax) - np.take(t, range(0, t.shape[ax] - 2 * r - 1), ax)
        return a
    even = (soft(lum) / np.maximum(soft(w), 1))[slate]
    own[slate] = np.array([0.225, 0.36, 0.55], np.float32) * (lum[slate] / np.maximum(even, 0.03)).clip(0.3, 1.7)[:, None] * (c[slate] / c[slate].mean(0) / (lum[slate] / c[slate].mean())[:, None]).clip(0.85, 1.15)
    own[oak] *= np.array([0.53, 0.35, 0.23], np.float32) / c[oak].mean(0)
    k = (k * 0.93)[..., None]
    px[part, :, :3] = np.clip(own * (1 - k) + neutral * k, 0, 1)
px[..., 3] = 1
pic.pixels.foreach_set(px.ravel()); pic.update(); pic.pack()

final = bpy.data.materials.new('castle'); final.use_nodes = True
b = final.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.9; b.inputs['Metallic'].default_value = 0
t = final.node_tree.nodes.new('ShaderNodeTexImage'); t.image = pic; final.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
final.use_backface_culling = True


def finish(o, angle=38):
    o.data.materials.clear(); o.data.materials.append(final)
    for p in o.data.polygons: p.material_index = 0
    only(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle)); print('PART', o.name, tris(o))


for o in objs:
    o.data.uv_layers.remove(o.data.uv_layers['src'])
    only(o); m = o.modifiers.new('m', 'MIRROR'); m.use_axis = (False, True, False); m.use_clip = True; m.merge_threshold = 0.01
    bpy.ops.object.modifier_apply(modifier='m'); finish(o)

# ---- The wall: stone under a covered walk ------------------------------------------------------------------------------------------------
PX_M = STRIP_PX / 6 / BAY
U = lambda x: x / (6 * BAY * REPS)
V = lambda py: (STRIP_H - (py - 697)) / STRIP_H * WALL_V   # py = the row in the drawn sheet
H = lambda py: (970 - py) / PX_M
EDGE = 0.0012


def wall(name, x0, x1, sides=(-1, 1)):
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('atlas')

    def band(s, y0, z0, y1, z1, p0, p1, a=x0, b=x1, flat=None):
        """A long face from height z0 (row p0) to z1 (row p1) on side s."""
        pts = [(a, s * y0, z0), (b, s * y0, z0), (b, s * y1, z1), (a, s * y1, z1)]
        uvs = [(U(a), V(p0) + EDGE), (U(b), V(p0) + EDGE), (U(b), V(p1) - EDGE), (U(a), V(p1) - EDGE)]
        if flat: uvs = [flat] * 4
        if s > 0: pts, uvs = pts[::-1], uvs[::-1]
        quad(bm, uvl, pts, uvs)

    dark, oak, plank = (U(0) + 45 / STRIP_PX / REPS, V(765)), (U(0) + 60 / STRIP_PX / REPS, V(819)), (U(0) + 60 / STRIP_PX / REPS, V(800))
    for s in sides:
        band(s, 0.55, 0, 0.55, 0.42, 970, 945)
        band(s, 0.55, 0.42, 0.45, 0.52, 945, 939)
        band(s, 0.45, 0.52, 0.45, H(827), 939, 827)
        band(s, 0.57, H(827), 0.57, H(808), 827, 808)              # the oak beam
        band(s, 0.57, H(808), 0.53, H(808) + 0.03, 0, 0, flat=oak)
        band(s, 0.53, H(808) + 0.03, 0.53, H(786), 808, 786)       # the plank rail
        band(s, 0.53, H(786), 0.36, H(786), 0, 0, flat=oak)
        band(s, 0.2, H(786) - 0.1, 0.2, H(745), 0, 0, flat=dark)   # deep in the walk
        posts = [(k * STRIP_PX + q) / PX_M for k in range(-2, 8) for q in (17, 119, 217, 315, 413, 507)]  # where the drawing has its posts
        for xm in [x for x in posts if x0 + 0.2 < x < x1 - 0.2]:
            w, uu = 0.15, U(xm)
            band(s, 0.53, H(786), 0.53, H(745), 786, 748, xm - w, xm + w)
            for e in (-1, 1):
                pts = [(xm + e * w, s * 0.53, H(786)), (xm + e * w, s * 0.2, H(786)), (xm + e * w, s * 0.2, H(745)), (xm + e * w, s * 0.53, H(745))]
                uvs = [(uu - 0.002, V(786) + EDGE), (uu + 0.002, V(786) + EDGE), (uu + 0.002, V(748)), (uu - 0.002, V(748))]
                if e * s > 0: pts, uvs = pts[::-1], uvs[::-1]
                quad(bm, uvl, pts, uvs)
    for s in (-1, 1):                                              # the roof has two sides on every wall
        band(s, 0.70, H(745) - 0.1, 0.70, H(745), 0, 0, flat=oak)
        band(s, 0.70, H(745), 0.0, H(745) + 0.86, 744, 699)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); finish(o, 20); return o


def low(name, runs, rounds):
    """What stays while the castle is sunk: a low whole wall with a sloped cap, round feet where the towers stand."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('atlas')
    top = lambda x, y: (U(x), V(925) + (y + 0.6) * (V(870) - V(925)) / 1.2)
    for a, b in runs:
        for s in (-1, 1):
            for (y0, z0, p0), (y1, z1, p1) in (((0.42, 0, 970), (0.42, 0.36, 948)), ((0.47, 0.36, 948), (0.47, 0.46, 942)), ((0.47, 0.46, 942), (0.36, 0.55, 936))):
                pts = [(a, s * y0, z0), (b, s * y0, z0), (b, s * y1, z1), (a, s * y1, z1)]; uvs = [(U(a), V(p0) + EDGE), (U(b), V(p0) + EDGE), (U(b), V(p1)), (U(a), V(p1))]
                if s > 0: pts, uvs = pts[::-1], uvs[::-1]
                quad(bm, uvl, pts, uvs)
        quad(bm, uvl, [(a, -0.36, 0.55), (b, -0.36, 0.55), (b, 0.36, 0.55), (a, 0.36, 0.55)], [top(a, -0.36), top(b, -0.36), top(b, 0.36), top(a, 0.36)])
    N = 16
    for x, y, r in rounds:
        ring = lambda rr, z: [(x + rr * math.sin(2 * math.pi * i / N), y - rr * math.cos(2 * math.pi * i / N), z) for i in range(N + 1)]
        turn = round(2 * math.pi * r / BAY) * BAY / N
        for (r0, z0, p0), (r1, z1, p1) in (((r, 0, 970), (r, 0.5, 940)), ((r, 0.5, 940), (r - 0.12, 0.62, 932))):
            A, B = ring(r0, z0), ring(r1, z1)
            for i in range(N):
                quad(bm, uvl, [A[i], A[i + 1], B[i + 1], B[i]], [(U(i * turn), V(p0) + EDGE), (U((i + 1) * turn), V(p0) + EDGE), (U((i + 1) * turn), V(p1)), (U(i * turn), V(p1))])
        C = ring(r - 0.12, 0.62)[:-1]
        for i in range(N):
            tri = [C[i], C[(i + 1) % N], (x, y, 0.62)]
            f = bm.faces.new([bm.verts.new(p) for p in tri])
            for l, p in zip(f.loops, tri): l[uvl].uv = (U(p[0]), V(906) + (p[1] - y) * 40 / STRIP_H * WALL_V)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); finish(o, 40); return o


# The floor of the passage: the same stone, worn flat.
g = bpy.data.objects['poort']; bm = bmesh.new(); bm.from_mesh(g.data); uvl = bm.loops.layers.uv['atlas']
quad(bm, uvl, [(-1.05, -1.25, 0.03), (1.05, -1.25, 0.03), (1.05, 1.25, 0.03), (-1.05, 1.25, 0.03)], [(U(1), V(962)), (U(3.1), V(962)), (U(3.1), V(866)), (U(1), V(866))])
bm.to_mesh(g.data); bm.free(); print('PART poort + floor', tris(g))
# From far away on a phone: the same two pieces, their same picture, with far fewer triangles.
for n, want in (('poort', 1050), ('burcht', 1000)):
    only(bpy.data.objects[n]); bpy.ops.object.duplicate(); c = bpy.context.view_layer.objects.active; c.name = c.data.name = n + '_ver'
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0005); bpy.ops.object.mode_set(mode='OBJECT')
    m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, want / tris(c)); bpy.ops.object.modifier_apply(modifier='d'); print('PART', c.name, tris(c))
# The town: 48 wide, the gate at x 24, the hotel (its own building) before the wall from 16.1 to 21.9.
wall('muur_west', -1.6, 16.6)
wall('muur_oost', 26.6, 49.6)
wall('muur_achter', -4, 52, sides=(-1,))
low('voet', [(-1.6, 22), (26, 49.6)], [(-1.6, 0, 1.45), (49.6, 0, 1.45), (21.62, -0.25, 1.15), (26.38, -0.25, 1.15)])
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_yup=True, export_apply=True)
pic.filepath_raw = OUT.replace('.glb', '.png'); pic.file_format = 'PNG'; pic.save()
print('OUT', OUT)
