# ONE WAY IN FOR EVERY MESHY OR BLENDER MODEL (29 Dec 2026). Started by tools/model-import.mjs (npm run model-import -- <spec.json> [set ...]), which explains
# the spec. In: raw .glb files. Out: one GLB per set, ONE material and ONE picture. Per piece: straight, loose crumbs off, triangles down, size in cells or
# dolls, feet on the floor (or its back on the wall), true colours a little lighter for the candle-lit tavern. Nodes:
#   <id> the piece   glow_<id> what shines   turn_<id> what moves (origin on its axle)   fire_<id>, fire_<id>_2 ... where our own flame burns
import bpy, bmesh, sys, os, json, time, colorsys, numpy as np
from math import radians, sin, cos, pi
from mathutils import Matrix as M, Vector as V
from mathutils.kdtree import KDTree

SPEC, OUT, *ONLY = sys.argv[sys.argv.index('--') + 1:]
S = json.load(open(SPEC, encoding='utf8'))
SRC, PX = S['src'], S.get('picture', 640)
DOLL, WALL = 1.3, .25  # the doll in cells; a wall thing hangs from this height in its own model
T0 = time.time()
say = lambda *a: print('IMPORT', *a, flush=True)


def pts(me):
    a = np.empty(len(me.vertices) * 3, 'f')
    me.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def box(a):
    return a.min(0), a.max(0)


def read(path):
    """The meshes of a file by name, standing free; a file with one thing answers to any name."""
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=SRC + path)
    new = [o for o in bpy.data.objects if o not in old]
    mesh = [o for o in new if o.type == 'MESH']
    for o in mesh:
        if o.data.users > 1:
            o.data = o.data.copy()
        o.data.transform(o.matrix_world)
    for o in mesh:
        o.parent = None
        o.matrix_world = M()
    for o in new:
        if o not in mesh:
            bpy.data.objects.remove(o)
    return {o.name.split('.')[0]: o for o in mesh}


def crumbs(bm, id, near):
    """Loose bits: a crumb goes, a big loose part is a fault the maker has to look at. Parts that nearly touch belong together."""
    bm.verts.ensure_lookup_table()
    part = [-1] * len(bm.verts)
    parts = []
    for v in bm.verts:
        if part[v.index] >= 0:
            continue
        todo, got = [v], []
        part[v.index] = len(parts)
        while todo:
            q = todo.pop()
            got.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if part[w.index] < 0:
                    part[w.index] = len(parts)
                    todo.append(w)
        parts.append(got)
    if len(parts) == 1:
        return
    tree = KDTree(len(bm.verts))
    for v in bm.verts:
        tree.insert(v.co, v.index)
    tree.balance()
    joined, todo = set(), [max(range(len(parts)), key=lambda i: len(parts[i]))]
    while todo:
        i = todo.pop()
        if i in joined:
            continue
        joined.add(i)
        for v in parts[i]:
            for _, j, _ in tree.find_range(v.co, near):
                if part[j] not in joined:
                    todo.append(part[j])
    gone = 0
    for i, vs in enumerate(parts):
        if i in joined:
            continue
        if len(vs) < .03 * len(bm.verts):
            gone += 1
            bmesh.ops.delete(bm, geom=vs, context='VERTS')
        else:
            say('FAULT', id, f'a loose part of {len(vs)} points floats beside it')
    if gone:
        say('NOTE', id, f'{gone} loose crumbs taken off')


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


def split(bm, id, turn, part, over, uv):
    """Cuts the loose part off; both cuts get a lid."""
    if 'cut' not in turn:
        for f in bm.faces:
            f[part] = 1
        return
    k, sign, at = 'xyz'.index(turn['cut'][0]), 1 if turn['cut'][1] == '>' else -1, float(turn['cut'][2:])
    lo, hi = box(np.array([v.co[:] for v in bm.verts]))
    p = float(lo[k] + (hi[k] - lo[k]) * at)
    co, no = V((0, 0, 0)), V((0, 0, 0))
    co[k], no[k] = p, 1
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=1e-6)
    for f in bm.faces:
        f[part] = int((f.calc_center_median()[k] - p) * sign > 0)
    bmesh.ops.split(bm, geom=[f for f in bm.faces if f[part]])
    rim = [e for e in bm.edges if e.is_boundary and all(abs(v.co[k] - p) < 1e-5 for v in e.verts)]
    new = set(bmesh.ops.holes_fill(bm, edges=rim, sides=0)['faces'])
    for f in new:
        n = next((g for e in f.edges for g in e.link_faces if g not in new), None)
        f[part] = n[part] if n else 0
        for l in f.loops:
            l[over] = tuple(turn.get('lid', [.05, .055, .06])) + (1,)
            l[uv].uv = (l.vert.co[(k + 1) % 3] * .05, l.vert.co[(k + 2) % 3] * .05)


