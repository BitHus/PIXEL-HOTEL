# DISHES AND ORE from Meshy's files (Desktop/meshy/ronde5-29dec) as small nets whose COLOUR LIES IN THE CORNERS: no picture, so a table full of them still
# goes into the room's one material (room/houseMaterial.ts) and a cave full of ore into the nodes' one. blender -b --python art-src/blender/pack_small.py -- <source folder> <spec.json> [name ...]
# Writes client/src/three/<out>: per model base64 of  u16 points, u16 triangles, u8 colours, u8 how many of them shine | colours (3 bytes, the shining first)
#   | points (3 u16, share of the box) | triangles (3 u16) | colour number per corner (u8), and its box.
# Spec per model: file, tris, wide, deep or high (units, the tightest wins), turn (degrees), ore [hue from, hue to, least saturation, least light, most saturation]
#   (which colours are the ore; red may lie under 0), oreLight and rock (how much lighter or darker the ore and the stone round it), flat (cut stone: no smoothing), break (its nearly broken state).
import bpy, bmesh, sys, os, json, base64, colorsys, random
import numpy as np
from math import radians
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
SRC, SPEC, *ONLY = sys.argv[sys.argv.index('--') + 1:]
S = json.load(open(SPEC, encoding='utf8'))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', S['out'])
rng = np.random.default_rng(7)

def tris_of(me): return sum(len(p.vertices) - 2 for p in me.polygons)

def read(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, path))
    ms = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in ms:
        o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    return bpy.context.view_layer.objects.active

class Paint:
    """The colour of the file's own picture at the nearest point."""
    def __init__(s, o):
        me = o.data; me.calc_loop_triangles()
        m = me.materials[0]; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        n = b.inputs['Base Color'].links[0].from_node
        while n.type != 'TEX_IMAGE': n = next(i for i in n.inputs if i.links).links[0].from_node
        im = n.image; s.w, s.h = im.size
        a = np.empty(s.w * s.h * 4, 'f'); im.pixels.foreach_get(a); s.px = a.reshape(s.h, s.w, 4)[..., :3]
        uv = me.uv_layers.active.data
        s.vs = [v.co.copy() for v in me.vertices]
        s.t = [tuple(t.vertices) for t in me.loop_triangles]
        s.uv = [[Vector((*uv[l].uv, 0)) for l in t.loops] for t in me.loop_triangles]
        s.tree = BVHTree.FromPolygons(s.vs, s.t)
    def at(s, p):
        q, _, i, _ = s.tree.find_nearest(p)
        a, b, c = (s.vs[k] for k in s.t[i])
        u = barycentric_transform(q, a, b, c, *s.uv[i])
        x, y = int((u.x % 1) * s.w), int((u.y % 1) * s.h)
        return s.px[max(0, y - 1):y + 2, max(0, x - 1):x + 2].reshape(-1, 3).mean(0)

def weld(o, d=2e-4):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=max(o.dimensions) * d); bmesh.ops.triangulate(bm, faces=bm.faces)
    # Loose crumbs off.
    seen, parts = set(), []
    for v in bm.verts:
        if v in seen: continue
        todo, got = [v], []; seen.add(v)
        while todo:
            q = todo.pop(); got.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in seen: seen.add(w); todo.append(w)
        parts.append(got)
    big = max(map(len, parts))
    bmesh.ops.delete(bm, geom=[v for p in parts if len(p) < big * .02 for v in p], context='VERTS')
    bm.to_mesh(o.data); bm.free()

def lighter(o, tris, paint, keep):
    """Fewer triangles, the edges between two colours last."""
    bpy.context.view_layer.objects.active = o
    if keep:
        me = o.data; cols = np.array([paint.at(v.co) for v in me.vertices])
        w = np.zeros(len(me.vertices))
        for e in me.edges:
            d = np.abs(cols[e.vertices[0]] - cols[e.vertices[1]]).sum()
            for v in e.vertices: w[v] = max(w[v], d)
        g = o.vertex_groups.new(name='edge')
        for i, x in enumerate(w): g.add([i], float(min(.9, x / .5)), 'REPLACE')
    for n in range(12):
        now = tris_of(o.data)
        if now <= tris: break
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(.01, (tris - .5) / now)
        if keep: d.vertex_group = 'edge'; d.invert_vertex_group = True; d.vertex_group_factor = keep * .6 ** n
        bpy.ops.object.modifier_apply(modifier='d')
    # Tufts and open edges can hold it back: then close corners become one, wider each time.
    for n in range(1, 9):
        if tris_of(o.data) <= tris * 1.06: break
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=max(o.dimensions) * .012 * n); bm.to_mesh(o.data); bm.free()
        now = tris_of(o.data)
        if now > tris: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(.01, (tris - .5) / now); bpy.ops.object.modifier_apply(modifier='d')
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free()

