# Renders the currency gem (value 1 / 5 / 10 / 50 / 100) as a real 3D cut stone: icons 64 px and 12-frame turn strips.
# Run from the repo root: python -I tools/gem-render.py   (needs Pillow). Replaces the baked strips; do not re-run gem-crystal-bake.mjs --live over them.
import math
from PIL import Image, ImageDraw

SS, SIZE = 8, 64
# dark -> light, per value
RAMPS = {
    '1':   ['#0b3f77', '#0a6fb0', '#0c99db', '#2ce8f5', '#a9fbff'],
    '5':   ['#13503a', '#1f7a45', '#3e9a4b', '#63c74d', '#c3f27a'],
    '10':  ['#3a2a63', '#5a3790', '#8a4bb0', '#c27bd8', '#f0c8f5'],
    '50':  ['#8a3b1c', '#be5a1f', '#f77622', '#feae34', '#fee761'],
    '100': ['#66192b', '#9e2835', '#e43b44', '#f6757a', '#ffc4c0'],
}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
mix = lambda a, b, t: tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
ring = lambda r, z, deg: (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), z)

def faces():
    T = [ring(0.56, 0.56, 22.5 + 45 * i) for i in range(8)]
    G = [ring(1.0, 0.04, 22.5 * k) for k in range(16)]
    tip = (0, 0, -1.22)
    out = [list(T)]
    for i in range(8):
        out.append([T[i - 1], G[2 * i], T[i]])
        out.append([T[i], G[2 * i], G[2 * i + 1]])
        out.append([T[i], G[2 * i + 1], G[(2 * i + 2) % 16]])
    out += [[G[k], tip, G[(k + 1) % 16]] for k in range(16)]
    return out

def sub(a, b): return tuple(a[i] - b[i] for i in range(3))
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def dot(a, b): return sum(a[i] * b[i] for i in range(3))
def norm(a):
    n = math.sqrt(dot(a, a)) or 1
    return tuple(v / n for v in a)

LIGHT = norm((-0.55, -0.62, 0.56))
HALF = norm((LIGHT[0], LIGHT[1] - 1, LIGHT[2]))

def render(ramp, yaw, tilt=math.radians(22)):
    cols = [rgb(c) for c in ramp]
    def turn(p):
        x, y, z = p
        c, s = math.cos(yaw), math.sin(yaw)
        x, y = x * c - y * s, x * s + y * c
        return (x, y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt))
    W = SIZE * SS
    scale, cx, cy = W * 0.462, W / 2, W * 0.395
    px = lambda p: (cx + p[0] * scale, cy - p[2] * scale)
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    centre = turn((0, 0, -0.1))
    seen = []
    for i, f in enumerate(faces()):
        v = [turn(p) for p in f]
        n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0])))
        mid = tuple(sum(p[k] for p in v) / len(v) for k in range(3))
        if dot(n, sub(mid, centre)) < 0: n = tuple(-x for x in n)
        if n[1] >= -0.02: continue
        seen.append((mid[1], i, v, n))
    for _, i, v, n in sorted(seen, reverse=True):
        lit = 0.36 + 0.74 * dot(n, LIGHT) + (0.17 if i % 2 else -0.11)
        if i == 0: lit = 0.66
        t = min(max(lit, 0), 0.999) * (len(cols) - 1)
        col = mix(cols[int(t)], cols[int(t) + 1], t - int(t))
        col = mix(col, (255, 255, 255), min(1, max(0, dot(n, HALF)) ** 14) * 0.85)
        d.polygon([px(p) for p in v], fill=col + (255,))
        d.line([px(p) for p in v + v[:1]], fill=mix(col, (255, 255, 255), 0.3) + (255,), width=SS // 2)
    # a thin edge of its own dark colour so it reads on light and dark, not a cartoon outline
    a = im.getchannel('A')
    from PIL import ImageFilter
    grown = a.filter(ImageFilter.MaxFilter(SS + 3))
    edge = Image.new('RGBA', (W, W), mix(cols[0], (0, 0, 0), 0.35) + (0,))
    edge.putalpha(grown)
    edge.alpha_composite(im)
    return edge.resize((SIZE, SIZE), Image.LANCZOS)

root = 'client/src/assets/ui/'
for v, ramp in RAMPS.items():
    render(ramp, math.radians(10)).save(f'{root}icons/gem-crystal-{v}.png')
    strip = Image.new('RGBA', (SIZE * 12, SIZE), (0, 0, 0, 0))
    for k in range(12):
        strip.paste(render(ramp, math.radians(10 + 45 * k / 12)), (k * SIZE, 0))
    strip.save(f'{root}gems/gem-spin-{v}.png')

sheet = Image.new('RGBA', (900, 420), (40, 36, 58, 255))
for y, v in enumerate(RAMPS):
    ic = Image.open(f'{root}icons/gem-crystal-{v}.png')
    sheet.alpha_composite(ic.resize((28, 28), Image.LANCZOS), (8, 24 + y * 80))
    st = Image.open(f'{root}gems/gem-spin-{v}.png')
    for k in range(0, 12, 2):
        sheet.alpha_composite(st.crop((k * 64, 0, k * 64 + 64, 64)).resize((80, 80), Image.LANCZOS), (60 + k // 2 * 90, y * 80))
    sheet.alpha_composite(ic.resize((192, 192), Image.LANCZOS) if v == '1' else Image.new('RGBA', (1, 1)), (660, 20) if v == '1' else (0, 0))
import os, tempfile
out = os.path.join(tempfile.gettempdir(), 'gem-3d-sheet.png')
sheet.save(out)
print(out)
