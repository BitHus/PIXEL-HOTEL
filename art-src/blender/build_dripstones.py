# THE MINE'S DRIPSTONES (29 Dec, owner: "they still read as stacked cones"). Grown shapes: fused columns of different thickness on a skirt of
# flowstone, lumps where the lime ran faster, round wet tips. Built as metaballs, cut down to a phone's triangle count, and painted in the vertex
# colours: wet brown-grey stone, darker in the gaps (measured with rays), dark mineral bands, wet tips, moss on the shoulders of some.
#   blender -b -P art-src/blender/build_dripstones.py -- <out.ts> [preview folder]
import bpy, sys, math, random, struct, base64
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
PREVIEW = args[1] if len(args) > 1 else None

# name: (seed, triangles, moss, columns [x, y, height, foot radius, tip radius, lean x, lean y], skirt [x, y, radius, height])
SHAPES = {
    # On the floor of a cave: about as wide as a cell.
    'cluster': (3, 520, 0.0,
        [(0, 0, 0.95, 0.21, 0.028, 0.1, 0.03), (0.16, 0.07, 0.66, 0.15, 0.026, 0.07, 0.05), (-0.15, 0.05, 0.5, 0.14, 0.026, -0.08, 0.03),
         (0.04, -0.15, 0.34, 0.11, 0.026, 0.0, -0.05), (0.3, -0.05, 0.27, 0.09, 0.024, 0.05, 0), (-0.27, -0.09, 0.2, 0.09, 0.024, -0.04, -0.02), (-0.06, 0.17, 0.62, 0.1, 0.024, -0.05, 0.05)],
        [(0, 0, 0.3, 0.1), (0.2, -0.02, 0.2, 0.08), (-0.2, 0, 0.2, 0.07), (0.02, -0.2, 0.17, 0.06), (0.03, 0.17, 0.17, 0.06)]),
    # The same family, squat and older: a broken stump among them, moss on the shoulders.
    'mossy': (11, 480, 1.0,
        [(-0.07, 0.03, 0.52, 0.22, 0.07, -0.03, 0.02), (0.16, -0.02, 0.84, 0.16, 0.027, 0.09, -0.03), (0.0, -0.2, 0.33, 0.12, 0.028, 0, -0.05),
         (-0.25, -0.08, 0.38, 0.11, 0.026, -0.08, 0), (0.31, 0.1, 0.26, 0.09, 0.026, 0.04, 0.03), (0.08, 0.17, 0.5, 0.11, 0.026, 0.02, 0.07)],
        [(-0.03, 0, 0.32, 0.1), (0.2, 0, 0.2, 0.08), (-0.24, -0.05, 0.18, 0.06), (0.03, -0.21, 0.18, 0.06)]),
    # On the rock mass, seen from farther: taller and simpler (mineLayout.ts ROCK_PROP_H.spire = 1.6).
    'spire': (7, 180, 0.5,
        [(0, 0, 1.6, 0.34, 0.1, 0.16, 0.04), (0.27, 0.1, 1.08, 0.24, 0.095, 0.12, 0.05), (-0.25, 0.1, 0.74, 0.22, 0.095, -0.12, 0.03), (0.05, -0.25, 0.5, 0.18, 0.095, 0.01, -0.08), (-0.08, 0.26, 1.2, 0.17, 0.095, -0.06, 0.08)],
        [(0, 0, 0.46, 0.14), (0.28, 0.06, 0.27, 0.1), (-0.27, 0.05, 0.26, 0.1), (0.04, -0.26, 0.25, 0.1)]),
}

# Wet brown-grey stone with darker mineral bands (29 Dec, manager: the pale ones read as lumps of snow).
STONE, DEEP, WET, BAND, MOSS, MOSS_L = [Vector(c) for c in ((0.42, 0.335, 0.27), (0.06, 0.043, 0.037), (0.50, 0.43, 0.36), (0.075, 0.042, 0.028), (0.09, 0.15, 0.05), (0.19, 0.27, 0.09))]


