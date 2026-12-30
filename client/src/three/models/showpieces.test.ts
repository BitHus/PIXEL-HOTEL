import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { getFurnitureType, ITEM_SETS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { AQUARIUM_IDS } from './aquariums.ts';
import { DEFAULT_SEAT_Y } from '../people/blocky/seatDefaults.ts';
import { seatHeight } from '../tavern/guestPose.ts';
import { buildOf, rackBuild, SHOWPIECE_IDS } from './showpieces.ts';

/** One piece of a file read in a test: its corners and triangles only (no pictures in Node). */
function rackBuildFile(file: Buffer, id: string, to: THREE.Group): void {
  const long = file.readUInt32LE(12);
  const j = JSON.parse(file.subarray(20, 20 + long).toString('utf8')) as Gltf & { bufferViews: { byteOffset?: number }[]; accessors: { bufferView: number; byteOffset?: number; componentType: number }[] };
  const p = j.meshes[j.nodes.find((n) => n.name === id)!.mesh!]!.primitives[0]!;
  const at = (i: number): number => 28 + long + (j.bufferViews[j.accessors[i]!.bufferView]!.byteOffset ?? 0) + (j.accessors[i]!.byteOffset ?? 0);
  const [pos, idx] = [j.accessors[p.attributes.POSITION]!, j.accessors[p.indices]!];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: pos.count * 3 }, (_, i) => file.readFloatLE(at(p.attributes.POSITION) + i * 4)), 3));
  g.setIndex(Array.from({ length: idx.count }, (_, i) => (idx.componentType === 5125 ? file.readUInt32LE(at(p.indices) + i * 4) : file.readUInt16LE(at(p.indices) + i * 2))));
  to.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
}

interface Gltf {
  images?: unknown[];
  nodes: { name?: string; mesh?: number; translation?: number[] }[];
  materials: unknown[];
  meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number; min: number[]; max: number[] }[];
}

const FILES = { stone_dragon: ['dragon-statue.glb', 2.64], frog_butler: ['frog-butler.glb', 1.6], fire_dragon: ['fire-dragon.glb', 2.64] } as const;

const RACKS = ITEM_SETS.filter((s) => ['lodge', 'armoury', 'alchemy'].includes(s.id)); // the Bakehouse and the Velvet Parlour are made in code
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

describe.each(RACKS.map((s) => [s.id, s] as const))('the file of the %s set', (name, set) => {
  const file = readFileSync(new URL(`../../assets/models/set-${name}.glb`, import.meta.url));
  const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;

  it('holds its eight pieces on one material and one picture, at most 800 triangles a piece, 350 KB together', () => {
    expect(j.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name).sort()).toEqual([...set.pieces].sort());
    expect([j.materials.length, j.images!.length]).toEqual([1, 1]);
    for (const n of j.nodes.filter((x) => x.mesh !== undefined)) {
      const parts = j.meshes[n.mesh!]!.primitives;
      expect([parts.length, j.accessors[parts[0]!.indices]!.count / 3 <= 800], n.name).toEqual([1, true]);
      expect(n.translation, n.name).toBeUndefined(); // its foot is its own origin
    }
    expect(file.length).toBeLessThanOrEqual(350 * 1024);
  });

  it('every piece stands on its foot or hangs on its wall, as big as its data says', () => {
    for (const n of j.nodes.filter((x) => x.mesh !== undefined)) {
      const t = getFurnitureType(n.name!);
      const box = j.accessors[j.meshes[n.mesh!]!.primitives[0]!.attributes.POSITION]!;
      const [min, max] = [box.min, box.max] as [number[], number[]];
      expect(Math.abs(max[1]! - Math.max(...(t.art as { boxes: { z: number; h: number }[] }).boxes.map((b) => b.z + b.h)) / 32), `${n.name} high`).toBeLessThan(0.03);
      expect(min[1]!, `${n.name} foot`).toBeCloseTo(t.wall ? 0.25 : 0, 2);
      expect(Math.max(-min[0]!, max[0]!) * 2, `${n.name} wide`).toBeLessThanOrEqual(t.w / 32);
      if (t.wall) expect([min[2]! > -0.07, max[2]! < 0.55], `${n.name} deep`).toEqual([true, true]);
      else expect(Math.max(-min[2]!, max[2]!) * 2, `${n.name} deep`).toBeLessThanOrEqual(t.d / 32);
    }
  });
});

