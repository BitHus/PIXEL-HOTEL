# THE ANIMALS OF 29 DEC -> the game: Meshy's bodies without Meshy's movements. blender -b --python art-src/blender/pack_animals.py -- <source folder> [name ...]
# Writes client/src/assets/models/<name>.glb: at most TRIS triangles, one material, one 640 picture, no clips, standing on y 0, front +z, and the bones
# the game moves under ONE set of names (client/src/three/animals/beastRig.ts): body hips chest neck head jaw earL/R tail1.. and per leg FL FR HL HR 1..4.
import bpy, bmesh, sys, os
from math import radians
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'client', 'src', 'assets', 'models')
def legs(front, hind):
    return {f'{s}{i + 1}': b.replace('#', side) for s0, chain in (('F', front), ('H', hind)) for side in 'LR' for s in [s0 + side] for i, b in enumerate(chain)}
HIND = ['rearUpr.#', 'rearLwr.#', 'rearHorselink.#', 'rearToe.#']
BODY = dict(body='root', hips='hips', chest='chest', neck='neck1', head='head')
EARS = dict(earL='ear.L', earR='ear.R')
def tail(*b): return {f'tail{i + 1}': n for i, n in enumerate(b)}
A = {  # name: source file, triangles, height (units; the doll is 1.3), bones
 'cat': ('kat', 2300, .62, {**BODY, **EARS, 'jaw': 'jaw', **tail('tail1', 'tail2', 'tail3', 'tail_04'), **legs(['frontUpr.#', 'frontLwr.#', 'frontHorselink.#', 'frontToe.#'], HIND)}),
 'donkey': ('ezel', 2300, 1.45, {**BODY, 'earL': 'ear.L_01', 'earR': 'ear.R_01', **tail('tail1', 'tail3', 'tail_03'), **legs([], HIND),
    'FL1': 'spine_17', 'FL2': 'spine_16', 'FL3': 'spine_15', 'FR1': 'spine_21', 'FR2': 'spine_20', 'FR3': 'spine_19', 'basketL': 'spine_11', 'basketR': 'spine_09'}),
 'wolfhound': ('wolfshond', 2200, 1.05, {**BODY, 'neck': 'neck_01', **tail('tail1', 'tail2', 'tail3', 'tail4', 'tail_05'), **legs(['clavicle.#', 'frontUpr.#', 'frontHorselink.#', 'frontToe.#'], HIND)}),
 'giant-toad': ('reuzenpad', 2400, 1.25, {**BODY, 'neck': None, 'head': 'chest', 'chest': 'spine2', **legs(['frontLwr.#', 'frontLeg.#_03', 'frontHorselink.#'], ['rearLwr.#', 'rearHorselink.#', 'rearFoot.#', 'rearToe.#'])}),
 'otter': ('otter', 2000, .55, {**BODY, **EARS, 'jaw': 'jaw', **tail('tail_01', 'tail1', 'tail2', 'tail3', 'tail4', 'tail_06'), **legs(['frontLwr.#', 'frontLeg.#_03', 'frontHorselink.#', 'frontFoot.#'], ['rearUpr.#', 'rearLwr.#', 'rearHorselink.#', 'rearLeg.#_04'])}),
 'badger': ('das', 2000, .62, {**BODY, 'neck': 'neck_03', 'earL': 'ear.L_01', 'earR': 'ear.R_01', **tail('tail1', 'tail3', 'tail_03'), **legs(['frontLwr.#', 'frontLeg.#_02', 'frontHorselink.#'], ['rearLeg.#_01', 'rearLwr.#', 'rearHorselink.#'])}),
}
src, *only = sys.argv[sys.argv.index('--') + 1:]
for name, (file, tris, high, bones) in A.items():
    if only and name not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(src, file + '.glb'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers))
    arm.animation_data_clear()
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    for b in arm.pose.bones: b.matrix_basis.identity()
    # The bones' own names, dots out (three.js takes them out too), then ours.
    for b in arm.data.bones: b.name = 'x_' + b.name
    for ours, theirs in bones.items():
        if theirs: arm.data.bones['x_' + theirs].name = ours
    # Lighter, then smooth again: fur and skin, no cut stone.
    now = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    bpy.ops.object.select_all(action='DESELECT'); mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
    if 'custom_normal' in mesh.data.attributes: mesh.data.attributes.remove(mesh.data.attributes['custom_normal'])
    # The file is cut open along the picture's seams: close them first, or thinning tears it apart there.
    bm = bmesh.new(); bm.from_mesh(mesh.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=max(mesh.dimensions) / mesh.scale.x * 2e-4); bm.to_mesh(mesh.data); bm.free()
    if now > tris:
        d = mesh.modifiers.new('d', 'DECIMATE'); d.ratio = tris / now; d.use_symmetry = False
        bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth_by_angle(angle=radians(70))
    # One plain picture: matt, nothing baked into it, no normal map.
    m = mesh.data.materials[0]; m.name = name; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for s in ('Normal', 'Metallic', 'Roughness', 'Emission Color'):
        for l in list(bs.inputs[s].links): nt.links.remove(l)
    bs.inputs['Metallic'].default_value = 0; bs.inputs['Roughness'].default_value = .85; bs.inputs['Emission Strength'].default_value = 0
    n = bs.inputs['Base Color'].links[0].from_node
    while n.type != 'TEX_IMAGE': n = next(i for i in n.inputs if i.links).links[0].from_node
    n.image.scale(640, 640)
    # Its true height, feet on the floor.
    root = arm.parent or arm
    def box():
        bpy.context.view_layer.update(); e = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get()); a = np.empty(len(e.data.vertices) * 3, 'f'); e.data.vertices.foreach_get('co', a)
        w = np.array(e.matrix_world); p = a.reshape(-1, 3) @ w[:3, :3].T + w[:3, 3]; return p.min(0), p.max(0)
    lo, hi = box(); root.scale *= high / (hi[2] - lo[2]); lo, hi = box(); root.location.z -= lo[2]; root.name = name; mesh.name = mesh.data.name = name + '-skin'
    lo, hi = box()
    for o in list(bpy.data.objects):
        if o not in (arm, mesh, root): bpy.data.objects.remove(o)
    p = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_image_format='WEBP', export_image_quality=84, export_animations=False, export_yup=True)
    print('PACKED', name, 'tris', now, '->', sum(len(q.vertices) - 2 for q in mesh.data.polygons), 'box', lo.round(3), hi.round(3), os.path.getsize(p) // 1024, 'KB')
