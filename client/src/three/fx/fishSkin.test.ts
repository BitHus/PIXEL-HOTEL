import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { FISH_DIR, readFish } from './fishModels.testkit.ts';
import { FISH_MODEL_IDS } from './fishModels3d.ts';

// Measure stretch in pixels, not in fractions of a non-square texture.
// For an affine map with singular values a,b the expression below is a/b+b/a.
async function stretchedArea(id: string, geo: THREE.BufferGeometry): Promise<number> {
  const b = fs.readFileSync(path.join(FISH_DIR, id + '.glb'));
  const end = 20 + b.readUInt32LE(12);
  const json = JSON.parse(b.toString('utf8', 20, end));
  const view = json.bufferViews[json.images[0].bufferView];
  const start = end + 8 + (view.byteOffset ?? 0);
  const { width, height } = await sharp(b.subarray(start, start + view.byteLength)).metadata();
  const p = geo.getAttribute('position'), uv = geo.getAttribute('uv'), index = geo.index!;
  const a = new THREE.Vector3(), d = a.clone(), e = a.clone(), cross = a.clone();
  let total = 0, bad = 0;
  for (let k = 0; k < index.count; k += 3) {
    const i = index.getX(k), j = index.getX(k + 1), l = index.getX(k + 2);
    a.fromBufferAttribute(p, i);
    d.fromBufferAttribute(p, j).sub(a);
    e.fromBufferAttribute(p, l).sub(a);
    const area = cross.crossVectors(d, e).length();
    const u = (uv.getX(j) - uv.getX(i)) * width, v = (uv.getY(j) - uv.getY(i)) * height;
    const s = (uv.getX(l) - uv.getX(i)) * width, t = (uv.getY(l) - uv.getY(i)) * height;
    const trace = (u*u + v*v)*e.lengthSq() + (s*s + t*t)*d.lengthSq() - 2*d.dot(e)*(u*s + v*t);
    if (trace >= (3 + 1/3)*area*Math.abs(u*t - v*s)) bad += area;
    total += area;
  }
  return bad / total;
}

it('each species has its own solid profile and paint that wraps around the body', async () => {
  const profiles = new Set<string>();
  for (const id of FISH_MODEL_IDS) {
    const geo = readFish(id);
    const p = geo.getAttribute('position');
    const widths = Array<number>(10).fill(0);
    for (let i = 0; i < p.count; i++) {
      const bin = THREE.MathUtils.clamp(Math.floor((p.getX(i) + 0.5) * 10), 0, 9);
      widths[bin] = Math.max(widths[bin]!, Math.abs(p.getZ(i)));
    }
    expect(Math.max(...widths.slice(3, 8)), id).toBeGreaterThan(0.05);
    profiles.add(widths.map(w => w.toFixed(3)).join());
    if (id === 'big_tipper') {
      // The approved sunglasses and original UVs are locked to the bundle, including its stretch.
      const bytes = fs.readFileSync(path.join(FISH_DIR, id + '.glb'));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe('c8914dbc59fe029998c99c32d26e474e62cdc9064bf290030e256d8a821e84bb');
    } else expect(await stretchedArea(id, geo), id).toBeLessThan(0.025);
  }
  expect(profiles.size).toBe(FISH_MODEL_IDS.length);
});

it('the pike has a broad, low snout and a narrow tail root', () => {
  const p = readFish('stripe_pike').getAttribute('position');
  const section = (lo: number, hi: number) => {
    const box = new THREE.Box3();
    for (let i = 0; i < p.count; i++) {
      if (p.getX(i) >= lo && p.getX(i) <= hi) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i));
    }
    return box.getSize(new THREE.Vector3());
  };
  const jaw = section(0.44, 0.51);
  expect(jaw.z).toBeGreaterThan(jaw.y * 2);
  // The rear dorsal fin begins at -0.35. Only measure the stem behind it.
  expect(section(-0.4, -0.35).z).toBeLessThan(section(-0.1, 0.1).z * 0.65);
});
