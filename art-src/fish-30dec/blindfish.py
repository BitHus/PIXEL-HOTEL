# The grotto blindfish (30 Dec, second try: the first read as a pale pink sausage). Shaped here, no generator.
#   blender -b --python art-src/fish-30dec/blindfish.py -- out.glb sheet.png work-folder
# A cave fish: broad flat shovel head without eyes, three pairs of feelers, big fan fins, pale blue-white skin with the spine showing through.
# Nose to +x, length 1, z up, both sides the same picture.
import bpy, bmesh, sys, os, numpy as np
from math import *
OUT, SHEET, WORK = [os.path.abspath(p) for p in sys.argv[sys.argv.index('--') + 1:]]
os.makedirs(WORK, exist_ok=True)
# ---- skin: upper half = body (u tail to nose, v back to belly), lower half = fins (u along the foot, v foot to tip)
N = 512; H = N // 2
u, v = np.meshgrid((np.arange(N) + .5) / N, (np.arange(H) + .5) / H)
rng = np.random.default_rng(7)
def noise(sx, sy, h=H):
    g = rng.random((sy + 2, sx + 2)); X = np.linspace(0, sx, N); Y = np.linspace(0, sy, h); i = X.astype(int); j = Y.astype(int); f = X - i; k = (Y - j)[:, None]
    f = f * f * (3 - 2 * f); k = k * k * (3 - 2 * k)
    return (g[j][:, i] * (1 - f) + g[j][:, i + 1] * f) * (1 - k) + (g[j + 1][:, i] * (1 - f) + g[j + 1][:, i + 1] * f) * k
C = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255
mix = lambda a, b, m: a * (1 - m[..., None]) + b * m[..., None]
def sm(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
bump = lambda x, c, w: np.exp(-((x - c) / w) ** 2)
b = mix(C('5f8fb8')[None, None], C('a9cfe4'), sm(v, .02, .30)); b = mix(b, C('e4f3f8'), sm(v, .30, .62)); b = mix(b, C('c3dbe8'), sm(v, .80, 1))
b = mix(b, C('86b4d2'), .55 * sm(noise(14, 5), .55, .8) * (1 - sm(v, .3, .6)))            # soft patches on the back
glow = bump(u, .52, .13) * bump(v, .62, .17); b = mix(b, C('e9a9b4'), .50 * glow)          # the belly shines through
sp = .40 + .02 * np.sin(u * 5)                                                            # spine with ribs, fading into the head
fade = sm(u, .03, .10) * (1 - sm(u, .62, .72))
b = mix(b, C('4f83ad'), .75 * bump(v, sp, .017) * fade)
rib = np.abs(((u * 24 + (v - sp) * 2.2) % 1) - .5); near = bump(v, sp + .07, .10)
b = mix(b, C('6fa0c4'), .55 * sm(rib, .36, .47) * near * fade)
g = bump(u, .665 + .05 * np.sin(v * pi), .010) * sm(v, .22, .32) * (1 - sm(v, .86, .95)); b = mix(b, C('b8607c'), .8 * g)   # gill
b = mix(b, C('eeb0b8'), .45 * bump(u, .69 + .05 * np.sin(v * pi), .035) * bump(v, .58, .2))
b = mix(b, C('4a7ba6'), .85 * bump(v, .60 - .10 * sm(u, .8, 1), .014) * sm(u, .84, .87))   # the wide mouth
b = mix(b, C('ffffff'), .55 * sm(u, .74, .80) * bump(v, .34, .09))
b = b * (1 + .05 * (noise(60, 26) - .5))[..., None]
f = mix(C('cfe6f1')[None, None], C('7fb2d6'), sm(v, .25, .95)); ray = np.abs(((u * 9) % 1) - .5)
f = mix(f, C('5b8fbb'), .75 * sm(ray, .34, .47) * sm(v, .08, .3)); f = mix(f, C('eef8fb'), .5 * sm(1 - ray, .88, 1)); f = mix(f, C('4a7ba6'), .8 * sm(v, .93, .99))
f = f * (1 + .06 * (noise(40, 12) - .5))[..., None]
pale = lambda c: (lambda g: g + (c - g) * .68)(c.mean(2, keepdims=True))   # blue-white, not sky blue
b, f = pale(b), pale(f)
px = np.ones((N, N, 4), 'f'); px[H:, :, :3] = np.clip(b, 0, 1)[::-1]; px[:H, :, :3] = np.clip(f, 0, 1)[::-1]
# ---- shape
P, F, U = [], [], []
def grid(pts, uvs, flip=False):
    """pts[i][j]: quads between rows."""
    o = len(P); n, m = len(pts), len(pts[0]); P.extend(p for r in pts for p in r); T = [q for r in uvs for q in r]
    for i in range(n - 1):
        for j in range(m - 1):
            q = [i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j]
            if flip: q.reverse()
            F.append([o + k for k in q]); U.append([T[k] for k in q])
X = np.array([-.33, -.27, -.19, -.10, .00, .09, .16, .22, .28, .34, .39, .43, .455, .465])
HW = np.array([.016, .024, .038, .055, .073, .090, .108, .128, .142, .143, .128, .098, .055, .0])     # broad head
HH = np.array([.034, .040, .054, .070, .084, .090, .088, .083, .075, .063, .050, .036, .020, .0])     # and flat
ZC = np.array([.010, .008, .004, .000, -.002, -.002, -.006, -.012, -.020, -.028, -.034, -.038, -.040, -.040])
SEG = 16
rows, uvs = [], []
for x, w, h, z in zip(X, HW, HH, ZC):
    r, q = [], []
    for j in range(SEG + 1):
        a = 2 * pi * j / SEG; s, c = sin(a), cos(a); e = .86
        r.append((x, w * copysign(abs(s) ** e, s), z + h * copysign(abs(c) ** e, c) * (1 if c > 0 else .92)))
        k = j / SEG * 2; k = k if k <= 1 else 2 - k; q.append(((x + .33) / .80, .5 + .5 * (1 - (.01 + .98 * k))))
    rows.append(r); uvs.append(q)
grid(rows, uvs)
grid([[(X[0] - .004, 0, ZC[0])] * (SEG + 1), rows[0]], [[(0, .75)] * (SEG + 1), uvs[0]])
def fin(foot, tip, side=(0, 1, 0), thick=.016, n=8, m=4):
    """A closed lens between a foot line and a tip line (both lists of points), with rays."""
    foot, tip = [np.array(p, float) for p in foot], [np.array(p, float) for p in tip]; k = np.array(side, float)
    def at(L, t):
        t *= len(L) - 1; i = min(int(t), len(L) - 2); return L[i] + (L[i + 1] - L[i]) * (t - i)
    for s in (1, -1):
        r, q = [], []
        for j in range(m + 1):
            o = j / m; r.append([]); q.append([])
            for i in range(n + 1):
                t = i / n; a, c = at(foot, t), at(tip, t); e = 0 if i in (0, n) or j == m else 1
                p = a + (c - a) * o + k * s * e * thick * (1 - .75 * o) * (1.25 if i % 2 else .7)
                r[-1].append(tuple(p)); q[-1].append((.03 + .94 * t, .5 * (1 - (.02 + .96 * o))))
        grid(r, q, flip=s > 0)
    grid([[tuple(at(foot, i / n) + k * s * (0 if i in (0, n) else 1) * thick * (1.25 if i % 2 else .7)) for i in range(n + 1)] for s in (1, -1)], [[(.03 + .94 * i / n, .49) for i in range(n + 1)]] * 2)
# tail: a broad round fan with a soft notch; back fin; long low belly fin
fin([(-.30, 0, .045), (-.315, 0, .02), (-.315, 0, -.005), (-.30, 0, -.028)], [(-.40, 0, .165), (-.475, 0, .155), (-.500, 0, .095), (-.470, 0, .010), (-.500, 0, -.075), (-.475, 0, -.135), (-.40, 0, -.140)], n=12)
fin([(.10, 0, .078), (.02, 0, .076), (-.07, 0, .066)], [(.075, 0, .190), (.00, 0, .245), (-.075, 0, .215), (-.135, 0, .135)])
fin([(-.02, 0, -.070), (-.13, 0, -.052), (-.25, 0, -.028)], [(-.055, 0, -.150), (-.13, 0, -.165), (-.22, 0, -.140), (-.295, 0, -.075)])
p0, f0 = len(P), len(F)
for s in (1,):   # big arm fins spread out and back, small belly fins
    d = np.array((.10, .55 * s, .83)); d /= np.linalg.norm(d)
    fin([(.205, .110 * s, -.030), (.165, .100 * s, -.045), (.125, .088 * s, -.055)], [(.165, .235 * s, -.120), (.080, .270 * s, -.165), (.000, .240 * s, -.165), (-.015, .170 * s, -.130)], side=d, thick=.013)
    fin([(.035, .045 * s, -.070), (-.025, .040 * s, -.066)], [(.000, .085 * s, -.150), (-.055, .090 * s, -.160), (-.090, .070 * s, -.125)], thick=.010, n=4, m=3)
    def feeler(L, r0):
        L = [np.array(p, float) * (1, s, 1) for p in L]; r_, q_ = [], []
        for i, p in enumerate(L):
            t = L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]; t /= np.linalg.norm(t); a = np.cross(t, (0.0, 0, 1) if abs(t[2]) < .8 else (1.0, 0, 0)); a /= np.linalg.norm(a); c = np.cross(t, a); R = r0 * (1 - .72 * i / (len(L) - 1)); k_ = 5
            r_.append([tuple(p + R * (cos(2 * pi * j / k_) * a + sin(2 * pi * j / k_) * c)) for j in range(k_ + 1)]); q_.append([(.06, .5 * (1 - (.25 + .7 * i / (len(L) - 1))))] * (k_ + 1))
        r_.append([tuple(L[-1])] * 6); q_.append([(.06, .02)] * 6); r_.insert(0, [tuple(L[0])] * 6); q_.insert(0, q_[0]); grid(r_, q_)
    feeler([(.405, .085, -.020), (.435, .150, .015), (.425, .205, .040), (.370, .245, .035), (.300, .262, .005), (.240, .262, -.030)], .0125)   # the long pair, sweeping back
    feeler([(.440, .055, -.050), (.480, .085, -.085), (.488, .100, -.130), (.465, .105, -.175)], .011)
    feeler([(.385, .050, -.075), (.395, .062, -.125), (.375, .068, -.170), (.340, .066, -.200)], .010)
