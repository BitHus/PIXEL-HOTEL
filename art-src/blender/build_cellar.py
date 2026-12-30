# THE BIG CELLAR (30 Dec, planV 4) after the owner's approved drawing (Bladen/groter-kelder.png): the whole vault, 16 x 12 cells.
# Round-edged hewn stones and old timber are modelled in full, lit softly (a warm lantern, a cool window, a dim even light) and BAKED with their
# shade and bounce light into one picture on a very light copy. The game draws that copy unlit: one draw call, the light is free on a phone.
#   blender -b -t 2 --python art-src/blender/build_cellar.py -- <out folder> [picture size] [samples]   (idle priority: a bake on all cores makes the PC stutter; trial = 512 16)
# Game axes: x right, y up, z into the room; in here (x, -z, y). 1 unit = 1 cell.
# Parts in the file (client room/shell/bigVault.ts): floor, north, west, east, south, stair, pillar0, pillar1, beam, worn (what the player mends), niche, pane and wornNiche (behind a wall).
import bpy, bmesh, sys, os, random
from math import pi, sin, cos, sqrt, atan2
from mathutils import Vector, Matrix
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:]
OUT = A[0]; PX = int(A[1]) if len(A) > 1 else 2048; SAMPLES = int(A[2]) if len(A) > 2 else 96
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(7)
W, D, H = 16.0, 12.0, 3.45            # cells, and the height of the stone under the oak plate
STAIR_W, STAIR_L, LAND_Z, LAND_H, STEPS = 2.7, 6.9, 1.6, 2.16, 12
ARCHES = [(x, 1.15) for x in (4.5, 7.5, 10.5, 13.5)]  # middle and half width on the back wall
SPRING, DEEP, RING = 1.5, .5, .3
rise = lambda half: min(1.12, half * .9)
PILLARS = [(5.5, 3.5), (12.5, 3.5)]
WINDOW = (3.6, 2.0, .42, .4)        # on the right wall: z, sill, half width, height to the spring

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)

# ---------- materials (only for the full model; the light one gets the baked picture)
def material(name, kind):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; n = t.nodes; l = t.links; n.clear()
    out = n.new('ShaderNodeOutputMaterial'); b = n.new('ShaderNodeBsdfDiffuse'); l.new(b.outputs[0], out.inputs[0])
    col = n.new('ShaderNodeVertexColor'); col.layer_name = 'tone'
    co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); l.new(co.outputs['Object'], mp.inputs[0])
    big = n.new('ShaderNodeTexNoise'); fine = n.new('ShaderNodeTexNoise')
    for x in (big, fine): l.new(mp.outputs[0], x.inputs['Vector'])
    big.inputs['Detail'].default_value = 5; fine.inputs['Detail'].default_value = 6
    ramp = n.new('ShaderNodeValToRGB'); mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
    bump = n.new('ShaderNodeBump')
    if kind == 'stone':
        big.inputs['Scale'].default_value = 2.6; fine.inputs['Scale'].default_value = 17
        ramp.color_ramp.elements[0].position = .3; ramp.color_ramp.elements[0].color = (.66, .67, .7, 1)
        ramp.color_ramp.elements[1].position = .72; ramp.color_ramp.elements[1].color = (1.12, 1.1, 1.06, 1)
        bump.inputs['Strength'].default_value = .38; bump.inputs['Distance'].default_value = .03
    else:
        ax = {'x': (.7, 9, 9), 'y': (9, .7, 9), 'z': (9, 9, .7)}[kind[-1]]; mp.inputs['Scale'].default_value = ax
        big.inputs['Scale'].default_value = 1.2; big.inputs['Distortion'].default_value = .5; fine.inputs['Scale'].default_value = 3.4
        ramp.color_ramp.elements[0].position = .34; ramp.color_ramp.elements[0].color = (.5, .46, .44, 1)
        ramp.color_ramp.elements[1].position = .66; ramp.color_ramp.elements[1].color = (1.22, 1.16, 1.1, 1)
        bump.inputs['Strength'].default_value = .5; bump.inputs['Distance'].default_value = .025
    l.new(big.outputs[0], ramp.inputs[0]); l.new(col.outputs[0], mix.inputs[6]); l.new(ramp.outputs[0], mix.inputs[7])
    l.new(fine.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal'])
    # A lighter, worn edge: where the rounded normal turns away from the flat one.
    bev = n.new('ShaderNodeBevel'); bev.inputs['Radius'].default_value = .03; bev.samples = 4
    geo = n.new('ShaderNodeNewGeometry'); dot = n.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
    l.new(bev.outputs[0], dot.inputs[0]); l.new(geo.outputs['Normal'], dot.inputs[1])
    edge = n.new('ShaderNodeMapRange'); edge.inputs[1].default_value = 1; edge.inputs[2].default_value = .82; edge.inputs[3].default_value = 0; edge.inputs[4].default_value = .3
    l.new(dot.outputs['Value'], edge.inputs[0])
    lit = n.new('ShaderNodeMix'); lit.data_type = 'RGBA'; lit.inputs[7].default_value = (*(srgb('#bdb9b2') if kind == 'stone' else srgb('#c08a5c')), 1)
    l.new(edge.outputs[0], lit.inputs[0]); l.new(mix.outputs[2], lit.inputs[6])
    last = lit.outputs[2]
    if kind == 'stone':                # moss creeps up from the floor at the left, damp darkens the foot of every wall
        sep = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'], sep.inputs[0])
        damp = n.new('ShaderNodeMapRange'); damp.inputs[1].default_value = .0; damp.inputs[2].default_value = .55; damp.inputs[3].default_value = .8; damp.inputs[4].default_value = 1
        l.new(sep.outputs['Z'], damp.inputs[0]); wet = n.new('ShaderNodeMix'); wet.data_type = 'RGBA'; wet.blend_type = 'MULTIPLY'; wet.inputs['Factor'].default_value = 1
        l.new(last, wet.inputs[6]); l.new(damp.outputs[0], wet.inputs[7]); last = wet.outputs[2]
    l.new(last, b.inputs['Color'])
    return m
MAT = {k: material(k, k) for k in ('stone', 'woodx', 'woody', 'woodz')}
def flat(name, c, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    out = n.new('ShaderNodeOutputMaterial'); b = n.new('ShaderNodeEmission' if emit else 'ShaderNodeBsdfDiffuse'); b.inputs[0].default_value = (*srgb(c), 1)
    if emit: b.inputs[1].default_value = emit
    m.node_tree.links.new(b.outputs[0], out.inputs[0]); return m
MAT.update(iron=flat('iron', '#3b3f49'), glass=flat('glass', '#ffd9a0', 6), sky=flat('sky', '#b9d6f5', 3), puddle=flat('puddle', '#4d5c68'), crack=flat('crack', '#26252b'), mortar=flat('mortar', '#55545a'), brick=flat('brick', '#8f5a49'), moss=flat('moss', '#5c7a34'), dark=flat('dark', '#17161b'))

# ---------- the full model
HIGH = {}
STATE = ['']   # '' = always there, '-' = only when mended, '!' = only while run down
def bucket(mat):
    mat += STATE[0]
    if mat not in HIGH: bm = bmesh.new(); bm.loops.layers.float_color.new('tone'); HIGH[mat] = bm
    return HIGH[mat]
G = lambda x, y, z: Vector((x, -z, y))         # game place -> Blender
def solid(mat, pts, tone, bevel=.02, segs=2):
    """A box from 8 game points (bottom 4 round, top 4 round), its edges rounded."""
    bm = bucket(mat); lay = bm.loops.layers.float_color['tone']
    t = bmesh.new(); tl = t.loops.layers.float_color.new('tone'); vs = [t.verts.new(G(*p)) for p in pts]
    for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): t.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(t, faces=t.faces)
    if bevel: bmesh.ops.bevel(t, geom=list(t.edges), offset=bevel, segments=segs, profile=.6, affect='EDGES', clamp_overlap=True)
    c = (*tone, 1)
    for f in t.faces:
        for lo in f.loops: lo[tl] = c
    me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
def box(mat, x0, x1, y0, y1, z0, z1, tone, bevel=.02, wob=0, segs=2):
    j = lambda: rnd.uniform(-wob, wob)
    solid(mat, [(x + j(), y + j(), z + j()) for y in (y0, y1) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))], tone, bevel, segs)
