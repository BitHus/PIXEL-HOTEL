# A quick look at packed nets beside their files: blender -b --python look_small.py -- <built.json> <spec.json> <source folder> <out.png>
import bpy, sys, json, base64, os
import numpy as np
from math import radians, pi
b, s, src, out = sys.argv[sys.argv.index('--') + 1:]
B, S = json.load(open(b)), json.load(open(s))
bpy.ops.wm.read_factory_settings(use_empty=True)
mat = bpy.data.materials.new('v'); mat.use_nodes = True; n = mat.node_tree; bs = n.nodes['Principled BSDF']; bs.inputs['Roughness'].default_value = .85
a = n.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'c'; n.links.new(a.outputs[0], bs.inputs['Base Color'])
step = 0
def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
W = max(max(d['box'][3] - d['box'][0], d['box'][4]) for d in B.values()) * 1.2
names = list(S['models'])
for i, k in enumerate(names):
    for row, key in enumerate((k, k + ':broken')):
        if key not in B: continue
        d = B[key]; raw = base64.b64decode(d['net']); P, T = np.frombuffer(raw, '<u2', 2); nc = raw[4]; o = 6
        col = np.frombuffer(raw, 'u1', nc * 3, o).reshape(-1, 3) / 255; o += nc * 3
        p = np.frombuffer(raw[o:o + int(P) * 6], '<u2').reshape(-1, 3) / 65535; o += int(P) * 6
        t = np.frombuffer(raw[o:o + int(T) * 6], '<u2').reshape(-1, 3); o += int(T) * 6
        c = np.frombuffer(raw, 'u1', int(T) * 3, o)
        lo, hi = np.array(d['box'][:3]), np.array(d['box'][3:]); p = lo + p * (hi - lo)
        me = bpy.data.meshes.new(key); me.from_pydata([(x, -z, y) for x, y, z in p], [], t.tolist())
        la = me.color_attributes.new('c', 'FLOAT_COLOR', 'CORNER')
        for q, v in zip(la.data, c): q.color = (*lin(col[v]), 1)
        me.materials.append(mat); ob = bpy.data.objects.new(key, me); bpy.context.collection.objects.link(ob); ob.location = (i * W, 0, -(row + 1) * W * 1.05)
        if not S['models'][k].get('flat'):
            bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.shade_smooth_by_angle(angle=radians(50)); ob.select_set(False)
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(src, S['models'][k]['file'])); new = [o for o in bpy.data.objects if o not in old]
    bpy.context.view_layer.update(); pts = np.array([o.matrix_world @ v.co for o in new if o.type == 'MESH' for v in o.data.vertices]); lo, hi = pts.min(0), pts.max(0)
    f = (B[k]['box'][3] - B[k]['box'][0]) / (hi[0] - lo[0])
    e = bpy.data.objects.new('e', None); bpy.context.collection.objects.link(e)
    for o in new:
        if not o.parent: o.parent = e
    e.scale = (f,) * 3; e.location = (i * W - (lo[0] + hi[0]) / 2 * f, 0, -lo[2] * f)
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH' if False else 'BLENDER_EEVEE'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .8, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = 2.5; l.rotation_euler = (radians(40), radians(20), 0); bpy.context.collection.objects.link(l)
rows = 3 if any(':' in k for k in B) else 2
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(c); sc.camera = c; c.data.type = 'ORTHO'
N = len(names); c.data.ortho_scale = max(N * W, rows * W); ang = radians(60)
mid = np.array([(N - 1) * W / 2, 0, -(rows - 1) * W * 1.05 / 2 + W * .3]); c.location = mid + np.array([0, -np.sin(ang) * 20, np.cos(ang) * 20]); c.rotation_euler = (ang, 0, 0)
sc.render.resolution_x = 2000; sc.render.resolution_y = int(2000 * rows / N); sc.view_settings.view_transform = 'Standard'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
