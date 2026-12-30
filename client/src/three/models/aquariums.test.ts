// The five aquariums (30 Dec): their file is light, every tank is as big as its data says, and no fish ever sticks out of the glass.
import { readFileSync } from 'node:fs';
import { AQUARIUM_PIECES, FISH_TYPES, fishDrawLength, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FISH_LONG } from '../fx/fishModels3d.ts';
import { swimReach, swimSide, swimStyle } from '../outdoors/fishSwimMat.ts';
import { AQUARIUM_IDS, aquariumBuild, aquariumMaterials, AQUARIUMS, fishFits, swimBox, type FishTall } from './aquariums.ts';

interface Gltf { images: unknown[]; materials: unknown[]; nodes: { name: string; mesh: number }[]; meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[]; accessors: { count: number; min: number[]; max: number[] }[] }
const file = readFileSync(new URL('../../assets/models/aquariums.glb', import.meta.url));
const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
const prim = (name: string) => j.meshes[j.nodes.find((n) => n.name === name)!.mesh]!.primitives[0]!;
const box = (name: string) => j.accessors[prim(name).attributes.POSITION]!;
const tris = (name: string): number => j.accessors[prim(name).indices]!.count / 3;

/** Every point of a species as it hangs in the tank (its own file, head to -x, a little nose up: putFish and buildFish3d), and how far it reaches. */
const fishOf = (id: string): { pos: THREE.BufferAttribute; tall: FishTall } => {
  const b = readFileSync(new URL(`../../assets/models/fish/${id}.glb`, import.meta.url));
  const head = b.readUInt32LE(12);
  const f = JSON.parse(b.subarray(20, 20 + head).toString('utf8')) as Gltf & { accessors: { bufferView: number; byteOffset?: number }[]; bufferViews: { byteOffset?: number; byteStride?: number }[] };
  const a = f.accessors[f.meshes[0]!.primitives[0]!.attributes.POSITION]!;
  const { byteOffset = 0, byteStride = 12 } = f.bufferViews[a.bufferView]!;
  const at = 28 + head + byteOffset + (a.byteOffset ?? 0);
  const xyz = Array.from({ length: a.count * 3 }, (_, i) => b.readFloatLE(at + Math.floor(i / 3) * byteStride + (i % 3) * 4));
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)).rotateY(Math.PI).scale(FISH_LONG, FISH_LONG, FISH_LONG).rotateZ(-0.12);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  return { pos, tall: { up: max.y / FISH_LONG, down: -min.y / FISH_LONG, reach: swimReach(swimStyle(id), pos) / FISH_LONG } };
};
const SHOAL = FISH_TYPES.map((f) => ({ f, ...fishOf(f.id) }));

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
  // No sampling of moments: a point of a fish that turns stays on a circle round its middle, and the middle stays in its swim box (fishShow.test.ts). So the
  // farthest corner of that box, plus the farthest that point ever comes with the tail at its widest, holds for every time, turn and number of fish.
  it('keeps every point of every fish behind the glass, off the sand and under the water, whenever and however it turns', () => {
    const spec = AQUARIUMS[id]!;
    const { z: before = 0, fish } = spec;
    expect(t.showSlots ?? 1).toBe(fish); // as many as you may put in
    const g = box(`glass_${id}`);
    // The glass as it is built (build_aquariums.py). Round glass has flat sides: between two corners it is nearer than its radius.
    const between = (line: readonly (readonly [number, number])[], q: number): number => {
      const i = line.findIndex(([a]) => a >= q);
      if (i <= 0) return i < 0 ? -Infinity : line[0]![1];
      const [[a, va], [b, vb]] = [line[i - 1]!, line[i]!];
      return va + ((vb - va) * (q - a)) / (b - a);
    };
    const flat = Math.cos(Math.PI / 18);
    const BOWL = [-55, -36, -18, 0, 18, 36, 50].map((d) => (d * Math.PI) / 180).map((a) => [0.645 + Math.sin(a) * 0.36 * 0.93, Math.cos(a) * 0.36 * flat] as const);
    const DOME = [[0, 0.453], [0.153, 0.445], [0.297, 0.42], [0.405, 0.37], [0.443, 0.305]].map(([r, z]) => [r! * Math.cos(Math.PI / 20), z!] as const);
    for (const { f, pos, tall } of SHOAL) for (const cm of [f.minCm!, (f.minCm! + f.maxCm!) / 2, f.maxCm!]) {
      const long = fishFits(spec, fishDrawLength(f.id, cm, spec.long), tall);
      // Only fins too high for the water make it smaller, never the glass: else the biggest would all look alike.
      expect(long, `${f.id} of ${cm} cm keeps its size`).toBe(Math.min(fishDrawLength(f.id, cm, spec.long), (spec.top - spec.floor - 0.03) / (tall.up + tall.down)));
      const k = long / FISH_LONG;
      const b = swimBox(spec, long, tall);
      const style = swimStyle(f.id);
      let worst = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        const [x, y] = [pos.getX(i), pos.getY(i) * k];
        const far = Math.hypot(x, Math.abs(pos.getZ(i)) + swimSide(style, x)) * k;
        const [lo, hi] = [b.cy - b.hy + y, b.cy + b.hy + y];
        worst = Math.max(worst, hi - spec.top, spec.floor - lo);
        if (id === 'fish_bowl') worst = Math.max(worst, Math.hypot(b.hx, b.hz) + far - Math.min(between(BOWL, lo), between(BOWL, hi)));
        else if (id === 'column_tank') worst = Math.max(worst, Math.hypot(b.hx, b.hz) + far - 0.345 * flat);
        else if (id !== 'porthole_tank') worst = Math.max(worst, b.hx + far - g.max[0]!, b.hz + far - g.max[2]!);
        else {
          worst = Math.max(worst, 0.03 - (before - b.hz - far));
          for (let a = 0; a <= 90; a += 5) {
            const [px, pz] = [b.hx + far * Math.cos((a * Math.PI) / 180), before + b.hz + far * Math.sin((a * Math.PI) / 180)];
            worst = Math.max(worst, pz - between(DOME, Math.hypot(px, Math.max(Math.abs(lo - 0.79), Math.abs(hi - 0.79)))));
          }
        }
      }
      expect(worst, `${f.id} of ${cm} cm through the glass`).toBeLessThan(0);
      expect(b.hx, `${f.id} of ${cm} cm can swim`).toBeGreaterThan(0.01);
    }
  });
  it('nothing stands before the water: no wood or iron above the sand, but the ring of the porthole and the lid of the column', () => {
    if (id !== 'porthole_tank' && id !== 'column_tank') expect(box(id).max[1]!).toBeLessThan(AQUARIUMS[id]!.floor);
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