STONES = ['#85868a', '#7d7e84', '#8d8c8c', '#7a7b81', '#918e8a', '#83827f']
PALE = ['#aba69d', '#a19d97', '#b4aea4']
OAK = ['#7a4a2e', '#70432b', '#845234']
def tone(list_, k=.04): 
    c = srgb(rnd.choice(list_)); s = 1 + rnd.uniform(-k, k) * 2; return tuple(v * s for v in c)
def courses(length, height, put, keep=None, lo=.45, hi=.95, ch=(.3, .42)):
    """Hewn courses over a wall: put(u0, u1, v0, v1); keep(v0, v1) = the free stretches [a, b] of this course."""
    v = 0
    while v < height - .02:
        h = min(rnd.uniform(*ch), height - v); h = height - v if height - v - h < .14 else h
        for a, b in (keep(v, v + h) if keep else [(0, length)]):
            u = a
            while u < b - .02:
                w = min(rnd.uniform(lo, hi), b - u); w = b - u if b - u - w < .2 else w
                put(u, u + w, v, v + h); u += w
        v += h
gap = .011
def opening(v0, v1):
    """Where the back wall stands beside its arches (under the ring there is wall, the ring lies over it)."""
    cuts = []
    for cx, half in ARCHES:
        r = rise(half) ; v = v0 + (v1 - v0) * .5
        if v < SPRING: hw = half
        elif v < SPRING + r: hw = half * sqrt(1 - ((v - SPRING) / r) ** 2)
        else: continue
        cuts.append((cx - hw - .05, cx + hw + .05))
    out, at = [], 0
    for a, b in cuts: out.append((at, a)); at = b
    return out + [(at, W)]
# Back wall, left wall, right wall (with its window), each on a dark mortar bed.
wall_n = lambda u0, u1, v0, v1: box('stone', u0 + gap, u1 - gap, v0 + gap, v1 - gap, -.3, rnd.uniform(-.012, .02), tone(STONES), .026, .006)
courses(W, H, wall_n, opening)
courses(D, H, lambda u0, u1, v0, v1: box('stone', -.3, rnd.uniform(-.012, .02), v0 + gap, v1 - gap, u0 + gap, u1 - gap, tone(STONES), .026, .006))
wz, wy, ww, wh = WINDOW
def eastkeep(v0, v1):
    v = (v0 + v1) / 2
    if not wy - .02 < v < wy + wh + ww: return [(0, D)]
    hw = ww if v < wy + wh else sqrt(max(0, ww ** 2 - (v - wy - wh) ** 2))
    return [(0, wz - hw - .06), (wz + hw + .06, D)]
courses(D, H, lambda u0, u1, v0, v1: box('stone', W - rnd.uniform(-.012, .02), W + .3, v0 + gap, v1 - gap, u0 + gap, u1 - gap, tone(STONES), .026, .006), eastkeep)
box('mortar', -.3, -.02, 0, H, -.3, D, (.1,) * 3, 0)
# (behind the back wall the mortar leaves the arches open: strips between them)
edges = [0] + [e for cx, h in ARCHES for e in (cx - h - .02, cx + h + .02)] + [W]
for a, b in zip(edges[::2], edges[1::2]): box('mortar', a, b, 0, H, -.3, -.02, (.1,) * 3, 0)
for cx, h in ARCHES: box('mortar', cx - h - .02, cx + h + .02, SPRING + rise(h) + .04, H, -.3, -.02, (.1,) * 3, 0)
for a, b, c, d in ((0, wz - ww - .02, 0, H), (wz + ww + .02, D, 0, H), (wz - ww - .02, wz + ww + .02, 0, wy - .02), (wz - ww - .02, wz + ww + .02, wy + wh + ww + .02, H)): box('mortar', W + .02, W + .3, c, d, a, b, (.1,) * 3, 0)
# The niches: a back of rough stones, cheeks, a sill, piers with capitals and the pale ring of wedge stones.
for i, (cx, half) in enumerate(ARCHES):
    r = rise(half)
    def back(u0, u1, v0, v1, cx=cx, half=half, i=i):
        x0 = cx - half + u0
        STATE[0] = '-' if i == 0 and .28 < v0 < .85 and .7 < (u0 + u1) / 2 < 1.6 else ''   # stones that have fallen out: old brick behind them
        k = tone(STONES); box('stone', x0 + gap, x0 + (u1 - u0) - gap, v0 + gap, v1 - gap, -DEEP - .2, -DEEP + rnd.uniform(-.01, .02), tuple(q * .92 for q in k), .024, .006); STATE[0] = ''
    courses(half * 2, SPRING + r + .1, back, None, .34, .62)
    box('mortar', cx - half - .05, cx + half + .05, 0, H, -DEEP - .3, -DEEP - .025, (.1,) * 3, 0)
    if i == 0:
        STATE[0] = '!'
        for k in range(7):
            for q in range(9): box('brick', cx - half + .55 + q * .16 + (k % 2) * .07, cx - half + .70 + q * .16 + (k % 2) * .07, .2 + k * .1, .285 + k * .1, -DEEP - .1, -DEEP - .035, (1,) * 3, .008)
        STATE[0] = ''
    box('stone', cx - half, cx, 0, .1, -DEEP, .06, tone(PALE), .02); box('stone', cx + .012, cx + half, 0, .1, -DEEP, .06, tone(PALE), .02)
    for s in (-1, 1):                                       # the piers' quoins and capital
        y = 0; k = 0; xi = cx + s * half
        while y < SPRING - .19:
            h = min(.3, SPRING - .18 - y); w = .36 if k % 2 else .28
            box('stone', min(xi, xi + s * w), max(xi, xi + s * w), y + gap / 2, y + h - gap / 2, -DEEP, .055, tone(PALE), .024, .004); y += h; k += 1
        box('stone', min(xi - s * .04, xi + s * .36), max(xi - s * .04, xi + s * .36), SPRING - .18, SPRING, -DEEP, .12, tone(PALE), .028)
    N = 11
    pt = lambda t, o: (cx - (half + o) * cos(t), SPRING + (r + o) * sin(t))
    for k in range(N):
        t0, t1 = pi * k / N + .012, pi * (k + 1) / N - .012; e = .025 if k == N // 2 else 0
        q = [pt(t0, 0), pt(t1, 0), pt(t1, RING + e), pt(t0, RING + e)]
        solid('stone', [(x, y, -DEEP) for x, y in q] + [(x, y, .065 + e) for x, y in q], tone(PALE), .024)
