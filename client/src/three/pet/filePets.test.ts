// The pets from a file: light files, their true size beside the doll, and every pose stays whole.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { EARNED_PET_IDS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { buildCompanion, poseCompanion } from './companionModels.ts';
import { dressPet, FILE_PET_IDS } from './filePets.ts';

interface Gltf {
  materials: unknown[];
  animations?: { name: string }[];
  meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number; min: number[]; max: number[] }[];
}
const read = (name: string): { j: Gltf; bytes: number } => {
  const file = readFileSync(new URL(`../../assets/models/${name}.glb`, import.meta.url));
  return { j: JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf, bytes: file.length };
};
/** A stand-in for the model: same places, no pictures (node has none). */
const bare = (clips: string[] = []) => {
  const scene = new THREE.Group();
  const geometry = new THREE.BoxGeometry(1.08, 0.42, 1.24, 6, 2, 6);
  geometry.translate(0, 0.21, 0);
  scene.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()));
  return { scene, animations: clips.map((c) => new THREE.AnimationClip(c, 2, [new THREE.VectorKeyframeTrack('.position', [0, 2], [0, 0, 0, 0, 0, 0])])) };
};

it('every earned pet has a file, and no other', () => {
  expect([...FILE_PET_IDS].sort()).toEqual([...EARNED_PET_IDS].sort());
});

describe('the files of the Meshy pets', () => {
  it.each(['pet-fox', 'pet-star-ray', 'pet-sky-serpent'])('%s is light enough for a phone: one mesh, one material, 2500 triangles, 400 KB', (name) => {
    const { j, bytes } = read(name);
    expect([j.meshes.length, j.meshes[0]!.primitives.length, j.materials.length]).toEqual([1, 1, 1]);
    expect(j.accessors[j.meshes[0]!.primitives[0]!.indices]!.count / 3).toBeLessThanOrEqual(2500);
    expect(bytes).toBeLessThanOrEqual(400 * 1024);
  });
  it('the fox has its five clips; the flyers stand at 0 and are smaller than the doll', () => {
    expect(read('pet-fox').j.animations!.map((a) => a.name)).toEqual(['idle', 'walk', 'run', 'sit_down', 'sit']);
    for (const name of ['pet-star-ray', 'pet-sky-serpent']) {
      const { j } = read(name);
      const box = j.accessors[j.meshes[0]!.primitives[0]!.attributes.POSITION]!;
      expect(box.min[1]).toBeCloseTo(0, 2);
      expect(box.max[1]).toBeLessThan(0.91);
      expect(box.max[0]! - box.min[0]!).toBeLessThan(1.1);
    }
  });
});

describe('poses', () => {
  it('the fox: idle, walk, run and sit always make up one whole, and it gets up when you go', () => {
    const p = buildCompanion('pet_fox')!;
    expect(p.late).toBe(true);
    const m = bare(['idle', 'walk', 'run', 'sit_down', 'sit']);
    dressPet('pet_fox', p, m);
    expect([p.late, p.root.scale.x]).toEqual([false, 1]);
    for (let t = 0; t < 12; t += 0.05) poseCompanion(p, t > 8 ? Math.min(1, (t - 8) * 3) : 0, t, false);
    expect(Number.isFinite(m.scene.children[0]!.position.x)).toBe(true);
  });
  it.each(['pet_star_ray', 'pet_sky_serpent'])('%s: swims by shapes, leans into a turn, and is still with reduced motion', (id) => {
    const p = buildCompanion(id)!;
    const m = bare();
    dressPet(id, p, m);
    const meshes: THREE.Mesh[] = [];
    p.body.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
    expect(meshes).toHaveLength(2); // the body and its lights
    for (let t = 0; t < 24; t += 0.05) {
      poseCompanion(p, 0, t, false);
      expect(p.body.position.y).toBeGreaterThan(p.hover - 0.1);
    }
    const [body, lights] = meshes as [THREE.Mesh, THREE.Mesh];
    expect(body.morphTargetInfluences!.some((v) => v !== 0)).toBe(true);
    expect(lights.morphTargetInfluences).toEqual(body.morphTargetInfluences);
    poseCompanion(p, 1, 25, false, 1);
    expect(p.body.rotation.z).toBeLessThan(0);
    poseCompanion(p, 0, 0, true);
    expect(body.morphTargetInfluences!.every((v) => v === 0)).toBe(true);
    expect([p.body.position.y, p.body.rotation.z === 0]).toEqual([p.hover, true]);
  });
});

it('28 DEC: a pet that is let go of gives its own shape, material and picture back, never the shared one of its lights', () => {
  const p = buildCompanion('pet_star_ray')!;
  const m = bare();
  const body = m.scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  body.material.map = new THREE.Texture();
  dressPet('pet_star_ray', p, m);
  const lights = m.scene.children.find((o): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => o instanceof THREE.Mesh && o !== body)!;
  const freed: string[] = [];
  const watch = (name: string, o: { addEventListener(type: 'dispose', f: () => void): void }): void => o.addEventListener('dispose', () => freed.push(name));
  watch('shape', body.geometry);
  watch('material', body.material);
  watch('picture', body.material.map);
  watch('lights', lights.geometry);
  watch('shared', lights.material);
  p.free!();
  expect(freed.sort()).toEqual(['lights', 'material', 'picture', 'shape']);
});
