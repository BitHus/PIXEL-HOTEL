# Renders the exported mob shots from the game's fixed 2:1 isometric camera (yaw 45, 30 degrees down), headless:
#   "C:/Program Files/Blender Foundation/Blender 5.0/blender.exe" -b --factory-startup --python art-src/mobs/render.py -- <shots.json> <outdir>
# The lights stand in for the crypt (cool ambient, a cool sun from the top-left, a weak warm torch); it is NOT the game renderer.
import bpy, json, math, os, sys
from mathutils import Vector

src, outdir = sys.argv[sys.argv.index('--') + 1:][:2]
data = json.load(open(src, encoding='utf-8'))
os.makedirs(outdir, exist_ok=True)

SIZE = 360          # px per shot
SPAN = 3.45          # world units across a shot (the same for all, so sizes compare)
AIM_Y = 1.26


def lin(c):
    c = c / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexlin(h):
    return tuple(lin(int(h[i:i + 2], 16)) for i in (1, 3, 5)) + (1.0,)


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 20
sc.cycles.use_denoising = True
sc.cycles.transparent_max_bounces = 24
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w')
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (0.42, 0.47, 0.68, 1)
bg.inputs['Strength'].default_value = 0.8


def sun(direction, energy, color):
    light = bpy.data.lights.new('s', 'SUN')
    light.energy = energy
    light.color = color
    light.angle = 0.3
    o = bpy.data.objects.new('s', light)
    sc.collection.objects.link(o)
    o.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()


sun((-0.35, -0.45, 0.85), 2.3, (0.92, 0.95, 1.0))
sun((0.75, -0.55, 0.35), 0.7, (1.0, 0.62, 0.35))


def mesh_object(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    me.materials.append(mat)
    return o


def plain(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = color
    b.inputs['Roughness'].default_value = 0.95
    b.inputs['Specular IOR Level'].default_value = 0.1
    return m


# The crypt floor: dusk tiles on night seams.
seam = plain('seam', hexlin('#262b44'))
tiles = [plain('t0', hexlin('#3a4466')), plain('t1', hexlin('#36405f'))]
mesh_object('under', [(-9, -9, -0.012), (9, -9, -0.012), (9, 9, -0.012), (-9, 9, -0.012)], [(0, 1, 2, 3)], seam)
for i in range(-7, 7):
    for j in range(-7, 7):
        x0, y0, x1, y1 = i + 0.515, j + 0.515, i + 1.485, j + 1.485
        mesh_object('tile', [(x0, y0, -0.004), (x1, y0, -0.004), (x1, y1, -0.004), (x0, y1, -0.004)], [(0, 1, 2, 3)], tiles[(i + j) % 2])

cam = bpy.data.cameras.new('c')
cam.type = 'ORTHO'
cam.ortho_scale = SPAN
co = bpy.data.objects.new('c', cam)
sc.collection.objects.link(co)
sc.camera = co
pitch, yaw, dist = math.radians(30), math.radians(45), 30
# three.js (x, y, z) -> Blender (x, -z, y)
off = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch))) * dist
co.location = Vector((0, 0, AIM_Y)) + off
co.rotation_euler = off.to_track_quat('Z', 'Y').to_euler()


def material(spec, name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    att = nt.nodes.new('ShaderNodeAttribute')
    att.attribute_name = 'col'
    layer = spec['layer']
    if layer in ('glow', 'hull', 'shade'):
        em = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(att.outputs['Color'], em.inputs['Color'])
        if layer == 'glow':
            nt.links.new(em.outputs[0], out.inputs[0])
        else:
            tr = nt.nodes.new('ShaderNodeBsdfTransparent')
            mix = nt.nodes.new('ShaderNodeMixShader')
            if layer == 'hull':  # only the back faces show (three.js BackSide)
                geo = nt.nodes.new('ShaderNodeNewGeometry')
                nt.links.new(geo.outputs['Backfacing'], mix.inputs[0])
            else:
                mix.inputs[0].default_value = spec['opacity']
            nt.links.new(tr.outputs[0], mix.inputs[1])
            nt.links.new(em.outputs[0], mix.inputs[2])
            nt.links.new(mix.outputs[0], out.inputs[0])
    else:
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        nt.links.new(att.outputs['Color'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.35 if layer == 'jelly' else 0.72
        b.inputs['Specular IOR Level'].default_value = 0.25
        e = spec['emissive']
        b.inputs['Emission Color'].default_value = (e[0], e[1], e[2], 1)
        b.inputs['Emission Strength'].default_value = 1.0
        if layer == 'jelly':
            b.inputs['Alpha'].default_value = spec['opacity']
        nt.links.new(b.outputs[0], out.inputs[0])
    return m


for shot in data['shots']:
    made = []
    for k, spec in enumerate(shot['meshes']):
        p, nor, col = spec['pos'], spec['nor'], spec['col']
        count = len(p) // 3
        verts = [(p[i * 3], -p[i * 3 + 2], p[i * 3 + 1]) for i in range(count)]
        faces = [(i, i + 1, i + 2) for i in range(0, count, 3)]
        mt = material(spec, '%s-%d' % (shot['id'], k))
        o = mesh_object('%s-%d' % (shot['id'], k), verts, faces, mt)
        me = o.data
        a = me.attributes.new('col', 'FLOAT_COLOR', 'POINT')
        for i in range(count):
            a.data[i].color = (col[i * 3], col[i * 3 + 1], col[i * 3 + 2], 1)
        if nor and spec['layer'] in ('lit', 'jelly'):
            for poly in me.polygons:
                poly.use_smooth = True
            me.normals_split_custom_set_from_vertices([(nor[i * 3], -nor[i * 3 + 2], nor[i * 3 + 1]) for i in range(count)])
        if spec['layer'] in ('hull', 'glow', 'shade'):
            o.visible_shadow = False
            o.visible_diffuse = False
        made.append((o, mt))
    sc.render.filepath = os.path.join(os.path.abspath(outdir), shot['id'] + '.png')
    bpy.ops.render.render(write_still=True)
    for o, mt in made:
        me = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        bpy.data.materials.remove(mt)
print('rendered', len(data['shots']))