# The stair along the left wall: worn treads with a nose, coursed cheeks, the dark arch into the house over its landing, a timber rail.
run = (STAIR_L - LAND_Z) / STEPS; up = LAND_H / STEPS
for k in range(STEPS):
    y1 = (k + 1) * up; z1 = STAIR_L - k * run
    for a, b in ((0, 1.4), (1.41, STAIR_W)):
        t = tone(PALE, .05); box('stone', a, b, max(0, y1 - up), y1, z1 - run - .03, z1 + .03, tuple(q * .92 for q in t), .03, .006)
courses(LAND_Z + .02, LAND_H - .1, lambda u0, u1, v0, v1: box('stone', STAIR_W - .3, STAIR_W + rnd.uniform(-.01, .012), v0 + gap, v1 - gap, u0 + gap, u1 - gap, tone(STONES), .024, .005))
for k in range(STEPS):                                      # the cheek under the treads
    z1 = STAIR_L - k * run; top = k * up
    v = 0
    while v < top - .02:
        h = min(.28, top - v); box('stone', STAIR_W - .3, STAIR_W - .004, v + gap, v + h - gap, z1 - run + gap, z1 - gap, tone(STONES), .02, .004); v += h
for i in range(3): box('stone', i * .9 + .006, i * .9 + .892, LAND_H - .1, LAND_H, 0, LAND_Z + .03, tone(PALE), .025, .004)
box('dark', .7, 2.0, LAND_H, H - .06, -.05, .022, (1,) * 3, 0)
for x in (.5, 2.0): box('stone', x, x + .24, LAND_H, H - .16, -.05, .07, tone(PALE), .02)
box('stone', .46, 2.28, H - .2, H, -.05, .1, tone(PALE), .02)
rail = lambda z: LAND_H * min(1, max(0, (STAIR_L - z) / (STAIR_L - LAND_Z)))
posts = [.16, 1.55, 2.9, 4.25, 5.6, STAIR_L + .05]
def beam(a, b, w, t, grain, tn=None, bevel=.022):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); side = d.cross(Vector((0, 1, 0))); side = side.normalized() if side.length > .01 else Vector((1, 0, 0)); u = side.cross(d).normalized()
    ps = []
    for e in (a, b): ps += [tuple(e + side * (sx * t / 2) + u * (sy * w / 2)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    solid('wood' + grain, ps, tn or tone(OAK), bevel)
X = STAIR_W - .1
box('stone', X - .2, X + .2, 0, .14, STAIR_L - .16, STAIR_L + .26, tone(PALE), .025)
for z in posts:
    y = rail(z); big = z > STAIR_L; w = .26 if big else .16
    box('woodz', X - w / 2, X + w / 2, y + (.14 if big else 0), y + (1.0 if big else .72), z - w / 2, z + w / 2, tone(OAK), .02)
for a, b in zip(posts, posts[1:]): beam((X, rail(a) + .75, a), (X, rail(b) + .75, b), .13, .2, 'y')
box('iron', X - .145, X + .145, .78, .88, STAIR_L - .095, STAIR_L + .195, (1,) * 3, .01)
# The pillar: plinth, drums with a little belly, a capital; the oak head, braces and the great beam from the stair to the right wall.
def pillar():
    global CAP, y
    box('stone', px - .58, px + .58, 0, .36, pz - .58, pz + .58, tone(PALE), .04); box('stone', px - .48, px + .48, .36, .56, pz - .48, pz + .48, tone(PALE), .05)
    def drum(y0, y1, r, tn, n=44):
        bm = bucket('stone'); t = bmesh.new(); tl = t.loops.layers.float_color.new('tone')
        bmesh.ops.create_cone(t, cap_ends=True, segments=n, radius1=r, radius2=r, depth=y1 - y0, matrix=Matrix.Translation(G(px, (y0 + y1) / 2, pz)) @ Matrix.Rotation(rnd.random(), 4, 'Z'))
        ring = [e for e in t.edges if any(len(f.verts) > 4 for f in e.link_faces)]; bmesh.ops.bevel(t, geom=ring, offset=.026, segments=2, affect='EDGES')
        for f in t.faces:
            for lo in f.loops: lo[tl] = (*tn, 1)
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    drum(.56, .66, .44, tone(PALE))
    y = .66
    for h, r in ((.42, .385), (.46, .38), (.44, .375), (.12, .44)): drum(y + .004, y + h, r, tone(PALE)); y += h
    box('stone', px - .45, px + .45, y, y + .15, pz - .45, pz + .45, tone(PALE), .04); CAP = y + .15
    BEAM0, BEAM1 = 2.98, 3.4
    box('woodz', px - .25, px + .25, CAP, BEAM0 + .02, pz - .25, pz + .25, tone(OAK), .025)
    pass
    for s in (-1, 1): beam((px + s * .2, CAP + .1, pz), (px + s * .95, BEAM0 + .05, pz), .2, .22, 'x')
    box('iron', px - .14, px + .14, BEAM0 - .05, BEAM1 + .012, pz - .225, pz + .225, (1,) * 3, .008)
BEAM0, BEAM1 = 2.98, 3.4
for px, pz in PILLARS: pillar()
for n in range(3): box('woodx', 3.3 + n * 4.23, min(W - .02, 3.3 + n * 4.23 + 4.22), BEAM0, BEAM1, pz - .21, pz + .21, tone(OAK), .03, .004)
# The oak plate on the walls, the corner posts, straps; the low front edge.
for n in range(4): box('woodx', n * 4.05 - .1, n * 4.05 + 3.94 if n < 3 else W + .1, H, H + .26, -.3, .16, tone(OAK), .03, .003)
for n in range(4): 
    box('woody', -.3, .16, H, H + .26, n * 3 + .02, min(D, n * 3 + 3.02), tone(OAK), .025, .003); box('woody', W - .16, W + .3, H, H + .26, n * 3 + .02, min(D, n * 3 + 3.02), tone(OAK), .025, .003)
for x in (0, W): 
    s = 1 if x == 0 else -1; box('woodz', min(x - s * .3, x + s * .26), max(x - s * .3, x + s * .26), H - .6, H + .3, -.3, .26, tone(OAK), .03)
    beam((x + s * .1, H - .55, .12), (x + s * .75, H, .12), .15, .15, 'x')
for x in (3.05, 6.0, 9.0, 12.0): box('iron', x - .06, x + .06, H - .03, H + .275, -.3, .175, (1,) * 3, .008)
# Lantern over the cask: iron arm, cage, glass.
LAMPS = (ARCHES[1][0], ARCHES[3][0]); LY = 1.86
for LX in LAMPS:
    box('iron', LX - .02, LX + .02, 2.36, 2.41, -DEEP, .02, (1,) * 3, .006); box('iron', LX - .012, LX + .012, LY + .28, 2.38, -.02, .005, (1,) * 3, 0)
    box('iron', LX - .11, LX + .11, LY + .22, LY + .27, -.12, .1, (1,) * 3, .015); box('iron', LX - .11, LX + .11, LY - .02, LY + .015, -.12, .1, (1,) * 3, .01)
    for a in (-.09, .09):
        for b in (-.1, .08): box('iron', LX + a - .012, LX + a + .012, LY, LY + .24, b - .012, b + .012, (1,) * 3, 0)
    box('glass', LX - .07, LX + .07, LY + .015, LY + .2, -.08, .06, (1,) * 3, .01)
# The window: pale ring, sill, bars, the sky behind them.
def on_e(u, y, d): return (W - d, y, u)
for k in range(7):
    t0, t1 = pi * k / 7 + .02, pi * (k + 1) / 7 - .02; q = [(wz - R * cos(t), wy + wh + R * sin(t)) for R, t in ((ww, t0), (ww, t1), (ww + .16, t1), (ww + .16, t0))]
    solid('stone', [on_e(u, y, -.3) for u, y in q] + [on_e(u, y, .05) for u, y in q], tone(PALE), .016)
for s in (-1, 1):
    for k in range(2): a, b = sorted((wz + s * ww, wz + s * (ww + .16))); box('stone', W - .05, W + .3, wy + k * .15 + .004, wy + k * .15 + .146, a, b, tone(PALE), .016)
box('stone', W - .1, W + .3, wy - .1, wy, wz - ww - .2, wz + ww + .2, tone(PALE), .02)
box('sky', W + .24, W + .26, wy, wy + wh + ww, wz - ww, wz + ww, (1,) * 3, 0)
for k in (-1, 0, 1): box('iron', W + .06, W + .09, wy, wy + wh + ww, wz + k * .17 - .014, wz + k * .17 + .014, (1,) * 3, 0)
for v in (.14, .36): box('iron', W + .055, W + .095, wy + v, wy + v + .03, wz - ww, wz + ww, (1,) * 3, 0)
# The floor: big worn flags in rows, some sunk; cracks, a puddle, fallen stones.
def flags():
    z = 0
    while z < D - .02:
        d = min(rnd.uniform(.55, .78), D - z); d = D - z if D - z - d < .3 else d; x = -rnd.uniform(0, .6)
        while x < W - .02:
            w = rnd.uniform(.75, 1.35); a, b = max(0, x), min(W, x + w); x += w
            if b - a < .05: continue
            s = rnd.uniform(-.012, .004); box('stone', a + .008, b - .008, -.2, s, z + .008, z + d - .008, tuple(q * .8 for q in tone(STONES, .06)), .02, .005)
        z += d
box('mortar', W, W + .3, 0, H, -.3, .0, (.1,) * 3, 0)
courses(W, H, lambda u0, u1, v0, v1: box('stone', u0 + gap, u1 - gap, v0 + gap, v1 - gap, D - rnd.uniform(-.012, .02), D + .3, tone(STONES), .02, .004))
for n in range(4): box('woodx', n * 4.05 - .1, n * 4.05 + 3.94 if n < 3 else W + .1, H, H + .26, D - .16, D + .3, tone(OAK), .025, .003)
flags(); box('mortar', -.3, W + .3, -.25, -.03, -DEEP - .3, D, (.1,) * 3, 0)
STATE[0] = '!'
def crack(pts, w=.02):
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        dx, dz = x1 - x0, z1 - z0; L = sqrt(dx * dx + dz * dz); nx, nz = -dz / L * w, dx / L * w
        solid('crack', [(x0 - nx, -.03, z0 - nz), (x0 + nx, -.03, z0 + nz), (x1 + nx * .6, -.03, z1 + nz * .6), (x1 - nx * .6, -.03, z1 - nz * .6), (x0 - nx, .005, z0 - nz), (x0 + nx, .005, z0 + nz), (x1 + nx * .6, .005, z1 + nz * .6), (x1 - nx * .6, .005, z1 - nz * .6)], (1,) * 3, 0)
crack([(3.5, 4.6), (3.72, 4.8), (3.62, 5.05), (3.9, 5.3)]); crack([(9.3, 7.9), (9.1, 8.15), (9.32, 8.4), (9.2, 8.75)]); crack([(12.4, 6.0), (12.7, 6.1), (12.8, 6.4)])
bm = bucket('puddle'); vs = [bm.verts.new(G(5.6 + cos(a) * (.66 + .07 * sin(a * 3 + 1) + .03 * sin(a * 7)), .007, 9.0 + sin(a) * (.36 + .035 * sin(a * 4) + .015 * sin(a * 9)))) for a in [i / 60 * 2 * pi for i in range(60)]]
f = bm.faces.new(vs); f.normal_update(); f.normal.z < 0 and f.normal_flip()
def rubble(x, y, z, s):
    ps = [(x + sx * s * rnd.uniform(.38, .55), y + sy * s * rnd.uniform(.6, .75), z + sz * s * rnd.uniform(.35, .5)) for sy in (0, 1) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    solid('stone', ps, tone(PALE), .02)
for x, y, z, s in ((3.94, .1, -.16, .3), (4.31, .1, -.24, .34), (4.71, .1, -.12, .27), (4.37, .31, -.2, .25), (4.99, 0, .2, .22), (4.01, 0, .22, .19), (4.55, 0, .28, .25)): rubble(x + .18, y, z, s)
# By the right wall: a cask rack that gave way, and a heap of hewn stones that wait for the mason.
RACK = [((14.35, 0, 8.3), (14.35, 1.15, 8.3), .2, .18), ((15.55, 0, 8.3), (15.55, 1.0, 8.34), .2, .18), ((14.35, 0, 9.0), (14.3, .62, 9.02), .2, .18), ((15.55, 0, 9.0), (15.55, .7, 9.0), .2, .18), ((14.2, .42, 8.3), (15.7, .42, 8.3), .16, .14), ((14.35, .42, 8.2), (14.35, .42, 9.15), .15, .14), ((15.55, .42, 8.2), (15.55, .42, 9.15), .15, .14), ((14.45, .95, 8.32), (15.2, .52, 8.5), .15, .12), ((14.55, .09, 9.5), (15.5, .07, 9.25), .15, .12)]
for a, b, w, th in RACK: beam(a, b, w, th, 'z' if a[0] == b[0] and a[2] == b[2] else 'x')
HEAP = [(14.3, 0, 9.72, .34), (14.68, 0, 9.78, .3), (14.5, .22, 9.74, .3), (15.05, 0, 9.8, .27), (15.72, 0, 9.6, .3)]
for h in HEAP: rubble(*h)
STATE[0] = ''
for i in range(80):                                            # moss on the foot of the left wall and the stair's cheek
    z, y = rnd.uniform(7.1, 11.6), abs(rnd.gauss(0, .2)); s = rnd.uniform(.03, .09); box('moss', -.01, .035, y, y + s, z, z + s * 1.4, (1,) * 3, .012)
for i in range(26):
    z = rnd.uniform(3.2, 5.6); y = abs(rnd.gauss(0, .1)); s = rnd.uniform(.03, .07)
    if y + s < rail(z) - .1: box('moss', STAIR_W - .01, STAIR_W + .03, y, y + s, z, z + s * 1.4, (1,) * 3, .01)
# The drawing's strip along the right wall: a flush pale kerb (a room has one floor height, so no step).
z = 0
while z < D - .02:
    d = min(rnd.uniform(.6, .95), D - z); box('stone', 13.02, 13.24, -.1, .008, z + .008, z + d - .008, tone(PALE), .015, .002); z += d
highs = []
for k, bm in HIGH.items():
    me = bpy.data.meshes.new(k); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(k, me); me.materials.append(MAT[k.rstrip('-!')]); bpy.context.collection.objects.link(o); highs.append(o)
print('FULL', sum(len(p.vertices) - 2 for o in highs for p in o.data.polygons), 'triangles')

# ---------- the light copy (what the game draws)
low = bmesh.new()
PARTS = ['floor', 'north', 'west', 'east', 'south', 'stair', 'pillar0', 'pillar1', 'beam', 'worn']; PART = [0]; LAY = low.faces.layers.int.new('part')
def part(n): PART[0] = PARTS.index(n)
def quad(*ps):
    f = low.faces.new([low.verts.new(G(*p)) for p in ps]); f[LAY] = PART[0]; return f
def lbox(x0, x1, y0, y1, z0, z1, skip=''):
    p = {k: (x1 if 'x' in k else x0, y1 if 'y' in k else y0, z1 if 'z' in k else z0) for k in ('', 'x', 'y', 'z', 'xy', 'xz', 'yz', 'xyz')}
    if 'S' not in skip: quad(p['z'], p['xz'], p['xyz'], p['yz'])
    if 'N' not in skip: quad(p['x'], p[''], p['y'], p['xy'])
    if 'E' not in skip: quad(p['xz'], p['x'], p['xy'], p['xyz'])
    if 'W' not in skip: quad(p[''], p['z'], p['yz'], p['y'])
    if 'T' not in skip: quad(p['yz'], p['xyz'], p['xy'], p['y'])
    if 'B' not in skip: quad(p[''], p['x'], p['xz'], p['z'])
R = .06
quad((0, 0, D), (W, 0, D), (W, 0, 0), (0, 0, 0))
part('west'); quad((0, 0, D), (0, 0, 0), (0, H, 0), (0, H, D)); part('south'); quad((W, 0, D), (0, 0, D), (0, H, D), (W, H, D)); lbox(-.3, W + .3, H, H + .26, D - .16, D + .3, 'B')
part('north')                                          # left
# back wall: strips between the arches, and over each arch the rest of the wall down to the ring
at = 0
for cx, half in ARCHES:
    r = rise(half); lo_x, hi_x = cx - half - .33, cx + half + .33; o = RING
    quad((at, 0, 0), (lo_x, 0, 0), (lo_x, H, 0), (at, H, 0)); at = hi_x
    NA = 12; pt = lambda t, g: (cx - (half + g) * cos(t), SPRING + (r + g) * sin(t))
    outer = [pt(pi * k / NA, o) for k in range(NA + 1)]; inner = [pt(pi * k / NA, 0) for k in range(NA + 1)]
    outer[0] = (lo_x, SPRING); outer[-1] = (hi_x, SPRING)
    for k in range(NA):
        a, b, c, d = outer[k], outer[k + 1], inner[k], inner[k + 1]
        quad((a[0], a[1], 0), (b[0], b[1], 0), (b[0], H, 0), (a[0], H, 0))                  # wall over the ring
        quad((c[0], c[1], R), (d[0], d[1], R), (b[0], b[1], R), (a[0], a[1], R))            # the ring's face
        quad((a[0], a[1], R), (b[0], b[1], R), (b[0], b[1], 0), (a[0], a[1], 0))            # its outer edge
        quad((c[0], c[1], -DEEP), (d[0], d[1], -DEEP), (d[0], d[1], R), (c[0], c[1], R))    # the vault
        quad((c[0], 0, -DEEP), (d[0], 0, -DEEP), (d[0], d[1], -DEEP), (c[0], c[1], -DEEP))  # the back
    for s in (-1, 1):
        xi, xo = cx + s * half, cx + s * (half + .33)
        q = [(xi, 0, R), (xo, 0, R), (xo, SPRING, R), (xi, SPRING, R)]; quad(*(q if s > 0 else q[::-1]))
        q = [(xi, 0, -DEEP), (xi, 0, R), (xi, SPRING, R), (xi, SPRING, -DEEP)]; quad(*(q if s > 0 else q[::-1]))
        q = [(xo, 0, R), (xo, 0, 0), (xo, SPRING, 0), (xo, SPRING, R)]; quad(*(q if s > 0 else q[::-1]))
        lbox(min(xi - s * .04, xo + s * .03), max(xi - s * .04, xo + s * .03), SPRING - .18, SPRING, 0, .12, 'NB')
    lbox(cx - half, cx + half, 0, .1, -DEEP, .06, 'NB')
quad((at, 0, 0), (W, 0, 0), (W, H, 0), (at, H, 0))
part('east')
# right wall with the window's hole
u0, u1, top = wz - ww, wz + ww, wy + wh + ww
NB = 8; arc = [(wz - ww * cos(pi * k / NB), wy + wh + ww * sin(pi * k / NB)) for k in range(NB + 1)]
def Ef(a, b, c, d): quad((W, c, a), (W, c, b), (W, d, b), (W, d, a))   # it faces the room (-x)
Ef(0, u0, 0, H); Ef(u1, D, 0, H); Ef(u0, u1, 0, wy)
for (a, y0), (b, y1) in zip(arc, arc[1:]):
    quad((W, y0, a), (W, y1, b), (W, H, b), (W, H, a)); quad((W, y1, b), (W, y0, a), (W + .24, y0, a), (W + .24, y1, b)); quad((W + .24, wy, a), (W + .24, wy, b), (W + .24, y1, b), (W + .24, y0, a))
quad((W, wy, u0), (W + .24, wy, u0), (W + .24, wy + wh, u0), (W, wy + wh, u0)); quad((W + .24, wy, u1), (W, wy, u1), (W, wy + wh, u1), (W + .24, wy + wh, u1)); quad((W, wy, u1), (W + .24, wy, u1), (W + .24, wy, u0), (W, wy, u0))
lbox(W - .1, W, wy - .1, wy, wz - ww - .2, wz + ww + .2, 'EB')
for k in (-1, 0, 1): lbox(W + .06, W + .09, wy, wy + wh + ww * .95, wz + k * .17 - .014, wz + k * .17 + .014, 'ETB')
lbox(W + .055, W + .06, wy + .14, wy + .17, u0, u1, 'EB'); lbox(W + .055, W + .06, wy + .36, wy + .39, u0, u1, 'EB')
part('stair')
for k in range(STEPS):
    y1 = (k + 1) * up; z1 = STAIR_L - k * run + .03
    quad((0, y1 - up, z1), (STAIR_W, y1 - up, z1), (STAIR_W, y1, z1), (0, y1, z1)); quad((0, y1, z1), (STAIR_W, y1, z1), (STAIR_W, y1, z1 - run), (0, y1, z1 - run))
    quad((STAIR_W, 0, z1), (STAIR_W, 0, z1 - run), (STAIR_W, y1, z1 - run), (STAIR_W, y1, z1))
z1 = LAND_Z + .03; quad((0, LAND_H, z1), (STAIR_W, LAND_H, z1), (STAIR_W, LAND_H, 0), (0, LAND_H, 0)); quad((STAIR_W, 0, z1), (STAIR_W, 0, 0), (STAIR_W, LAND_H, 0), (STAIR_W, LAND_H, z1))
lbox(.5, .74, LAND_H, H, 0, .07, 'NTB'); lbox(2.0, 2.24, LAND_H, H, 0, .07, 'NTB'); lbox(.46, 2.28, H - .2, H, 0, .1, 'NT'); quad((.7, LAND_H, .022), (2.0, LAND_H, .022), (2.0, H - .19, .022), (.7, H - .19, .022))
lbox(X - .2, X + .2, 0, .14, STAIR_L - .16, STAIR_L + .26, 'B')
for z in posts:
    y = rail(z); big = z > STAIR_L; w = .26 if big else .16; lbox(X - w / 2, X + w / 2, y + (.14 if big else 0), y + (1.0 if big else .72), z - w / 2, z + w / 2, 'B' if big else 'TB')
for a, b in zip(posts, posts[1:]):
    ya, yb = rail(a) + .75, rail(b) + .75; h, t = .065, .1
    quad((X + t, ya - h, a), (X + t, yb - h, b), (X + t, yb + h, b), (X + t, ya + h, a)) ; quad((X - t, yb - h, b), (X - t, ya - h, a), (X - t, ya + h, a), (X - t, yb + h, b))
    quad((X - t, yb + h, b), (X + t, yb + h, b), (X + t, ya + h, a), (X - t, ya + h, a)); quad((X - t, ya - h, a), (X + t, ya - h, a), (X + t, yb - h, b), (X - t, yb - h, b))
SLANT = low.faces.layers.int.new('slant'); SLANTS = []
def lbeam(a, b, w, t):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); side = d.cross(Vector((0, 1, 0))).normalized(); u = side.cross(d).normalized()
    c = [[tuple(e + side * (sx * t / 2) + u * (sy * w / 2)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for e in (a, b)]
    for k in range(4): j = (k + 1) % 4; quad(c[0][k], c[0][j], c[1][j], c[1][k])[SLANT] = 1
    SLANTS.append((PART[0], c))
for n, (px, pz) in enumerate(PILLARS):
    part('pillar%d' % n)
    lbox(px - .58, px + .58, 0, .36, pz - .58, pz + .58, 'B'); lbox(px - .48, px + .48, .36, .56, pz - .48, pz + .48, 'B')
    prof = [(.56, .44), (.66, .44), (.66, .385), (CAP - .27, .377), (CAP - .27, .44), (CAP - .15, .44)]; NS = 14
    for (ya, ra), (yb, rb) in zip(prof, prof[1:]):
        for k in range(NS):
            a, b = 2 * pi * k / NS, 2 * pi * (k + 1) / NS; quad((px + cos(b) * ra, ya, pz + sin(b) * ra), (px + cos(a) * ra, ya, pz + sin(a) * ra), (px + cos(a) * rb, yb, pz + sin(a) * rb), (px + cos(b) * rb, yb, pz + sin(b) * rb))
    lbox(px - .45, px + .45, CAP - .15, CAP, pz - .45, pz + .45); lbox(px - .25, px + .25, CAP, BEAM0, pz - .25, pz + .25, 'TB')
    for s in (-1, 1): lbeam((px + s * .2, CAP + .1, pz), (px + s * .95, BEAM0 + .05, pz), .2, .22)
part('beam'); lbox(3.3, W, BEAM0, BEAM1, PILLARS[0][1] - .21, PILLARS[0][1] + .21, 'E')
# plates, corner posts
part('north'); lbox(-.3, W + .3, H, H + .26, -.3, .16, 'B'); part('west'); lbox(-.3, .16, H, H + .26, .16, D, 'NB'); part('east'); lbox(W - .16, W + .3, H, H + .26, .16, D, 'NB')
part('north')
for x in (0, W): 
    s = 1 if x == 0 else -1; lbox(min(x, x + s * .26), max(x, x + s * .26), H - .6, H, 0, .26, 'NT' + ('W' if s > 0 else 'E')); lbeam((x + s * .1, H - .55, .12), (x + s * .75, H, .12), .15, .15)
# lantern
for LX in LAMPS: lbox(LX - .11, LX + .11, LY + .22, LY + .27, -.12, .1); lbox(LX - .11, LX + .11, LY - .02, LY + .015, -.12, .1); lbox(LX - .085, LX + .085, LY + .015, LY + .22, -.095, .075, 'TB'); lbox(LX - .014, LX + .014, LY + .27, 2.4, -.02, .005, 'TB')
part('worn')
cx, half = ARCHES[0]; quad((cx - half + .5, .11, -DEEP + .012), (cx + half - .1, .11, -DEEP + .012), (cx + half - .1, 1.0, -DEEP + .012), (cx - half + .5, 1.0, -DEEP + .012))
for x0, x1, z0, z1 in ((3.35, 4.05, 4.45, 5.45), (8.95, 9.45, 7.75, 8.9), (12.25, 12.95, 5.85, 6.55), (4.8, 6.4, 8.5, 9.5)): quad((x0, .012, z1), (x1, .012, z1), (x1, .012, z0), (x0, .012, z0))
for a, b, w, th in RACK: 
    lbeam(a, b, w, th) if a[0] != b[0] or abs(a[1] - b[1]) < .01 else lbox(a[0] - .1, a[0] + .1, 0, b[1], a[2] - .1, a[2] + .1, 'B')
for x, y, z, s in HEAP: lbox(x - s * .45, x + s * .45, y, y + s * .66, z - s * .42, z + s * .42, 'B')
# fallen stones (their own boxes, a little smaller than the round ones)
for x, y, z, s in ((3.94, .1, -.16, .3), (4.31, .1, -.24, .34), (4.71, .1, -.12, .27), (4.37, .31, -.2, .25), (4.99, 0, .2, .22), (4.01, 0, .22, .19), (4.55, 0, .28, .25)): lbox(x + .18 - s * .45, x + .18 + s * .45, y, y + s * .66, z - s * .42, z + s * .42, 'B')
bmesh.ops.triangulate(low, faces=[f for f in low.faces if len(f.verts) > 4])
me = bpy.data.meshes.new('corner'); low.to_mesh(me); low.free(); lo = bpy.data.objects.new('corner', me); bpy.context.collection.objects.link(lo)
print('GAME', sum(len(p.vertices) - 2 for p in me.polygons), 'triangles')
bpy.context.view_layer.objects.active = lo; lo.select_set(True); me.uv_layers.new(name='uv')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0005)
bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.0025, area_weight=0, margin_method='FRACTION'); bpy.ops.uv.pack_islands(margin=.0025, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT')

# ---------- light: a warm lantern, the cool window, a dim soft sky over the open top
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in pr.devices]; print('ON', [(d.name, d.type) for d in pr.devices if d.use]); sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.72, .8, 1, 1); bg.inputs[1].default_value = .5
def light(kind, at, power, colour, **kw):
    d = bpy.data.lights.new('l', kind); d.energy = power; d.color = colour
    for k, v in kw.items(): setattr(d, k, v)
    o = bpy.data.objects.new('l', d); o.location = G(*at); bpy.context.collection.objects.link(o); return o
for n in LAMPS: light('POINT', (n, LY, .46), 75, (1, .66, .34), shadow_soft_size=.12)
light('POINT', (1.35, H - .35, .5), 14, (1, .7, .42), shadow_soft_size=.15)          # the house's light down the stair
fill = light('AREA', (8, 9, 6), 760, (1, .93, .84), size=11)                         # soft, from above: what makes it readable
sun = light('SPOT', (W + 2.2, wy + .45 + 2.2, wz - .7), 9000, (.62, .8, 1), spot_size=.5, spot_blend=.3, shadow_soft_size=.05)
sun.rotation_euler = (G(W - 2.3, 0, wz + .8) - sun.location).to_track_quat('-Z', 'Y').to_euler()
MAT['sky'].node_tree.nodes  # the pane behind the bars must not stop the beam
for o in highs:
    if o.name.startswith('sky'): o.visible_shadow = False; o.visible_diffuse = False
# A picture of the full model from the drawing's side, to judge light and stone before the bake.
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co; cam.type = 'ORTHO'; cam.ortho_scale = 19.5
def look(yaw, pitch, name):
    aim = G(W / 2, .8, D / 2 - .4); v = Vector((sin(yaw) * cos(pitch), -cos(yaw) * cos(pitch), sin(pitch))); co.location = aim + v * 30; co.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(OUT, name); bpy.ops.render.render(write_still=True)
sc.render.resolution_x, sc.render.resolution_y = 1100, 820; sc.cycles.samples = 64; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
states = None
for o in highs: o.hide_render = o.name.endswith('-')
lo.hide_render = True
if 'dry' in A: sys.exit()
if not os.path.exists(os.path.join(OUT, 'full-drawing.png')): look(-.42, .62, 'full-drawing.png')
if 'look' in A: sys.exit()
# ---------- the bake
lo.hide_render = False
for a in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'): setattr(lo, a, False)
mat = bpy.data.materials.new('corner'); mat.use_nodes = True; me.materials.append(mat); nt = mat.node_tree
def states(run_down):
    for o in highs: o.hide_render = o.name.endswith('-' if run_down else '!')
layer = np.array([0] * len(me.polygons)); me.attributes['part'].data.foreach_get('value', layer)
im = bpy.data.images.new('corner', PX, PX, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in highs]; lo.select_set(True); bpy.context.view_layer.objects.active = lo
sc.cycles.samples = SAMPLES; b = sc.render.bake; b.use_pass_direct = b.use_pass_indirect = b.use_pass_color = b.use_pass_diffuse = b.use_pass_emit = True; b.use_pass_glossy = b.use_pass_transmission = False
def bake(name, run_down):
    # Each pass is kept, so a bake that was stopped goes on where it was.
    keep = os.path.join(OUT, name + '.npz'); uvs = np.empty(len(me.loops) * 2, 'f'); me.uv_layers.active.data.foreach_get('uv', uvs)
    if os.path.exists(keep):
        d = np.load(keep)
        if d['uv'].shape == uvs.shape and np.allclose(d['uv'], uvs, atol=1e-4): return d['a']
    states(run_down)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in highs if not o.hide_render]; lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.bake(type='COMBINED', use_selected_to_active=True, cage_extrusion=.045, max_ray_distance=.2, margin=8, use_clear=True)
    a = np.empty(PX * PX * 4, 'f'); im.pixels.foreach_get(a); a = np.clip(a.reshape(PX, PX, 4)[..., :3], 0, None); np.savez(keep, a=a, uv=uvs); print('BAKED', name, flush=True); return a
