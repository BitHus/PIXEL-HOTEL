# THE SIX COLOUR SETS (29 Dec 2026): smithy, sea, lord, lamps, wizard, ruin. Six pieces each.
# blender -b --threads 4 --python art-src/blender/build_colour_sets.py -- <full path>/client/src/assets/models [set ...]      (Blender 5.3)
# Input: the Meshy racks the owner chose (Desktop/meshy/rek3-28dec/*-samen.glb, not in the repo; already straight and clean). Output: one GLB per set,
# ONE material and ONE 640 picture. A piece is a mesh with its furniture id as name; what shines or moves is a mesh of its own beside it:
#   glow_<id>  its lit glass, coals or crystal (the game gives it a soft light of its own, and dims it with the lamp)
#   turn_<id>  what turns or rocks (a crank, a wheel, a ship), its origin on its own axle
#   fire_<id>  (fire_<id>_2 ...) where our own flame burns
import bpy, bmesh, sys, os, colorsys, importlib.util, numpy as np
from math import radians
from mathutils import Matrix as M, Vector as V

spec = importlib.util.spec_from_file_location('racks', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_rack_sets.py'))
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)
SRC = 'C:/Users/ajren/Desktop/meshy/rek3-28dec/'
PX = 640
# id: (thing, axis of the size, size in cells, triangles, wall?)
SETS = {
    'smithy': ('smidse', {
        'smithy_coal': ('kolenemmer', 'z', .5, 640, 0),
        'smithy_tools': ('gereedschapskist', 'z', .52, 760, 0),
        'smithy_tub': ('koelton', 'x', .86, 640, 0),
        'smithy_bellows': ('blaasbalg', 'z', .85, 760, 0),
        'smithy_grindstone': ('slijpsteen', 'z', .92, 800, 0),
        'smithy_forge': ('smidsoven', 'z', 1.75, 1100, 0),
    }),
    'sea': ('zee', {
        'sea_crabs': ('krabbenmand', 'z', .58, 1200, 0),
        'sea_shell': ('schelp', 'z', .36, 480, 0),
        'sea_chest': ('zeekist', 'x', .92, 760, 0),
        'sea_lantern': ('scheepslamp', 'z', .48, 560, 0),
        'sea_wheel': ('stuurwiel', 'z', .95, 1100, 1),
        'sea_ship': ('modelschip', 'z', 1.0, 1000, 0),
    }),
    'lord': ('heer', {
        'lord_roast': ('braadschotel', 'x', .62, 600, 0),
        'lord_fruit': ('fruitschaal', 'z', .42, 760, 0),
        'lord_wine': ('wijnfles', 'z', .44, 560, 0),
        'lord_goblet': ('bokaal', 'z', .36, 640, 0),
        'lord_candles': ('kandelaar', 'z', .56, 760, 0),
        'lord_crown': ('kroon', 'z', .46, 900, 0),
    }),
    'lamps': ('licht', {
        'lamps_dish': ('kaarshouder', 'x', .42, 560, 0),
        'lamps_candles': ('kaarsengroep', 'z', .44, 720, 0),
        'lamps_red': ('rodelantaarn', 'z', .5, 640, 0),
        'lamps_blue': ('blauwelantaarn', 'z', .5, 680, 0),
        'lamps_brazier': ('vuurkorf', 'z', .8, 800, 0),
        'lamps_post': ('lantaarnpaal', 'z', 1.75, 1000, 0),
    }),
    'wizard': ('magie', {
        'wizard_books': ('boekenstapel', 'x', .42, 1000, 0),
        'wizard_vials': ('flessenrek', 'x', .48, 700, 0),
        'wizard_glass': ('zandloper', 'z', .46, 720, 0),
        'wizard_still': ('distilleerketel', 'z', .92, 800, 0),
        'wizard_orb': ('glazenbol', 'z', .52, 800, 0),
        'wizard_staff': ('toverstaf', 'z', 1.05, 900, 0),
    }),
    'ruin': ('ruine', {
        'ruin_column': ('zuilstomp', 'z', 1.0, 700, 0),
        'ruin_wall': ('laagmuurtje', 'x', 1.3, 800, 0),
        'ruin_drums': ('zuiltrommels', 'z', .77, 1200, 0),
        'ruin_urn': ('bloemenvaas', 'z', .92, 1200, 0),
        'ruin_knight': ('riddersteen', 'z', 1.45, 900, 0),
        'ruin_crystal': ('kristalsteen', 'z', 1.1, 900, 0),
    }),
}
MIRROR = {'ruin_drums': .88, 'ruin_crystal': .62}  # its back was cut flat: the front half (this share of its depth) twice
TAPER = ('wizard_glass',)  # its two lids lean towards each other
# what stands loose: (what part of the raw thing in shares of its box, where, its axle in shares)
TURN = {
    'smithy_grindstone': ('y<', .355, (.5, None, .665)),  # the crank
    'sea_wheel': ('all', 0, (.5, .5, .5)),
    'sea_ship': ('z>', .115, (.5, .5, None)),  # the ship on its stand
}
red = lambda h, s, v: (h < .045 or h > .95) and s > .6 and v > .3
fire = lambda h, s, v: (h < .13 or h > .97) and s > .62 and v > .5
# id: (which colour shines, where (x, y, z in shares of the piece))
GLOW = {
    'smithy_coal': (fire, lambda x, y, z: z > .72),
    'smithy_forge': (fire, lambda x, y, z: y < .3 and .12 < z < .55 and .2 < x < .8),
    'sea_lantern': (lambda h, s, v: .3 < h < .5 and s > .4, lambda x, y, z: .1 < z < .55),
    'lamps_red': (red, lambda x, y, z: .08 < z < .62),
    'lamps_blue': (lambda h, s, v: .5 < h < .7 and s > .5 and v > .3, lambda x, y, z: .05 < z < .58),
    'lamps_brazier': (fire, lambda x, y, z: z > .72),
    'lamps_post': (lambda h, s, v: .04 < h < .16 and s > .6 and v > .6, lambda x, y, z: x > .5 and .2 < z < .62),
    'wizard_orb': (lambda h, s, v: .68 < h < .85 and s > .4, lambda x, y, z: z > .3),
    'wizard_staff': (lambda h, s, v: .02 < h < .13 and s > .65 and v > .5, lambda x, y, z: z > .62),
    'ruin_crystal': (lambda h, s, v: .42 < h < .56 and s > .35, lambda x, y, z: z > .45),
}
WICKS = {'lord_candles': 3, 'lamps_dish': 1, 'lamps_candles': 4}  # the highest tips
FIRES = {'smithy_forge': [(.5, .24, .27)], 'lamps_brazier': [(.5, .5, .86)], 'sea_lantern': [(.5, .5, .25)], 'lamps_red': [(.5, .5, .28)], 'lamps_post': [(.77, .5, .32)],
         'lamps_candles': [(.51, .525, 1), (.24, .43, .71), (.77, .43, .68), (.4, .26, .54)]}  # shares of the box; in a lantern: its light


