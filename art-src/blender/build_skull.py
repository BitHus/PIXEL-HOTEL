# THE SHARED SKULL (27 Dec 2026, sheet Desktop/Bladen/schedel-parel.png, variant A). Blender because it is one grown, rounded shape:
#   blender -b --factory-startup -P art-src/blender/build_skull.py     -> client/src/three/models/skullData.ts
# A distance field (brain case, brow rings, cheekbones, two jaws, sockets and nose cut in) becomes a mesh, is thinned out to three sizes, and takes its
# soft normals and its hollow shading back from the field. Looks along +z, chin at y 0, half width 1, y up.
import bpy, bmesh, os, sys, math
import numpy as np
import openvdb

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'src', 'three', 'models', 'skullData.ts')

def ell(p, c, r):
    q = p - np.array(c)
    r = np.array(r)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)

# The socket, looking a little outwards, its outer corner hanging a little.
def socket(p, grow=0.0):
    q = p - np.array([0.41 if MOUTH else 0.44, 0.99, 0.80])
    a = 0.30
    x = q[..., 0] * math.cos(a) - q[..., 2] * math.sin(a)
    z = q[..., 0] * math.sin(a) + q[..., 2] * math.cos(a)
    b = 0.22 if MOUTH else 0.75  # thinning lifts the outer corner (an angry look): hang it lower first
    X = x * math.cos(b) - q[..., 1] * math.sin(b)
    Y = x * math.sin(b) + q[..., 1] * math.cos(b)
    return ell(np.stack([X, Y, z], -1), (0, 0, 0), (0.315 + grow, 0.335 + grow, 0.40 + grow))
def nose(p):
    return smin(ell(p, (0.065, 0.655, 0.98), (0.085, 0.10, 0.22)), ell(p, (0.0, 0.735, 0.98), (0.07, 0.115, 0.22)), 0.03)
def mouth(p):
    # The dark gap behind and between the teeth.
    q = np.abs(p - np.array([0, 0.33, 0.80])) - np.array([0.40, 0.085, 0.36])
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - 0.03
def solid(p):
    d = ell(p, (0, 1.16, -0.10), (0.99, 0.86, 0.98))
    d = smin(d, ell(p, (0, 0.80, 0.42), (0.68, 0.52, 0.50)), 0.16)
    # Brow and rim: a fat ring round the socket.
    q = p - np.array([0.41, 1.00, 0.70])
    a = 0.30
    x = q[..., 0] * math.cos(a) - q[..., 2] * math.sin(a)
    z = q[..., 0] * math.sin(a) + q[..., 2] * math.cos(a)
    ring = np.sqrt((np.sqrt((x / 1.0) ** 2 + (q[..., 1] / 1.06) ** 2) - 0.37) ** 2 + z ** 2) - 0.115
    d = smin(d, ring, 0.10)
    d = smin(d, ell(p, (0.74, 0.62, 0.40), (0.23, 0.19, 0.33)), 0.12)
    d = smin(d, ell(p, (0, 0.52, 0.56), (0.47, 0.20, 0.42)), 0.10)
    jaw = smin(ell(p, (0, 0.17, 0.50), (0.50, 0.17, 0.46)), ell(p, (0.50, 0.34, 0.14), (0.13, 0.32, 0.20)), 0.12)
    return smin(d, jaw, 0.05)
MOUTH = True  # only the big one has a real gap behind its teeth; the others get a dark strip and a dark notch (skull.ts)
def field(p):
    p = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    d = solid(p)
    if MOUTH: d = smax(d, -mouth(p), 0.03)
    else: d = smin(d, ell(p, (0, 0.34, 0.46), (0.47, 0.30, 0.44)), 0.10)  # one plate for the teeth
    d = smax(d, -socket(p), 0.03)
    return smax(d, -nose(p), 0.02) if MOUTH else d
def grad(p, e=0.012):
    g = np.stack([field(p + np.eye(3)[i] * e) - field(p - np.eye(3)[i] * e) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)

H = 0.03
lo = np.array([0.0, -0.25, -1.35])
n = np.array([46, 80, 91])
ax = [lo[i] + np.arange(n[i]) * H for i in range(3)]
P = np.stack(np.meshgrid(*ax, indexing='ij'), -1)

def thin(target, face=False):
    """Half the skull (x >= 0), thinned out alone and mirrored: both halves are always alike and no fold can cross the middle."""
    f0 = np.clip(field(P), -0.2, 0.2)
    f0 = np.concatenate([f0[:0:-1], f0], 0)  # the whole one, so that the net runs through x = 0
    grid = openvdb.FloatGrid(1.0)
    grid.copyFromArray(f0.astype(np.float32))
    pts, quads = grid.convertToQuads(0.0)
    pts = pts * H + lo - np.array([H * (n[0] - 1), 0, 0])
    bm = bmesh.new()
    vs = [bm.verts.new(q) for q in pts.tolist()]
    for q in quads: bm.faces.new([vs[k] for k in q])
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('skull')
    count = len(bm.faces)
    bm.to_mesh(me)
    ob = bpy.data.objects.new('skull', me)
    bpy.context.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = target / 2 / count
    if face:  # under a helmet: the pieces go to the brow, the sockets and the cheeks, the crown and the back make do with less
        vg = ob.vertex_groups.new(name='far')
        for q in me.vertices:
            x, y, z = q.co
            front = min(1, max(0, (z - 0.25) / 0.3)) * min(1, max(0, (y - 0.4) / 0.15)) * min(1, max(0, (1.5 - y) / 0.15))
            vg.add([q.index], 1 - 0.9 * front, 'REPLACE')
        m.vertex_group = 'far'
        m.vertex_group_factor = 1.0
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg).to_mesh()
    ev.calc_loop_triangles()
    v = np.array([tuple(q.co) for q in ev.vertices])
    f = np.array([tuple(t.vertices) for t in ev.loop_triangles])
    bpy.data.objects.remove(ob)
    v[v[:, 0] < 0.012, 0] = 0
    # Back onto the true surface, a small step at most.
    for _ in range(3):
        step = np.clip(field(v), -0.03, 0.03)[:, None] * grad(v)
        step[v[:, 0] == 0, 0] = 0
        v = v - step
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    fn = np.cross(b - a, c - a)
    if (np.sum(fn * grad((a + b + c) / 3), -1)).mean() < 0: f = f[:, ::-1]
    k = len(v)
    return np.concatenate([v, v * [-1, 1, 1]]), np.concatenate([f, f[:, ::-1] + k])