clean = bake('clean', False); sc.cycles.samples = SAMPLES // 2; worn = bake('worn', True)
# Floor and wall under the stair and the pillars got no light at all: black when the stair goes see-through. There the same stone from beside it is copied in.
def refill(name, corner, u, v, size, take):
    """The quad of this part with its corner there: its place (a along u, b along v) of every black texel, and take(a, b) = where to copy from."""
    for p in me.polygons:
        at = [(me.vertices[me.loops[k].vertex_index].co, np.array(me.uv_layers.active.data[k].uv) * PX) for k in p.loop_indices]
        if PARTS[layer[p.index]] != name or len(at) != 4: continue
        get = lambda q: next((t for co, t in at if (co - G(*q)).length < 1e-3), None)
        o, x, y = get(corner), get([c + d * size[0] for c, d in zip(corner, u)]), get([c + d * size[1] for c, d in zip(corner, v)])
        if o is None or x is None or y is None: continue
        M = np.stack([(x - o) / size[0], (y - o) / size[1]], 1); ys, xs = np.nonzero(clean.max(2) < .012)
        a, b_ = np.linalg.inv(M) @ (np.stack([xs + .5, ys + .5]) - o[:, None]); ok = (a > 0) & (a < size[0]) & (b_ > 0) & (b_ < size[1]); xs, ys, a, b_ = xs[ok], ys[ok], a[ok], b_[ok]
        fx, fy = np.floor(M @ np.stack(take(a, b_)) + o[:, None]).astype(int).clip(0, PX - 1); clean[ys, xs] = clean[fy, fx]; print('FILLED', name, len(xs)); return
    raise SystemExit('no quad for ' + name)
