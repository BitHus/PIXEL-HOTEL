# CASTLE SURFACES (29 Dec): five tiling surfaces for the castle and the town walls, drawn here from height fields (own work, no photos, no generator).
# Run: blender --background --python art-src/blender/castle_stone.py -- <repo root>
# Out: client/src/assets/town/castle_surfaces.webp, N wide and 5 N high. R, G = the slope (128 = flat), B = the shade (127.5 = the plain vertex colour).
# Row 0 of a layer is the BOTTOM of the surface (v = 0), so the picture stands on its head. One tile = 3 x 3 world units (client castleKit3d.ts).
import sys, os
import numpy as np
import bpy

N = 384
rng = np.random.default_rng(71)
Y, X = np.mgrid[0:N, 0:N].astype(float)


def noise(cells, seed):
    """Soft value noise that tiles."""
    g = np.random.default_rng(seed).random((cells, cells))
    fx, fy = X / N * cells, Y / N * cells
    x0, y0 = fx.astype(int), fy.astype(int)
    tx, ty = fx - x0, fy - y0
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a, b = g[y0 % cells, x0 % cells], g[y0 % cells, (x0 + 1) % cells]
    c, d = g[(y0 + 1) % cells, x0 % cells], g[(y0 + 1) % cells, (x0 + 1) % cells]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def rough(seed):
    return noise(8, seed) * 0.5 + noise(20, seed + 1) * 0.3 + noise(56, seed + 2) * 0.2 - 0.5


def blur(a, r):
    for _ in range(3):
        for ax in (0, 1):
            a = sum(np.roll(a, k, ax) for k in range(-r, r + 1)) / (2 * r + 1)
    return a


