// THE STONE WATCHER, second step after build_stone_watcher.py: node pack_stone_watcher.mjs <raw.glb> <out.glb>
// Same shape and picture, less file: four skinned parts (body with its texture; rags, basket and cloak in plain point colours), normals
// in bytes, clips with only the frames that a straight line between their neighbours would miss, places and turns in shorts. All plain glTF (KHR_mesh_quantization).
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [inFile, outFile] = process.argv.slice(2);
const raw = readFileSync(inFile);
const jsonLen = raw.readUInt32LE(12);
const g = JSON.parse(raw.subarray(20, 20 + jsonLen));
const bin = raw.subarray(28 + jsonLen);
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READ = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
function read(i) {
  const a = g.accessors[i];
  const v = g.bufferViews[a.bufferView];
  const [w, fn] = READ[a.componentType];
  const n = SIZE[a.type];
  const from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return Array.from({ length: a.count * n }, (_, k) => bin[fn](from + (v.byteStride ? Math.floor(k / n) * v.byteStride + (k % n) * w : k * w)));
}

// ---- the new file
const chunks = [];
let length = 0;
const out = { asset: { version: '2.0', generator: 'pack_stone_watcher.mjs' }, extensionsUsed: ['EXT_texture_webp', 'KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], skins: [], animations: [], accessors: [], bufferViews: [], images: [], samplers: [{}], textures: [] };
function view(buf, extra = {}) {
  while (length % 4) { chunks.push(Buffer.from([0])); length++; }
  out.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: buf.byteLength, ...extra });
  chunks.push(Buffer.from(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength));
  length += buf.byteLength;
  return out.bufferViews.length - 1;
}
const TYPES = [[Int8Array, 5120], [Uint8Array, 5121], [Int16Array, 5122], [Uint16Array, 5123], [Float32Array, 5126]];
function put(arr, type, o = {}) {
  const n = SIZE[type];
  const { stride, target, bufferView, byteOffset, ...rest } = o;
  const a = { bufferView: bufferView ?? view(arr, { ...(stride ? { byteStride: stride } : {}), ...(target ? { target } : {}) }), ...(byteOffset ? { byteOffset } : {}), componentType: TYPES.find(([T]) => arr instanceof T)[1], count: (stride ? arr.byteLength / stride : arr.length / n), type, ...rest };
  out.accessors.push(a);
  return out.accessors.length - 1;
}

// ---- bones: the ones that only mark an end go
const DROP = /ToeBase|Toe_End|HandMiddle|headfront|HeadTop/;
const skin = g.skins[0];
const inv = read(skin.inverseBindMatrices);
const joints = skin.joints.filter((n) => !DROP.test(g.nodes[n].name));
const parent = new Map(g.nodes.flatMap((n, i) => (n.children ?? []).map((c) => [c, i])));
const oldJoint = skin.joints.map((n) => { let k = n; while (DROP.test(g.nodes[k].name)) k = parent.get(k); return joints.indexOf(k); });
const newNode = new Map();
const round = (a) => a?.map((x) => +x.toFixed(6));
joints.forEach((n) => {
  const { name, translation, rotation, scale } = g.nodes[n];
  newNode.set(n, out.nodes.length);
  out.nodes.push({ name: name.replace('mixamorig:', ''), ...(translation ? { translation: round(translation) } : {}), ...(rotation ? { rotation: round(rotation) } : {}), ...(scale && scale.some((s) => Math.abs(s - 1) > 1e-5) ? { scale: round(scale) } : {}) });
});
const tops = [];
joints.forEach((n) => {
  const p = parent.get(n);
  if (newNode.has(p)) (out.nodes[newNode.get(p)].children ??= []).push(newNode.get(n));
  else tops.push(n);
});
const armature = parent.get(tops[0]);
const { translation, rotation, scale } = g.nodes[armature];
out.nodes.push({ name: 'watcher', children: tops.map((n) => newNode.get(n)), ...(translation ? { translation } : {}), ...(rotation ? { rotation } : {}), ...(scale ? { scale } : {}) });
const rootNode = out.nodes.length - 1;
out.scenes[0].nodes.push(rootNode);
out.skins.push({ joints: joints.map((n) => newNode.get(n)), inverseBindMatrices: put(new Float32Array(joints.flatMap((n) => inv.slice(skin.joints.indexOf(n) * 16, skin.joints.indexOf(n) * 16 + 16))), 'MAT4') });

