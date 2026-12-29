# THE OWNER'S FIREPLACE (29 Dec, Desktop/meshy/pronkstukken/haard.glb, 3.5 million triangles) as the hall hearth of the tavern (client/src/three/room/shell/hallHearth.ts):
# built into the wall, its short chimney as he made it, its logs beside it, the painted flames out (our own fire burns there). Few triangles, and over them two pictures BAKED from
# his full model (Cycles): its colours, and the way its surface turns, so every stone stays round and calm (29 Dec: colours in the corners alone read as crumpled paper).
#   blender -b --python art-src/blender/pack_hearth.py -- <folder of haard.glb> art-src/models/hearth.json
# In the file: x to the right of who looks at it, z out of the wall into the room (0 = the wall's face), y up; x 0 = the middle of its mouth.
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack_small import *
H = S['hearth']; k = H['scale']
o = read('haard.glb')
if 'custom_normal' in o.data.attributes: o.data.attributes.remove(o.data.attributes['custom_normal'])
a = np.array([v.co for v in o.data.vertices])
x, out, z = (a[:, 0] + .112) * k, -a[:, 1] - .249, (a[:, 2] - a[:, 2].min()) * k
wood = (a[:, 0] > .568) & (a[:, 2] < -.4)
out = np.where(out > 0, out * H['front'], out) * k + H['proud']
# Above the mantel his chimney leans back, into the wall: there it comes forward, so the stones stay in sight.
up = np.arange(H['breast'], z.max() + .1, .1)
front = np.array([np.percentile(out[(z > h - .06) & (z < h + .06)], 97) if ((z > h - .06) & (z < h + .06)).any() else 0 for h in up])
front[-1] = front[-2]
out = np.where(z > H['breast'], out + (H['breastOut'] - np.interp(z, up, front)) * np.clip((z - H['breast']) / .05, 0, 1), out)
out = np.where(wood, out + H['woodOut'] - out[wood].max(), out)
print('SIZE x', x.min(), x.max(), 'out', out.min(), out.max(), 'high', z.max(), 'wood', x[wood].min(), x[wood].max(), z[wood].max())
o.data.vertices.foreach_set('co', np.stack([x, -out, z], 1).reshape(-1).astype('f')); o.data.update()
high = o; high.name = 'high'
o = high.copy(); o.data = high.data.copy(); o.name = 'hearth'; bpy.context.collection.objects.link(o)
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
# The seams of his picture closed, crumbs off (fast: millions of points), then down to a size the rest can work with.
bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(o.data); bm.free()
d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 160000 / tris_of(o.data); bpy.ops.object.modifier_apply(modifier='d'); weld(o, 5e-5)
bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
W, M = H['wall'], H['mouth']
def hidden(f):
    c, n = f.calc_center_median(), f.normal; d = -c.y
    if c.z < .02 and n.z < -.5: return True
    if n.y > .6 and d < .03: return True                           # its back, seen by nobody
    if c.z > W['top'] - .06 or d > W['back']: return False
    return not (abs(c.x) < M['half'] + .1 and c.z < M['top'] and n.y < .3)   # behind the wall only the inside of the mouth
