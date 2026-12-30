# THE WOOD'S LAMP POST, ITS SMALL LANTERN AND THE SUMMERHOUSE (30 Dec 2026). blender -b --python art-src/blender/build_woods_things.py -- <Desktop/meshy/rek3-28dec> <art-src/models/woods-things.json>
# Writes client/src/three/woods/woodsNets.ts in the form of pack_small.py: colours in the corners, no picture, so everything goes into the wood's
# one vertex-colour mesh and gets the wood's snow. The first colours of a net shine: there the glass is, lit by the hour.
#  lamp       Meshy's post with its hanging lantern. The post is made LONGER (only the bare wood between foot and arm), so the lantern hangs over
#             your head and keeps its own shape; its red brick foot becomes grey fieldstone.
#  lantern    Meshy's amber lantern, for the gate pillars, the bridge and the signposts.
#  gazebo     built here: eight posts on stones, arched braces, railings with flower boxes, a flared roof of round-ended tiles, a gold knob.
#             The posts stand in pairs in the four corner cells woods.json blocks, so all four sides stay open.
import os, sys, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import pack_small as ps

LONGER = 1.24          # how much bare post is added (cells)
OUT = ps.OUT
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
mix = lambda a, b, t: hexc(a) * (1 - t) + hexc(b) * t


