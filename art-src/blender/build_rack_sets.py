# THE HUNTER'S LODGE, THE OLD ARMOURY, THE ALCHEMIST'S CORNER (28 Dec 2026)
# blender -b --threads 4 --python art-src/blender/build_rack_sets.py -- <full path>/client/src/assets/models [set ...]      (Blender 5.3)
# Input: the Meshy rack things of 28 Dec (on the owner's desktop, not in the repo). Output: one GLB per set: 8 meshes named after their furniture id,
# ONE material and ONE 1024 picture for the whole set, so a room draws all of them in one go. What this script repairs:
#   straight (TURN), a board that was too thick or a back that sticks out (SLIM), somebody else's picture on the back (BACK), colour smudges (clean),
#   what holds it up (pegs, the horn's stand), its size in cells, its feet on the floor or its back on the wall.
import bpy, bmesh, sys, os, numpy as np
from math import radians, sin, cos, pi, atan2
from mathutils import Matrix as M, Vector as V, Quaternion

A = sys.argv[sys.argv.index('--') + 1:]
OUT, ONLY = A[0], A[1:]
SRC = 'C:/Users/ajren/Desktop/meshy/rek2-28dec/'
R1, R2, R3, R4 = 'rek1-huis/', 'rek2-avontuur/', 'rek3-taveerne/', 'rek4-zestien/'
WALL = .25  # a wall thing hangs from this height in its own model
# id: (file, axis of the size, size in cells, triangles, wall?)
SETS = {
    'lodge': {
        'lodge_mug': (R1 + 'geweikroes', 'z', .46, 700, 0),
        'lodge_trap': (R4 + 'berenklem', 'x', .62, 800, 0),
        'lodge_quiver': (R3 + 'pijlenkoker', 'z', .8, 740, 0),
        'lodge_pack': (R3 + 'rugzak', 'z', .72, 800, 0),
        'lodge_pike': (R4 + 'snoek', 'x', 1.08, 560, 1),
        'lodge_boar': (R3 + 'zwijnenkop', 'z', .84, 700, 1),
        'lodge_bear': (R4 + 'berenkop', 'z', .84, 760, 1),
        'lodge_skull': (R1 + 'monsterschedel', 'z', .72, 800, 1),
    },
    'armoury': {
        'armoury_shield': (R1 + 'schild', 'z', .84, 520, 1),
        'armoury_sword': (R1 + 'zwaard', 'z', 1.0, 440, 1),
        'armoury_mace': (R3 + 'strijdknots', 'z', .9, 560, 1),
        'armoury_axe': (R1 + 'bijl', 'z', .98, 560, 1),
        'armoury_crossbow': (R4 + 'kruisboog', 'z', .86, 760, 1),
        'armoury_helm': (R1 + 'ridderhelm', 'z', .46, 640, 0),
        'armoury_horn': (R1 + 'oorlogshoorn', 'x', .66, 620, 0),
        'armoury_gargoyle': (R4 + 'waterspuwer', 'z', .92, 800, 0),
    },
    'alchemy': {
        'alchemy_mortar': (R2 + 'vijzel', 'z', .36, 420, 0),
        'alchemy_flask': (R4 + 'drankfles', 'z', .4, 460, 0),
        'alchemy_book': (R4 + 'boek', 'y', .5, 560, 0),
        'alchemy_candle': (R2 + 'schedelkaars', 'z', .5, 760, 0),
        'alchemy_crystal': (R4 + 'kristal', 'z', .46, 520, 0),
        'alchemy_raven': (R3 + 'raaf', 'z', .7, 780, 0),
        'alchemy_cauldron': (R4 + 'ketel', 'z', .78, 760, 0),
        'alchemy_egg': (R2 + 'drakenei', 'z', .62, 780, 0),
    },
}
TURN = {'lodge_quiver': (-7, 'X', -6, 'Y'), 'armoury_crossbow': (9, 'X', 0, 'Y'), 'armoury_axe': (0, 'X', -4, 'Y'), 'armoury_helm': (-6.5, 'X', 0, 'Y')}  # degrees, measured in kijk.py pictures (front and side)
SLIM = {'lodge_boar': (.65, .2), 'armoury_shield': (.5, .25), 'lodge_skull': (.72, .3)}   # from this share of its depth to the back: that much is left
BACK = {'lodge_bear': (.24, .17, .12), 'lodge_pike': (.24, .17, .12)}    # plain board on the side that faces the wall (sRGB)
IRON, OAK = (.27, .28, .30), (.32, .25, .18)
PEGS = {'armoury_sword': [(-.09, .28), (.09, .28)], 'armoury_mace': [(-.075, .5), (.075, .5)], 'armoury_axe': [(-.075, .52), (.075, .52)], 'armoury_crossbow': [(-.2, .56), (.2, .56)]}  # x, height above its foot




