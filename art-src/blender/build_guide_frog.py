# PUDDOCK THE GUIDE FROG (29 Dec, owner: "the tutorial frog is still a weak model", "he should become a bit mysterious"). Drawn first (three
# variants, the hooded one won), modelled by Meshy from four views with SMOOTH domes for eyes; eyes, lids, staff, lantern and the waving hand
# are made in client/src/three/game/frogModel3d.ts because they move.
# Run: blender -b --python-exit-code 1 -P art-src/blender/build_guide_frog.py -- <raw.glb> <out.glb>
# Blender axes: x right, -y = where he looks (three +z), z up. Prints the eye balls and the fist: the numbers of frogModel3d.ts.
import bpy, bmesh, sys, os
import numpy as np
from mathutils import Matrix, Vector

RAW, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
K, TRIS, SIZE = 0.4, 7000, 512
HEM, WAIST, SHORT = -0.78, -0.42, 0.3      # the plain stretch of the cloak keeps this share of its length: a bigger head at phone size

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=RAW)
o = next(x for x in bpy.data.objects if x.type == 'MESH')
img = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
px = np.empty(img.size[0] * img.size[1] * 4, 'f'); img.pixels.foreach_get(px); px = px.reshape(img.size[1], img.size[0], 4)
bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
uv = bm.loops.layers.uv[0]


def colour(v):
    u = v.link_loops[0][uv].uv
    return px[int(u.y * img.size[1]) % img.size[1], int(u.x * img.size[0]) % img.size[0], :3]


def lower(z):
    d = (WAIST - max(z, HEM)) * (1 - SHORT) if z < WAIST else 0
    return z + d


foot = lower(min(v.co.z for v in bm.verts))
place = lambda p: Vector((p.x, p.y, lower(p.z) - foot)) * K
green = [v for v in bm.verts if (lambda c: c[1] > c[0] * 1.15 and c[1] > c[2] * 1.8)(colour(v))]
three = lambda p: tuple(round(c, 4) for c in (p.x, p.z, -p.y))
for name, side in (('EYE L', -1), ('EYE R', 1)):
    P = np.array([v.co[:] for v in green if v.co.z > 0.5 and v.co.x * side > 0.1])
    A = np.c_[2 * P, np.ones(len(P))]; s = np.linalg.lstsq(A, (P ** 2).sum(1), rcond=None)[0]
    r = float((s[3] + (s[:3] ** 2).sum()) ** 0.5); d = np.linalg.norm(P - s[:3], axis=1) - r
    print(name, three(place(Vector(s[:3]))), 'r', round(r * K, 4), 'off', round(float(abs(d).max()) * K, 4), 'span', three(place(Vector(P.min(0)))), three(place(Vector(P.max(0)))))
fist = [v.co for v in green if -0.45 < v.co.z < 0 and v.co.x < -0.2]
print('FIST', three(place(sum(fist, Vector()) / len(fist))), three(place(Vector([min(p[i] for p in fist) for i in range(3)]))), three(place(Vector([max(p[i] for p in fist) for i in range(3)]))))
for v in bm.verts: v.co = place(v.co)
print('ALL', three(Vector([min(v.co[i] for v in bm.verts) for i in range(3)])), three(Vector([max(v.co[i] for v in bm.verts) for i in range(3)])))
bm.to_mesh(o.data); o.matrix_world = Matrix(); o.parent = None; o.name = o.data.name = 'frog'
for x in [x for x in bpy.data.objects if x is not o]: bpy.data.objects.remove(x)
for p in o.data.polygons: p.use_smooth = True
if o.data.has_custom_normals:
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.mesh.customdata_custom_splitnormals_clear()
m = o.modifiers.new('d', 'DECIMATE'); m.ratio = TRIS / len(o.data.polygons)
# The cloak a little lighter: dark teal goes black in a candlelit tavern.
img.scale(SIZE, SIZE)
a = np.empty(SIZE * SIZE * 4, 'f'); img.pixels.foreach_get(a); a = a.reshape(-1, 4); c = a[:, :3]
teal = (c[:, 2] > c[:, 0] * 1.3)[:, None]
g = np.maximum(c.max(1, keepdims=True), 0.02)
lit = c * g ** -0.36; grey = lit.mean(1, keepdims=True)
c[:] = np.where(teal, np.clip(grey + (lit - grey) * 0.72, 0, 1), c)
print('TEAL', [round(float(x), 3) for x in np.median(c[teal[:, 0]], 0)], 'GREEN', [round(float(x), 3) for x in np.median(c[(c[:, 1] > c[:, 0] * 1.15) & (c[:, 1] > c[:, 2] * 1.8)], 0)])
img.pixels.foreach_set(a.ravel()); img.update(); img.pack()
bsdf = next(n for n in o.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Metallic'].default_value = 0; bsdf.inputs['Roughness'].default_value = 0.8
o.data.materials[0].use_backface_culling = True
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='WEBP', export_image_quality=82, export_animations=False)
print('SIZE', os.path.getsize(OUT))