def mirror(bm, share):
    ys = [v.co.y for v in bm.verts]
    y = min(ys) + (max(ys) - min(ys)) * share
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, y, 0), plane_no=(0, 1, 0), clear_outer=True, dist=1e-5)
    d = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])['geom']
    for v in d:
        if isinstance(v, bmesh.types.BMVert):
            v.co.y = 2 * y - v.co.y
    bmesh.ops.reverse_faces(bm, faces=[f for f in d if isinstance(f, bmesh.types.BMFace)])
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if abs(v.co.y - y) < 1e-4], dist=2e-4)


def split(bm, id, part, over, uv):
    """Cuts the loose part off; both cuts get a lid of dark iron or oak."""
    how, at, _ = TURN[id]
    if how == 'all':
        for f in bm.faces:
            f[part] = 1
        return
    k, sign = 'xyz'.index(how[0]), 1 if how[1] == '>' else -1
    c = np.array([v.co[:] for v in bm.verts])
    lo, hi = c.min(0), c.max(0)
    p = float(lo[k] + (hi[k] - lo[k]) * at)
    co, no = V((0, 0, 0)), V((0, 0, 0))
    co[k], no[k] = p, 1
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=1e-6)
    for f in bm.faces:
        f[part] = int((f.calc_center_median()[k] - p) * sign > 0)
    loose = [f for f in bm.faces if f[part]]
    bmesh.ops.split(bm, geom=loose)
    rim = [e for e in bm.edges if e.is_boundary and all(abs(v.co[k] - p) < 1e-5 for v in e.verts)]
    new = bmesh.ops.holes_fill(bm, edges=rim, sides=0)['faces']
    dark = (.05, .035, .02, 1) if id == 'sea_ship' else (.05, .055, .06, 1)
    for f in new:
        n = next((g for e in f.edges for g in e.link_faces if g not in new), None)
        f[part] = n[part] if n else 0
        for l in f.loops:
            l[over] = dark
            l[uv].uv = (l.vert.co[(k + 1) % 3] * .05, l.vert.co[(k + 2) % 3] * .05)
    print('CUT', id, 'loose', sum(f[part] for f in bm.faces), 'lids', len(new), 'still open', sum(e.is_boundary for e in bm.edges))


