# THE BACK OF A FISH (30 Dec, owner: "a flat stretched photo" on the wall and in the stalls). The drawing of a fish is laid on it from the side, so on
# every face that looks up (the back, the thick rim of a fin) one row of the picture was pulled out into long
# stripes: seen as soon as you look down on a fish. Here the picture is folded over the edge: from the flank on, such a face goes on with the drawing
# mirrored, a little way in, so scales and stripes run over the back. The shape and the flanks stay exactly as they were.
# Once per new model: python art-src/fish-30dec/backs.py <out dir> <fish.glb>...   (a file that is done is marked and left alone)
import sys, os, json, struct, heapq
from collections import defaultdict
import numpy as np

STEEP = 0.55    # a face with less of its normal than this to the side is pulled out nearly twice or more
FAR = 0.065     # no further into the drawing than this (a fish is 1 long): the eye and the fins lie deeper
HEAD = 0.2, 0.3 # from here on to the nose (the middle is 0) hardly any: the eye sits high
LESS = {'old_king_barbel': 0.015, 'cask_carp': 0, 'lodestone_gar': 0.02, 'drizzle_darter': 0.03, 'silver_dace': 0.035}   # a gold rim stays a gold rim; staves and hoops were drawn round already
SMALL = 0.0025  # a patch smaller than this is an eye, a rivet, a tooth: left alone


def glb(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
    return b, json.loads(b[20:20 + n]), 28 + n


def reader(b, j, at):
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
        t = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        assert v.get('byteStride', np.dtype(t).itemsize * k) == np.dtype(t).itemsize * k
        return np.frombuffer(b, t, a['count'] * k, at + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k), 0
    return acc


def fold(P, I, far=FAR):
    """For every corner of every face: how far (x, y) its place in the drawing moves."""
    _, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True); weld = weld.reshape(-1)
    Q = np.zeros((weld.max() + 1, 3)); Q[weld] = P; T = weld[I]
    n = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]); area = np.linalg.norm(n, axis=1); n /= np.maximum(area, 1e-12)[:, None]
    over = (np.abs(n[:, 2]) < STEEP) & (n[:, 1] > 0.5)
    at = defaultdict(list)
    for f, t in enumerate(T):
        for v in t: at[v].append(f)
    out = np.zeros((len(T), 3, 2)); seen = np.zeros(len(T), bool); edges = defaultdict(list)
    for f, t in enumerate(T):
        if over[f]:
            for a, b in ((0, 1), (1, 2), (2, 0)): edges[(min(t[a], t[b]), max(t[a], t[b]))].append(f)
    for f0 in np.where(over)[0]:
        if seen[f0]: continue
        part, todo = [], [f0]; seen[f0] = True
        while todo:
            f = todo.pop(); part.append(f); t = T[f]
            for a, b in ((0, 1), (1, 2), (2, 0)):
                for g in edges[(min(t[a], t[b]), max(t[a], t[b]))]:
                    if not seen[g]: seen[g] = True; todo.append(g)
        if area[part].sum() / 2 < SMALL: continue
        inside = set(part); push = defaultdict(lambda: np.zeros(3)); near = defaultdict(set)
        for f in part:
            for v in T[f]: push[v] += n[f] * area[f]; near[v] |= set(T[f]) - {v}
        dist = {}
        for v in push:            # where the skin comes up from a flank the drawing is right; at the foot of a fin it is not
            d = push[v] / max(np.linalg.norm(push[v]), 1e-9); push[v] = d
            if any(g not in inside and not over[g] and np.dot(Q[T[g]].mean(0) - Q[v], d) < 0 and abs(n[g] @ d) < 0.8 for g in at[v]): dist[v] = 0.0
        heap = [(0.0, v) for v in dist]
        while heap:
            d, v = heapq.heappop(heap)
            if d > dist[v]: continue
            for w in near[v]:
                e = d + np.linalg.norm(Q[w] - Q[v])
                if e < dist.get(w, 9): dist[w] = e; heapq.heappush(heap, (e, w))
        most = max(dist.values(), default=0); k = min(1, far / most) if most else 0      # evenly over the whole width, so nothing stays a stripe
        for f in part:
            for i, v in enumerate(T[f]):
                out[f, i, 1] = -k * dist.get(v, 0.0) * np.interp(Q[v][0], HEAD, (1, 0.25))
    return out


def write(path, b, j, at, P, N, UV, I):
    """The same file with these corners (the picture and the material as they were)."""
    pr = j['meshes'][0]['primitives'][0]; views = j['bufferViews']; image = j['images'][0]['bufferView']; v = views[image]
    blobs = [P.astype('<f4').tobytes(), N.astype('<f4').tobytes(), UV.astype('<f4').tobytes(), I.astype('<u2').reshape(-1).tobytes(), b[at + v.get('byteOffset', 0):at + v.get('byteOffset', 0) + v['byteLength']]]
    data = b''; j['bufferViews'] = []
    for i, x in enumerate(blobs):
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(data), 'byteLength': len(x), **({'target': 34963 if i == 3 else 34962} if i < 4 else {})}); data += x + b'\0' * (-len(x) % 4)
    j['images'][0]['bufferView'] = 4
    j['accessors'] = [{'bufferView': 0, 'componentType': 5126, 'count': len(P), 'type': 'VEC3', 'min': P.min(0).tolist(), 'max': P.max(0).tolist()}, {'bufferView': 1, 'componentType': 5126, 'count': len(P), 'type': 'VEC3'},
                      {'bufferView': 2, 'componentType': 5126, 'count': len(P), 'type': 'VEC2'}, {'bufferView': 3, 'componentType': 5123, 'count': I.size, 'type': 'SCALAR'}]
    pr['attributes'] = {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}; pr['indices'] = 3; j['buffers'] = [{'byteLength': len(data)}]; j['asset']['extras'] = {'back': 'folded'}
    head = json.dumps(j, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(data)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(data), b'BIN\0') + data)


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for path in sys.argv[2:]:
        name = os.path.basename(path); b, j, at = glb(path); out = os.path.join(sys.argv[1], name)
        if j['asset'].get('extras', {}).get('back'): print(name, 'was done already'); continue
        acc = reader(b, j, at); a = j['meshes'][0]['primitives'][0]; ids = a['attributes']
        P, N, UV = (acc(ids[k])[0].astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); I = acc(a['indices'])[0].reshape(-1, 3).astype(int)
        A = np.c_[P[:, :2], np.ones(len(P))]; M = np.linalg.lstsq(A, UV, rcond=None)[0]; err = np.abs(A @ M - UV).max()
        if err > 0.02: print(name, 'is not drawn from the side: left alone'); continue
        uv = UV[I] + fold(P, I, LESS.get(name[:-4], FAR)) @ M[:2]; box = UV.min(0), UV.max(0); uv = np.clip(uv, *box)
        rows = np.c_[P[I].reshape(-1, 3), N[I].reshape(-1, 3), np.round(uv.reshape(-1, 2), 6)]; rows, back = np.unique(np.round(rows, 6), axis=0, return_inverse=True)
        write(out, b, j, at, rows[:, :3], rows[:, 3:6], rows[:, 6:], back.reshape(-1))
        print(name, len(P), '->', len(rows), 'points', os.path.getsize(out) // 1024, 'KB')