def meshy(name, d):
    o = ps.read(d['file'])
    a = np.array([v.co for v in o.data.vertices]); lo, hi = a.min(0), a.max(0)
    k = d['high'] / (hi - lo)[2]
    o.data.transform(Matrix.Diagonal((k, k, k, 1)) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    paint = ps.Paint(o); ps.weld(o); ps.lighter(o, d['tris'], paint, 1.5)
    P = np.array([v.co for v in o.data.vertices]); before = P.copy(); P[:, 2] -= P[:, 2].min()

    def tones(C, at):
        h = C.max(-1) - C.min(-1); s = h / np.maximum(C.max(-1), 1e-6)
        if name == 'lamp':
            # The painted red foot -> fieldstone, and the wood a touch less orange.
            foot = (at[..., 2].mean(1) < d['high'] * .27) & (at[..., 0].mean(1) < .2 * d['high'])
            red = (C[..., 0] > C[..., 1] * 1.9) & foot[:, None]
            grey = C.mean(-1, keepdims=True) * 1.5 + .06
            C = np.where(red[..., None], np.clip(grey * np.array([1.0, .99, .96]), 0, .78), C)
            C = np.where(foot[:, None, None], np.minimum(C, .44 + .3 * (C.max(-1, keepdims=True) - C.min(-1, keepdims=True) < .12)), C)   # its studs are iron: only the lantern shines
        return C
    d = dict(d, paint=tones, ore=[.05, .165, .62, .62])
    if name == 'lamp':
        # The foot on the middle of its cell; the lantern hangs beside it, over the path.
        foot = P[P[:, 2] < .1]; P[:, :2] -= (foot[:, :2].min(0) + foot[:, :2].max(0)) / 2
        R0 = np.hypot(P[P[:, 2] < .1, 0], P[P[:, 2] < .1, 1]).max(); cut = d['high'] * .28
        hung = (P[:, 0] > R0 * .62) & (P[:, 2] > cut)                 # the lantern and its arm: they move as one piece
        far = P[:, 0] > R0 * 1.03
        for e in o.data.edges:                                          # what is joined to the lantern's own low side goes along
            for a, c in (e.vertices, tuple(e.vertices)[::-1]):
                if far[a] and P[a, 2] < d['high'] * .6 and P[c, 0] > R0 * .4: hung[c] = True
        ramp = np.where(P[:, 0] > R0 * 1.03, 1., np.clip((P[:, 2] - cut) / (d['high'] * .12), 0, 1))
        P[:, 2] += np.where(hung, 1., ramp) * LONGER
        print('LANTERN from', P[hung, 2].min(), 'foot radius', R0)
    o.data.vertices.foreach_set('co', P.reshape(-1).astype('f')); o.data.update()
    return ps.store(o.data, paint, d, before)


# ---------- the summerhouse ----------
OAK, OAK_L, OAK_D = mix('733e39', 'b86f50', .55), mix('b86f50', 'e4a672', .35), mix('733e39', '3e2731', .25)
STONE = [mix('5a6988', '8b9bb4', .5) * .55 + .33 * .45, mix('8b9bb4', 'c0cbdc', .4) * .6 + .62 * .4, mix('8b9bb4', 'c0cbdc', .8) * .6 + .7 * .4]
TILE = [mix('a22633', 'be4a2f', .55), mix('be4a2f', 'd77643', .2), mix('be4a2f', '733e39', .35), mix('a22633', '733e39', .45)]
GOLD, GOLD_L = mix('feae34', 'f77622', .15), mix('feae34', 'fee761', .55)
LEAF, LEAF_L = mix('265c42', '3e8948', .5), mix('3e8948', '63c74d', .45)
RED, WHITE, PINK = hexc('e43b44'), mix('ffffff', 'ead4aa', .2), mix('f6757a', 'ffffff', .15)
rnd = np.random.default_rng(5)


class Build:
    def __init__(s): s.v, s.f, s.c = [], [], []

    def add(s, pts, faces, col, m=None):
        n = len(s.v); m = m or Matrix()
        s.v += [tuple(m @ Vector(p)) for p in pts]
        for i, f in enumerate(faces):
            s.f.append([n + k for k in f]); s.c.append(np.clip(col[i] if isinstance(col, list) else col, 0, 1))

    def box(s, sx, sy, sz, col, m, bevel=0., open=()):
        """A box round the origin; bevel = its four long (z) edges cut off; open = sides nobody sees ('+z', '-z')."""
        x, y, z = sx / 2, sy / 2, sz / 2; b = bevel
        ring = [(x - b, -y), (x, -y + b), (x, y - b), (x - b, y), (-x + b, y), (-x, y - b), (-x, -y + b), (-x + b, -y)] if b else [(x, -y), (x, y), (-x, y), (-x, -y)]
        n = len(ring); pts = [(*p, -z) for p in ring] + [(*p, z) for p in ring]
        fs = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
        if '+z' not in open: fs.append(list(range(n, 2 * n)))
        if '-z' not in open: fs.append(list(range(n))[::-1])
        s.add(pts, fs, col, m)

    def lathe(s, prof, n, col, m):
        pts, fs, cs = [], [], []
        for r, z in prof: pts += [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
        for k in range(len(prof) - 1):
            for i in range(n):
                fs.append([k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i]); cs.append(col[k] if isinstance(col, list) else col)
        s.add(pts, fs, cs, m)


T = Matrix.Translation
Rz = lambda a: Matrix.Rotation(a, 4, 'Z')


def aim(a, b, up=(0, 0, 1)):
    """A frame whose z runs from a to b, in the middle of them."""
    a, b = Vector(a), Vector(b); z = (b - a).normalized(); x = Vector(up).cross(z)
    if x.length < 1e-4: x = Vector((1, 0, 0))
    x.normalize(); y = z.cross(x)
    return T((a + b) / 2) @ Matrix((x, y, z)).transposed().to_4x4(), (b - a).length


R = 1.5                                   # the posts' ring
EAVE, TOP, OUTER = 2.12, 3.62, 2.02                  # the roof: eaves, tip, how far out at a corner
corner = lambda i, r, z=0.: Vector((r * math.cos(math.radians(22.5 + 45 * i)), r * math.sin(math.radians(22.5 + 45 * i)), z))


def roof_at(s):
    """The roof's line from the eaves (s 0) to the tip (1): flared below, steeper to the top. Radius at a corner, height."""
    s = max(s, 0.)
    return OUTER * (1 - s) + .07 * s, EAVE + (TOP - EAVE) * (s ** 1.35 * .8 + s * .2)


def summerhouse():
    b = Build()
    # The floor: a ring of worn stones, planks inside. Flat: you walk through on all four sides.
    for i in range(8):
        for k in range(2):
            p0, p1 = corner(i, 1.86), corner(i + 1, 1.86); q0, q1 = corner(i, 1.5), corner(i + 1, 1.5)
            t0, t1 = (k + .02) / 2, (k + .98) / 2
            pts = [q0.lerp(q1, t0), p0.lerp(p1, t0), p0.lerp(p1, t1), q0.lerp(q1, t1)]
            z = .045 + .012 * rnd.random(); pts = [(p.x, p.y, 0) for p in pts] + [(p.x, p.y, z) for p in pts]
            c = STONE[1 + (i + k) % 2] * (.94 + .1 * rnd.random())
            b.add(pts, [[4, 5, 6, 7], [1, 2, 6, 5], [3, 0, 4, 7]], [c, c * .8, c * .8])
    n = 9; w = 3.0 / n
    for k in range(n):
        y = -1.5 + (k + .5) * w; half = min(1.47, 1.47 * math.sqrt(2) - abs(y))   # its ends lie under the stones
        b.box(2 * half, w - .025, .05, (OAK_L if k % 2 else OAK) * (.95 + .1 * rnd.random()), T((0, y * .97, .012)), open=('-z',))
    posts = [corner(i, R) for i in range(8)]
    for i, p in enumerate(posts):
        m = T((p.x, p.y, 0)) @ Rz(math.radians(22.5 + 45 * i))
        b.lathe([(.18, 0), (.18, .13), (.15, .2)], 8, [STONE[1], STONE[2]], m)
        b.box(.17, .17, 1.72, OAK, m @ T((0, 0, 1.06)), .035, ('+z', '-z'))
        b.box(.22, .22, .09, OAK_L, m @ T((0, 0, .245)), .03, ('-z',))
        b.box(.27, .27, .1, OAK_L, m @ T((0, 0, 1.92)), .03, ('+z',))
    for i in range(8):
        p, q = posts[i], posts[(i + 1) % 8]; d = (q - p).normalized()
        m, L = aim((p.x, p.y, 2.06), (q.x, q.y, 2.06))
        b.box(.18, .19, L + .12, OAK, m)
        # Arched braces: a curve of short beams from the post to the beam.
        for a, s in ((p, 1), (q, -1)):
            arc = [Vector((a.x, a.y, 0)) + d * s * (.07 + .36 * (1 - math.cos(t))) + Vector((0, 0, 1.56 + .42 * math.sin(t))) for t in (0, math.pi / 6, math.pi / 3, math.pi / 2)]
            for u, v in zip(arc, arc[1:]):
                m, L = aim(u, v, tuple(d.cross(Vector((0, 0, 1)))))
                b.box(.085, .09, L + .02, OAK_L, m, open=('+z', '-z'))
        if i % 2: continue
        # The corner sides (posts 0-1, 2-3 ..): a railing, and a flower box on its outside.
        for z, t in ((.66, .1), (.3, .07)):
            m, L = aim((p.x, p.y, z), (q.x, q.y, z)); b.box(t, t + .02, L - .12, OAK_L, m, open=('+z', '-z'))
        for k in range(4):
            c = p.lerp(q, (k + 1) / 5); b.lathe([(.035, .32), (.052, .42), (.035, .52), (.035, .64)], 5, OAK, T((c.x, c.y, 0)))
        out = Vector((p.x + q.x, p.y + q.y, 0)).normalized(); mid = (p + q) / 2 + out * .16
        yaw = math.atan2(d.y, d.x); m = T((mid.x, mid.y, 0)) @ Rz(yaw)
        b.box(.8, .2, .17, OAK_D * 1.15, m @ T((0, 0, .6)))
        for k in range(9):
            x = -.34 + k * .085; y = .05 * (-1) ** k; r = .085 + .02 * rnd.random()
            g = LEAF_L if k % 3 else LEAF
            b.lathe([(r * .7, -.05), (r, .02), (r * .6, .085), (.004, .1)], 5, [g * .8, g, g * 1.1], m @ T((x, y, .71)) @ Rz(k))
            if k % 2 == 0:
                b.lathe([(.03, -.02), (.058, .015), (.004, .05)], 5, [(RED, WHITE, PINK)[(k // 2 + i) % 3]] * 2, m @ T((x + .02, y - .035, .8)) @ Rz(k * 2))
    # Under the roof: a dark lining with eight rafters.
    ring = [corner(i, OUTER - .06, EAVE - .02) for i in range(8)]
    b.add([tuple(p) for p in ring] + [(0, 0, TOP - .35)], [[(i + 1) % 8, i, 8] for i in range(8)], OAK_D * .9)
    for i in range(8):
        m, L = aim(corner(i, OUTER - .1, EAVE - .04), corner(i, .15, TOP - .5)); b.box(.08, .1, L, OAK, m, open=('+z', '-z'))
        m, L = aim(corner(i, OUTER - .02, EAVE + .005), corner(i + 1, OUTER - .02, EAVE + .005)); b.box(.11, .07, L + .02, OAK_L, m, open=('+z', '-z'))
    # The tiles: rows of round-ended slates, every row lies over the one below it.
    ROWS = 7
    for side in range(8):
        for r in range(ROWS):
            s0, s1 = r / ROWS, min(1., (r + 1.25) / ROWS)
            (r0, z0), (r1, z1) = roof_at(s0), roof_at(s1)
            n = max(1, [5, 4, 4, 3, 3, 2, 1][r])
            low = [corner(side, r0, z0), corner(side + 1, r0, z0)]; high = [corner(side, r1, z1), corner(side + 1, r1, z1)]
            for k in range(n):
                shift = 0
                a, c = (k + .02 + shift) / n, (k + .98 + shift) / n
                A, B, C, D = low[0].lerp(low[1], a), low[0].lerp(low[1], c), high[0].lerp(high[1], c), high[0].lerp(high[1], a)
                nrm = (B - A).cross(D - A).normalized(); nrm = nrm if nrm.z > 0 else -nrm
                th = .055 + .018 * rnd.random(); lift = nrm * th; drop = (A - D).normalized() * (.035 + .02 * rnd.random())
                M1, M2 = A.lerp(B, .28) + drop, A.lerp(B, .72) + drop
                top = [A + lift, M1 + lift, M2 + lift, B + lift, C + nrm * .012, D + nrm * .012]; und = [A, M1, M2, B]
                t = TILE[int(rnd.integers(0, 4))] * (.92 + .16 * rnd.random())
                b.add([tuple(p) for p in top + und], [[0, 1, 2, 3, 4, 5], [6, 7, 1, 0], [7, 8, 2, 1], [8, 9, 3, 2]], [t, t * .72, t * .78, t * .72])
        # The hip: one curved wooden rib over every corner.
        for k in range(5):
            (r0, z0), (r1, z1) = roof_at(k / 5 - (.03 if k == 0 else 0)), roof_at((k + 1) / 5)
            m, L = aim(corner(side, r0 + .01, z0 + .055), corner(side, r1 + .01, z1 + .055)); b.box(.12, .1, L + .02, OAK_L if k % 2 else OAK * 1.1, m, open=('+z',) if k else ('+z',))
    b.lathe([(.2, 0), (.21, .07), (.1, .13), (.07, .2), (.15, .27), (.185, .36), (.15, .45), (.05, .52), (.03, .62), (.002, .74)], 10,
            [OAK_L, OAK_L, GOLD, GOLD, GOLD_L, GOLD_L, GOLD, GOLD, GOLD_L], T((0, 0, TOP - .06)))
    return b


def store_built(b):
    me = bpy.data.meshes.new('b'); me.from_pydata(b.v, [], b.f); me.update()
    cols = np.array(b.c)
    bm = bmesh.new(); bm.from_mesh(me); lay = bm.faces.layers.int.new('c')
    bm.faces.ensure_lookup_table()
    for i, f in enumerate(bm.faces): f[lay] = i
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    me.calc_loop_triangles()
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    face = [d.value for d in me.attributes['c'].data]
    dirs = [Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) for e in (.15, .6, 1.1) for a in [i * math.pi / 5 for i in range(10)]]
    # The colours as Paint wants them: per corner the face's own colour, darker where little sky is seen.
    out = np.empty((len(me.loop_triangles), 3, 3))
    for i, t in enumerate(me.loop_triangles):
        n = t.normal; ps_ = [Vector(me.vertices[v].co) for v in t.vertices]; mid = sum(ps_, Vector()) / 3
        for k in range(3):
            p = ps_[k].lerp(mid, .3) + n * .006
            use = [d for d in dirs if d.dot(n) > .05]
            free = sum(tree.ray_cast(p, d, 2.2)[0] is None for d in use) / len(use) if use else 0
            out[i, k] = cols[face[t.polygon_index]] * (.6 + .4 * free ** .7)
    spec = dict(colours=72, paint=lambda C, at: out)

    class Flat:
        def at(s, p): return np.zeros(3)
    return ps.store(me, Flat(), spec)


done = {}
for name, d in ps.S['models'].items(): done[name] = meshy(name, d)
bpy.ops.wm.read_factory_settings(use_empty=True)
done['gazebo'] = store_built(summerhouse())
with open(OUT, 'w', encoding='utf8', newline='\n') as f:
    f.write(f"// MADE BY art-src/blender/build_woods_things.py, do not edit. What the bytes mean: the top of pack_small.py; read by models/smallNet.ts.\n")
    f.write('import type { SmallNet } from ' + json.dumps(ps.S['type']) + ';\n\n')
    f.write(f"export const {ps.S['name']}: Readonly<Record<'lamp' | 'lantern' | 'gazebo', SmallNet>> = {{\n")
    for k, v in done.items(): f.write(f"  {k}: {{ box: {json.dumps(v['box'])}, net: '{v['net']}' }},\n")
    f.write('};\n')
print('WROTE', OUT, os.path.getsize(OUT) // 1024, 'KB')

# A look at what was written, from four sides beside a doll-high block (1.3 cells): tools/out/woods-things.png
import base64
def back(v):
    b = base64.b64decode(v['net']); u = lambda a: b[a] | b[a + 1] << 8
    n, t, c, shine = u(0), u(2), b[4], b[5]; p0 = 6 + 3 * c; t0 = p0 + 6 * n; c0 = t0 + 6 * t; B = v['box']
    P = [[B[k] + u(p0 + i * 6 + k * 2) / 65535 * (B[k + 3] - B[k]) for k in range(3)] for i in range(n)]
    F = [[u(t0 + (i * 3 + k) * 2) for k in range(3)] for i in range(t)]
    C = [[b[6 + 3 * b[c0 + i * 3 + k] + q] / 255 for q in range(3)] for i in range(t) for k in range(3)]
    me = bpy.data.meshes.new('p'); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], F)
    a = me.color_attributes.new('c', 'FLOAT_COLOR', 'CORNER')
    for i, q in enumerate(C): a.data[i].color = (*[((x + .055) / 1.055) ** 2.4 if x > .04 else x / 12.92 for x in q], 1)
    return me
sc = bpy.context.scene
for col, (k, v) in enumerate(done.items()):
    me = back(v)
    for q in range(4):
        o = bpy.data.objects.new(k, me); sc.collection.objects.link(o); o.location = (q * 4.6, -col * 6.2, 0); o.rotation_euler[2] = q * math.pi / 2 + .2
        s = 1 if k != 'lantern' else 3
        o.scale = (s, s, s)
        d = bpy.data.objects.new('d', back(done['lantern'])) if 0 else None
        bpy.ops.mesh.primitive_cube_add(size=1, location=(q * 4.6 + (0 if k == 'gazebo' else 1.2), -col * 6.2 - (0 if k == 'gazebo' else .6), .65)); bpy.context.object.scale = (.5, .4, 1.3)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 20; cam.rotation_euler = (math.radians(58), 0, 0); cam.location = (6.9, -5.2 - 25, 17)
r = sc.render; r.engine = 'BLENDER_WORKBENCH'; r.resolution_x, r.resolution_y = 1800, 1500
sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = False
sc.view_settings.view_transform = 'Standard'; r.film_transparent = True
r.filepath = os.path.join(ps.ROOT if hasattr(ps, 'ROOT') else os.getcwd(), 'tools/out/woods-things.png'); bpy.ops.render.render(write_still=True)
