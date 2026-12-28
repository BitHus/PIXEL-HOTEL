import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Gltf {
  nodes: { name?: string; translation?: number[] }[];
  materials: unknown[];
  meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number; min: number[]; max: number[] }[];
}

describe('the stone dragon file', () => {
  const file = readFileSync(new URL('../../assets/models/dragon-statue.glb', import.meta.url));
  const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
  const part = j.meshes[0]!.primitives[0]!;
  const box = j.accessors[part.attributes.POSITION]!;

  it('is light enough for a phone: one mesh, one material, at most 4000 triangles and 350 KB', () => {
    expect([j.meshes.length, j.meshes[0]!.primitives.length, j.materials.length]).toEqual([1, 1, 1]);
    expect(j.accessors[part.indices]!.count / 3).toBeLessThanOrEqual(4000);
    expect(file.length).toBeLessThanOrEqual(350 * 1024);
  });
  it('stands on the floor, two dolls high, with the place of its fire at the mouth', () => {
    expect(box.min[1]).toBeCloseTo(0, 3);
    expect(box.max[1]).toBeCloseTo(2.64, 2);
    const fire = j.nodes.find((n) => n.name === 'fire')!.translation!;
    expect(fire[1]).toBeGreaterThan(2.2);
    expect(fire[2]).toBeGreaterThan(0.2);
  });
});