n_, m_ = len(P) - p0, len(F); P += [(x, -y, z) for x, y, z in P[p0:]]   # the other side: its exact mirror
U += [q[::-1] for q in U[f0:m_]]; F += [[i + n_ for i in q][::-1] for q in F[f0:m_]]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new('grotto_blindfish'); lo = min(p[0] for p in P); hi = max(p[0] for p in P); zl = min(p[2] for p in P); zh = max(p[2] for p in P); k = 1 / (hi - lo)
me.from_pydata([((x - (lo + hi) / 2) * k, y * k, (z - (zl + zh) / 2) * k) for x, y, z in P], [], F)
l = me.uv_layers.new(); i = 0
for q in U:
    for c in q: l.data[i].uv = c; i += 1
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); print('open', sum(e.is_boundary for e in bm.edges)); bm.to_mesh(me)
o = bpy.data.objects.new('grotto_blindfish', me); sc.collection.objects.link(o); o.select_set(True); bpy.context.view_layer.objects.active = o
im = bpy.data.images.new('grotto_blindfish', N, N); im.pixels.foreach_set(px.ravel()); im.filepath_raw = WORK + '/blindfish-skin.png'; im.file_format = 'PNG'; im.save()
mt = bpy.data.materials.new('grotto_blindfish'); mt.use_nodes = True; t = mt.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(im.filepath_raw); bs = mt.node_tree.nodes['Principled BSDF']; mt.node_tree.links.new(t.outputs[0], bs.inputs[0]); bs.inputs['Roughness'].default_value = .62; me.materials.append(mt)
bpy.ops.object.shade_smooth_by_angle(angle=radians(50))
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_image_format='WEBP', export_image_quality=88)
print('BLIND tris', len(me.polygons), 'KB', os.path.getsize(OUT) // 1024, 'size', [round(d, 2) for d in o.dimensions])
# ---- the side picture for the bag icon, see-through ground
sc.render.engine = 'BLENDER_EEVEE'; sc.view_settings.view_transform = 'Standard'; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = 224, round(224 * o.dimensions.z) + 4
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = .55
s = bpy.data.lights.new('s', 'SUN'); s.energy = 1.5; so = bpy.data.objects.new('s', s); so.rotation_euler = (radians(48), 0, radians(-35)); sc.collection.objects.link(so)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 1.01; cam = bpy.data.objects.new('c', c); cam.location = (0, -5, 0); cam.rotation_euler = (radians(90), 0, 0); sc.collection.objects.link(cam); sc.camera = cam
sc.render.filepath = SHEET; bpy.ops.render.render(write_still=True)
