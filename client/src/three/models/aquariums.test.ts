// The five aquariums (30 Dec): their file is light, every tank is as big as its data says, and no fish ever sticks out of the glass.
import { readFileSync } from 'node:fs';
import { AQUARIUM_PIECES, FISH_TYPES, fishDrawLength, getFurnitureType, swimAt } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { swimStyle, tailBeat, TURN_BEND } from '../outdoors/fishSwimMat.ts';
import { AQUARIUM_IDS, aquariumBuild, aquariumMaterials, AQUARIUMS, swimBox } from './aquariums.ts';

interface Gltf { images: unknown[]; materials: unknown[]; nodes: { name: string; mesh: number }[]; meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[]; accessors: { count: number; min: number[]; max: number[] }[] }
const file = readFileSync(new URL('../../assets/models/aquariums.glb', import.meta.url));
const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
const prim = (name: string) => j.meshes[j.nodes.find((n) => n.name === name)!.mesh]!.primitives[0]!;
const box = (name: string) => j.accessors[prim(name).attributes.POSITION]!;
const tris = (name: string): number => j.accessors[prim(name).indices]!.count / 3;

it('the family: the plain tank and the four orders, each with wood, inside and glass, on one picture', () => {
  expect([...AQUARIUM_IDS].sort()).toEqual(['fish_tank', ...AQUARIUM_PIECES].sort());
  expect(j.nodes.map((n) => n.name).sort()).toEqual(AQUARIUM_IDS.flatMap((id) => [id, `in_${id}`, `glass_${id}`]).sort());
  expect([j.images.length, j.materials.length]).toEqual([1, 1]);
  expect(file.length).toBeLessThanOrEqual(620 * 1024);
});

describe.each(AQUARIUM_IDS)('%s', (id) => {
  const t = getFurnitureType(id);
  it('is light enough for a phone', () => {
    expect(tris(id) + tris(`in_${id}`) + tris(`glass_${id}`)).toBeLessThanOrEqual(id === 'long_tank' ? 4500 : 2400);
  });
  it('stands on its foot (or hangs on its wall) inside its own cells, with the water inside the frame', () => {
    const { min, max } = box(id);
    expect(min[1]!).toBeCloseTo(t.wall ? 0.25 : 0, 1);
    expect(Math.max(-min[0]!, max[0]!) * 2).toBeLessThanOrEqual(t.w / 32 + 0.005);
    if (t.wall) expect([min[2]! > -0.07, box(`glass_${id}`).max[2]! < 0.55]).toEqual([true, true]);
    else expect(Math.max(-min[2]!, max[2]!) * 2).toBeLessThanOrEqual(t.d / 32);
    if (id !== 'fish_tank') expect(Math.abs(Math.max(max[1]!, box(`glass_${id}`).max[1]!) - Math.max(...(t.art as { boxes: { z: number; h: number }[] }).boxes.map((b) => b.z + b.h)) / 32)).toBeLessThan(0.04);
  });
  it('keeps every fish behind the glass, nose, tail and fins, however it turns', () => {
    const spec = AQUARIUMS[id]!;
    const { z: before = 0, fish } = spec;
    expect(t.showSlots ?? 1).toBe(fish); // as many as you may put in
    const g = box(`glass_${id}`);
    const round = id === 'fish_bowl' || id === 'column_tank';
    const swing = Math.max(...FISH_TYPES.map((f) => tailBeat(swimStyle(f.id), 0).wide)) * 0.5 + TURN_BEND * 0.5;
    for (const long of [spec.long.min, (spec.long.min + spec.long.max) / 2, spec.long.max]) {
    const k = long / 1.44;
    const b = swimBox(spec, long);
    for (let n = 1; n <= fish; n++) for (let i = 0; i < n; i++) for (let s = 0; s < 240; s += 0.4) {
      const p = swimAt(i, n, s, b);
      for (const [along, side] of [[-0.68, 0], [0.5, swing], [0.5, -swing]] as const) {
        const x = p.x + (along * Math.cos(p.yaw) + side * Math.sin(p.yaw)) * k;
        const z = before + p.z + (-along * Math.sin(p.yaw) + side * Math.cos(p.yaw)) * k;
        if (round) expect(Math.hypot(x, z), `${id} ${s}`).toBeLessThan(id === 'fish_bowl' ? 0.235 : 0.245);
        else {
          expect(Math.abs(x), `${id} x ${s}`).toBeLessThan(id === 'porthole_tank' ? 0.34 : g.max[0]!);
          expect(z, `${id} z ${s}`).toBeLessThan(id === 'porthole_tank' ? 0.3 : g.max[2]!);
          expect(z, `${id} z ${s}`).toBeGreaterThan(g.min[2]!);
        }
      }
    }
    expect(b.cy + b.hy + 0.3 * k).toBeLessThan(g.max[1]!);
    }
  });
  it('a heavy fish is drawn much longer than a light one, and each kind grows with every centimetre', () => {
    const { long } = AQUARIUMS[id]!;
    expect(fishDrawLength('old_king_barbel', 190, long) / fishDrawLength('reed_minnow', 6, long)).toBeGreaterThan(1.6);
    for (const f of FISH_TYPES) expect(fishDrawLength(f.id, f.maxCm!, long), f.id).toBeGreaterThan(fishDrawLength(f.id, f.minCm!, long));
  });
});

it('three materials for all tanks: the wood is lit by the room, the inside shines a little, the water is see-through and never hides a fish', () => {
  const m = aquariumMaterials(null);
  expect((m.inside as THREE.MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(0.15);
  expect([m.water.transparent, m.water.depthWrite, m.wood.transparent]).toEqual([true, false, false]);
  const scene = new THREE.Group();
  const src = new THREE.MeshStandardMaterial();
  for (const n of ['a', 'in_a', 'glass_a', 'b', 'in_b', 'glass_b']) scene.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), src), { name: n }));
  const [a, b] = ['a', 'b'].map((id) => { const g = new THREE.Group(); aquariumBuild(scene, id)(g, 1, 1); return g.children as THREE.Mesh[]; });
  expect(a!.map((o) => o.material)).toEqual(b!.map((o) => o.material));
  expect(new Set(a!.map((o) => o.material)).size).toBe(3);
  expect(a![0]!.geometry).not.toBe((scene.children[0] as THREE.Mesh).geometry);
});