bmesh.ops.delete(bm, geom=[f for f in bm.faces if hidden(f)], context='FACES'); bm.to_mesh(o.data); bm.free()
print('SEEN', tris_of(o.data))
# The logs get triangles of their own, or they melt into one lump.
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
for f in o.data.polygons: f.select = f.center.x > .95 and f.center.z < .75 and f.center.y > -.29 and all(o.data.vertices[v].co.x > .93 for v in f.vertices)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
logs = next(q for q in bpy.context.selected_objects if q not in (o, high))
lighter(o, H['tris'], None, 0); lighter(logs, H['logTris'], None, 0)
bpy.ops.object.select_all(action='DESELECT'); logs.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
o.data.name = 'hearth'
for l in list(o.data.uv_layers): o.data.uv_layers.remove(l)
o.data.uv_layers.new(name='uv')
bpy.ops.object.shade_smooth()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.uv.smart_project(angle_limit=radians(72), island_margin=.004, area_weight=.3, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT')
# ---- the pictures
PX = H['px']; sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 12; sc.render.bake.margin = 6
sc.view_settings.view_transform = 'Standard'
hm = high.data.materials[0]; ht = hm.node_tree; bs = next(n for n in ht.nodes if n.type == 'BSDF_PRINCIPLED'); end = next(n for n in ht.nodes if n.type == 'OUTPUT_MATERIAL')
tint = bs.inputs['Base Color'].links[0].from_socket; full = bs.outputs[0]
emit = ht.nodes.new('ShaderNodeEmission'); geo = ht.nodes.new('ShaderNodeNewGeometry')
mat = bpy.data.materials.new('hearth'); mat.use_nodes = True; o.data.materials.clear(); o.data.materials.append(mat); nt = mat.node_tree
bpy.ops.object.select_all(action='DESELECT'); high.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
def bake(name, kind, from_, data=True, **kw):
    im = bpy.data.images.new(name, PX, PX, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
    ht.links.new(from_, end.inputs['Surface'])
    bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=H['cage'], max_ray_distance=H['cage'] * 2.4, **kw)
    a = np.empty(PX * PX * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(PX, PX, 4)
ht.links.new(tint, emit.inputs[0]); colour = bake('colour', 'EMIT', emit.outputs[0])[..., :3]
ht.links.new(geo.outputs['Position'], emit.inputs[0]); place = bake('place', 'EMIT', emit.outputs[0])[..., :3]
turned = bake('turned', 'NORMAL', full, normal_space='TANGENT')[..., :3]
sc.cycles.samples = 48; sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = .16
shade = bake('shade', 'AO', full)[..., :1]
# The painted fire goes out: what is bright orange in the mouth is charred wood and dark embers.
m = (np.abs(place[..., 0]) < M['half'] + .15) & (place[..., 2] < 1.0) & (place[..., 2] > .3) & (-place[..., 1] < .06)
hot = m & (colour[..., 0] > .13) & (colour[..., 0] > colour[..., 2] * 3)
colour[hot] = np.minimum(colour[hot].mean(-1, keepdims=True) * .3, .03) * [1.25, .9, .7]
grey = colour.mean(-1, keepdims=True); colour = np.clip((grey + (colour - grey) * H['rich']) * H['lift'] * (1 - H['ao'] + H['ao'] * shade), 0, 1)
srgb = np.where(colour <= .0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-9) ** (1 / 2.4) - .055)
# The turns at half the size: the grain of the paint is left out of them, the roundness of the stones is what counts.
turned = turned.reshape(PX // 2, 2, PX // 2, 2, 3).mean((1, 3))
def picture(name, rgb, space):
    PX = len(rgb); im = bpy.data.images.new(name, PX, PX); im.colorspace_settings.name = space
    im.pixels.foreach_set(np.concatenate([rgb, np.ones((PX, PX, 1))], -1).astype('f').ravel()); im.filepath_raw = os.path.join(bpy.app.tempdir, name + '.png'); im.file_format = 'PNG'; im.save()
    im = bpy.data.images.load(im.filepath_raw); im.colorspace_settings.name = space; im.name = name; return im
for n in [n for n in nt.nodes if n.type == 'TEX_IMAGE']: nt.nodes.remove(n)
p = nt.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = .9; p.inputs['Metallic'].default_value = 0
t = nt.nodes.new('ShaderNodeTexImage'); t.image = picture('hearth-colour', srgb, 'sRGB'); nt.links.new(t.outputs[0], p.inputs['Base Color'])
t = nt.nodes.new('ShaderNodeTexImage'); t.image = picture('hearth-turned', turned, 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], p.inputs['Normal'])
bpy.data.objects.remove(high)
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_image_format='WEBP', export_image_quality=H['quality'], export_animations=False, export_yup=True)
print('WROTE', tris_of(o.data), 'tris', os.path.getsize(OUT) // 1024, 'KB')