// ---- the picture (the roughness map is one even grey: a number does it)
const picture = async (i, q, size) => {
  const im = g.images[g.textures[i].extensions?.EXT_texture_webp?.source ?? g.textures[i].source];
  const v = g.bufferViews[im.bufferView];
  const buf = await sharp(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)).resize(size, size).webp({ quality: q, effort: 6 }).toBuffer();
  out.images.push({ mimeType: 'image/webp', bufferView: view(buf) });
  out.textures.push({ sampler: 0, extensions: { EXT_texture_webp: { source: out.images.length - 1 } } });
  return out.textures.length - 1;
};
const bodyMat = g.materials.find((m) => m.normalTexture);
const base = await picture(bodyMat.pbrMetallicRoughness.baseColorTexture.index, 80, 1024);
const bump = await picture(bodyMat.normalTexture.index, 62, 512);
out.materials.push({ name: 'steen', pbrMetallicRoughness: { baseColorTexture: { index: base }, metallicFactor: 0, roughnessFactor: 0.9 }, normalTexture: { index: bump } });
out.materials.push({ name: 'doek', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 } });

// ---- the four parts
// He is 1.9 wide in the file, so every point fits in -1..1 as it is.
const short = (x) => { if (Math.abs(x) > 1) throw new Error('too wide for shorts'); return Math.round(x * 32767); };
const byte = (x) => Math.max(-127, Math.min(127, Math.round(x * 127)));
for (const [name, from, textured] of [['body', ['Mesh_0'], true], ['rags', ['lappen'], false], ['basket', ['mand'], false], ['cloak', ['mantel', 'sjaal'], false]]) {
  const pos = [], nor = [], uv = [], ji = [], we = [], col = [], idx = [];
  for (const m of g.meshes.filter((x) => from.includes(x.name))) for (const p of m.primitives) {
    const at = pos.length / 3;
    const count = g.accessors[p.attributes.POSITION].count;
    for (const x of read(p.attributes.POSITION)) pos.push(x);
    const n = read(p.attributes.NORMAL);
    for (let i = 0; i < count; i++) nor.push(byte(n[i * 3]), byte(n[i * 3 + 1]), byte(n[i * 3 + 2]), 0);
    if (textured) for (const x of read(p.attributes.TEXCOORD_0)) uv.push(Math.round(Math.max(0, Math.min(1, x)) * 65535));
    else {
      const c = g.materials[p.material].pbrMetallicRoughness.baseColorFactor.map((x) => Math.round(x * 255));
      for (let i = 0; i < count; i++) col.push(...c);
    }
    const j = read(p.attributes.JOINTS_0);
    const w = read(p.attributes.WEIGHTS_0);
    for (let i = 0; i < count; i++) {
      const by = new Map();
      for (let k = 0; k < 4; k++) if (w[i * 4 + k] > 0) by.set(oldJoint[j[i * 4 + k]], (by.get(oldJoint[j[i * 4 + k]]) ?? 0) + w[i * 4 + k]);
      const list = [...by].sort((a, b) => b[1] - a[1]);
      const sum = list.reduce((s, x) => s + x[1], 0);
      const q = list.map((x) => Math.round((x[1] / sum) * 255));
      q[0] += 255 - q.reduce((s, x) => s + x, 0);
      for (let k = 0; k < 4; k++) { ji.push(list[k]?.[0] ?? 0); we.push(q[k] ?? 0); }
    }
    for (const x of read(p.indices)) idx.push(x + at);
  }
  const lo = [0, 1, 2].map((k) => pos.reduce((m, x, i) => (i % 3 === k ? Math.min(m, x) : m), Infinity));
  const hi = [0, 1, 2].map((k) => pos.reduce((m, x, i) => (i % 3 === k ? Math.max(m, x) : m), -Infinity));
  const V = { target: 34962 };
  const attributes = {
    POSITION: put(new Int16Array(pos.flatMap((x, i) => (i % 3 === 2 ? [short(x), 0] : [short(x)]))), 'VEC3', { ...V, stride: 8, normalized: true, min: lo.map(short), max: hi.map(short) }),
    NORMAL: put(new Int8Array(nor), 'VEC3', { ...V, stride: 4, normalized: true }),
    JOINTS_0: put(new Uint8Array(ji), 'VEC4', V),
    WEIGHTS_0: put(new Uint8Array(we), 'VEC4', { ...V, normalized: true }),
    ...(textured ? { TEXCOORD_0: put(new Uint16Array(uv), 'VEC2', { ...V, normalized: true }) } : { COLOR_0: put(new Uint8Array(col), 'VEC4', { ...V, normalized: true }) }),
  };
  out.meshes.push({ name, primitives: [{ attributes, indices: put(new Uint16Array(idx), 'SCALAR', { target: 34963 }), material: textured ? 0 : 1 }] });
  out.nodes.push({ name, mesh: out.meshes.length - 1, skin: 0 });
  out.scenes[0].nodes.push(out.nodes.length - 1);
  console.log(name, 'triangles', idx.length / 3, 'points', pos.length / 3);
}

