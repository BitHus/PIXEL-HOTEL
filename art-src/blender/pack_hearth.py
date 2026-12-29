# THE OWNER'S FIREPLACE (29 Dec, Desktop/meshy/pronkstukken/haard.glb, 3.5 million triangles) as the hall hearth of the tavern (client/src/three/room/shell/hallHearth.ts):
# built into the wall, its short chimney as he made it, its logs beside it, the painted flames out (our own fire burns there). Colours in the corners (pack_small.py).
#   blender -b --python art-src/blender/pack_hearth.py -- <folder of haard.glb> art-src/models/hearth.json
# In the file: x to the right of who looks at it, z out of the wall into the room (0 = the wall's face), y up; x 0 = the middle of its mouth.
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack_small import *
H = S['hearth']; k = H['scale']
o = read('haard.glb')
if tris_of(o.data) > 130000:
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = 120000 / tris_of(o.data); bpy.ops.object.modifier_apply(modifier='d')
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
paint = Paint(o); weld(o, 5e-5)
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
def cold(C, at):
    """The painted fire goes out: what is bright orange in the mouth is charred wood and dark embers."""
    m = (np.abs(at[..., 0]) < M['half'] + .15) & (at[..., 2] < 1.0) & (at[..., 2] > .3) & (-at[..., 1] < .06)
    hot = m & (C[..., 0] > .5) & (C[..., 0] > C[..., 2] * 2)
    C = C.copy(); C[hot] = C[hot].mean(-1, keepdims=True) * [.5, .3, .22]; return C
# The logs get triangles of their own, or they melt into one lump.
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
for f in o.data.polygons: f.select = f.center.x > .95 and f.center.z < .75 and f.center.y > -.29 and all(o.data.vertices[v].co.x > .93 for v in f.vertices)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
logs = next(q for q in bpy.context.selected_objects if q != o)
lighter(o, H['tris'], paint, H['keep'])
lighter(logs, H['logTris'], paint, 0)
bpy.ops.object.select_all(action='DESELECT'); logs.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
m = [f.center for f in o.data.polygons if abs(f.center.x) < .4 and .5 < f.center.z < 1.2]; print('MOUTH', max(q.y for q in m), min(q.y for q in m))
net = store(o.data, paint, dict(H, paint=cold))
json.dump({'hearth': net}, open(SPEC.replace('.json', '.built.json'), 'w'))
with open(OUT, 'w', encoding='utf8', newline='\n') as f:
    f.write("// MADE BY art-src/blender/pack_hearth.py from hearth.json, do not edit. Read by models/smallNet.ts.\nimport type { SmallNet } from '../../models/smallNet.ts';\n\n")
    f.write(f"export const HEARTH_NET: SmallNet = {{ box: {json.dumps(net['box'])}, net: '{net['net']}' }};\n")
print('WROTE', os.path.getsize(OUT) // 1024, 'KB')