def peg(bm, a, b, r, part, over, uv, n=8):
    """A round wooden peg out of the wall."""
    a, b = V(a), V(b)
    q = (b - a).to_track_quat('Z', 'Y')
    ring = [[bm.verts.new(p + q @ V((cos(i / n * 2 * pi) * r, sin(i / n * 2 * pi) * r, 0))) for i in range(n)] for p in (a, b)]
    f = [bm.faces.new((ring[0][i], ring[0][(i + 1) % n], ring[1][(i + 1) % n], ring[1][i])) for i in range(n)] + [bm.faces.new(ring[0][::-1]), bm.faces.new(ring[1])]
    for g in f:
        g[part] = 0
        for l in g.loops:
            l[over] = (.09, .05, .025, 1)
            l[uv].uv = (l.vert.co.x * .05, l.vert.co.y * .05 + l.vert.co.z * .03)


def piece(id, s, nr, o):
    me = o.data
    bpy.context.view_layer.objects.active = o
    if 'straight' in s:
        x, y, z = s['straight']
        me.transform(M.Rotation(radians(z), 4, 'Z') @ M.Rotation(radians(y), 4, 'Y') @ M.Rotation(radians(x), 4, 'X'))
    a = pts(me)
    lo, hi = box(a)
    if 'slim' in s:  # [from this share of its depth to the back, that much is left]
        y = lo[1] + (hi[1] - lo[1]) * s['slim'][0]
        a[:, 1] = np.where(a[:, 1] > y, y + (a[:, 1] - y) * s['slim'][1], a[:, 1])
    if s.get('level'):  # its foot and its lid level again: the lean of its own lowest and highest tenth taken out
        l, h = a[:, 2].min(), a[:, 2].max()
        lean = [np.polyfit(a[m, 1], a[m, 2], 1)[0] for m in (a[:, 2] < l + .16 * (h - l), a[:, 2] > h - .16 * (h - l))]
        t = np.clip((a[:, 2] - l) / (h - l), 0, 1)
        a[:, 2] -= a[:, 1] * (lean[0] * (1 - t) + lean[1] * t)
    me.vertices.foreach_set('co', a.ravel())
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    crumbs(bm, id, float(max(hi - lo)) * .012)
    if 'mirror' in s:
        mirror(bm, s['mirror'])
    bm.to_mesh(me)
    bm.free()
    n, tris = sum(len(p.vertices) - 2 for p in me.polygons), s['tris']
    if n > tris:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = tris / n
        d.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d')
    lo, hi = box(pts(me))
    size = {'dolls': (2, s.get('dolls', 0) * DOLL), 'high': (2, s.get('high')), 'wide': (0, s.get('wide')), 'deep': (1, s.get('deep'))}
    ax, want = next(size[k] for k in size if k in s)
    k = want / float(hi[ax] - lo[ax])
    me.transform(M.Scale(k, 4) @ M.Translation(V([float(q) for q in (-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])])))
    bm = bmesh.new()
    bm.from_mesh(me)
    over = bm.loops.layers.float_color.new('over')
    for f in bm.faces:
        for l in f.loops:
            l[over] = (0, 0, 0, 0)
    bm.faces.layers.int.new('own')
    bm.faces.layers.int.new('part')
    own, part, uv = bm.faces.layers.int['own'], bm.faces.layers.int['part'], bm.loops.layers.uv.active
    lo, hi = box(np.array([v.co[:] for v in bm.verts]))
    if 'shine' in s:  # a glass ball: [middle x, y, z, radius] in shares of the box (radius of its height); dark below, a soft window of light above
        x, y, z, r = s['shine']
        mid, r = V([float(lo[i] + (hi[i] - lo[i]) * q) for i, q in enumerate((x, y, z))]), r * float(hi[2] - lo[2])
        sun = V((-.45, -.62, .64)).normalized()
        for f in bm.faces:
            if any(abs((v.co - mid).length - r) > r * .07 for v in f.verts):
                continue
            f[part] = 2
            for l in f.loops:
                t = (l.vert.co - mid).normalized().dot(sun)
                l[over] = (1, .95, 1, min(.8, (t - .8) * 5)) if t > .8 else (.05, .0, .12, max(0, min(.75, .35 - t * .5)))
    axle, turn = None, s.get('turn')
    if turn:
        split(bm, id, turn, part, over, uv)
        axle = V([float(lo[i] + (hi[i] - lo[i]) * turn['axle'][i]) for i in range(3)])
    if s.get('wall'):  # a turning thing clears the wall and hangs on a peg; the rest has its back on it
        lift = V((0, .06 - float(hi[1]) - (.1 if turn else 0), WALL))
        for v in bm.verts:
            v.co += lift
        if turn:
            axle += lift
            peg(bm, (axle.x, .06, axle.z), axle[:], .07, part, over, uv)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for f in bm.faces:
        f[own] = nr
    bm.normal_update()
    bm.to_mesh(me)
    holes = sum(e.is_boundary for e in bm.edges)
    bm.free()
    if holes > 24:
        say('NOTE', id, f'{holes} open edges')
    if 'custom_normal' in me.attributes:  # the file's own normals are of before the decimation
        me.attributes.remove(me.attributes['custom_normal'])
    me.uv_layers[0].name = 'old'
    for i in me.uv_layers[1:]:
        me.uv_layers.remove(i)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=radians(42))
    o.name = id
    a = pts(me)
    lo, hi = box(a)
    fires = [[float(lo[i] + (hi[i] - lo[i]) * q[i]) for i in range(3)] for q in s.get('flames', [])]
    for p in a[np.argsort(-a[:, 2])]:  # a wick is a tip with nothing higher beside it
        if len(fires) >= s.get('wicks', 0):
            break
        if p[2] >= a[np.hypot(a[:, 0] - p[0], a[:, 1] - p[1]) < .09, 2].max() - 1e-6 and all(np.hypot(p[0] - q[0], p[1] - q[1]) > .125 for q in fires):
            fires.append([float(v) for v in p])
    return fires, axle


