import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FROG_SIZE } from './guideFrog3d.ts';
import { createFrogModel, frogBodyOf, FROG_EYE } from './frogModel3d.ts';

const FILE = 'client/src/assets/models/guide-frog.glb';
const body = async () => {
  const raw = readFileSync(FILE);
  // The picture needs a browser; the shape does not.
  const n = raw.readUInt32LE(12);
  const j = JSON.parse(raw.subarray(20, 20 + n).toString());
  for (const m of j.materials) delete m.pbrMetallicRoughness.baseColorTexture;
  delete j.textures;
  delete j.images;
  j.extensionsRequired = j.extensionsUsed = undefined;
  let t = JSON.stringify(j);
  t += ' '.repeat((4 - (t.length % 4)) % 4);
  const rest = raw.subarray(20 + n);
  const head = Buffer.alloc(20);
  head.write('glTF');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + t.length + rest.length, 8);
  head.writeUInt32LE(t.length, 12);
  head.write('JSON', 16);
  const all = Buffer.concat([head, Buffer.from(t), rest]);
  return frogBodyOf((await new GLTFLoader().parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer, '')).scene);
};
const part = (frog: ReturnType<typeof createFrogModel>, name: string) => frog.lift.children.filter((c) => c.name === name) as Mesh[];

describe('Puddock, the hooded guide frog', () => {
  it('has a body light enough for a phone, on the ground and as tall as the plain one', async () => {
    const b = await body();
    const box = new Box3().setFromBufferAttribute(b.geometry.getAttribute('position') as never).applyMatrix4(b.matrixWorld);
    expect(b.geometry.index!.count / 3).toBeLessThanOrEqual(7100);
    expect(statSync(FILE).size).toBeLessThan(260_000);
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(box.max.y).toBeCloseTo(0.66, 1);
  });
  it('shows his eye balls in front of the body, a pupil in front of each at every glance', async () => {
    const frog = createFrogModel();
    try {
      const b = await body();
      b.updateMatrixWorld(true);
      const [eyes] = part(frog, 'frog-eyes');
      const pupils = part(frog, 'frog-pupil');
      for (const look of [-1, 0, 1]) {
        frog.face(look, 0, false);
        frog.root.updateMatrixWorld(true);
        for (const p of pupils) {
          const middle = new Vector3(0, 0, FROG_EYE.r).applyMatrix4(p.matrixWorld);
          const hits = new Raycaster(new Vector3(middle.x, middle.y, 1), new Vector3(0, 0, -1)).intersectObjects([eyes!, ...pupils, b]);
          expect(hits[0]!.object).toBe(p);
          expect(hits[1]!.object).toBe(eyes);
        }
      }
    } finally {
      frog.dispose();
    }
  });
  it('rests with half-closed lids, shuts them for a blink and opens them wide', () => {
    const frog = createFrogModel();
    try {
      const [eyes] = part(frog, 'frog-eyes');
      const [lids] = part(frog, 'frog-lids');
      frog.face(0, 0, false);
      const rest = lids!.rotation.x;
      frog.face(0, 0, false, 1);
      expect(lids!.rotation.x).toBeLessThan(rest);
      expect(eyes!.visible).toBe(true);
      frog.face(0, 0, true, 1);
      expect(lids!.rotation.x).toBeGreaterThan(rest);
      expect([eyes!, ...part(frog, 'frog-pupil')].some((m) => m.visible)).toBe(false);
    } finally {
      frog.dispose();
    }
  });
  it('waves with the free hand only during the wave, and stays inside his place with staff and lantern', () => {
    const frog = createFrogModel();
    try {
      const [hand] = part(frog, 'frog-hand');
      expect(hand!.visible).toBe(false);
      frog.wave(0.5);
      expect(hand!.visible).toBe(true);
      frog.root.updateMatrixWorld(true);
      frog.root.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const at = o.geometry.getAttribute('position');
        for (let i = 0; i < at.count; i++) {
          const p = new Vector3().fromBufferAttribute(at as never, i).applyMatrix4(o.matrixWorld);
          expect(Math.hypot(p.x, p.z) * FROG_SIZE).toBeLessThan(0.72);
        }
      });
      for (const k of [0, 1, 1.4, -0.2]) {
        frog.wave(k);
        expect(hand!.visible).toBe(false);
      }
    } finally {
      frog.dispose();
    }
  });
});