def load(path):
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=SRC + path + '.glb')
    new = [o for o in bpy.data.objects if o not in old]
    o = next(o for o in new if o.type == 'MESH')
    o.data.transform(o.matrix_world)
    o.parent = None
    o.matrix_world = M()
    for x in new:
        if x != o:
            bpy.data.objects.remove(x)
    return o


def pts(me):
    a = np.empty(len(me.vertices) * 3, 'f')
    me.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def lay_down(me):
    """The locked book stands on its corner: its biggest face (towards us) goes up, its long side along y."""
    n = V()
    best = sorted(me.polygons, key=lambda p: -p.area * max(0, -p.normal.y))[:40]
    for p in best:
        n += p.normal * p.area
    me.transform(n.normalized().rotation_difference(V((0, 0, 1))).to_matrix().to_4x4())
    a = pts(me)
    thick = lambda x, y: np.ptp(a @ np.array(M.Rotation(y, 3, 'Y') @ M.Rotation(x, 3, 'X'))[2])  # flat = as thin as it gets
    at, step = (0., 0.), .3
    while step > .002:
        near = min(((at[0] + i * step, at[1] + j * step) for i in (-1, 0, 1) for j in (-1, 0, 1)), key=lambda q: thick(*q))
        at, step = near, step if near != at else step / 2
    me.transform(M.Rotation(at[1], 4, 'Y') @ M.Rotation(at[0], 4, 'X'))
    a = pts(me)[:, :2]
    size = lambda t: np.ptp(a @ np.array([[cos(t), -sin(t)], [sin(t), cos(t)]]), axis=0)
    t = min(np.linspace(0, pi / 2, 181), key=lambda t: np.prod(size(t)))
    w = size(t)
    me.transform(M.Rotation(-t + (pi / 2 if w[0] > w[1] else 0), 4, 'Z'))


def tube(bm, a, b, r, n=6):
    """A closed round bar from a to b."""
    a, b = V(a), V(b)
    q = (b - a).to_track_quat('Z', 'Y')
    rings = [[bm.verts.new(p + q @ V((cos(i / n * 2 * pi) * r, sin(i / n * 2 * pi) * r, 0))) for i in range(n)] for p in (a, b)]
    f = [bm.faces.new((rings[0][i], rings[0][(i + 1) % n], rings[1][(i + 1) % n], rings[1][i])) for i in range(n)]
    return f + [bm.faces.new(rings[0][::-1]), bm.faces.new(rings[1])]


def block(bm, w, d, h, x, y, z):
    v = [bm.verts.new((x + sx * w / 2, y + sy * d / 2, z + sz * h)) for sz in (0, 1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return [bm.faces.new([v[i] for i in f]) for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]


def piece(id, spec, nr):
    path, axis, size, tris, wall = spec
    o = load(path)
    me = o.data
    if id in TURN:
        a, ax, b, bx = TURN[id]
        me.transform(M.Rotation(radians(a), 4, ax) @ M.Rotation(radians(b), 4, bx))
    if id == 'alchemy_book':
        lay_down(me)
    a = pts(me)
    lo, hi = a.min(0), a.max(0)
    if id in SLIM:
        at, left = SLIM[id]
        y = lo[1] + (hi[1] - lo[1]) * at
        for v in me.vertices:
            if v.co.y > y:
                v.co.y = y + (v.co.y - y) * left
        a = pts(me)
        lo, hi = a.min(0), a.max(0)
    k = size / (hi - lo)['xyz'.index(axis)]
    lift = WALL if wall else 0
    back = .06 if wall else -(lo[1] + hi[1]) / 2 * k  # y = to the wall
    me.transform(M.Translation((-(lo[0] + hi[0]) / 2 * k, back - hi[1] * k if wall else back, lift - lo[2] * k)) @ M.Scale(k, 4))
    bm = bmesh.new()
    bm.from_mesh(me)
    # The double points on the picture's seams go (the seams stay in the loops), then the triangles.
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    bpy.context.view_layer.objects.active = o
    if n > tris:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = tris / n
        d.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d')
    bm.free()
    bm = bmesh.new()
    bm.from_mesh(me)
    over = bm.loops.layers.float_color.new('over')
    own = bm.faces.layers.int.new('own')
    lin = lambda c: tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.,)
    for f in bm.faces:
        for l in f.loops:
            l[over] = (0, 0, 0, 0)
    if id in BACK:
        top = max(v.co.y for v in bm.verts)
        for f in bm.faces:
            if f.normal.y > .6 and f.calc_center_median().y > top - .06:
                for l in f.loops:
                    l[over] = lin(BACK[id])
    add = []
    if id in PEGS:  # two iron pegs out of the wall, under the guard, the head or the arms
        deep = min(v.co.y for v in bm.verts)
        for x, z in PEGS[id]:
            add += [(tube(bm, (x, .06, WALL + z), (x, max(deep, -.1), WALL + z + .03), .022), IRON)]
    if id == 'armoury_horn':  # it rests in two forks on a little plank
        for v in bm.verts:
            v.co.z += .07
        add += [(block(bm, .4, .24, .05, 0, 0, 0), OAK)]
        for x in (-.12, .12):
            low = min((v.co.z for v in bm.verts if abs(v.co.x - x) < .05 and v.co.z > .06 and abs(v.co.y) < .1), default=.1)
            add += [(block(bm, .05, .2, max(.03, low - .03), x, 0, .04), OAK)]
    uv = bm.loops.layers.uv.active
    for fs, c in add:
        for f in fs:
            for i, l in enumerate(f.loops):
                l[over] = lin(c)
                l[uv].uv = (.002 * (i in (1, 2)), .002 * (i > 1))
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for f in bm.faces:
        f[own] = nr
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    if 'custom_normal' in me.attributes:  # the file's own normals are of before the decimation
        me.attributes.remove(me.attributes['custom_normal'])
    me.uv_layers[0].name = 'old'
    for i in me.uv_layers[1:]:
        me.uv_layers.remove(i)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=radians(42))
    o.name = id
    return o