def bake(o, size):
    """The old pictures of all pieces on the new map (colour only: no light, no shadow)."""
    im = bpy.data.images.new('col', size, size, alpha=True)
    im.generated_color = (0, 0, 0, 0)
    for m in {m.name: m for m in o.data.materials}.values():
        nt = m.node_tree
        bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        x, e, v = nt.nodes.new('ShaderNodeMix'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeVertexColor')
        x.data_type, v.layer_name = 'RGBA', 'over'
        if bs.inputs['Base Color'].links:
            t = bs.inputs['Base Color'].links[0].from_node
            while t.type != 'TEX_IMAGE':
                t = next(i for i in t.inputs if i.links).links[0].from_node
            u = nt.nodes.new('ShaderNodeUVMap')
            u.uv_map = 'old'
            nt.links.new(u.outputs[0], t.inputs[0])
            nt.links.new(t.outputs[0], x.inputs[6])
        else:
            x.inputs[6].default_value = bs.inputs['Base Color'].default_value
        nt.links.new(v.outputs['Alpha'], x.inputs[0])
        nt.links.new(v.outputs['Color'], x.inputs[7])
        nt.links.new(x.outputs[2], e.inputs[0])
        nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
        to = nt.nodes.new('ShaderNodeTexImage')
        to.image = im
        nt.nodes.active = to
    bpy.ops.object.bake(type='EMIT', margin=12, use_clear=True)
    a = np.empty(size * size * 4, 'f')
    im.pixels.foreach_get(a)
    return im, a.reshape(-1, 4)


def tone(c):
    """Straight from Meshy dark things are black shapes by candlelight: dark tones up, white stays white."""
    lift, rich = S.get('tone', [.72, 1.1])
    c = np.clip(c, 0, 1) ** lift
    grey = (c @ np.array([.3, .59, .11]))[:, None]
    return np.clip(grey + (c - grey) * rich, 0, 1)


def build(name, spec):
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.device, sc.cycles.samples = 'CYCLES', 'CPU', 1
    sc.render.threads_mode, sc.render.threads = 'FIXED', 4
    items, files, objs, done = spec['pieces'], {}, [], []
    for id, s in items.items():
        f = s.get('file', spec.get('file'))
        if f not in files:
            files[f] = read(f)
        have = files[f]
        node = s.get('node')
        if node is None and len(have) > 1:  # one thing in several meshes
            bpy.ops.object.select_all(action='DESELECT')
            for o in have.values():
                o.select_set(True)
            o = bpy.context.view_layer.objects.active = next(iter(have.values()))
            bpy.ops.object.join()
        else:
            o = have[node] if node else next(iter(have.values()))
        objs.append(o)
    for o in list(bpy.data.objects):
        if o not in objs:
            bpy.data.objects.remove(o)
    read_s = time.time() - t
    done = [piece(id, s, i + 1, objs[i]) for i, (id, s) in enumerate(items.items())]
    shape_s = time.time() - t
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    o = bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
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
    # Boxes, not outlines: 4% less sharp, and 0.1 instead of 45 seconds a set.
    bpy.ops.uv.pack_islands(rotate=True, shape_method=S.get('pack', 'AABB'), margin_method='FRACTION', margin=.0025)
    bpy.ops.object.mode_set(mode='OBJECT')
    pack_s = time.time() - t
    big = PX * 2
    im, c = bake(o, big)
    say('TIME', name, 'read', round(read_s), 'shape', round(shape_s - read_s), 'pack', round(pack_s - shape_s), 'bake', round(time.time() - t - pack_s), 'map used', round(float((c[:, 3] > .5).mean()), 2))
    raw = c[:, :3].copy().reshape(big, big, 3)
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
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = im
    mat.node_tree.links.new(tex.outputs[0], bs.inputs['Base Color'])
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

    for i, (id, s) in enumerate(items.items()):
        b = whole.copy()
        own, part, uv = b.faces.layers.int['own'], b.faces.layers.int['part'], b.loops.layers.uv['map']
        bmesh.ops.delete(b, geom=[f for f in b.faces if f[own] != i + 1], context='FACES')
        lo, hi = box(np.array([v.co[:] for v in b.verts]))
        g = s.get('glow')
        if g:
            h0, h1 = g['hue']  # hue from .. to (below 0 = round the corner), at least this full and this light, in these shares of the box
            inside = [g.get(k, [0, 1]) for k in 'xyz']
            for f in b.faces:
                if f[part]:
                    continue
                w = (np.array(f.calc_center_median()) - lo) / (hi - lo)
                if not all(r[0] <= w[j] <= r[1] for j, r in enumerate(inside)):
                    continue
                u = np.array([l[uv].uv[:] for l in f.loops])
                m = u.mean(0)
                hits = 0
                for q in [m] + [m * .5 + p * .5 for p in u]:
                    h, sa, v = colorsys.rgb_to_hsv(*map(float, raw[min(big - 1, int(q[1] * big)), min(big - 1, int(q[0] * big))]))
                    hits += (h0 < h < h1 or h0 < h - 1 < h1) and sa > g.get('full', .4) and v > g.get('light', 0)
                if hits * 2 >= len(u) + 1:
                    f[part] = 2
        n = {}
        for k, tag in ((0, ''), (1, 'turn_'), (2, 'glow_')):
            q = b.copy()
            pl = q.faces.layers.int['part']
            bmesh.ops.delete(q, geom=[f for f in q.faces if f[pl] != k], context='FACES')
            if len(q.faces):
                n[tag or 'body'] = out(q, tag + id, done[i][1] if k == 1 else None)
            else:
                q.free()
        b.free()
        if g and 'glow_' not in n:
            say('FAULT', id, 'nothing in it has the colour of its glow')
        for j, f in enumerate(done[i][0]):
            e = bpy.data.objects.new(f'fire_{id}' + (f'_{j + 1}' if j else ''), None)
            e.location = f
            sc.collection.objects.link(e)
        say('PIECE', json.dumps({'id': id, 'tris': n, 'size': [round(float(q), 3) for q in hi - lo], 'top': round(float(hi[2]), 3), 'flames': len(done[i][0])}))
    whole.free()
    f = os.path.join(OUT, f'set-{name}.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_image_format='WEBP', export_image_quality=S.get('quality', 76), export_tangents=False, export_animations=False, export_yup=True, export_vertex_color='NONE')
    say('SET', name, 'KB', round(os.path.getsize(f) / 1024), 'seconds', round(time.time() - t))


for name, spec in S['sets'].items():
    if not ONLY or name in ONLY:
        build(name, spec)
say('DONE', round(time.time() - T0), 'seconds')