def wipe():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def grow(name):
    seed, want, moss, cols, skirt = SHAPES[name]
    rnd = random.Random(seed)
    mb = bpy.data.metaballs.new(name)
    mb.resolution = mb.render_resolution = 0.03 if name != 'spire' else 0.045
    mb.threshold = 0.6
    ob = bpy.data.objects.new(name, mb)
    bpy.context.collection.objects.link(ob)

    def ball(x, y, z, r, sx=1, sy=1, sz=1):
        e = mb.elements.new(type='ELLIPSOID')
        e.co = (x, y, z)
        e.radius = r * 1.75  # what stands out at this threshold is about r
        e.size_x, e.size_y, e.size_z = sx, sy, sz
        e.stiffness = 2.0
    for x, y, h, rf, rt, lx, ly in cols:
        z, k = 0.0, 0
        while z < h - rt:
            f = z / h
            r = rf + (rt - rf) * f ** 0.62
            # Lumps: every few drips a fat collar, then a waist; never the same height twice.
            r *= (1.2, 0.86, 1.1, 0.82)[k % 4] * (0.95 + rnd.random() * 0.12)
            ball(x + lx * f * f + (rnd.random() - 0.5) * rf * 0.24, y + ly * f * f + (rnd.random() - 0.5) * rf * 0.24, z, r)
            # A drip that ran down one side and set there.
            if k % 2 == 0 and r > 0.05:
                a = rnd.random() * math.tau
                for d in range(3):
                    ball(x + lx * f * f + math.cos(a) * r * (0.85 + d * 0.1), y + ly * f * f + math.sin(a) * r * (0.85 + d * 0.1), max(0, z - d * r * 0.55), r * (0.34 + d * 0.05))
            z += r * (0.72 + rnd.random() * 0.3)
            k += 1
        ball(x + lx, y + ly, h - rt, rt * 1.1)
    for x, y, r, h in skirt:
        ball(x, y, 0.0, r, 1, 0.92, h / r)
    # Runnels that hang down the skirt to the floor.
    for k in range(9):
        a = k / 9 * math.tau + rnd.random() * 0.5
        R = skirt[0][2] * (0.95 + rnd.random() * 0.45)
        ball(math.cos(a) * R, math.sin(a) * R * 0.92, 0.0, skirt[0][2] * (0.16 + rnd.random() * 0.12), 1, 1, 0.8)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    # Flat on the floor: cut what lies under it (open below, never seen).
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.bisect(plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    fine = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = want / tris
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d')
    m = ob.modifiers.new('t', 'TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier='t')
    me = ob.data
    for p in me.polygons:
        p.use_smooth = True
    # Sharp dripping tips: the last stretch of every column narrows to a point (rounded metaballs and the decimation leave it blunt).
    for v in me.vertices:
        best = None
        for x, y, h, rf, rt, lx, ly in cols:
            f = min(1, v.co.z / h)
            ax, ay = x + lx * f * f, y + ly * f * f
            d = math.hypot(v.co.x - ax, v.co.y - ay) / (rf * (1.15 - 0.7 * f))
            if v.co.z > h * 0.5 and v.co.z < h * 1.12 and d < 1.25 and (best is None or d < best[0]):
                best = (d, ax, ay, f, h)
        if best:
            _, ax, ay, f, h = best
            t = max(0, (f - 0.5) / 0.5)
            k = 1 - 0.62 * t ** 1.3
            v.co.x, v.co.y = ax + (v.co.x - ax) * k, ay + (v.co.y - ay) * k
            v.co.z += h * 0.1 * t ** 3
    # Stand it exactly at its height.
    top = max(v.co.z for v in me.vertices)
    tall = max(c[2] for c in cols)
    for v in me.vertices:
        v.co.z *= tall / top
    me.update()
    paint(ob, fine, seed, moss, cols, tall)
    return ob


def paint(ob, tree, seed, moss, cols, tall):
    me = ob.data
    rnd = random.Random(5)
    dirs = []
    while len(dirs) < 48:
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        dirs.append(d)
    out = []
    for v in me.vertices:
        p, n = v.co, v.normal
        # How open it lies.
        hit = tot = 0
        for d in dirs:
            c = d.dot(n)
            if c < 0.1:
                continue
            tot += c
            loc = tree.ray_cast(p + n * 0.02, d, tall * 0.5)[0]
            if loc is not None or (p + d * 0.3).z < 0:
                hit += c
        ao = 1 - hit / max(tot, 1e-6)
        f = p.z / tall
        # Tip share: near the end of the column it belongs to.
        tip = 0
        for x, y, h, rf, rt, lx, ly in cols:
            if math.hypot(p.x - x - lx * min(1, p.z / h) ** 2, p.y - y - ly * min(1, p.z / h) ** 2) < rf * 1.5:
                tip = max(tip, min(1, max(0, (p.z / h - 0.68) / 0.32)))
        c = DEEP.lerp(STONE, min(1, max(0, ao * 1.75 - 0.5 + f * 0.3)))
        band = noise.noise(Vector((p.x * 1.5, p.y * 1.5, p.z * 9 / max(tall, 0.9) + seed)))
        # Growth rings: dark mineral bands round the stone, each at its own height and strength.
        ring = 0.5 + 0.5 * math.sin(p.z / tall * 21 + noise.noise(p * 3 + Vector((seed, 0, 0))) * 0.9)
        c = c.lerp(BAND, min(1, max(0, ring - 0.35) / 0.45) * (0.85 + 0.3 * band) * (1 - tip * 0.6))
        c = c.lerp(WET, tip * 0.6)
        # The upper side is wet: a pale shine where it looks up.
        c = c.lerp(WET, max(0, n.z - 0.4) * 0.16 * ao)
        if moss:
            m = max(0, min(1, (n.z - 0.55) * 1.3 + noise.noise(p * 6.5 + Vector((seed, 0, 0))) * 1.9)) * (1 - tip) * moss * max(0, 1.25 - f * 1.2)
            if m > 0.25:
                c = c.lerp(MOSS.lerp(MOSS_L, max(0, min(1, n.z * 0.8 + band * 0.4))), min(1, m * 1.5))
        out.append(c)
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(out):
        a.data[i].color = (c.x, c.y, c.z, 1)
    me['cols'] = 1


def pack(ob):
    me = ob.data
    col = me.color_attributes['Col'].data
    vs, cs = [], []
    for i, v in enumerate(me.vertices):
        # Three's axes: y up, z toward the viewer.
        vs += [round(v.co.x * 1000), round(v.co.z * 1000), round(-v.co.y * 1000)]
        cs += [max(0, min(255, round(255 * max(0, k) ** (1 / 2.2)))) for k in col[i].color[:3]]
    ix = [i for p in me.polygons for i in p.vertices]
    b = lambda fmt, l: base64.b64encode(struct.pack('<%d%s' % (len(l), fmt), *l)).decode()
    print(ob.name, 'triangles', len(ix) // 3, 'points', len(vs) // 3)
    return "  %s: ['%s', '%s', '%s']," % (ob.name, b('h', vs), b('B', cs), b('H', ix))


wipe()
obs = [grow(n) for n in SHAPES]
lines = [pack(o) for o in obs]
with open(OUT, 'w', newline='\n') as f:
    f.write('// Written by art-src/blender/build_dripstones.py: do not edit. Per shape: points (Int16, 1/1000), colours (sRGB bytes), triangles (Uint16), base64.\n')
    f.write('export const DRIPSTONES = {\n' + '\n'.join(lines) + '\n} as const;\n')

if PREVIEW:
    sc = bpy.context.scene
    mat = bpy.data.materials.new('m')
    mat.use_nodes = True
    nt = mat.node_tree
    bs = nt.nodes['Principled BSDF']
    ca = nt.nodes.new('ShaderNodeVertexColor')
    ca.layer_name = 'Col'
    nt.links.new(ca.outputs[0], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.35
    x = 0
    for o in obs:
        for turn in (0, 2.2):
            c = o.copy()
            c.data = o.data
            c.location.x = x
            c.rotation_euler.z = turn
            bpy.context.collection.objects.link(c)
            x += 1.25
        o.data.materials.append(mat)
        o.hide_render = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.1, 0.11, 0.16, 1)
    s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 1.7; s.rotation_euler = (0.7, 0.3, 0.4); bpy.context.collection.objects.link(s)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 7.6
    cam.location = (3.1, -10, 6.4); cam.rotation_euler = (math.radians(60), 0, 0); bpy.context.collection.objects.link(cam); sc.camera = cam
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = 1500, 480
    sc.render.filepath = PREVIEW + '/drip.png'
    bpy.ops.render.render(write_still=True)
