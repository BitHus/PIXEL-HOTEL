# THE FISHING REEL of the fishing panel (sheet haspel-ab, 25 Dec): a walnut and brass centre-pin reel from the front, as layers that the panel
# (client/src/three/game/fishTouch3d.ts) lays on top of each other. The walnut front turns over the brass plate behind it; everything that
# catches the light stays still, so the light never turns along:
#   base   brass ring, slotted plate with the line behind it, clamp and foot (still)
#   front  the walnut disc with its six holes, lit from the front only (turns; the panel lays its own dark copies under it: depth and shadow)
#   knob   one wooden knob (rides round, stays upright)     cap  the ribbed brass cap with the axle (still)
# "C:/Program Files/Blender Foundation/Blender 5.0/blender.exe" -b --factory-startup -P art-src/blender/build_reel.py -- <outdir>
# then: node art-src/blender/reel-webp.mjs <outdir>
import bpy, math, sys
from mathutils import Vector

out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 96
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'

def srgb(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v] + [1]

def material(name, color, rough, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m

def wood(name, dark, light, rough, scale=(1.2, 11, 1)):
    m = material(name, light, rough)
    nt = m.node_tree
    co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); no = nt.nodes.new('ShaderNodeTexNoise'); ra = nt.nodes.new('ShaderNodeValToRGB')
    mp.inputs['Scale'].default_value = scale
    no.inputs['Scale'].default_value = 1.6; no.inputs['Detail'].default_value = 4; no.inputs['Distortion'].default_value = 0.5
    ra.color_ramp.elements[0].position = 0.34; ra.color_ramp.elements[0].color = srgb(dark)
    ra.color_ramp.elements[1].position = 0.66; ra.color_ramp.elements[1].color = srgb(light)
    nt.links.new(co.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], no.inputs['Vector'])
    nt.links.new(no.outputs['Fac'], ra.inputs['Fac']); nt.links.new(ra.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m

BRASS = material('brass', '#d0b274', 0.26, 0.92)
LINE = material('line', '#efe6cf', 0.8)
DARK = material('dark', '#1d100c', 0.9)
WOOD = wood('wood', '#3f1c08', '#8f4a1b', 0.5, (1.8, 26, 1))  # 26 Dec: measured on the sheet (it was pinker, with half the grain)
WOOD.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.12  # no white film over the grain
KNOB = wood('knob', '#5a2415', '#8d4024', 0.25, (5, 5, 2))
RINGWOOD = wood('ringwood', '#4c2415', '#6e3520', 0.5)
# The plate is turned on a lathe: fine round grooves.
PLATE = material('plate', '#a8935f', 0.45, 0.75)
_n = PLATE.node_tree; _c = _n.nodes.new('ShaderNodeTexCoord'); _w = _n.nodes.new('ShaderNodeTexWave'); _b = _n.nodes.new('ShaderNodeBump')
_w.wave_type = 'RINGS'; _w.rings_direction = 'Z'; _w.inputs['Scale'].default_value = 16; _w.inputs['Distortion'].default_value = 0.6
_b.inputs['Strength'].default_value = 0.12; _b.inputs['Distance'].default_value = 0.01
_n.links.new(_c.outputs['Object'], _w.inputs['Vector']); _n.links.new(_w.outputs['Fac'], _b.inputs['Height']); _n.links.new(_b.outputs['Normal'], _n.nodes['Principled BSDF'].inputs['Normal'])

def sheet(name, loops, z0, z1, bevel, mat):
    """A flat plate with holes: closed 2D loops (the first one is the rim), from z0 to z1, with a round edge."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    c.extrude = (z1 - z0) / 2 - bevel; c.bevel_depth = bevel; c.bevel_resolution = 3; c.offset = -bevel if bevel else 0
    for pts in loops:
        sp = c.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True
        for p, (x, y) in zip(sp.points, pts): p.co = (x, y, 0, 1)
    o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); o.location.z = (z0 + z1) / 2
    c.materials.append(mat)
    return o
def circle(x, y, r, n=72):
    return [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def slot(turn, r0, r1, w, n=10):
    """A long round-ended hole that points away from the middle."""
    pts = [(r1 - w + w * math.cos(a), w * math.sin(a)) for a in [-math.pi / 2 + math.pi * i / n for i in range(n + 1)]]
    pts += [(r0 + w - w * math.cos(a), -w * math.sin(a)) for a in [-math.pi / 2 + math.pi * i / n for i in range(n + 1)]]
    return [(x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)) for x, y in pts]

def lathe(name, pts, mat, seg=128, at=(0, 0, 0)):
    """A turned part: (radius, height) from the middle out, axis toward the viewer (+z)."""
    v = [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z) for i in range(seg) for r, z in pts]
    n = len(pts)
    f = [(i * n + k, ((i + 1) % seg) * n + k, ((i + 1) % seg) * n + k + 1, i * n + k + 1) for i in range(seg) for k in range(n - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.location = at
    me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    return o

def box(name, size, at, mat, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 5
    o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o

def torus(R, r, z, mat):
    return lathe('ring', [(R + r * math.cos(a), z + r * math.sin(a)) for a in [2 * math.pi * k / 24 for k in range(25)]], mat)

def screw(x, y, z, r, turn):
    lathe('screw', [(0.001, 0.035), (r * 0.6, 0.033), (r * 0.92, 0.018), (r, 0)], BRASS, 40, (x, y, z))
    s = box('slot', (r * 1.5, r * 0.26, 0.03), (x, y, z + 0.03), DARK, 0.004); s.rotation_euler.z = turn

layers = {}
def layer(name, make):
    before = set(bpy.data.objects); make(); layers[name] = [o for o in bpy.data.objects if o not in before]

SIX = [math.pi / 3 * i for i in range(6)]
def base():
    # The line on the drum, behind the slots.
    for i in range(34): torus(0.2 + i * 0.0185, 0.0105, -0.2, LINE)
    sheet('plate', [circle(0, 0, 0.93, 128)] + [slot(a + b, 0.33, 0.76, 0.046, 24) for a in SIX for b in (0, math.pi / 6)], -0.17, -0.1, 0.0, PLATE)
    lathe('back', [(0.001, -0.26), (0.95, -0.26)], DARK)
    torus(0.955, 0.055, 0.05, BRASS)
    lathe('inner', [(0.9, -0.1), (0.905, 0.05), (0.93, 0.07)], BRASS)
    # The clamp round the ring and the foot it stands on.
    box('foot', (1.32, 0.23, 0.14), (0, -1.21, -0.02), BRASS, 0.05)
    box('strap', (0.31, 0.42, 0.2), (0, -1.12, 0.06), BRASS, 0.055)
    screw(-0.5, -1.21, 0.05, 0.066, 0.75); screw(0.5, -1.21, 0.05, 0.066, 0.75)
def front():
    sheet('front', [circle(0, 0, 0.895, 160)] + [circle(0.585 * math.cos(a), 0.585 * math.sin(a), 0.236) for a in SIX], 0.0, 0.09, 0.02, WOOD)
def knob():
    lathe('knob', [(0.001, 0.4), (0.08, 0.392), (0.125, 0.36), (0.155, 0.3), (0.16, 0.25), (0.145, 0.2), (0.11, 0.15), (0.1, 0.09)], KNOB, 64)
    screw(0, 0, 0.392, 0.062, 0.45)
def cap():
    # A ribbed ring: small pyramids in two crossing spirals.
    nr, na = 22, 288
    v, f = [], []
    for j in range(nr + 1):
        k = j / nr; r = 0.135 + 0.125 * k
        dome = 0.15 + 0.07 * math.sin(math.pi * min(1, k * 1.02)) ** 0.6
        for i in range(na):
            t = 2 * math.pi * i / na
            rib = max(abs(math.sin(16 * t + 24 * k)), 0) + abs(math.sin(16 * t - 24 * k))
            v.append((r * math.cos(t), r * math.sin(t), dome + 0.012 * rib * min(1, 6 * k, 6 * (1 - k))))
    f = [(j * na + i, j * na + (i + 1) % na, (j + 1) * na + (i + 1) % na, (j + 1) * na + i) for j in range(nr) for i in range(na)]
    me = bpy.data.meshes.new('rib'); me.from_pydata(v, [], [tuple(reversed(q)) for q in f]); me.update()
    o = bpy.data.objects.new('rib', me); sc.collection.objects.link(o); me.materials.append(BRASS)
    lathe('ringwood', [(0.001, 0.17), (0.125, 0.17), (0.138, 0.15)], RINGWOOD, 64)
    lathe('pin', [(0.001, 0.27), (0.06, 0.266), (0.09, 0.25), (0.1, 0.22), (0.1, 0.16)], BRASS, 64)
    s = box('pinslot', (0.14, 0.024, 0.03), (0, 0, 0.268), DARK, 0.004); s.rotation_euler.z = 0.8
for n, f in (('base', base), ('front', front), ('knob', knob), ('cap', cap)): layer(n, f)

world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
# 26 Dec: brass is what it mirrors. An even white room made it a flat olive; dark and light bands give it the sheet's dark edges and pale streaks
# (only for the parts that stand still).
_t = world.node_tree; _wc = _t.nodes.new('ShaderNodeTexCoord'); _ws = _t.nodes.new('ShaderNodeSeparateXYZ'); BANDS = _t.nodes.new('ShaderNodeValToRGB')
_t.links.new(_wc.outputs['Generated'], _ws.inputs['Vector']); _t.links.new(_ws.outputs['Y'], BANDS.inputs['Fac'])
for _at, _v in ((0.0, 0.25), (0.2, 0.08), (0.45, 1.3), (0.6, 0.5), (0.8, 1.9)):
    _e = BANDS.color_ramp.elements.new(_at); _e.color = (_v, _v, _v, 1)
BANDS.color_ramp.elements.remove(BANDS.color_ramp.elements[-1])
def area(at, size, power):
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = power
    o = bpy.data.objects.new('a', d); sc.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o
key = area((-2.2, 3.4, 4.2), 1.8, 300)
fill = area((2.6, -1.5, 5), 3.5, 60)
front = area((0, 0, 6), 5, 185)

cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'
co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (0, 0, 8); sc.camera = co

def shoot(name, w, h, mid_y, turning):
    """w, h in units, 165 px a unit (three times the size on screen)."""
    for n, os in layers.items():
        for o in os: o.hide_render = n != name
    key.hide_render = fill.hide_render = turning; front.hide_render = not turning
    back = world.node_tree.nodes['Background']
    for l in list(back.inputs[0].links): world.node_tree.links.remove(l)
    if not turning: world.node_tree.links.new(BANDS.outputs['Color'], back.inputs[0])
    back.inputs[1].default_value = 0.5 if turning else 0.6
    cam.ortho_scale = max(w, h); co.location.y = mid_y
    sc.render.resolution_x, sc.render.resolution_y = round(w * 165), round(h * 165)
    sc.render.filepath = f'{out}/reel_{name}.png'
    bpy.ops.render.render(write_still=True)
shoot('base', 2.08, 2.46, -0.19, False)
shoot('front', 1.84, 1.84, 0, True)
shoot('knob', 0.36, 0.36, 0, False)
shoot('cap', 0.56, 0.56, 0, False)