refill('floor', (0, 0, 0), (1, 0, 0), (0, 0, 1), (W, D), lambda a, b: (np.where(a < 3, a + 6.2, a + 1.4), b))
refill('west', (0, 0, 0), (0, 0, 1), (0, 1, 0), (D, H), lambda a, b: (7.15 + a % 4.7, b))
# where the picture belongs to the run-down part (its triangles, with a rim)
mask = np.zeros((PX, PX), bool); uv = me.uv_layers.active.data
for p in me.polygons:
    if PARTS[layer[p.index]] != 'worn': continue
    q = np.array([uv[i].uv for i in p.loop_indices]) * PX; x0, y0 = np.floor(q.min(0) - 3).astype(int); x1, y1 = np.ceil(q.max(0) + 3).astype(int); mask[max(0, y0):y1, max(0, x0):x1] = True
a = np.where(mask[..., None], worn, clean); np.save(os.path.join(OUT, 'light.npy'), a.astype('f2'))
a = a / (1 + np.maximum(a - .75, 0) * .8)                       # bright spots roll off softly
s = np.clip(np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055), 0, 1)
im2 = bpy.data.images.new('pic', PX, PX); im2.pixels.foreach_set(np.dstack([s, np.ones((PX, PX))]).astype('f').ravel()); im2.filepath_raw = os.path.join(OUT, 'cellar.png'); im2.file_format = 'PNG'; im2.save()
# The stair's back (seen when the camera looks over the lowered left wall): its room side again, turned round, with the same picture.
bm = bmesh.new(); bm.from_mesh(me); L = bm.faces.layers.int['part']; U = bm.loops.layers.uv.active; bm.faces.ensure_lookup_table()
for f in [f for f in bm.faces if f[L] == PARTS.index('stair') and all(abs(v.co.x - STAIR_W) < 1e-4 for v in f.verts)]:
    got = {v: l[U].uv.copy() for v, l in zip(f.verts, f.loops)}; vs = list(f.verts)[::-1]
    g = bm.faces.new([bm.verts.new((.03, v.co.y, v.co.z)) for v in vs]); g[L] = f[L]
    for l, v in zip(g.loops, vs): l[U].uv = got[v]