LIFT, RICH = .6, 1.2


def lift(c):
    """The tavern is candle-lit: straight from Meshy the iron, fur and leather were black shapes in it. Dark tones up most, bone and wax hardly."""
    c = np.clip(c, 0, 1) ** LIFT
    grey = (c @ np.array([.3, .59, .11]))[:, None]
    return np.clip(grey + (c - grey) * RICH, 0, 1)


def clean(id, c, p):
    """Paint of a neighbour on the rack, washed off. c = sRGB texels of this piece, p = where they are (cells)."""
    r, g, b = c.T
    light = c @ np.array([.3, .59, .11])
    purple = (b > g * 1.12) & (r > g * 1.05)
    if id == 'armoury_gargoyle':  # one grey stone: purple and beige smudges out
        low = p[:, 2] < .4
        light[low] = np.minimum(light[low], np.quantile(light[low], .6))
        c[:] = light[:, None] * np.array([.99, 1., 1.0])
    elif id == 'alchemy_cauldron':  # only the brew is purple
        wide = np.hypot(p[:, 0], p[:, 1])
        spot = purple & ((wide > .3) | (p[:, 2] < .5))
        c[spot] = light[spot, None] * np.array([.8, .8, .82])
    elif id == 'alchemy_crystal':  # brown on the tips
        spot = (r > b * 1.02) & (p[:, 2] > .16)
        c[spot] = light[spot, None] * np.array([1.12, .68, 1.6])
    elif id == 'alchemy_egg':  # an orange scratch across the scales
        spot = (r > g * .92) & (p[:, 2] > .2) & (np.hypot(p[:, 0], p[:, 1]) < .24)
        c[spot] = np.array([.21, .37, .38]) * (.6 + .8 * light[spot, None])
    elif id.startswith('armoury_') and id != 'armoury_horn':
        c[purple & (light < .2)] = light[purple & (light < .2), None]
    return lift(c)


def bake(o, size, make, name, data=False):
    """What `make` puts on the surface of o, as a picture over its new map."""
    im = bpy.data.images.new(name, size, size, float_buffer=data, alpha=True)
    im.generated_color = (0, 0, 0, 0)
    if data:
        im.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        nt = m.node_tree
        e = nt.nodes.get('EM') or nt.nodes.new('ShaderNodeEmission')
        e.name = 'EM'
        to = nt.nodes.get('TO') or nt.nodes.new('ShaderNodeTexImage')
        to.name = 'TO'
        to.image = im
        nt.nodes.active = to
        make(nt, e)
        nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
    bpy.ops.object.bake(type='EMIT', margin=0 if data else 12, use_clear=True)
    a = np.empty(size * size * 4, 'f')
    im.pixels.foreach_get(a)
    return im, a.reshape(-1, 4)


def colour(nt, e):
    if 'MIX' not in nt.nodes:
        bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        t = bs.inputs['Base Color'].links[0].from_node
        while t.type != 'TEX_IMAGE':
            t = next(i for i in t.inputs if i.links).links[0].from_node
        u = nt.nodes.new('ShaderNodeUVMap')
        u.uv_map = 'old'
        nt.links.new(u.outputs[0], t.inputs[0])
        v = nt.nodes.new('ShaderNodeVertexColor')
        v.layer_name = 'over'
        x = nt.nodes.new('ShaderNodeMix')
        x.name = 'MIX'
        x.data_type = 'RGBA'
        nt.links.new(v.outputs['Alpha'], x.inputs[0])
        nt.links.new(t.outputs[0], x.inputs[6])
        nt.links.new(v.outputs['Color'], x.inputs[7])
    nt.links.new(nt.nodes['MIX'].outputs[2], e.inputs[0])