def piece(id, spec, nr, by):
    thing, axis, size, tris, wall = spec
    o = by[thing]
    me = o.data
    bpy.context.view_layer.objects.active = o
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    if id in MIRROR:
        mirror(bm, MIRROR[id])
    bm.to_mesh(me)
    bm.free()
    if id in TAPER:  # each lid level again: the lean of its own upper or lower tenth taken out
        a = R.pts(me)
        lo, hi = a[:, 2].min(), a[:, 2].max()
        lean = [np.polyfit(a[m, 1], a[m, 2], 1)[0] for m in (a[:, 2] < lo + .16 * (hi - lo), a[:, 2] > hi - .16 * (hi - lo))]
        t = np.clip((a[:, 2] - lo) / (hi - lo), 0, 1)
        a[:, 2] -= a[:, 1] * (lean[0] * (1 - t) + lean[1] * t)
        me.vertices.foreach_set('co', a.ravel())
        me.update()
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    if n > tris:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = tris / n
        d.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d')
    a = R.pts(me)
    lo, hi = a.min(0), a.max(0)
    k = size / (hi - lo)['xyz'.index(axis)]
    me.transform(M.Scale(k, 4) @ M.Translation(V([float(q) for q in (-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])])))
    bm = bmesh.new()
    bm.from_mesh(me)
    over = bm.loops.layers.float_color.new('over')
    for f in bm.faces:
        for l in f.loops:
            l[over] = (0, 0, 0, 0)
    bm.faces.layers.int.new('own')
    bm.faces.layers.int.new('part')
    own, part = bm.faces.layers.int['own'], bm.faces.layers.int['part']
    uv = bm.loops.layers.uv.active
    c = np.array([v.co[:] for v in bm.verts])
    lo, hi = c.min(0), c.max(0)
    axle = None
    if id in TURN:
        split(bm, id, part, over, uv)
        s = TURN[id][2]
        axle = V([float(lo[i] + (hi[i] - lo[i]) * (s[i] if s[i] is not None else TURN[id][1])) for i in range(3)])
    if wall:  # its rim clears the wall, a round peg carries its hub
        lift = V((0, .06 - float(hi[1]) - .1, R.WALL))
        for v in bm.verts:
            v.co += lift
        axle += lift
        for f in R.tube(bm, (axle.x, .06, axle.z), axle[:], .07, 8):
            f[part] = 0
            for l in f.loops:
                l[over] = (.09, .05, .025, 1)
                l[uv].uv = (l.vert.co.x * .05, l.vert.co.y * .05 + l.vert.co.z * .03)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for f in bm.faces:
        f[own] = nr
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    if 'custom_normal' in me.attributes:
        me.attributes.remove(me.attributes['custom_normal'])
    me.uv_layers[0].name = 'old'
    for i in me.uv_layers[1:]:
        me.uv_layers.remove(i)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=radians(42))
    o.name = id
    a = R.pts(me)
    lo, hi = a.min(0), a.max(0)
    fires = [[float(lo[i] + (hi[i] - lo[i]) * s[i]) for i in range(3)] for s in FIRES.get(id, [])]
    apart = .065 if id == 'lamps_candles' else .1
    # A wick is a tip with nothing higher beside it.
    for p in a[np.argsort(-a[:, 2])]:
        if len(fires) >= WICKS.get(id, 0):
            break
        near = np.hypot(a[:, 0] - p[0], a[:, 1] - p[1]) < apart * .9
        if p[2] >= a[near, 2].max() - 1e-6 and all(np.hypot(p[0] - q[0], p[1] - q[1]) > apart * 1.25 for q in fires):
            fires.append([float(v) for v in p])
    return o, fires, axle


def tone(c):
    """A little lighter and richer for the candle-lit tavern (these came brighter than the first racks)."""
    c = np.clip(c, 0, 1) ** .72
    grey = (c @ np.array([.3, .59, .11]))[:, None]
    return np.clip(grey + (c - grey) * 1.1, 0, 1)