# The beam's end by the right wall: its other end again, turned round.
for f in [f for f in bm.faces if f[L] == PARTS.index('beam') and all(abs(v.co.x - 3.3) < 1e-4 for v in f.verts)]:
    got = {v: l[U].uv.copy() for v, l in zip(f.verts, f.loops)}; vs = list(f.verts)[::-1]
    g = bm.faces.new([bm.verts.new((W - .002, v.co.y, v.co.z)) for v in vs]); g[L] = f[L]
    for l, v in zip(g.loops, vs): l[U].uv = got[v]
# WOOD WITHOUT A NEW BAKE: these pieces take their picture from a clean stretch of the great beam (x 7.7 to 11.6), the irons from its strap.
bm.normal_update(); BZ = PILLARS[0][1]; side_of = {}
for f in bm.faces:
    if f[L] == PARTS.index('beam') and f.calc_area() > 3:
        n = f.normal; side_of['T' if n.z > .5 else 'B' if n.z < -.5 else 'S' if n.y < -.5 else 'N'] = [(Vector((l.vert.co.x, l.vert.co.z, -l.vert.co.y)), l[U].uv.copy()) for l in f.loops]
def pick(side, x, c):
    """The picture on that side of the great beam: x along it, c = 0 to 1 across it."""
    at = Vector((x, BEAM0 + (BEAM1 - BEAM0) * c, BZ - .21 + .42 * c)); k = 1 if side in 'SN' else 2; q = side_of[side]
    near = lambda X, C: next(uv for co, uv in q if abs(co.x - X) < .01 and abs(co[k] - C) < .01)
    lo_c, hi_c = (BEAM0, BEAM1) if k == 1 else (BZ - .21, BZ + .21); o, a, b = near(3.3, lo_c), near(W, lo_c), near(3.3, hi_c)
    return o + (a - o) * ((x - 3.3) / (W - 3.3)) + (b - o) * ((at[k] - lo_c) / (hi_c - lo_c))