const COLOURS = ITEM_SETS.filter((s) => ['smithy', 'sea', 'lord', 'lamps', 'wizard', 'ruin'].includes(s.id));
describe.each(COLOURS.map((s) => [s.id, s] as const))('the file of the %s colour set', (name, set) => {
  const file = readFileSync(new URL(`../../assets/models/set-${name}.glb`, import.meta.url));
  const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
  const meshes = j.nodes.filter((n) => n.mesh !== undefined);
  const partsOf = (id: string): Gltf['nodes'] => meshes.filter((n) => n.name!.replace(/^(glow|turn)_/, '') === id);
  const pos = (n: Gltf['nodes'][number]) => j.accessors[j.meshes[n.mesh!]!.primitives[0]!.attributes.POSITION]!;

  it('holds its six pieces on one material and one picture, at most 1250 triangles a piece, 380 KB together', () => {
    expect([...new Set(meshes.map((n) => n.name!.replace(/^(glow|turn)_/, '')))].sort()).toEqual([...set.pieces].sort());
    expect([j.materials.length, j.images!.length]).toEqual([1, 1]);
    for (const id of set.pieces) expect(partsOf(id).reduce((a, n) => a + j.accessors[j.meshes[n.mesh!]!.primitives[0]!.indices]!.count / 3, 0), id).toBeLessThanOrEqual(1250);
    expect(file.length).toBeLessThanOrEqual(380 * 1024);
  });

  it('every piece stands on its foot or hangs on its wall, as big as its data says; what can be lit has its glass, coals or wick', () => {
    for (const id of set.pieces) {
      const t = getFurnitureType(id);
      const at = (k: 'min' | 'max', a: number) => partsOf(id).map((n) => pos(n)[k][a]! + (n.translation?.[a] ?? 0));
      const min = [0, 1, 2].map((a) => Math.min(...at('min', a)));
      const max = [0, 1, 2].map((a) => Math.max(...at('max', a)));
      expect(Math.abs(max[1]! - Math.max(...(t.art as { boxes: { z: number; h: number }[] }).boxes.map((b) => b.z + b.h)) / 32), `${id} high`).toBeLessThan(0.03);
      expect(min[1]!, `${id} foot`).toBeCloseTo(t.wall ? 0.25 : 0, 2);
      expect(Math.max(-min[0]!, max[0]!) * 2, `${id} wide`).toBeLessThanOrEqual(t.w / 32 + 0.005);
      if (t.wall) expect([min[2]! > -0.07, max[2]! < 0.55], `${id} deep`).toEqual([true, true]);
      else expect(Math.max(-min[2]!, max[2]!) * 2, `${id} deep`).toBeLessThanOrEqual(t.d / 32 + 0.005);
      const has = (tag: string): boolean => j.nodes.some((n) => n.name === `${tag}_${id}`);
      expect(t.use === 'toggle', `${id} answers a tap`).toBe(has('turn') || (!!t.light && (has('glow') || has('fire'))));
    }
  });
});

it('a piece of a set is its own mesh, with a flame only where the file marks one', () => {
  const scene = new THREE.Group();
  for (const id of ['alchemy_candle', 'alchemy_egg']) scene.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), { name: id }));
  scene.add(Object.assign(new THREE.Object3D(), { name: 'fire_alchemy_candle' }));
  const parts = (id: string): number => {
    const g = new THREE.Group();
    rackBuild(scene, id)(g, 1, 1);
    return g.children.length;
  };
  expect([parts('alchemy_candle'), parts('alchemy_egg')]).toEqual([2, 1]);
  expect(() => parts('lodge_mug')).toThrow();
});