def no_foot(o):
    """What lies flat on the floor or the table is never seen."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); lo = min(v.co.z for v in bm.verts); h = max(o.dimensions)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.8 and f.calc_center_median().z < lo + .06 * h], context='FACES')
    bm.to_mesh(o.data); bm.free(); o.data.update()

def broken(o, how):
    """Nearly broken: cut through in two, the halves sunk and leaning apart. The cuts are closed; `inside` = the faces of the cuts."""
    me = o.data; lo, hi = np.array(o.bound_box).min(0), np.array(o.bound_box).max(0); mid = (lo + hi) / 2; size = hi - lo
    whole = bmesh.new(); whole.from_mesh(me)
    out = bmesh.new(); out.faces.layers.int.new('cut')
    for a in (0, 1):
        bm = whole.copy(); cut = bm.faces.layers.int.new('cut')
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(mid[0] - .04 * size[0], mid[1], 0), plane_no=(1, .35, .22), clear_inner=a == 0, clear_outer=a == 1)
        ed = [e for e in bm.edges if e.is_boundary]
        for f in bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=True, edges=ed)['geom']:
            if isinstance(f, bmesh.types.BMFace): f[cut] = 1
        sx = 1 if a == 0 else -1; down = (.74, .56)[a]
        for v in bm.verts:
            z = v.co.z - lo[2]; v.co.z = lo[2] + z * down; v.co.x += sx * size[0] * (.035 + .09 * z / size[2])
        m = bpy.data.meshes.new('t'); bm.to_mesh(m); bm.free(); out.from_mesh(m)
    n = bpy.data.meshes.new('broken'); out.to_mesh(n); out.free(); whole.free()
    return n

def store(me, paint, spec, back=None, cut=None):
    """Colours per corner (a little inside the triangle, so a facet keeps its own), 48 of them, then the bytes."""
    me.calc_loop_triangles()
    P = np.array([v.co for v in me.vertices]); T = np.array([t.vertices for t in me.loop_triangles])
    from_ = back if back is not None else P
    C = np.empty((len(T), 3, 3))
    for i, t in enumerate(T):
        a = from_[t]; m = a.mean(0)
        for k in range(3):
            pts = [a[k] * (1 - f) + m * f for f in ((.25, .45, .7) if not spec.get('flat') else (.45, .7, .95))]
            C[i, k] = np.mean([paint.at(Vector(p)) for p in pts], 0)
    if spec.get('flat'): C = C * .45 + C.mean(1, keepdims=True) * .55
    if spec.get('paint'): C = spec['paint'](C, np.array([[from_[v] for v in t] for t in T]))
    lift = spec.get('lift', S.get('lift', 1)); rich = spec.get('rich', S.get('rich', 1))
    grey = C.mean(-1, keepdims=True); C = np.clip((grey + (C - grey) * rich) * lift, 0, 1)
    if cut is not None: C[cut] *= .42
    flat = C.reshape(-1, 3)
    n = min(spec.get('colours', 48), len(np.unique(flat, axis=0)))
    K = flat[rng.choice(len(flat), n, replace=False)]
    for _ in range(14):
        near = ((flat[:, None] - K[None]) ** 2).sum(-1).argmin(1)
        for j in range(n):
            if (near == j).any(): K[j] = flat[near == j].mean(0)
    def ore(c):
        o = spec.get('ore')
        if not o: return False
        h, s, v = colorsys.rgb_to_hsv(*c); h = h - 1 if h > .93 else h
        return (o[0] <= h <= o[1]) and s >= o[2] and v >= o[3] and s <= (o[4] if len(o) > 4 else 1)
    order = sorted(range(n), key=lambda j: not ore(K[j])); shine = sum(ore(K[j]) for j in range(n))
    num = np.empty(n, int); num[order] = range(n); near = num[near]
    K = np.array([np.clip(np.array(k) * (spec.get('oreLight', 1) if ore(k) else spec.get('rock', 1)), 0, 1) if spec.get('ore') else k for k in K])[order]
    # Blender (x right, y away, z up) -> the game (x right, y up, z to you)
    G = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); lo, hi = G.min(0), G.max(0)
    q = np.round((G - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')
    raw = np.array([len(P), len(T)], '<u2').tobytes() + bytes([n, shine]) + np.round(K * 255).astype('u1').tobytes() + q.tobytes() + T.astype('<u2').tobytes() + near.astype('u1').tobytes()
    print('PACKED', len(T), 'tris', len(P), 'points', shine, 'of', n, 'colours shine', 'box', lo.round(3), hi.round(3), len(raw), 'bytes')
    return dict(box=[*lo.round(4).tolist(), *hi.round(4).tolist()], net=base64.b64encode(raw).decode())

def main():
    done = {}
    memo = os.path.join(os.path.dirname(SPEC), os.path.basename(SPEC).replace('.json', '.built.json'))
    if os.path.exists(memo): done = json.load(open(memo))
    for name, d in S['models'].items():
        if ONLY and name not in ONLY: continue
        print('==', name)
        o = read(d['file']); o.data.transform(Matrix.Rotation(radians(d.get('turn', 0)), 4, 'Z'))
        def fit():
            a = np.array([v.co for v in o.data.vertices]); lo, hi = a.min(0), a.max(0); z = hi - lo
            k = min(d['wide'] / z[0] if 'wide' in d else 9, d['deep'] / z[1] if 'deep' in d else 9, d['high'] / z[2] if 'high' in d else 9)
            st = d.get('stretch', [1, 1, 1])
            o.data.transform(Matrix.Diagonal((k * st[0], k * st[1], k * st[2], 1)) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
        fit(); paint = Paint(o); print('raw', tris_of(o.data)); weld(o)
        if d.get('break'):
            start = o.data.copy()
        if not d.get('flat'): no_foot(o)
        lighter(o, d['tris'], paint, d.get('keep', 0 if d.get('flat') else 1.5))
        # The thinned net again on its size and on the floor (the paint moves along: it is asked before).
        before = np.array([v.co for v in o.data.vertices])
        a = before.copy(); a[:, 2] -= a[:, 2].min()
        o.data.vertices.foreach_set('co', a.reshape(-1).astype('f')); o.data.update()
        done[name] = store(o.data, paint, d, before)
        if d.get('break'):
            # From the thinned whole (fewer triangles), so the same facets come back.
            lighter(o, d['break'], paint, 0); bpy.context.view_layer.update()
            src = np.array([v.co for v in o.data.vertices])
            m = broken(o, d); lay = m.attributes['cut'].data; cut = np.array([x.value == 1 for x in lay])
            bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(m); bm.free()
            cut = np.array([x.value == 1 for x in m.attributes['cut'].data])
            P = np.array([v.co for v in m.vertices]); P[:, 2] -= P[:, 2].min(); m.vertices.foreach_set('co', P.reshape(-1).astype('f'))
            done[name + ':broken'] = store(m, paint, d, None, cut)
    json.dump(done, open(memo, 'w'))
    keys = [k for n in S['models'] for k in (n, n + ':broken') if k in done]
    with open(OUT, 'w', encoding='utf8', newline='\n') as f:
        f.write(f"// MADE BY art-src/blender/pack_small.py from {os.path.basename(SPEC)}, do not edit. What the bytes mean: the top of that script; read by models/smallNet.ts.\n")
        f.write('import type { SmallNet } from ' + json.dumps(S['type']) + ';\n\n')
        f.write(f"export const {S['name']}: Readonly<Record<string, SmallNet>> = {{\n")
        for k in keys: f.write(f"  {json.dumps(k) if ':' in k else k}: {{ box: {json.dumps(done[k]['box'])}, net: '{done[k]['net']}' }},\n")
        f.write('};\n')
    print('WROTE', OUT, os.path.getsize(OUT) // 1024, 'KB')

if __name__ == '__main__': main()