// ---- the clips
const NAMES = { idle: 'idle', loop: 'walk', klap: 'slam', zwaai: 'sweep', geraakt: 'hit', val: 'death' };
/** How far a turn (degrees) or a place (model units) may be off between two kept frames. */
const OFF_DEG = 0.7;
const OFF_POS = 0.002;
/** The loose strips of the cloak and the basket may be this much further off: nobody can tell. */
const LOOSE = 4;
const qs = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d = Math.min(1, Math.abs(d));
  const th = Math.acos(d);
  const [x, y] = th < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * th) / Math.sin(th), Math.sin(t * th) / Math.sin(th)];
  return a.map((v, i) => v * x + s * b[i] * y);
};
const angle = (a, b) => (2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)))) * 180) / Math.PI;
for (const [old, name] of Object.entries(NAMES)) {
  const an = g.animations.find((x) => x.name === old);
  const T = an.samplers.map((s) => read(s.input)).sort((a, b) => b.length - a.length)[0];
  const tracks = [];
  for (const c of an.channels) {
    if (!newNode.has(c.target.node) || c.target.path === 'scale') continue;
    const n = c.target.path === 'rotation' ? 4 : 3;
    const times = read(an.samplers[c.sampler].input);
    const v = read(an.samplers[c.sampler].output);
    const key = (i) => v.slice(i * n, i * n + n);
    // A still track holds two keys: spread it over the frames of the clip.
    const at = T.map((t) => { let i = 0; while (i < times.length - 2 && times[i + 1] <= t + 1e-6) i++; const k = Math.max(0, Math.min(1, (t - times[i]) / ((times[i + 1] ?? times[i] + 1) - times[i]))); return times.length === 1 ? key(0) : n === 4 ? qs(key(i), key(i + 1), k) : key(i).map((x, q) => x + (key(i + 1)[q] - x) * k); });
    const rest = g.nodes[c.target.node][c.target.path] ?? (n === 4 ? [0, 0, 0, 1] : [0, 0, 0]);
    const far = (a, b) => (n === 4 ? angle(a, b) / (/doek|mand/.test(g.nodes[c.target.node].name) ? OFF_DEG * LOOSE : OFF_DEG) : Math.max(...a.map((x, i) => Math.abs(x - b[i]))) / OFF_POS);
    if (at.every((x) => far(x, rest) < 0.3)) continue;
    if (name === 'hit' && /Hips|Leg|Foot/.test(g.nodes[c.target.node].name)) continue; // added on top of any pose: the feet stay where they are
    tracks.push({ node: newNode.get(c.target.node), path: c.target.path, n, at, far });
  }
  // One set of frames for the whole clip: keep adding the frame that is most wrong.
  const keep = new Set([0, T.length - 1]);
  for (;;) {
    const list = [...keep].sort((a, b) => a - b);
    let worst = 1, add = -1;
    for (let s = 0; s + 1 < list.length; s++) for (let f = list[s] + 1; f < list[s + 1]; f++) {
      const k = (T[f] - T[list[s]]) / (T[list[s + 1]] - T[list[s]]);
      for (const t of tracks) {
        const e = t.far(t.n === 4 ? qs(t.at[list[s]], t.at[list[s + 1]], k) : t.at[list[s]].map((x, i) => x + (t.at[list[s + 1]][i] - x) * k), t.at[f]);
        if (e > worst) [worst, add] = [e, f];
      }
    }
    if (add < 0) break;
    keep.add(add);
  }
  const frames = [...keep].sort((a, b) => a - b);
  const input = put(new Float32Array(frames.map((f) => T[f])), 'SCALAR', { min: [T[0]], max: [Math.fround(T.at(-1))] });
  const anim = { name, samplers: [], channels: [] };
  for (const [n, type] of [[4, 'VEC4'], [3, 'VEC3']]) {
    const own = tracks.filter((t) => t.n === n);
    if (!own.length) continue;
    const vals = own.flatMap((t) => { let last; return frames.flatMap((f) => { let v = t.at[f]; if (n === 4 && last && v.reduce((s, x, i) => s + x * last[i], 0) < 0) v = v.map((x) => -x); last = v; return v; }); });
    const all = n === 4 ? new Int16Array(vals.map((x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767))) : new Float32Array(vals);
    const bufferView = view(all);
    own.forEach((t, i) => {
      const len = frames.length * n;
      anim.channels.push({ sampler: anim.samplers.length, target: { node: t.node, path: t.path } });
      anim.samplers.push({ input, output: put(all.subarray(i * len, (i + 1) * len), type, { bufferView, byteOffset: i * len * all.BYTES_PER_ELEMENT, ...(n === 4 ? { normalized: true } : {}) }) });
    });
  }
  out.animations.push(anim);
  console.log(name, 'frames', frames.length, 'of', T.length, 'tracks', tracks.length);
}

while (length % 4) { chunks.push(Buffer.from([0])); length++; }
out.buffers = [{ byteLength: length }];
let json = Buffer.from(JSON.stringify(out));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const head = Buffer.alloc(20);
head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16);
const bh = Buffer.alloc(8); bh.writeUInt32LE(length, 0); bh.write('BIN\0', 4);
writeFileSync(outFile, Buffer.concat([head, json, bh, ...chunks]));
console.log('bytes', 28 + json.length + length, 'json', json.length, 'pictures', out.images.map((i) => out.bufferViews[i.bufferView].byteLength));