def pack(h, tone, strength, ao=0.05, span=6):
    """Height (texels) + tone -> slope + shade. The hollows get darker, a little light from above is painted in."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 * strength
    inv = 1 / np.sqrt(gx * gx + gy * gy + 1)
    nx, ny = -gx * inv, -gy * inv
    shade = tone * np.clip(1 + (h - blur(h, span)) * ao, 0.45, 1.25) * (1 + ny * 0.2)
    return np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, np.clip(shade / 2, 0, 1)], -1)


def stones(rows, wmin, wmax, seed, gap, corner, puff, high):
    """Courses of rounded stones: `rows` = course heights (sum N)."""
    r = np.random.default_rng(seed)
    h, tone = np.zeros((N, N)), np.full((N, N), 0.62)
    wx, wy = (noise(24, seed + 5) - 0.5) * 6, (noise(24, seed + 6) - 0.5) * 5
    y0 = 0
    for hh in rows:
        n = int(round(N / ((wmin + wmax) / 2)))
        w = r.uniform(wmin, wmax, n)
        edges = np.concatenate([[0], np.cumsum(w / w.sum() * N)]) + r.uniform(0, N)
        for k in range(n):
            cx, hw = (edges[k] + edges[k + 1]) / 2, (edges[k + 1] - edges[k]) / 2 - gap
            cy, hv = y0 + hh / 2, hh / 2 - gap
            dx = np.abs((X + wx - cx + N / 2) % N - N / 2) - (hw - corner)
            dy = np.abs((Y + wy - cy + N / 2) % N - N / 2) - (hv - corner)
            d = corner - np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) - np.minimum(np.maximum(dx, dy), 0)
            t = np.clip(d / puff, 0, 1)
            top = high * np.sqrt(1 - (1 - t) ** 2) * r.uniform(0.82, 1.12)
            tilt = r.uniform(-0.03, 0.03) * ((X - cx + N / 2) % N - N / 2) + r.uniform(-0.03, 0.03) * ((Y - cy + N / 2) % N - N / 2)
            inside = d > 0
            h = np.where(inside, top + tilt * t, h)
            tone = np.where(inside, r.choice([0.87, 0.95, 1.0, 1.03, 1.1]) * (0.8 + 0.2 * t), tone)
        y0 += hh
    return h, tone


def ashlar():
    h, tone = stones([64, 52, 58, 48, 58, 50, 54], 62, 104, 11, 2.2, 11, 13, 7.5)
    n = rough(31)
    return pack(h + n * 3.2, tone * (1 + n * 0.16), 0.62)


def fieldstone():
    """A dry wall of round field stones, no courses to speak of."""
    pts, tones = [], []
    r = np.random.default_rng(5)
    rows = 8
    for j in range(rows):
        n = int(r.integers(6, 9))
        o = r.uniform(0, 1)
        for k in range(n):
            pts.append(((k + o + r.uniform(-0.2, 0.2)) / n * N, (j + 0.5 + r.uniform(-0.17, 0.17)) / rows * N))
            tones.append(r.choice([0.8, 0.9, 1.0, 1.06, 1.14]))
    wx, wy = (noise(18, 77) - 0.5) * 9, (noise(18, 78) - 0.5) * 9
    d = np.stack([np.hypot(((X + wx - a + N / 2) % N - N / 2) * 0.8, ((Y + wy - b + N / 2) % N - N / 2) * 1.1) for a, b in pts])
    near = np.sort(d, 0)[:2]
    t = np.clip((near[1] - near[0] - 2.5) / 15, 0, 1)
    n = rough(41)
    return pack(10 * np.sqrt(1 - (1 - t) ** 2) + n * 4, np.where(t > 0, np.array(tones)[d.argmin(0)] * (0.78 + 0.22 * t), 0.55) * (1 + n * 0.2), 0.6)


def slates():
    """Eight rows of twelve slates; every slate thickens to its ragged lower edge and lies over the row under it."""
    h, tone = np.zeros((N, N)), np.ones((N, N))
    r = np.random.default_rng(23)
    row_h, w = N / 8, N / 12
    for j in range(8):
        for k in range(12):
            cx = (k + (j % 2) * 0.5 + 0.5) * w
            u = ((X - cx + N / 2) % N - N / 2) / (w / 2)
            v = (Y - j * row_h + N / 2) % N - N / 2
            low = r.uniform(-3, 3) + 2.5 * np.abs(u) ** 3
            inside = (np.abs(u) < 1) & (v >= low) & (v < row_h + 4)
            side = np.clip((1 - np.abs(u)) * 7, 0, 1)
            lip = np.clip((v - low) / 5, 0, 1)
            body = (9 - 7.5 * (v - low) / row_h) * np.sqrt(np.clip(lip, 0, 1)) * (0.45 + 0.55 * side) + r.uniform(-0.7, 0.7) + u * r.uniform(-0.8, 0.8)
            draw = inside & (v < row_h + low * 0)
            h = np.where(draw, body, h)
            tone = np.where(draw, r.choice([0.78, 0.9, 1.0, 1.08, 1.2]) * (0.72 + 0.28 * side), tone)
    # The shadow the lip above throws on the top of each slate.
    for j in range(8):
        v = ((j + 1) * row_h - Y) % N
        tone = np.where(v < 7, tone * (0.5 + 0.5 * v / 7), tone)
    n = rough(61)
    return pack(h + n * 1.6, tone * (1 + n * 0.22), 0.5, 0.035)


def dressed():
    """One worked stone: no joints, soft dents, a few chips."""
    n = rough(81)
    chips = np.clip(noise(17, 90) - 0.76, 0, 1) * 14
    return pack(n * 9 - chips, 1 + n * 0.22, 0.42)


def planks():
    """Eight upright boards with grain, a joint here and there, two nails a joint."""
    h, tone = np.zeros((N, N)), np.ones((N, N))
    r = np.random.default_rng(9)
    b = N / 8
    fine = np.random.default_rng(4).random((24, N))
    grain = np.repeat(fine, N // 24, 0)
    grain = blur(grain, 1)
    for k in range(8):
        u = X - k * b
        inside = (u >= 0) & (u < b)
        e = np.minimum(u, b - u)
        cut = r.uniform(0, N)
        v = np.abs((Y - cut + N / 2) % N - N / 2)
        t = np.clip(e / 5, 0, 1) * np.clip(v / 4, 0, 1)
        nail = (np.hypot(np.minimum(np.abs(u - 12), np.abs(u - b + 12)), v - 12) < 3)
        h = np.where(inside, 5 * np.sqrt(1 - (1 - t) ** 2) - nail * 2 + r.uniform(-0.4, 0.4), h)
        tone = np.where(inside, r.choice([0.86, 0.95, 1.02, 1.1]) * (0.6 + 0.4 * t) * np.where(nail, 0.45, 1), tone)
    return pack(h + (grain - 0.5) * 5, tone * (1 + (grain - 0.5) * 0.5), 0.5)


sheet = np.concatenate([ashlar(), slates(), dressed(), fieldstone(), planks()], 0)
root = sys.argv[sys.argv.index('--') + 1]
out = os.path.join(root, 'client/src/assets/town/castle_surfaces.webp')
os.makedirs(os.path.dirname(out), exist_ok=True)
img = bpy.data.images.new('s', N, N * 5, alpha=False)
img.colorspace_settings.name = 'Non-Color'
rgba = np.ones((N * 5, N, 4), np.float32)
rgba[..., :3] = sheet[::-1]  # Blender counts rows from the bottom; row 0 of the file must be v = 0
img.pixels.foreach_set(rgba.ravel())
sc = bpy.context.scene
sc.render.image_settings.file_format = 'WEBP'
sc.render.image_settings.color_mode = 'RGB'
sc.render.image_settings.quality = 92
sc.view_settings.view_transform = 'Raw'
img.save_render(out, scene=sc)
sc.render.image_settings.file_format = 'PNG'
img.save_render(os.path.join(root, 'tools/out/castle_surfaces.png'), scene=sc)
print('written', out, os.path.getsize(out))
