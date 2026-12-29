"""BAG PICTURES OF THE OWNER'S FOOD MODELS (29 Dec): the same model as on the table (art-src/models/dishes.json), rendered from the full model and put through the one
pixel filter (../pixel-24dec/build.py): 32 px (icons) and 64 px (dishes).
  blender -b --python art-src/ui-icons/dishes-29dec/build.py -- <folder with eten/ and eten2/> <render folder> [id ...]     renders <id>.png, 512 px, no background
  python art-src/ui-icons/dishes-29dec/build.py <render folder> <out folder> [id ...]                                       makes <id>-32.png and <id>-64.png
Own colours, at most 20: the rule for a picture made from a 3D model (owner, 27 Dec). With `game` as the out folder the pictures go into client/src/assets/sprites."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', '..')
DISHES = json.load(open(os.path.join(ROOT, 'art-src/models/dishes.json'), encoding='utf8'))['models']
GOLDEN = {'honey_cakes', 'carrot_soup', 'pumpkin_pie', 'miners_pasty', 'ember_hearth_pie'}  # light dough: the filter's lift washed it out
if 'blender' in os.path.basename(sys.argv[0]).lower():
    import bpy
    import numpy as np
    from math import radians
    from mathutils import Euler, Vector
    src, out, *ids = sys.argv[sys.argv.index('--') + 1:]
    os.makedirs(out, exist_ok=True)
    for i in ids or DISHES:
        d = DISHES[i]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(src, d['file']))
        obs = [o for o in bpy.data.objects if o.type == 'MESH']
        turn = Euler((0, 0, radians(d.get('turn', 0)))).to_matrix().to_4x4()
        for o in obs: o.matrix_world = turn @ o.matrix_world
        bpy.context.view_layer.update()
        if d.get('board'):  # the oak board it lies on in the room (models/hearthSupper.ts)
            q = np.array([o.matrix_world @ Vector(c) for o in obs for c in o.bound_box]); m, wide = (q.min(0) + q.max(0)) / 2, q.max(0)[0] - q.min(0)[0]
            oak = bpy.data.materials.new('oak'); oak.use_nodes = True; oak.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.24, .1, .035, 1); oak.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
            bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=wide / 2 * d['board'], depth=wide * .08, location=(m[0], m[1], q.min(0)[2] - wide * .04)); obs.append(bpy.context.object)
            bpy.ops.mesh.primitive_cube_add(size=1, location=(m[0] + wide * .7, m[1], q.min(0)[2] - wide * .04)); bpy.context.object.scale = (wide * .3, wide * .17, wide * .065); obs.append(bpy.context.object)
            for o in obs[-2:]: o.data.materials.append(oak)
            bpy.context.view_layer.update()
        p = np.array([o.matrix_world @ Vector(c) for o in obs for c in o.bound_box]); mid, r = (p.min(0) + p.max(0)) / 2, np.linalg.norm(p.max(0) - p.min(0))
        sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
        bg = w.node_tree.nodes['Background'].inputs; bg[0].default_value = (1, 1, 1, 1); bg[1].default_value = .55
        sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 1.55; sun.rotation_euler = (radians(38), radians(-32), 0); sc.collection.objects.link(sun)
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = r * 1.02
        e = Euler((radians(52), 0, 0)); cam.rotation_euler = e; cam.location = Vector(mid) + e.to_matrix() @ Vector((0, 0, r * 3)); cam.data.clip_end = r * 10
        sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 512; sc.view_settings.view_transform = 'Standard'
        sc.render.filepath = os.path.join(out, i + '.png'); bpy.ops.render.render(write_still=True)
else:
    from PIL import Image
    import importlib.util
    spec = importlib.util.spec_from_file_location('pixel', os.path.join(HERE, '..', 'pixel-24dec', 'build.py')); pixel = importlib.util.module_from_spec(spec); spec.loader.exec_module(pixel)
    src, out, *ids = sys.argv[1:]
    # Dishes stay in the palette of their family, Endesga 32 (shared/src/palette.ts; iconCharms3d.test.ts); a piece of furniture keeps its own colours.
    for i in ids or DISHES:
        im = Image.open(os.path.join(src, i + '.png'))
        for n, folder in ((32, 'icons'), (64, 'dishes')):
            to = os.path.join(ROOT, 'client/src/assets/sprites', folder, i + '.png') if out == 'game' else os.path.join(out, f'{i}-{n}.png')
            os.makedirs(os.path.dirname(to), exist_ok=True); pixel.pixels(im, .92 if i in GOLDEN else 1.0, n - 4 if n == 32 else 58, n).save(to, optimize=True)
