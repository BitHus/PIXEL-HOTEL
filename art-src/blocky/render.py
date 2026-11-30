# Blocky avatar pictures, step 2: render an exported scene (export.ts) in Blender headless from the game camera
# (orthographic, 30 degrees down, 45 degrees to the grid). All figures sit on one sheet plane facing the same camera.
# blender -b --factory-startup --python art-src/blocky/render.py -- <scene.json> <out.png> <px per unit>
import json
import math
import sys

import bpy
from mathutils import Vector

scene_path, out_path, ppu = sys.argv[sys.argv.index("--") + 1:][:3]
ppu = float(ppu)
tiles = json.load(open(scene_path))["tiles"]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def b(x, y, z):
    """three.js (y up) to Blender (z up)."""
    return Vector((x, -z, y))


yaw, pitch = math.radians(45), math.radians(30)
toward = b(math.sin(yaw) * math.cos(pitch), math.sin(pitch), math.cos(yaw) * math.cos(pitch))
right = b(math.cos(yaw), 0, -math.sin(yaw))
up = toward.cross(right).normalized()
if up.z < 0:
    up.negate()


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(kind):
    m = bpy.data.materials.new(f"kind{kind}")
    m.use_nodes = True
    nt = m.node_tree
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "col"
    bsdf = nt.nodes["Principled BSDF"]
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.38 if kind == 1 else 0.85
    bsdf.inputs["Metallic"].default_value = 0.45 if kind == 1 else 0.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.25
    if kind == 2:
        nt.links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 0.8
    return m


mats = [material(k) for k in range(3)]


def mesh_object(name, verts, normals, cols, kinds, offset):
    me = bpy.data.meshes.new(name)
    faces = [(i, i + 1, i + 2) for i in range(0, len(verts), 3)]
    me.from_pydata(verts, [], faces)
    for m in mats:
        me.materials.append(m)
    for i, p in enumerate(me.polygons):
        p.material_index = kinds[i * 3]
        p.use_smooth = True
    attr = me.color_attributes.new("col", "FLOAT_COLOR", "CORNER")
    for loop in me.loops:
        c = cols[loop.vertex_index]
        attr.data[loop.index].color = (c[0], c[1], c[2], 1.0)
    me.normals_split_custom_set_from_vertices(normals)
    ob = bpy.data.objects.new(name, me)
    ob.location = offset
    scene.collection.objects.link(ob)
    return ob


floor_col = [srgb_to_linear(v / 255) for v in (0x8a, 0x55, 0x40)]
for n, t in enumerate(tiles):
    offset = right * t["x"] - up * t["y"]
    p, nor, col = t["pos"], t["nor"], t["col"]
    count = len(p) // 3
    verts = [b(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) for i in range(count)]
    normals = [b(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) for i in range(count)]
    cols = [(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]) for i in range(count)]
    mesh_object(f"fig{n}", verts, normals, cols, t["kind"], offset)
    if t["floor"]:
        # One floor cell under the figure: from this camera it shows as the game's 2:1 diamond.
        h = 0.5
        q = [b(-h, -0.004, -h), b(-h, -0.004, h), b(h, -0.004, h), b(h, -0.004, -h)]
        fv = [q[0], q[1], q[2], q[0], q[2], q[3]]
        mesh_object(f"floor{n}", fv, [b(0, 1, 0)] * 6, [floor_col] * 6, [0] * 6, offset)

# Frame all tiles: a margin of floor and head room around the outermost floor points.
xs = [t["x"] for t in tiles]
ys = [t["y"] for t in tiles]
left, rgt = min(xs) - 0.9, max(xs) + 0.9
top, bottom = min(ys) - 2.0, max(ys) + 0.95
width, height = rgt - left, bottom - top
cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = max(width, height)
cam = bpy.data.objects.new("cam", cam_data)
centre = right * ((left + rgt) / 2) - up * ((top + bottom) / 2)
cam.location = centre + toward * 40
cam.rotation_euler = (-toward).to_track_quat("-Z", "Y").to_euler()
cam_data.clip_end = 200
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.resolution_x = round(width * ppu)
scene.render.resolution_y = round(height * ppu)


def sun(name, frm, strength, color, angle):
    d = bpy.data.lights.new(name, "SUN")
    d.energy = strength
    d.color = color
    d.angle = math.radians(angle)
    o = bpy.data.objects.new(name, d)
    o.rotation_euler = (-frm.normalized()).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)


# Warm key from the top left of the screen, a weak cool fill from the right (the room's candle light).
sun("key", -right * 0.7 + up * 1.0 + toward * 0.75, 2.7, (1.0, 0.89, 0.74), 12)
sun("fill", right * 1.0 + up * 0.15 + toward * 0.6, 0.65, (0.75, 0.82, 1.0), 25)
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (1.0, 0.88, 0.78, 1.0)
bg.inputs["Strength"].default_value = 0.55

scene.render.engine = "CYCLES"
scene.cycles.samples = 20
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.threads_mode = "FIXED"
scene.render.threads = 4
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = out_path
bpy.ops.render.render(write_still=True)
json.dump({"left": left, "top": top, "ppu": ppu, "w": scene.render.resolution_x, "h": scene.render.resolution_y}, open(out_path + ".json", "w"))
