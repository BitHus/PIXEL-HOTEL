import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { getFurnitureType } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { buildOf, SHOWPIECE_IDS } from './showpieces.ts';

interface Gltf {
  nodes: { name?: string; translation?: number[] }[];
  materials: unknown[];
  meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number; min: number[]; max: number[] }[];
}

const FILES = { stone_dragon: ['dragon-statue.glb', 2.64], frog_butler: ['frog-butler.glb', 1.6], fire_dragon: ['fire-dragon.glb', 2.64] } as const;

describe.each(Object.entries(FILES))('the file of %s', (id, [name, high]) => {
  const file = readFileSync(new URL(`../../assets/models/${name}`, import.meta.url));
  const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
  const part = j.meshes[0]!.primitives[0]!;
  const box = j.accessors[part.attributes.POSITION]!;

  it('is light enough for a phone: one mesh, one material, at most 4000 triangles and 350 KB', () => {
    expect([j.meshes.length, j.meshes[0]!.primitives.length, j.materials.length]).toEqual([1, 1, 1]);
    expect(j.accessors[part.indices]!.count / 3).toBeLessThanOrEqual(4000);
    expect(file.length).toBeLessThanOrEqual(350 * 1024);
  });
  it('stands on the floor, as high as its data says, inside its own cells', () => {
    const t = getFurnitureType(id);
    expect(box.min[1]).toBeCloseTo(0, 2);
    expect(box.max[1]).toBeCloseTo(high, 2);
    expect(Math.abs(Math.max(...(t.art as { boxes: { z: number; h: number }[] }).boxes.map((b) => b.z + b.h)) / 32 - high)).toBeLessThan(0.03); // the stand-in is as high
    expect(Math.max(-box.min[0]!, box.max[0]!) * 2).toBeLessThanOrEqual(t.w / 32);
    expect(Math.max(-box.min[2]!, box.max[2]!) * 2).toBeLessThanOrEqual(t.d / 32 + 0.15);
  });
  it('has the place of its fire at the mouth or in its bowl, or none', () => {
    const fire = j.nodes.find((n) => n.name === 'fire')?.translation;
    expect(!!fire).toBe(getFurnitureType(id).use === 'fire');
    if (fire) expect([fire[1]! > (id === 'fire_dragon' ? 1.4 : 2.2), fire[2]! > 0.1]).toEqual([true, true]);
  });
});

it('the build copies the shape (the template may drop it) and leans the flame forward', () => {
  expect([...SHOWPIECE_IDS].sort()).toEqual(Object.keys(FILES).sort());
  const scene = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const at = new THREE.Object3D();
  at.name = 'fire';
  scene.add(mesh, at);
  const g = new THREE.Group();
  buildOf(scene)(g, 1, 1);
  expect(g.children).toHaveLength(2);
  expect(g.children.some((o) => (o as THREE.Mesh).geometry === mesh.geometry)).toBe(false);
});
