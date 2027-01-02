import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { Mesh, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import landmarks from '../../../../art-src/fish-30dec/eyes.json';
import { FISH_DIR, readFish } from './fishModels.testkit.ts';
import { FISH_MODEL_IDS } from './fishModels3d.ts';

// Count actual surface points under a painted pupil and its iris. A mirrored
// fold can have perfect local stretch and still put an eye on the forehead.
function samples(id: string, aspect: number) {
  const [u, v, r] = landmarks[id as keyof typeof landmarks] as [number, number, number];
  return Array.from({ length: 33 }, (_, i) => {
    const radius = r / 500 * (i === 0 ? 0 : i <= 16 ? 0.55 : 0.88);
    const angle = i * Math.PI / 8;
    return [u / 500 + radius * Math.sin(angle), v / 200 + radius * aspect * Math.cos(angle)] as const;
  });
}

async function aspectOf(id: string) {
  const bytes = fs.readFileSync(path.join(FISH_DIR, id + '.glb'));
  const end = 20 + bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, end));
  const image = json.bufferViews[json.images[0].bufferView];
  const start = end + 8 + image.byteOffset;
  const { width, height } = await sharp(bytes.subarray(start, start + image.byteLength)).metadata();
  return width / height;
}

// Probe the former peaks on both cheeks, independently of the UV mapping.
// The old diamonds stood 4–6% of body length above this chord.
it.each([
  ['mudfin', 0.392, 0.001],
  ['pebble_perch', 0.403, -0.027],
  ['flint_bass', 0.381, 0.008],
] as const)('%s keeps the pupil close to the cheek', (id, x, y) => {
  const mesh = new Mesh(readFish(id));
  for (const side of [-1, 1]) {
    const depth = (offset: number) => {
      const ray = new Raycaster(new Vector3(x + offset, y, side), new Vector3(0, 0, -side));
      return side * ray.intersectObject(mesh)[0]!.point.z;
    };
    expect(depth(0) - (depth(-0.04) + depth(0.04)) / 2).toBeLessThan(0.015);
  }
});

it('maps the eye or sunglasses lens exactly once to each flank, including the smoking rack', async () => {
  for (const id of [...FISH_MODEL_IDS, 'small/silver_dace']) {
    const geo = readFish(id);
    const uv = geo.getAttribute('uv'), p = geo.getAttribute('position'), ix = geo.index!;
    for (const [x, y] of samples(id.replace('small/', ''), await aspectOf(id))) {
      const sides: number[] = [];
      for (let k = 0; k < ix.count; k += 3) {
        const a = ix.getX(k), b = ix.getX(k + 1), c = ix.getX(k + 2);
        const ux = uv.getX(a), uy = uv.getY(a);
        const s = uv.getX(b) - ux, t = uv.getY(b) - uy;
        const l = uv.getX(c) - ux, m = uv.getY(c) - uy;
        const det = s * m - l * t;
        if (!det) continue;
        const B = ((x - ux) * m - (y - uy) * l) / det;
        const C = ((y - uy) * s - (x - ux) * t) / det;
        const A = 1 - B - C;
        if (Math.min(A, B, C) >= 0) sides.push(Math.sign(A * p.getZ(a) + B * p.getZ(b) + C * p.getZ(c)));
      }
      expect(sides.sort(), id).toEqual([-1, 1]);
    }
  }
});

it('keeps a pair per decimated fish on the stall and in the smokehouse', async () => {
  const b = fs.readFileSync(path.join(FISH_DIR, '../fish-stall.glb'));
  const end = 20 + b.readUInt32LE(12);
  const json = JSON.parse(b.toString('utf8', 20, end));
  const read = (view: number) => {
    const { byteOffset, byteLength } = json.bufferViews[view];
    return new Uint16Array(b.buffer, b.byteOffset + end + 8 + byteOffset, byteLength / 2);
  };
  // Tile order and number on ice, rail, scale and in the bucket in build_fish_stall.py.
  const tiles = ['lantern_carp', 'pebble_perch', 'stripe_pike', 'copper_trout', 'silver_dace', 'glowgill', 'sunspot_bream', 'northlight_char'];
  const copies = [2, 3, 2, 2, 2, 1, 1, 1];
  for (const [tile, id] of tiles.entries()) {
    const iris = samples(id, await aspectOf(id));
    for (const view of id === 'silver_dace' ? [2, 7] : [2]) {
      const uv = read(view), ix = read(view + 1);
      const count = view === 7 ? 1 : copies[tile]!;
      const ox = 4 + tile % 4, oy = 6 + Math.floor(tile / 4);
      const faces: number[][] = [];
      for (let k = 0; k < ix.length; k += 3) {
        const a = ix[k]! * 2;
        const x = uv[a]! * 8 / 65535 - ox, y = uv[a + 1]! * 8 / 65535 - oy;
        if (x > 0 && x < 1 && y > 0 && y < 1) faces.push([a, ix[k + 1]! * 2, ix[k + 2]! * 2]);
      }
      for (const [u, v] of iris) {
        const x = (ox + u) * 65535 / 8, y = (oy + v) * 65535 / 8;
        const side = (a: number, b: number) =>
          (uv[b]! - uv[a]!) * (y - uv[a + 1]!) - (uv[b + 1]! - uv[a + 1]!) * (x - uv[a]!);
        let left = 0, right = 0;
        for (const face of faces) {
          const [a, b, c] = face as [number, number, number];
          const s = side(a, b), t = side(b, c), w = side(c, a);
          if (Math.min(s, t, w) > 0) left++;
          if (Math.max(s, t, w) < 0) right++;
        }
        expect([left, right], id).toEqual([count, count]);
      }
    }
  }
});
