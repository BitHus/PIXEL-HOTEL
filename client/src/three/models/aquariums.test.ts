// The five aquariums (30 Dec): their file is light, every tank is as big as its data says, and no fish ever sticks out of the glass.
import { readFileSync } from 'node:fs';
import { AQUARIUM_PIECES, FISH_TYPES, fishDrawLength, getFurnitureType, swimAt } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FISH_LONG } from '../fx/fishModels3d.ts';
import { swimStyle, tailBeat, turnBend } from '../outdoors/fishSwimMat.ts';
import { AQUARIUM_IDS, aquariumBuild, aquariumMaterials, AQUARIUMS, fishFits, swimBox } from './aquariums.ts';

interface Gltf { images: unknown[]; materials: unknown[]; nodes: { name: string; mesh: number }[]; meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[]; accessors: { count: number; min: number[]; max: number[] }[] }
const file = readFileSync(new URL('../../assets/models/aquariums.glb', import.meta.url));
const j = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
const prim = (name: string) => j.meshes[j.nodes.find((n) => n.name === name)!.mesh]!.primitives[0]!;
const box = (name: string) => j.accessors[prim(name).attributes.POSITION]!;
const tris = (name: string): number => j.accessors[prim(name).indices]!.count / 3;

/** How far a species reaches above and below its middle, from its own file; it swims a little nose up (catchShow3d.ts). */
const tallOf = (id: string): { up: number; down: number } => {
  const b = readFileSync(new URL(`../../assets/models/fish/${id}.glb`, import.meta.url));
  const f = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Gltf;
  const { min, max } = f.accessors[f.meshes[0]!.primitives[0]!.attributes.POSITION]!;
  return { up: max[1]! + 0.06, down: -min[1]! + 0.06 };
};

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
  it('keeps every fish behind the glass, nose, fins and a tail that swings, however it turns, off the sand and under the water', () => {
    const spec = AQUARIUMS[id]!;
    const { z: before = 0, fish } = spec;
    expect(t.showSlots ?? 1).toBe(fish); // as many as you may put in
    const g = box(`glass_${id}`);
    const round = id === 'fish_bowl' || id === 'column_tank';
    // How far outside the glass a point is (cells; below 0 = inside). The porthole is a dome: its glass as it is built.
    const DOME = [[0, 0.453], [0.153, 0.445], [0.297, 0.42], [0.405, 0.37], [0.443, 0.305]] as const;
    const out = (x: number, y: number, z: number): number => {
      if (round) return Math.hypot(x, z) - (id === 'fish_bowl' ? 0.36 * Math.sqrt(1 - ((y - 0.645) / 0.335) ** 2) : 0.345) + 0.002;
      if (id !== 'porthole_tank') return Math.max(Math.abs(x) - g.max[0]!, z - g.max[2]!, g.min[2]! - z);
      const r = Math.hypot(x, y - 0.79);
      const at = DOME.findIndex(([q]) => q >= r);
      if (at < 0) return r - 0.443;
      const [[r0, z0], [r1, z1]] = [DOME[Math.max(0, at - 1)]!, DOME[at]!];
      return Math.max(z - (r1 === r0 ? z1 : z0 + ((z1 - z0) * (r - r0)) / (r1 - r0)), 0.03 - z);
    };
    for (const f of FISH_TYPES) {
      const tall = tallOf(f.id);
      const long = fishFits(spec, fishDrawLength(f.id, f.maxCm!, spec.long), tall);
      const k = long / FISH_LONG;
      const b = swimBox(spec, long, tall);
      const style = swimStyle(f.id);
      expect(b.cy + b.hy + tall.up * long, `${f.id} under the water`).toBeLessThan(spec.top);
      expect(b.cy - b.hy - tall.down * long, `${f.id} off the sand`).toBeGreaterThan(spec.floor);
      let worst = -1;
      for (let n = 1; n <= fish; n++) for (let i = 0; i < n; i++) for (let s = 0; s < 120; s += 0.45) {
        const p = swimAt(i, n, s, b);
        const { phase, wide } = tailBeat(style, s + i * 0.37);
        const bend = turnBend(swimAt(i, n, s + 0.3, b).yaw - p.yaw);
        for (const along of [-0.72, 0.4, 0.7]) {
          const far = Math.min(1, Math.max(0, (along + 0.35) / 1.05));
          const side = far * far * (wide * Math.sin(phase - style.lag * far) + bend);
          worst = Math.max(worst, out(p.x + (along * Math.cos(p.yaw) + side * Math.sin(p.yaw)) * k, p.y, before + p.z + (-along * Math.sin(p.yaw) + side * Math.cos(p.yaw)) * k));
        }
      }
      expect(worst, `${f.id} through the glass`).toBeLessThan(0);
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