def place(nt, e):
    g = nt.nodes.new('ShaderNodeNewGeometry')
    a = nt.nodes.new('ShaderNodeVectorMath')
    a.operation = 'ADD'
    a.inputs[1].default_value = (2, 2, 2)
    nt.links.new(g.outputs['Position'], a.inputs[0])
    nt.links.new(a.outputs[0], e.inputs[0])


def number(nt, e):
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'own'
    nt.links.new(a.outputs['Fac'], e.inputs[0])


def build(name, items):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 1
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 4
    objs = [piece(id, s, i + 1) for i, (id, s) in enumerate(items.items())]
    flame = max(pts(objs[list(items).index('alchemy_candle')].data), key=lambda p: p[2]) if 'alchemy_candle' in items else None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = objs[0]
    me = o.data
    new = me.uv_layers.new(name='map', do_init=True)
    a = np.empty(len(me.loops) * 2, 'f')
    me.uv_layers['old'].uv.foreach_get('vector', a)
    new.uv.foreach_set('vector', a)
    me.uv_layers.active = new
    new.active_render = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.0025)
    bpy.ops.object.mode_set(mode='OBJECT')
    S = 2048
    im, c = bake(o, S, colour, 'col')
    _, pos = bake(o, S, place, 'pos', True)
    _, nr = bake(o, S, number, 'nr', True)
    ids = list(items)
    for i, id in enumerate(ids):
        m = (nr[:, 3] > .5) & (np.abs(nr[:, 0] - (i + 1)) < .3)
        if m.any():
            c[m, :3] = clean(id, c[m, :3].copy(), pos[m, :3] - 2)
    # The rim round every island again: washed colours too.
    c[nr[:, 3] < .5, 3] = 0
    px = c.reshape(S, S, 4)
    for _ in range(10):
        empty = px[..., 3] < .5
        acc, n = np.zeros_like(px[..., :3]), np.zeros(px.shape[:2])
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            q = np.roll(px, (dy, dx), (0, 1))
            f = q[..., 3] > .5
            acc[f] += q[f][:, :3]
            n += f
        f = empty & (n > 0)
        px[f, :3] = acc[f] / n[f][:, None]
        px[f, 3] = 1
    used = float((nr[:, 3] > .5).mean())
    px[..., :3][px[..., 3] < .5] = px[..., :3][px[..., 3] > .5].mean(0)
    px[..., 3] = 1
    im.pixels.foreach_set(px.ravel())
    im.scale(1024, 1024)
    im.pack()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    nt = mat.node_tree
    bs = nt.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value = .82
    bs.inputs['Metallic'].default_value = 0
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = im
    nt.links.new(t.outputs[0], bs.inputs['Base Color'])
    whole = bmesh.new()
    whole.from_mesh(me)
    bpy.data.objects.remove(o)
    for i, id in enumerate(ids):
        b = whole.copy()
        own = b.faces.layers.int['own']
        bmesh.ops.delete(b, geom=[f for f in b.faces if f[own] != i + 1], context='FACES')
        q = bpy.data.meshes.new(id)
        b.to_mesh(q)
        b.free()
        q.materials.clear()
        q.materials.append(mat)
        q.polygons.foreach_set('material_index', [0] * len(q.polygons))
        q.uv_layers.remove(q.uv_layers['old'])
        for x in ('over', 'own'):
            if x in q.attributes:
                q.attributes.remove(q.attributes[x])
        ob = bpy.data.objects.new(id, q)
        sc.collection.objects.link(ob)
        p = pts(q)
        print('PIECE', id, 'tris', len(q.polygons), 'w d h', (p.max(0) - p.min(0)).round(2), 'y', p[:, 1].min().round(2), p[:, 1].max().round(2), 'top', p[:, 2].max().round(2))
    if flame is not None:
        e = bpy.data.objects.new('fire_alchemy_candle', None)
        e.location = V([float(v) for v in flame])
        sc.collection.objects.link(e)
    f = os.path.join(OUT, f'set-{name}.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_tangents=False, export_animations=False, export_yup=True, export_vertex_color='NONE')
    print('SET', name, 'KB', round(os.path.getsize(f) / 1024), 'map used', round(used, 2))


if __name__ == '__main__':  # build_colour_sets.py borrows the tools above
    for name, items in SETS.items():
        if not ONLY or name in ONLY:
            build(name, items)