it('the build copies the shape (the template may drop it) and leans the flame forward', () => {
  expect([...SHOWPIECE_IDS].sort()).toEqual([...Object.keys(FILES), ...RACKS.flatMap((s) => s.pieces), ...COLOURS.flatMap((s) => s.pieces), 'skull_lamp', 'skull_trophy', 'bone_chair', 'bone_throne', 'coffin_table', 'mimic_chest', 'shard_lantern', ...AQUARIUM_IDS].sort());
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

it('the five seats and stands of the crypt made anew: one light file, on their foot, inside their cells, the crystal shines', () => {
  const file = readFileSync(new URL('../../assets/models/crypt-furniture.glb', import.meta.url));
  const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
  expect(file.length).toBeLessThanOrEqual(700 * 1024);
  expect(j.materials).toHaveLength(1);
  expect(j.nodes.map((n) => n.name).sort()).toEqual(['bone_chair', 'bone_throne', 'coffin_table', 'glow_shard_lantern', 'mimic_chest', 'shard_lantern']);
  for (const n of j.nodes.filter((x) => !x.name!.startsWith('glow_'))) {
    const t = getFurnitureType(n.name!);
    const p = j.meshes[n.mesh!]!.primitives[0]!;
    const { min, max } = j.accessors[p.attributes.POSITION]! as { min: number[]; max: number[] };
    expect(j.accessors[p.indices]!.count / 3, n.name).toBeLessThanOrEqual(t.w === 64 && t.d === 64 ? 2350 : 1500);
    expect(min[1]!, n.name).toBeCloseTo(0, 1);
    expect(Math.max(-min[0]!, max[0]!) * 2, n.name).toBeLessThanOrEqual(t.w / 32);
    expect(Math.max(-min[2]!, max[2]!) * 2, n.name).toBeLessThanOrEqual(t.d / 32);
    // Where somebody sits, the seat is as high as the doll sits (guestPose.ts), and the table's top as high as what stands on it (outdoor.ts).
    const g = new THREE.Group();
    rackBuildFile(file, n.name!, g);
    g.updateMatrixWorld(true);
    const top = (x: number, z: number): number => new THREE.Raycaster(new THREE.Vector3(x, 1.05, z), new THREE.Vector3(0, -1, 0)).intersectObject(g, true)[0]?.point.y ?? 0;
    for (const s of t.seats) expect(Math.abs(top(s.dx / 32, (t.d / 2 + s.dy) / 32) - (seatHeight(t.id) ?? DEFAULT_SEAT_Y)), n.name).toBeLessThanOrEqual(0.05);
    if (n.name === 'coffin_table') for (const [x, z] of [[-0.5, 0], [0, 0.1], [0.5, -0.1]] as const) expect(Math.abs(top(x, z) - 0.72), `top at ${x}`).toBeLessThanOrEqual(0.02);
  }
});

it('the crypt furniture out of made pieces: one light file, on its foot, inside its cell, a wick on the lamp only', () => {
  const file = readFileSync(new URL('../../assets/models/crypt-decor.glb', import.meta.url));
  const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
  expect(file.length).toBeLessThanOrEqual(380 * 1024);
  expect(j.materials).toHaveLength(1);
  expect(j.nodes.map((n) => n.name).sort()).toEqual(['fire_skull_lamp', 'skull_lamp', 'skull_trophy']);
  for (const n of j.nodes.filter((x) => x.mesh !== undefined)) {
    const p = j.meshes[n.mesh!]!.primitives[0]!;
    const { min, max } = j.accessors[p.attributes.POSITION]! as { min: number[]; max: number[] };
    expect(j.accessors[p.indices]!.count / 3, n.name).toBeLessThanOrEqual(1500);
    expect(min[1]!, n.name).toBeCloseTo(0, 1);
    for (const k of [0, 2]) expect(Math.max(-min[k]!, max[k]!), n.name).toBeLessThanOrEqual(0.5);
  }
});
