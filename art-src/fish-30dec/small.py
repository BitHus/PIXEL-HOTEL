# A FISH FOR A PIECE THAT HOLDS MANY (30 Dec: the nine on the smoke rack): the same fish with few triangles and a small picture.
# blender -b --python-exit-code 1 -P art-src/fish-30dec/small.py -- <triangles> <picture width> <fish.glb> <out.glb>   (after backs.py)
import bpy, sys
tris, wide, src, out = sys.argv[sys.argv.index('--') + 1:][:4]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o = next(x for x in bpy.data.objects if x.type == 'MESH')
bpy.context.view_layer.objects.active = o; o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.object.mode_set(mode='OBJECT')
m = o.modifiers.new('d', 'DECIMATE'); m.ratio = int(tris) / len(o.data.polygons); m.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='d')
img = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE'); img.scale(int(wide), round(img.size[1] * int(wide) / img.size[0]))
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_image_format='WEBP', export_image_quality=80)
print('SMALL', len(o.data.polygons), tuple(img.size))