def pack(name, target):
    global MOUTH
    MOUTH = name == 'big'
    v, f = thin(target, name == 'face')
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    fn = np.cross(b - a, c - a)
    area = np.linalg.norm(fn, axis=-1)
    keep = area > 1e-7
    f, fn = f[keep], fn[keep] / area[keep][:, None]
    mid = v[f].mean(1)
    am = np.stack([np.abs(mid[:, 0]), mid[:, 1], mid[:, 2]], -1)
    # 0 = bone, 1 = the inside of a hollow.
    deep = np.minimum(np.minimum(socket(am), nose(am)), mouth(am)) if MOUTH else np.where(am[:, 0] < 0.1, 1.0, socket(am))
    inner = deep < 0.03
    norms = grad(v)
    rows = []
    for k, t in enumerate(f):
        for i in t:
            nn = norms[i]
            if nn @ fn[k] < 0.55: nn = fn[k] + nn * 0.4; nn = nn / np.linalg.norm(nn)
            # How open the spot is, from the field itself.
            o = 1.0
            for h in (0.08, 0.2, 0.36): o = min(o, float(field(v[i] + nn * h)) / h)
            rows += [*np.round((v[i] - [0, 1, 0]) * 100).astype(int).tolist(), *np.round(nn * 100).astype(int).tolist(), int(round(max(0, min(1, o)) * 100)), int(inner[k])]
    print(name, len(f), 'tris', 'inner', int(inner.sum()), 'box', v.min(0).round(2), v.max(0).round(2))
    return rows

import base64
def text(rows):
    a = np.array(rows, dtype=np.int8)
    return base64.b64encode(a.tobytes()).decode()
sizes = {'big': 440, 'small': 210, 'far': 130, 'face': 300}
lines = ['// MADE BY art-src/blender/build_skull.py, do not edit. The sizes of the one skull (models/skull.ts reads them): 8 int8 a corner = place x 100 (y less 1),',
         '// normal x 100, how open the spot is x 100, 1 = inside a hollow. Looks along +z, chin at y 0, half width 1.',
         'export const SKULL_DATA = {']
for k, t in sizes.items(): lines.append("  %s: '%s'," % (k, text(pack(k, t))))
lines.append('} as const;')
open(OUT, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
print('wrote', os.path.getsize(OUT))

# `-- <png>` = a look at the sizes (front, from above, side), without the teeth.
if '--' in sys.argv:
    sc = bpy.context.scene
    for o in list(sc.objects): bpy.data.objects.remove(o)
    for i, (k, t) in enumerate(sizes.items()):
        a = np.array(pack(k, t), dtype=float).reshape(-1, 8)
        for j, (yaw, pitch) in enumerate(((0, 0), (0.6, 0.6), (1.57, 0))):
            q = a[:, :3] / 100
            x, y, z = q.T
            x, z = x * math.cos(yaw) + z * math.sin(yaw), z * math.cos(yaw) - x * math.sin(yaw)
            y, z = y * math.cos(pitch) - z * math.sin(pitch), z * math.cos(pitch) + y * math.sin(pitch)
            q = np.stack([x + j * 2.5, -z, y - i * 2.5], -1)
            me = bpy.data.meshes.new('p')
            me.from_pydata(q.tolist(), [], np.arange(len(q)).reshape(-1, 3).tolist())
            at = me.color_attributes.new('c', 'FLOAT_COLOR', 'CORNER')
            for m, r in enumerate(a):
                g = (0.25, 0.18, 0.15) if r[7] else (0.75, 0.71, 0.62)
                w = (0.5 + 0.6 * r[6] / 100) if r[7] else (0.66 + 0.36 * r[6] / 100)
                at.data[m].color = (*[c * w for c in g], 1)
            sc.collection.objects.link(bpy.data.objects.new('p', me))
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 10.2; cam.location = (2.5, -10, -3.7); cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.collection.objects.link(cam); sc.camera = cam
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.color_type = 'VERTEX'; sc.display.shading.light = 'STUDIO'
    sc.render.resolution_x = sc.render.resolution_y = 1000
    sc.view_settings.view_transform = 'Standard'
    sc.render.filepath = sys.argv[sys.argv.index('--') + 1]
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