END = [(Vector((l.vert.co.x, l.vert.co.z, -l.vert.co.y)), l[U].uv.copy()) for f in bm.faces if f[L] == PARTS.index('beam') and all(abs(v.co.x - 3.3) < 1e-4 for v in f.verts) for l in f.loops]
def board(name, c, iron=False):
    """A closed beam between two rings of four corners (c[0], c[1], game axes), its faces to the outside."""
    mid = sum((Vector(q) for ring in c for q in ring), Vector()) / 8; long = (Vector(c[1][0]) - Vector(c[0][0])).length; x0, x1 = (5.4, 5.6) if iron else (7.7, min(11.6, 7.7 + long))
    def face(ps, uvs):
        n = (Vector(ps[1]) - Vector(ps[0])).cross(Vector(ps[2]) - Vector(ps[0]))
        if n.dot(sum((Vector(q) for q in ps), Vector()) / 4 - mid) < 0: ps, uvs = ps[::-1], uvs[::-1]
        g = bm.faces.new([bm.verts.new(G(*q)) for q in ps]); g[L] = PARTS.index(name)
        for l, uv in zip(g.loops, uvs): l[U].uv = uv
    for k in range(4):
        j = (k + 1) % 4; ps = [c[0][k], c[0][j], c[1][j], c[1][k]]; n = (sum((Vector(q) for q in ps), Vector()) / 4 - mid); n = n.normalized(); side = 'T' if n.y > .6 else 'B' if n.y < -.6 else 'S' if n.z > -.3 else 'N'
        face(ps, [pick(side, x0, .12), pick(side, x0, .88), pick(side, x1, .88), pick(side, x1, .12)])
    for ring in c: face(list(ring), [pick('T', 5.45, .3), pick('T', 5.45, .7), pick('T', 5.55, .7), pick('T', 5.55, .3)] if iron else [uv for _, uv in END])
