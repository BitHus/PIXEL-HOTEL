# COLOUR FOR THE RACK SETS (28 Dec 2026, owner: not everything brown and grey). Run once, right after build_rack_sets.py:
#   python art-src/blender/tint_rack_sets.py <folder with the fresh set-*.glb> <folder to write to>      (numpy + Pillow, no Blender)
# Every texel knows its place on the model, so a colour lands on one part (a grip, a board, a band); its light and dark strokes stay. Deep red,
# green, blue and brass, never bright. Shapes, uvs and file layout are untouched.
import io, json, struct, sys
import numpy as np
from PIL import Image

RED, GREEN, BLUE, BRASS, OXBLOOD, RUST, MOSS = (138, 42, 50), (74, 94, 66), (60, 82, 114), (160, 122, 64), (112, 44, 42), (138, 84, 56), (96, 112, 70)
brown = lambda r, g, b: np.clip(((r - b) - 14) / 14, 0, 1)      # wood, leather
grey = lambda r, g, b: np.clip((22 - np.abs(r - b)) / 10, 0, 1)  # iron, stone
redd = lambda r, g, b: np.clip(((r - g) - 30) / 15, 0, 1)        # the red binding and paint
always = lambda r, g, b: np.ones_like(r)
# piece: [(what it is made of, where (x, y, z of the model), colour, how strong)]
TINT = {
    'armoury_shield': [(brown, lambda x, y, z: x * 0 == 0, RED, .85)],
    'armoury_sword': [(always, lambda x, y, z: (y >= .34) & (y <= .53), GREEN, .9), (always, lambda x, y, z: (y > .53) & (y < .66), BRASS, .85), (always, lambda x, y, z: y < .34, BRASS, .85)],
    'armoury_mace': [(brown, lambda x, y, z: (y > .33) & (y < .62), BLUE, .85), (grey, lambda x, y, z: y < .35, BRASS, .8)],
    'armoury_helm': [(always, lambda x, y, z: (z > 0) & (np.abs(x) < .021), BRASS, .85), (always, lambda x, y, z: (y > .225) & (y < .262), BRASS, .85)],
    'armoury_horn': [(grey, lambda x, y, z: y > .1, BRASS, .9)],
    'armoury_crossbow': [(brown, lambda x, y, z: np.abs(x) < .12, RUST, .7)],
    'armoury_gargoyle': [(always, lambda x, y, z: (y < .36) & (np.sin(x * 31 + y * 23) + np.sin(z * 27 - y * 41 + x * 13) > .35), MOSS, .5)],
    'lodge_mug': [(grey, lambda x, y, z: np.abs(x) < .2, BRASS, .8)],
    'lodge_pack': [(always, lambda x, y, z: y > .52, RED, .9), (brown, lambda x, y, z: y <= .52, GREEN, .85)],
    'lodge_quiver': [(brown, lambda x, y, z: y < .55, OXBLOOD, .9), (grey, lambda x, y, z: y < .56, BRASS, .7)],
    'lodge_boar': [(lambda r, g, b: np.clip(((r - b) - 34) / 14, 0, 1), lambda x, y, z: z < .08, GREEN, .85)],
    'lodge_pike': [(lambda r, g, b: brown(r, g, b) * np.clip((135 - (r + g) / 2) / 15, 0, 1), lambda x, y, z: z < .03, BLUE, .85)],
    'lodge_trap': [(always, lambda x, y, z: np.sin(x * 19 + y * 13) + np.sin(z * 33 + x * 27) > .2, RUST, .45)],
}


def places(size, P, U, T):
    """The place on the model of every texel this piece uses, two texels over its seams."""
    pos, has = np.zeros((size, size, 3)), np.zeros((size, size), bool)
    for t in T:
        a, b, c = U[t] * size - .5
        den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(den) < 1e-9:
            continue
        lo, hi = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 2, np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 3
        gx, gy = np.meshgrid(np.arange(max(lo[0], 0), min(hi[0], size)), np.arange(max(lo[1], 0), min(hi[1], size)))
        v = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / den
        w = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / den
        inside = (v >= -1e-6) & (w >= -1e-6) & (v + w <= 1 + 1e-6)
        v2, w2 = np.clip(v, 0, 1), np.clip(w, 0, 1)
        s = np.maximum(v2 + w2, 1)
        v2, w2 = v2 / s, w2 / s
        dx = a[0] + v2 * (b[0] - a[0]) + w2 * (c[0] - a[0]) - gx
        dy = a[1] + v2 * (b[1] - a[1]) + w2 * (c[1] - a[1]) - gy
        near = (dx * dx + dy * dy < 5) & ~has[gy, gx]
        m = inside | near
        p = P[t[0]] * (1 - v2 - w2)[..., None] + P[t[1]] * v2[..., None] + P[t[2]] * w2[..., None]
        pos[gy[m], gx[m]] = p[m]
        has[gy[inside], gx[inside]] = True
        over[gy[m], gx[m]] = True
    return pos


for name in ('lodge', 'armoury'):
    d = open(f'{sys.argv[1]}/set-{name}.glb', 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    j, b = json.loads(d[20:20 + n]), d[28 + n:]
    view = lambda i: (j['bufferViews'][i].get('byteOffset', 0), j['bufferViews'][i]['byteLength'])

    def acc(i):
        a = j['accessors'][i]
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(b, {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']], a['count'] * k, view(a['bufferView'])[0] + a.get('byteOffset', 0)).reshape(-1, k)
    img = j['images'][0]['bufferView']
    at, long = view(img)
    im = np.asarray(Image.open(io.BytesIO(b[at:at + long])).convert('RGB')).astype(float)
    for node in j['nodes']:
        if node['name'] not in TINT or 'mesh' not in node:
            continue
        p = j['meshes'][node['mesh']]['primitives'][0]
        over = np.zeros(im.shape[:2], bool)
        pos = places(im.shape[0], acc(p['attributes']['POSITION']), acc(p['attributes']['TEXCOORD_0']), acc(p['indices']).reshape(-1, 3).astype(int))
        src = im.copy()
        lum = src @ (.3, .59, .11)
        for of, where, colour, strong in TINT[node['name']]:
            m = of(*np.moveaxis(src, 2, 0)) * where(*np.moveaxis(pos, 2, 0)) * over
            if m.sum() < 50:
                print('nothing found', node['name'], colour)
                continue
            mid = (lum * m).sum() / m.sum()
            new = np.clip(np.array(colour) * (lum / mid)[..., None] ** .9, 0, 255)
            m = (m * strong)[..., None]
            im = im * (1 - m) + new * m
    out = io.BytesIO()
    Image.fromarray(im.round().astype('uint8')).save(out, 'WEBP', quality=74, method=6)
    pic = out.getvalue()
    j['bufferViews'][img]['byteLength'] = len(pic)
    pic += b'\0' * (-len(pic) % 4)
    grow = at + len(pic) - (at + long + (-long % 4))
    for v in j['bufferViews']:
        if v.get('byteOffset', 0) > at:
            v['byteOffset'] += grow
    b = b[:at] + pic + b[at + long + (-long % 4):]
    j['buffers'][0]['byteLength'] = len(b)
    head = json.dumps(j, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    open(f'{sys.argv[2]}/set-{name}.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(b)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(b), 0x004E4942) + b)
    print(name, len(d), '->', 28 + len(head) + len(b))
