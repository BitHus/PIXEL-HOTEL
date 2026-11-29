# PocketBarrel 3D avatar BODY: one connected, smooth, chunky mesh (head, neck, torso, shoulders, arms, mitten hands,
# hips, legs, feet), skinned to the bone names of client/src/three/people/rig3d.ts BONES, exported as a .glb.
# Original design. Reproducible, headless (no window):
#   "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe" -b --factory-startup --python art-src/blender/build_body.py
# Output: client/src/assets/models/body.glb
#
# How: rounded primitives -> joined -> voxel remesh (one manifold skin, no gaps) -> smoothed (soft joins) -> decimated
# (phone budget) -> region cut lines (so clothing colour edges are crisp, see people/body3d.ts REGIONS) -> automatic
# (heat) skin weights, cleaned per region (head rigid, arms never follow legs) -> glb (y up, front = +z in three).
# Coordinates below are THREE.JS units (y up, z front, 1 = one cell, feet at y 0); bl() converts to Blender (z up, -y front).
import bpy, bmesh, os, math
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'client', 'src', 'assets', 'models', 'body.glb')
VOXEL = 0.011
TARGET_TRIS = 800

def bl(x, y, z):
    return Vector((x, -z, y))

bpy.ops.wm.read_factory_settings(use_empty=True)
parts = []

def add(obj):
    parts.append(obj)
    return obj

def rbox(c, size, bevel):
    """Rounded box centred at c (three coords), size (w, h, d)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=bl(*c))
    o = bpy.context.object
    o.scale = (size[0], size[2], size[1])
    bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new('bev', 'BEVEL')
    m.width = bevel
    m.segments = 4
    m.limit_method = 'NONE'
    bpy.ops.object.modifier_apply(modifier=m.name)
    return add(o)

def ball(c, r):
    """Ellipsoid centred at c with radii r (rx, ry, rz) in three coords."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1, location=bl(*c))
    o = bpy.context.object
    o.scale = (r[0], r[2], r[1])
    bpy.ops.object.transform_apply(scale=True)
    return add(o)

def capsule(a, b, r):
    """A capsule between points a and b (three coords), radius r."""
    a, b = bl(*a), bl(*b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(rotation=True)
    add(o)
    for p in (a, b):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=r, location=p)
        add(bpy.context.object)

# ---- the body (keep in step with rig3d.ts BONES: arm x 0.355, shoulders 0.92, elbows 0.72, wrists 0.54, hips 0.5,
# thighs x 0.125 from 0.48, knees 0.25; the head bone at 0.98 and parts3d.ts hair sized for a 0.58 x 0.54 x 0.52 head) ----
# The head: a rounded "superellipsoid" (between a ball and a box: chunky, cute, round). The SAME formula is
# client/src/three/people/head3d.ts HEAD (hair, hoods and the face are fitted to it there): keep HEAD_* in step.
HEAD_CY, HEAD_A, HEAD_B, HEAD_C, HEAD_N = 0.98 + 0.27, 0.3, 0.275, 0.265, 2.6
def superhead():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=28, radius=1, location=(0, 0, 0))
    o = bpy.context.object
    for v in o.data.vertices:
        d = v.co.normalized()
        x, y, z = d.x, d.z, -d.y   # three coords
        s = abs(x / HEAD_A) ** HEAD_N + abs(y / HEAD_B) ** HEAD_N + abs(z / HEAD_C) ** HEAD_N
        r = 1 / s ** (1 / HEAD_N)
        v.co = d * r
    o.location = bl(0, HEAD_CY, 0)
    bpy.ops.object.transform_apply(location=True)
    return add(o)
superhead()
for sx in (-1, 1):
    ball((sx * 0.295, 1.21, 0.0), (0.045, 0.075, 0.06))  # ears
capsule((0, 0.9, -0.01), (0, 1.06, -0.01), 0.1)          # neck
rbox((0, 0.76, 0), (0.5, 0.4, 0.36), 0.11)              # chest
rbox((0, 0.56, 0), (0.46, 0.16, 0.32), 0.07)            # waist
rbox((0, 0.45, 0), (0.46, 0.17, 0.33), 0.08)            # pelvis
for sx in (-1, 1):
    x = sx * 0.355
    ball((sx * 0.275, 0.865, 0), (0.1, 0.095, 0.105))   # shoulder
    capsule((x, 0.9, 0), (x, 0.72, 0), 0.078)           # upper arm
    capsule((x, 0.72, 0), (x, 0.575, 0.005), 0.07)      # forearm
    ball((x, 0.5, 0.012), (0.075, 0.084, 0.08))         # mitten hand
    ball((x - sx * 0.05, 0.52, 0.05), (0.03, 0.04, 0.03))  # thumb
    lx = sx * 0.125
    capsule((lx, 0.44, 0), (lx, 0.25, 0), 0.105)        # thigh
    capsule((lx, 0.25, 0), (lx, 0.11, 0), 0.09)         # shin
    rbox((lx, 0.065, 0.04), (0.19, 0.13, 0.27), 0.055)  # foot