def build(name, rack, items):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 1
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 4
    bpy.ops.import_scene.gltf(filepath=SRC + rack + '-samen.glb')
    want = {s[0] for s in items.values()}
    by = {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        by[o.name.split('.')[0]] = o
        o.data.transform(o.matrix_world)
    for o in by.values():
        o.parent = None
        o.matrix_world = M()
    keep = [by[n] for n in want]
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o)
    done = [piece(id, s, i + 1, by) for i, (id, s) in enumerate(items.items())]
    objs = [d[0] for d in done]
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
    S = PX * 2
    im, c = R.bake(o, S, R.colour, 'col')
    raw = c[:, :3].copy().reshape(S, S, 3)
    c[:, :3] = tone(c[:, :3])
    c[:, 3] = 1
    im.pixels.foreach_set(c.ravel())
    im.scale(PX, PX)
    im.pack()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    bs = mat.node_tree.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value = .8
    bs.inputs['Metallic'].default_value = 0
    t = mat.node_tree.nodes.new('ShaderNodeTexImage')
    t.image = im
    mat.node_tree.links.new(t.outputs[0], bs.inputs['Base Color'])
    whole = bmesh.new()
    whole.from_mesh(me)
    bpy.data.objects.remove(o)

    def out(b, id, pivot=None):
        q = bpy.data.meshes.new(id)
        b.to_mesh(q)
        b.free()
        if pivot is not None:
            q.transform(M.Translation(-pivot))
        q.materials.clear()
        q.materials.append(mat)
        q.polygons.foreach_set('material_index', [0] * len(q.polygons))
        q.uv_layers.remove(q.uv_layers['old'])
        for x in ('over', 'own', 'part'):
            if x in q.attributes:
                q.attributes.remove(q.attributes[x])
        ob = bpy.data.objects.new(id, q)
        sc.collection.objects.link(ob)
        if pivot is not None:
            ob.location = pivot
        return len(q.polygons)

    for i, id in enumerate(items):
        b = whole.copy()
        own, part, uv = b.faces.layers.int['own'], b.faces.layers.int['part'], b.loops.layers.uv['map']
        bmesh.ops.delete(b, geom=[f for f in b.faces if f[own] != i + 1], context='FACES')
        p = np.array([v.co[:] for v in b.verts])
        lo, hi = p.min(0), p.max(0)
        if id in GLOW:
            shines, where = GLOW[id]
            for f in b.faces:
                if not where(*((np.array(f.calc_center_median()) - lo) / (hi - lo))):
                    continue
                u = np.array([l[uv].uv[:] for l in f.loops])
                m = u.mean(0)
                spots = [m] + [m * .5 + q * .5 for q in u]
                at = lambda q: raw[min(S - 1, int(q[1] * S)), min(S - 1, int(q[0] * S))]
                if sum(bool(shines(*colorsys.rgb_to_hsv(*map(float, at(q))))) for q in spots) * 2 >= len(spots):
                    f[part] = 2
        n = {}
        for k, tag in ((0, ''), (1, 'turn_'), (2, 'glow_')):
            q = b.copy()
            pl = q.faces.layers.int['part']
            bmesh.ops.delete(q, geom=[f for f in q.faces if f[pl] != k], context='FACES')
            if len(q.faces):
                n[tag or 'body'] = out(q, tag + id, done[i][2] if k == 1 else None)
            else:
                q.free()
        b.free()
        for j, f in enumerate(done[i][1]):
            e = bpy.data.objects.new(f'fire_{id}' + (f'_{j + 1}' if j else ''), None)
            e.location = f
            sc.collection.objects.link(e)
        print('PIECE', id, n, 'w d h', (hi - lo).round(2), 'y', lo[1].round(2), hi[1].round(2), 'top', hi[2].round(2), 'fires', [[round(q, 2) for q in f] for f in done[i][1]])
    whole.free()
    f = os.path.join(R.OUT, f'set-{name}.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_image_format='WEBP', export_image_quality=76, export_tangents=False, export_animations=False, export_yup=True, export_vertex_color='NONE')
    print('SET', name, 'KB', round(os.path.getsize(f) / 1024))


if __name__ == '__main__':
    for name, (rack, items) in SETS.items():
        if not R.ONLY or name in R.ONLY:
            build(name, rack, items)
