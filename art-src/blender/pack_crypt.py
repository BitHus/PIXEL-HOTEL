# THE CRYPT'S PROPS (29 Dec 2026): pieces that were already made (Desktop/meshy, not in the repo) as ONE file with one material: every piece a mesh of few triangles named after
# itself (a name with + is a part that goes with it: keep = which stretch of its height, at = where), over all of them two pictures BAKED from the made models: their colours, and the way their surface turns (as the fireplace, pack_hearth.py).
#   blender -b --python art-src/blender/pack_crypt.py -- C:/Users/ajren/Desktop/meshy art-src/models/crypt.json
# The crypt's wall pieces come out of the same script (art-src/models/crypt-walls.json, wall = true): the wall's face is y 0 here and what would sit inside the wall is cut off. arch = only the ring
# of stones round an opening [half width, where the curve starts, its radius, cut below]; box or plate = a plain board or arched back; lean = turned like a clock hand; copies = the same baked part again.
# shine = "cyan": the faces of that colour go to a mesh of their own, glow_<piece>, which the game gives a light of its own.
# In the file: y up, feet at 0, z to who looks at it, 1 = one cell. wick_<piece> or fire_<piece> = where a flame burns.
import bpy, bmesh, sys, os, json, numpy as np
from math import radians
from mathutils import Matrix as M
A = sys.argv[sys.argv.index('--') + 1:]
SRC, C = A[0], json.load(open(A[1]))
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
WALL = C.get('wall', False); OUT = os.path.join(ROOT, C['out']); PX = C['px']; GAP = 4.0
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def pts(me):
    a = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def only(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]
highs, lows, wicks, tall = [], [], {}, []
def cut(me, planes, cap):                                              # clean through; what lies on the side of `no` goes; cap closes the hole with the colour beside it
    bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv.active
    for co, no in planes:
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
        rim = [e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge) and e.is_boundary]
        if not cap or not rim: continue
        for f in [f for f in bmesh.ops.triangle_fill(bm, edges=rim, use_beauty=True, normal=no)['geom'] if isinstance(f, bmesh.types.BMFace)]:
            for l in f.loops:
                near = next((k for k in l.vert.link_loops if k.face != f and k[uv].uv.length), None)
                if near: l[uv].uv = near[uv].uv
    bm.to_mesh(me); bm.free()
def plain(id, p):                                                       # a board (wide, deep, high) or an arched plate, with a little grain of its own
    bm = bmesh.new()
    if 'box' in p: w, d, h = p['box']; bmesh.ops.create_cube(bm, size=1, matrix=M.Translation((0, 0, h / 2)) @ M.Diagonal((w, d, h, 1)))
    else:
        w, up, rad = p['plate']; v = [bm.verts.new(q) for q in [(-w, -.012, 0), (w, -.012, 0)] + [(np.cos(a) * rad, -.012, up + np.sin(a) * rad) for a in np.linspace(0, np.pi, 11)]]; bm.faces.new(v)
    me = bpy.data.meshes.new(id); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if 'box' in p else None; bm.to_mesh(me); bm.free(); me.uv_layers.new(name='uv')
    m = bpy.data.materials.new(id); m.use_nodes = True; n, k = m.node_tree.nodes, m.node_tree.links; t = n.new('ShaderNodeTexNoise'); c = n.new('ShaderNodeMapping'); g = n.new('ShaderNodeNewGeometry'); a = n.new('ShaderNodeValToRGB')
    c.inputs['Scale'].default_value = p.get('grain', [9, 9, 9]); k.new(g.outputs['Position'], c.inputs[0]); k.new(c.outputs[0], t.inputs['Vector']); k.new(t.outputs[0], a.inputs[0]); t.inputs['Detail'].default_value = 5
    col = [int(p['colour'][i:i + 2], 16) / 255 for i in (1, 3, 5)]; col = [((x + .055) / 1.055) ** 2.4 for x in col]
    for e, f, at in zip(a.color_ramp.elements, (.62, 1.4), (.3, .7)): e.position = at; e.color = [x * f for x in col] + [1]
    k.new(a.outputs[0], next(x for x in n if x.type == 'BSDF_PRINCIPLED').inputs['Base Color']); me.materials.append(m)
    o = bpy.data.objects.new(id, me); sc.collection.objects.link(o); return o
