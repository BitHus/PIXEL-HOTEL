# THE CRYPT'S PROPS (29 Dec 2026): pieces that were already made (Desktop/meshy, not in the repo) as ONE file with one material: every piece a mesh of few triangles named after
# itself (a name with + is a part that goes with it: keep = which stretch of its height, at = where), over all of them two pictures BAKED from the made models: their colours, and the way their surface turns (as the fireplace, pack_hearth.py).
#   blender -b --python art-src/blender/pack_crypt.py -- C:/Users/ajren/Desktop/meshy art-src/models/crypt.json
# In the file: y up, feet at 0, z to who looks at it, 1 = one cell. wick_<piece> or fire_<piece> = where a flame burns.
import bpy, bmesh, sys, os, json, numpy as np
from math import radians
from mathutils import Matrix as M
A = sys.argv[sys.argv.index('--') + 1:]
SRC, C = A[0], json.load(open(A[1]))
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, C['out']); PX = C['px']; GAP = 4.0
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def pts(me):
    a = np.empty(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def only(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]
highs, lows, wicks = [], [], {}
for i, (id, p) in enumerate(C['pieces'].items()):
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f"{SRC}/{p['file']}.glb")
    new = [o for o in bpy.data.objects if o not in old]; h = next(o for o in new if o.type == 'MESH')
    h.data.transform(h.matrix_world); h.parent = None; h.matrix_world = M()
    for x in new:
        if x != h: bpy.data.objects.remove(x)
    a = pts(h.data); lo, hi = a.min(0), a.max(0); k = p['size'] / (hi - lo)['xyz'.index(p['axis'])]
    h.data.transform(M.Rotation(radians(p.get('turn', 0)), 4, 'Z') @ M.Scale(k, 4) @ M.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    if 'keep' in p:
        top = pts(h.data)[:, 2].max(); bm = bmesh.new(); bm.from_mesh(h.data)
        for end, up in zip(p['keep'], (-1, 1)):                    # cut clean through, the outside goes
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, end * top + up * 1e-5), plane_no=(0, 0, up), clear_outer=True)
        bm.to_mesh(h.data); bm.free(); a = pts(h.data); h.data.transform(M.Translation((-(a[:, 0].min() + a[:, 0].max()) / 2, -(a[:, 1].min() + a[:, 1].max()) / 2, -a[:, 2].min())))
    h.name = 'high_' + id
    if p.get('wicks'):                                               # the tips: the highest point of every candle
        a = pts(h.data); q = a[np.argsort(-a[:, 2])]; tips = []
        for v in q:
            if v[2] < a[:, 2].max() * .4: break
            if all(np.hypot(*(v[:2] - t[:2])) > .13 for t in tips): tips.append(v)
        wicks[id] = tips[:p['wicks']]
    l = h.copy(); l.data = h.data.copy(); l.name = l.data.name = id; sc.collection.objects.link(l)
    bm = bmesh.new(); bm.from_mesh(l.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.7 and f.calc_center_median().z < .02 and '+' not in id], context='FACES')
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

