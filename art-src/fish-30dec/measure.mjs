// node art-src/fish-30dec/measure.mjs [directory of individual fish GLBs]
// Reproduce the old table in docs/visvormen-01jan.md from the models at c59579391.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { Vector3 } from 'three';

const dir = process.argv[2] ?? 'client/src/assets/models/fish';
console.log('| Vis | Breedte (%) | Oppervlak met ≥3× rek (%) |');
console.log('|---|---:|---:|');
for (const name of fs.readdirSync(dir).filter(n => n.endsWith('.glb') && n !== 'stall.glb')) {
  const file = fs.readFileSync(path.join(dir, name));
  const len = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + len));
  const bin = 28 + len;
  const primitive = gltf.meshes[0].primitives[0];
  const read = i => {
    const a = gltf.accessors[i];
    const view = gltf.bufferViews[a.bufferView];
    if (view.byteStride) throw Error('Expected tightly packed attributes in ' + name);
    const start = bin + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const ArrayType = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
    return new ArrayType(file.buffer, file.byteOffset + start, a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type]);
  };
  const p = read(primitive.attributes.POSITION);
  const uv = read(primitive.attributes.TEXCOORD_0);
  const index = read(primitive.indices);
  const image = gltf.bufferViews[gltf.images[0].bufferView];
  const start = bin + (image.byteOffset ?? 0);
  const { width, height } = await sharp(file.subarray(start, start + image.byteLength)).metadata();
  let total = 0, stretched = 0;
  const point = i => new Vector3().fromArray(p, 3 * i);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.subarray(i, i + 3);
    const d = point(b).sub(point(a)), e = point(c).sub(point(a));
    const area = new Vector3().crossVectors(d, e).length();
    if (area < 1e-12) continue;
    const u = width * (uv[2 * b] - uv[2 * a]);
    const v = height * (uv[2 * b + 1] - uv[2 * a + 1]);
    const s = width * (uv[2 * c] - uv[2 * a]);
    const t = height * (uv[2 * c + 1] - uv[2 * a + 1]);
    // Trace divided by determinant magnitude gives k + 1/k for the UV map's singular value ratio k.
    const trace = (u*u + v*v) * e.lengthSq() + (s*s + t*t) * d.lengthSq() - 2 * d.dot(e) * (s*u + t*v);
    total += area;
    if (trace >= (3 + 1/3) * area * Math.abs(u*t - s*v)) stretched += area;
  }
  const { max, min } = gltf.accessors[primitive.attributes.POSITION];
  const depth = (max[2] - min[2]) / (max[0] - min[0]);
  console.log('| ' + [name.slice(0, -4), Math.round(depth * 100), Math.round(100 * stretched / total)].join(' | ') + ' |');
}