for i, (id, p) in enumerate(C['pieces'].items()):
    if 'file' in p:
        old = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=f"{SRC}/{p['file']}.glb")
        new = [o for o in bpy.data.objects if o not in old]; h = next(o for o in new if o.type == 'MESH')
        h.data.transform(h.matrix_world); h.parent = None; h.matrix_world = M()
        for x in new:
            if x != h: bpy.data.objects.remove(x)
        a = pts(h.data); lo, hi = a.min(0), a.max(0); k = p['size'] / (hi - lo)['xyz'.index(p['axis'])]
        h.data.transform(M.Rotation(radians(p.get('lean', 0)), 4, 'Y') @ M.Rotation(radians(p.get('turn', 0)), 4, 'Z') @ M.Scale(k, 4) @ M.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    else: h = plain(id, p)
    if 'arch' in p:
        w, up, rad, low_at = p['arch']; ring = np.linspace(0, np.pi, 13)[1:-1]
        cut(h.data, [((s * w * k, 0, 0), (s, 0, 0)) for s in (-1, 1)] + [((np.cos(t) * rad * k, 0, (up + np.sin(t) * rad) * k), (np.cos(t), 0, np.sin(t))) for t in ring] + [((0, 0, low_at * k), (0, 0, -1))], True)
        h.data.transform(M.Translation((0, 0, -low_at * k)))
    if 'lean' in p: a = pts(h.data); h.data.transform(M.Translation((-(a[:, 0].min() + a[:, 0].max()) / 2, 0, -a[:, 2].min())))
    if 'keep' in p:
        top = pts(h.data)[:, 2].max(); cut(h.data, [((0, 0, end * top + up * 1e-5), (0, 0, up)) for end, up in zip(p['keep'], (-1, 1))], WALL)
        a = pts(h.data); h.data.transform(M.Translation((-(a[:, 0].min() + a[:, 0].max()) / 2, -(a[:, 1].min() + a[:, 1].max()) / 2, -a[:, 2].min())))
    if WALL and 'file' in p: cut(h.data, [((0, -p.get('at', [0, 0, 0])[1] - .002, 0), (0, 1, 0))], False)
    tall.append(pts(h.data)[:, 2].max()); h.name = 'high_' + id
    if p.get('wicks'):                                               # the tips: the highest point of every candle
        a = pts(h.data); q = a[np.argsort(-a[:, 2])]; tips = []
        for v in q:
            if v[2] < a[:, 2].max() * .4: break
            if all(np.hypot(*(v[:2] - t[:2])) > .13 for t in tips): tips.append(v)
        wicks.setdefault(id.split('+')[0], []).extend(v + np.array(p.get('at', [0, 0, 0])) for v in tips[:p['wicks']])
    l = h.copy(); l.data = h.data.copy(); l.name = l.data.name = id; sc.collection.objects.link(l)
    bm = bmesh.new(); bm.from_mesh(l.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.7 and f.calc_center_median().z < .02 and '+' not in id and not WALL or WALL and f.normal.y > .85], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    own = bm.faces.layers.int.new('own')
    for f in bm.faces: f[own] = i
    bm.to_mesh(l.data); n = sum(len(f.verts) - 2 for f in bm.faces); bm.free()
    if 'custom_normal' in l.data.attributes: l.data.attributes.remove(l.data.attributes['custom_normal'])
    only(l)
    if n > p['tris']:
        d = l.modifiers.new('d', 'DECIMATE'); d.ratio = p['tris'] / n; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    for u in list(l.data.uv_layers): l.data.uv_layers.remove(u)
    l.data.uv_layers.new(name='uv')
    bpy.ops.object.shade_smooth()
    for o in (h, l): o.data.transform(M.Translation((i * GAP, 0, 0)))
    highs.append(h); lows.append(l)
only(*lows); bpy.ops.object.join(); low = bpy.context.view_layer.objects.active
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=radians(68), island_margin=.0015, area_weight=.3, margin_method='FRACTION')
bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.0014); bpy.ops.object.mode_set(mode='OBJECT')
# ---- the pictures
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 8; sc.render.bake.margin = 6; sc.view_settings.view_transform = 'Standard'
sc.render.threads_mode = 'FIXED'; sc.render.threads = 8
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .2
mat = bpy.data.materials.new('crypt'); mat.use_nodes = True; nt = mat.node_tree; low.data.materials.clear(); low.data.materials.append(mat)
low.data.polygons.foreach_set('material_index', [0] * len(low.data.polygons))
tops = []
for h in highs:
    ht = h.data.materials[0].node_tree; bs = next(n for n in ht.nodes if n.type == 'BSDF_PRINCIPLED'); end = next(n for n in ht.nodes if n.type == 'OUTPUT_MATERIAL')
    e = ht.nodes.new('ShaderNodeEmission'); g = ht.nodes.new('ShaderNodeNewGeometry'); bs.inputs['Metallic'].links and ht.links.remove(bs.inputs['Metallic'].links[0]); bs.inputs['Metallic'].default_value = 0
    tops.append((ht, bs, end, e, g, bs.inputs['Base Color'].links[0].from_socket))