# ---- one connected skin ----
bpy.ops.object.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
body = bpy.context.object
body.name = 'Body'
m = body.modifiers.new('remesh', 'REMESH')
m.mode = 'VOXEL'
m.voxel_size = VOXEL
bpy.ops.object.modifier_apply(modifier=m.name)
m = body.modifiers.new('smooth', 'SMOOTH')
m.factor = 0.6
m.iterations = 6
bpy.ops.object.modifier_apply(modifier=m.name)
# Even quads (QuadriFlow) instead of a collapse decimate: big flat areas (the face) shade clean, no slivers.
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.quadriflow_remesh(target_faces=TARGET_TRIS // 2, use_preserve_sharp=False, use_mesh_symmetry=True, seed=7)
m = body.modifiers.new('relax', 'SMOOTH')
m.factor = 0.4
m.iterations = 2
bpy.ops.object.modifier_apply(modifier=m.name)

# ---- region cut lines (three coords). Each cut only touches faces inside its box, so it costs few triangles.
# These numbers are the REGIONS of client/src/three/people/body3d.ts: change both together. ----
INF = 9
CUTS = [
    # (axis, value, box (xmin, xmax, ymin, ymax, zmin, zmax))
    ('y', 0.035, (-INF, INF, -1, 0.2, -INF, INF)),     # sole
    ('y', 0.14, (-INF, INF, -1, 0.4, -INF, INF)),      # shoe top
    ('y', 0.18, (-0.26, 0.26, -1, 0.4, -INF, INF)),    # trouser cuff / socks
    ('y', 0.25, (-0.26, 0.26, -1, 0.4, -INF, INF)),    # knee
    ('y', 0.32, (-0.26, 0.26, 0.1, 0.45, -INF, INF)),  # shorts hem
    ('y', 0.37, (-0.26, 0.26, 0.1, 0.6, -INF, INF)),   # legs / pelvis
    ('y', 0.52, (-0.26, 0.26, 0.3, 0.7, -INF, INF)),   # waist (top / bottoms)
    ('y', 0.965, (-0.29, 0.29, 0.8, 1.2, -INF, INF)),  # neckline
    ('y', 1.0, (-0.29, 0.29, 0.8, 1.2, -INF, INF)),    # chin
    ('y', 0.565, (0.275, INF, 0.3, 1.0, -INF, INF)),   # wrist R
    ('y', 0.565, (-INF, -0.275, 0.3, 1.0, -INF, INF)),
    ('y', 0.60, (0.275, INF, 0.3, 1.0, -INF, INF)),    # cuff
    ('y', 0.60, (-INF, -0.275, 0.3, 1.0, -INF, INF)),
    ('y', 0.71, (0.275, INF, 0.3, 1.0, -INF, INF)),    # elbow
    ('y', 0.71, (-INF, -0.275, 0.3, 1.0, -INF, INF)),
    ('y', 0.77, (0.275, INF, 0.3, 1.0, -INF, INF)),    # short sleeve trim
    ('y', 0.77, (-INF, -0.275, 0.3, 1.0, -INF, INF)),
    ('y', 0.80, (0.275, INF, 0.3, 1.0, -INF, INF)),    # short sleeve end
    ('y', 0.80, (-INF, -0.275, 0.3, 1.0, -INF, INF)),
    ('x', 0.29, (0, INF, 0.74, 0.99, -INF, INF)),      # shoulder seam
    ('x', -0.29, (-INF, 0, 0.74, 0.99, -INF, INF)),
    ('z', 0.12, (-0.29, 0.29, 0.36, 0.97, 0, INF)),    # front panel (bibs, aprons)
    ('z', -0.12, (-0.29, 0.29, 0.5, 0.97, -INF, 0)),   # back panel (tabards)
    ('x', 0.06, (0, 0.2, 0.36, 0.97, 0.05, INF)),      # open front (vests, jerkins)
    ('x', -0.06, (-0.2, 0, 0.36, 0.97, 0.05, INF)),
]
print('[body] after decimate', len(body.data.polygons), 'faces')
bm = bmesh.new()
bm.from_mesh(body.data)
def t3(v):
    return (v.co.x, v.co.z, -v.co.y)
for axis, val, box in CUTS:
    def inside(f):
        c = f.calc_center_median()
        x, y, z = c.x, c.z, -c.y
        return box[0] <= x <= box[1] and box[2] <= y <= box[3] and box[4] <= z <= box[5]
    faces = [f for f in bm.faces if inside(f)]
    if not faces:
        continue
    edges = list({e for f in faces for e in f.edges})
    verts = list({v for f in faces for v in f.verts})
    no = {'x': (1, 0, 0), 'y': (0, 0, 1), 'z': (0, -1, 0)}[axis]
    co = bl(val if axis == 'x' else 0, val if axis == 'y' else 0, val if axis == 'z' else 0)
    bmesh.ops.bisect_plane(bm, geom=faces + edges + verts, dist=1e-5, plane_co=co, plane_no=no)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.to_mesh(body.data)
bm.free()
for p in body.data.polygons:
    p.use_smooth = True

# ---- armature: only the bones that bend the body (names = rig3d.ts BONES) ----
bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.object
arm.name = 'Rig'
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
eb.remove(eb[0])
def bone(name, head, tail, parent=None):
    b = eb.new(name)
    b.head, b.tail = bl(*head), bl(*tail)
    if parent:
        b.parent = eb[parent]
    return b
bone('hips', (0, 0.36, 0), (0, 0.52, 0))
bone('chest', (0, 0.52, 0), (0, 0.95, 0), 'hips')
bone('head', (0, 0.98, 0), (0, 1.45, 0), 'chest')
for s, sx in (('L', -1), ('R', 1)):
    x = sx * 0.355
    bone('arm' + s, (x, 0.92, 0), (x, 0.72, 0), 'chest')
    bone('fore' + s, (x, 0.72, 0), (x, 0.54, 0), 'arm' + s)
    bone('hand' + s, (x, 0.54, 0), (x, 0.43, 0.01), 'fore' + s)
    lx = sx * 0.125
    bone('thigh' + s, (lx, 0.48, 0), (lx, 0.25, 0), 'hips')
    bone('shin' + s, (lx, 0.25, 0), (lx, 0.03, 0.06), 'thigh' + s)
bpy.ops.object.mode_set(mode='OBJECT')

bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# ---- clean the weights per region: the head is rigid (hair and hats are rigid on it), arms never follow legs ----
groups = {g.index: g.name for g in body.vertex_groups}
vg = {g.name: g for g in body.vertex_groups}
LEG = {'thighL', 'shinL', 'thighR', 'shinR', 'hips'}
ARM = {'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'}
for v in body.data.vertices:
    x, y, z = v.co.x, v.co.z, -v.co.y
    w = {groups[g.group]: g.weight for g in v.groups if g.weight > 0}
    if y >= 1.0:
        w = {'head': 1.0}
    elif y >= 0.94 and abs(x) < 0.16:
        t = (y - 0.94) / 0.06
        w = {'head': t, 'chest': 1 - t}
    elif abs(x) > 0.29 and y > 0.4:
        w = {k: a for k, a in w.items() if k in ARM or k == 'chest'}
        side = 'L' if x < 0 else 'R'
        w = {k: a for k, a in w.items() if k == 'chest' or k.endswith(side)}
        if y < 0.565:
            w = {'hand' + side: 1.0}
    elif y < 0.37:
        side = 'L' if x < 0 else 'R'
        w = {k: a for k, a in w.items() if (k in LEG and (k == 'hips' or k.endswith(side)))}
        if y < 0.2:
            w = {'shin' + side: 1.0}
    else:
        w = {k: a for k, a in w.items() if k not in ARM or abs(x) > 0.2}
    if not w:
        w = {'chest': 1.0} if y > 0.52 else {'hips': 1.0}
    top = sorted(w.items(), key=lambda kv: -kv[1])[:4]
    s = sum(a for _, a in top) or 1
    for g in list(v.groups):
        vg[groups[g.group]].remove([v.index])
    for k, a in top:
        vg[k].add([v.index], a / s, 'REPLACE')

tris = len(body.data.polygons)
print(f'[body] {len(body.data.vertices)} verts, {tris} tris')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', use_selection=True, export_yup=True,
                          export_skins=True, export_texcoords=False, export_normals=True, export_materials='NONE',
                          export_animations=False, export_apply=False)
print('[body] wrote', os.path.abspath(OUT))