def ring(x0, x1, y0, y1, z): return [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
# The slanting pieces (braces, broken boards): again, closed at both ends.
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[bm.faces.layers.int['slant']]], context='FACES')
for n, c in SLANTS: board(PARTS[n], c)
# THE CORNER (owner, 30 Dec): at the stair the great beam turns 90 degrees and lies in the wall, right of the door. Lapped joint, two irons, a brace on the wall.
board('beam', [ring(3.3, 3.72, BEAM0, BEAM1, .002), ring(3.3, 3.72, BEAM0, BEAM1, BZ - .21)])
board('beam', [ring(3.285, 3.735, BEAM0 - .015, BEAM1 + .015, BZ - .56), ring(3.285, 3.735, BEAM0 - .015, BEAM1 + .015, BZ - .32)], True)
board('beam', [[(x, y, z) for x, y, z in ((3.84, BEAM0 - .015, BZ - .225), (3.84, BEAM0 - .015, BZ + .225), (3.84, BEAM1 + .015, BZ + .225), (3.84, BEAM1 + .015, BZ - .225))], [(x, y, z) for x, y, z in ((4.08, BEAM0 - .015, BZ - .225), (4.08, BEAM0 - .015, BZ + .225), (4.08, BEAM1 + .015, BZ + .225), (4.08, BEAM1 + .015, BZ - .225))]], True)
board('beam', [[(3.41, 2.52, .002), (3.61, 2.52, .002), (3.61, 2.74, .002), (3.41, 2.74, .002)], [(3.41, BEAM0, .72), (3.61, BEAM0, .72), (3.61, BEAM0 + .03, .5), (3.41, BEAM0 + .03, .5)]])
# Under the oak head the capital's top is black (no light got there): a stone lid with the picture of its corner, for when the head is see-through.
for n, (cx, cz) in enumerate(PILLARS):
    f = next(f for f in bm.faces if f[L] == PARTS.index('pillar%d' % n) and f.normal.z > .9 and len(f.verts) == 4 and all(abs(v.co.z - CAP) < 1e-3 for v in f.verts))
    at = {(round(l.vert.co.x - cx, 2), round(-l.vert.co.y - cz, 2)): l[U].uv.copy() for l in f.loops}; o = at[-.45, -.45]; a, b = at[.45, -.45] - o, at[-.45, .45] - o
    g = bm.faces.new([bm.verts.new(G(cx + i * .27, CAP + .004, cz + j * .27)) for i, j in ((-1, 1), (1, 1), (1, -1), (-1, -1))]); g[L] = f[L]
    for l, (i, j) in zip(g.loops, ((.04, .19), (.19, .19), (.19, .04), (.04, .04))): l[U].uv = o + a * i + b * j
bm.faces.ensure_lookup_table()
# The game squashes a near wall to look over it. What lies behind it (niches, the window's pane and bars) goes away then: parts of their own. The door's frame goes with its wall.
PARTS += ['niche', 'pane', 'wornNiche']
for f in bm.faces:
    name = PARTS[f[L]]; c = f.calc_center_median(); x, y, z = c.x, c.z, -c.y
    if name == 'north' and z < -.001 and y < H - .01: f[L] = PARTS.index('niche')
    elif name == 'east' and x > W + .001 and y < H - .01: f[L] = PARTS.index('pane')
    elif name == 'worn' and z < .001: f[L] = PARTS.index('wornNiche')
    elif name.startswith('pillar') and y > CAP + .02: f[L] = PARTS.index('beam')   # the oak head goes see-through with its beam
    elif name == 'stair' and x < 2.3 and z < .101 and y > LAND_H + .001: f[L] = PARTS.index('north')
bm.normal_update(); bm.to_mesh(me); bm.free()
for o in highs: o.select_set(False)
me.materials.clear()
bpy.context.view_layer.objects.active = lo
for n, name in enumerate(PARTS):
    q = lo.copy(); q.data = lo.data.copy(); q.name = q.data.name = name; bpy.context.collection.objects.link(q)
    bm = bmesh.new(); bm.from_mesh(q.data); L = bm.faces.layers.int['part']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[L] != n], context='FACES'); bm.to_mesh(q.data); bm.free(); q.select_set(True); print(name, sum(len(p.vertices) - 2 for p in q.data.polygons))
lo.select_set(False)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'cellar.glb'), use_selection=True, export_materials='NONE', export_apply=True, export_normals=True)
print('DONE')