only(*highs, low)
def bake(name, kind, px, **kw):
    im = bpy.data.images.new(name, px, px, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
    for ht, bs, end, e, g, tint in tops:
        ht.links.new({'colour': tint, 'place': g.outputs['Position']}.get(name, tint), e.inputs[0]); ht.links.new((e if kind == 'EMIT' else bs).outputs[0], end.inputs['Surface'])
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=C['cage'], max_ray_distance=C['cage'] * 2.6, **kw)
    a = np.empty(px * px * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(px, px, 4)[..., :3]
colour = bake('colour', 'EMIT', PX); place = bake('place', 'EMIT', PX)
turned = bake('turned', 'NORMAL', PX // 2, normal_space='TANGENT')
sc.cycles.samples = 32; shade = bake('shade', 'AO', PX // 2)[..., :1].repeat(2, 0).repeat(2, 1)
nr = np.round(place[..., 0] / GAP).astype(int)
for i, p in enumerate(C['pieces'].values()):
    m = nr == i
    if 'dull' in p: colour[m] += (colour[m].mean(-1, keepdims=True) - colour[m]) * p['dull']
    if 'cloth' in p: colour[m] = np.clip(colour[m].max(-1, keepdims=True) * p['cloth'], 0, .92)
    if 'tone' in p: colour[m] = (colour[m] * .75 + colour[m].mean(-1, keepdims=True) * .25) * p['tone']
    if 'grey' not in p: continue
    c = colour[m]; g = c @ np.array([.3, .59, .11], 'f'); big, small = c.max(-1), c.min(-1)
    stone = ((big - small) < .5 * big) & (c[:, 1] < c[:, 0] * 1.02)          # beige: neither moss nor flower nor water
    moss = (c[:, 1] > c[:, 0] * 1.08) & (c[:, 1] > c[:, 2] * 1.5); c[moss] = c[moss] * .15 + g[moss][:, None] * np.array([.86, .95, .66]) * .55
    want = g[:, None] * np.array([.82, .81, .86]) * .78; c[stone] = c[stone] * (1 - p['grey']) + want[stone] * p['grey']; colour[m] = c
colour = np.clip(colour * C['lift'] * (1 - C['ao'] + C['ao'] * shade), 0, 1)
srgb = np.where(colour <= .0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-9) ** (1 / 2.4) - .055)
def picture(name, rgb, space):
    px = len(rgb); im = bpy.data.images.new(name, px, px); im.colorspace_settings.name = space
    im.pixels.foreach_set(np.concatenate([rgb, np.ones((px, px, 1))], -1).astype('f').ravel()); im.filepath_raw = os.path.join(bpy.app.tempdir, name + '.png'); im.file_format = 'PNG'; im.save()
    im = bpy.data.images.load(im.filepath_raw); im.colorspace_settings.name = space; im.name = name; return im
for n in [n for n in nt.nodes if n.type == 'TEX_IMAGE']: nt.nodes.remove(n)
b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .88; b.inputs['Metallic'].default_value = 0
t = nt.nodes.new('ShaderNodeTexImage'); t.image = picture('crypt-colour', srgb, 'sRGB'); nt.links.new(t.outputs[0], b.inputs['Base Color'])
t = nt.nodes.new('ShaderNodeTexImage'); t.image = picture('crypt-turned', turned, 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
for h in highs: bpy.data.objects.remove(h)
ids = list(C['pieces']); keep = []
for id in [k for k in ids if '+' not in k]:
    q = bmesh.new(); q.from_mesh(low.data); own = q.faces.layers.int['own']; mine = [i for i, k in enumerate(ids) if k.split('+')[0] == id]
    bmesh.ops.delete(q, geom=[f for f in q.faces if f[own] not in mine], context='FACES')
    for i in mine:
        at = C['pieces'][ids[i]].get('at', [0, 0, 0])
        bmesh.ops.translate(q, verts=list({v for f in q.faces if f[own] == i for v in f.verts}), vec=(at[0] - i * GAP, at[1], at[2]))
    for c in C['pieces'][id].get('copies', []):                          # the same part again, somewhere else (its depth in the wall stays)
        i = ids.index(c['of']); b = bmesh.new(); b.from_mesh(low.data); o2 = b.faces.layers.int['own']; bmesh.ops.delete(b, geom=[f for f in b.faces if f[o2] != i], context='FACES')
        mid = M.Translation((0, 0, tall[i] / 2)); y = C['pieces'][c['of']].get('at', [0, 0, 0])[1]
        b.transform(M.Translation((c['at'][0], y, c['at'][1])) @ mid @ M.Rotation(radians(c.get('lean', 0)), 4, 'Y') @ mid.inverted() @ M.Translation((-i * GAP, 0, 0)))
        t = bpy.data.meshes.new('t'); b.to_mesh(t); b.free(); q.from_mesh(t)
    bmesh.ops.delete(q, geom=[v for v in q.verts if not v.link_faces], context='VERTS')
    if C['pieces'][id].get('shine') == 'cyan':
        uv = q.loops.layers.uv.active; seen = [tuple(np.mean([srgb[min(PX - 1, int(l[uv].uv.y * PX)), min(PX - 1, int(l[uv].uv.x * PX))] for l in f.loops], 0)) for f in q.faces]
        for f, c in zip(q.faces, seen): f.select = c[2] > c[0] * 1.6 and c[1] > c[0] * 1.4
        g = q.copy(); bmesh.ops.delete(g, geom=[f for f in g.faces if not f.select], context='FACES'); bmesh.ops.delete(q, geom=[f for f in q.faces if f.select], context='FACES')
        g.faces.layers.int.remove(g.faces.layers.int['own']); me = bpy.data.meshes.new('made'); g.to_mesh(me); g.free(); me.materials.append(mat); o = bpy.data.objects.new('made', me); sc.collection.objects.link(o); o['id'] = 'glow_' + id; keep.append(o); print('SHINE', id, len(me.polygons))
    q.faces.layers.int.remove(own); me = bpy.data.meshes.new('made'); q.to_mesh(me); q.free(); me.materials.append(mat)
    o = bpy.data.objects.new('made', me); sc.collection.objects.link(o); o['id'] = id; keep.append(o); a = pts(me)
    fl = [(f'wick_{id}', w) for w in wicks.get(id, [])] + ([('fire_' + id, C['pieces'][id]['flame'])] if 'flame' in C['pieces'][id] else [])
    print('PIECE', id, 'tris', sum(len(f.vertices) - 2 for f in me.polygons), 'low', a.min(0).round(2), 'high', a.max(0).round(2), 'flames', [np.round(w, 2).tolist() for _, w in fl])
    for n, w in fl:
        e = bpy.data.objects.new(n, None); e.location = [float(v) for v in w]; sc.collection.objects.link(e); keep.append(e)
bpy.data.objects.remove(low)
for m in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(m)
for o in keep:
    if o.type == 'MESH': o.name = o.data.name = o['id']; del o['id']
only(*keep)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_image_format='WEBP', export_image_quality=C['quality'], export_animations=False, export_yup=True, export_vertex_color='NONE', export_attributes=False)
print('WROTE', os.path.getsize(OUT) // 1024, 'KB')

