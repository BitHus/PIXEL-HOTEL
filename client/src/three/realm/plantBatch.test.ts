// LAND PLATE S4: the plant batch keeps a FULL plate (120 crops + 60 seed trees of every kind, all stages) to a handful of merged meshes,
// keeps every triangle, moves textured parts into atlas tiles, bakes colours, rebuilds only on change; and a tap on a seed tree's crown
// still picks that plant (tester NB2).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { allSeedIds, BLOCK_TYPES, isFoodSeed, MATERIAL_TYPES, REALM_PLATE_CROP_CAP, REALM_PLATE_SEED_TREE_CAP, type Plant } from '@pixel-hotel/shared';
import { plantModel } from '../blocks/plants3d.ts';
import { triangles } from '../blocks/seedTrees3d.ts';
import { BATCH_REGION, PlantBatch } from './plantBatch.ts';
import { RealmPlants3d } from './realmPlants3d.ts';

const blockSeeds = BLOCK_TYPES.map((b) => `${b.id}_seed`).filter((id) => MATERIAL_TYPES.some((m) => m.id === id));
const cropSeeds = allSeedIds().filter((s) => isFoodSeed(s));
/** The skill's extra crops, both ranks. */
const BIG_GARDEN = 20;
const STAGES = ['sprout', 'small', 'full'] as const;

/** A full plate: 60 seed trees of every block seed kind and 120 crops of every crop, mixed stages, in the plate's 24 x 24 start window. */
function fullPlate(): { roots: THREE.Group[]; tris: number } {
  const roots: THREE.Group[] = [];
  let tris = 0;
  const put = (seed: string, i: number, n: number): void => {
    const r = new THREE.Group();
    r.position.set(20 + (n % 24) + 0.5, 1, 20 + Math.floor(n / 24) + 0.5);
    r.rotation.y = (n % 8) * 0.4;
    r.add(plantModel(seed, STAGES[i % 3]!));
    tris += triangles(r);
    roots.push(r);
  };
  let n = 0;
  for (let i = 0; i < REALM_PLATE_SEED_TREE_CAP; i++) put(blockSeeds[i % blockSeeds.length]!, i, n++);
  for (let i = 0; i < REALM_PLATE_CROP_CAP + BIG_GARDEN; i++) put(cropSeeds[i % cropSeeds.length]!, i, n++);
  return { roots, tris };
}

describe('LAND PLATE S4: plant batch', () => {
  it('a full plate of every kind = a few merged meshes per region, every triangle kept', () => {
    const parent = new THREE.Group();
    const batch = new PlantBatch(parent);
    const { roots, tris } = fullPlate();
    roots.forEach((r, i) => batch.put(String(i), r));
    batch.sync();
    const s = batch.stats;
    expect(s.proxies).toBe(REALM_PLATE_CROP_CAP + BIG_GARDEN + REALM_PLATE_SEED_TREE_CAP);
    expect(s.triangles).toBe(tris);
    // the 24 x 24 window from (20, 20) spans 4 regions of 16; each holds at most the families (not one per kind)
    const regions = 4;
    expect(s.meshes).toBeLessThanOrEqual(regions * s.families);
    // the families do not grow with the kinds: seed patterns and block faces share atlases
    expect(s.families).toBeLessThanOrEqual(14);
    console.log(`plant batch: full plate ${s.proxies} plants of ${blockSeeds.length} + ${cropSeeds.length} kinds = ${s.meshes} meshes, ${s.families} families, ${s.triangles} tris`);
  });

  it('textures go into atlas tiles (uv inside the tile), colours are baked (the material colour x vertex colours)', () => {
    const parent = new THREE.Group();
    const batch = new PlantBatch(parent);
    const r = new THREE.Group();
    r.add(plantModel(blockSeeds[0]!, 'small'));
    batch.put('a', r);
    batch.sync();
    const meshes = parent.children as THREE.Mesh[];
    const atlased = meshes.filter((m) => (m.material as THREE.MeshStandardMaterial).map);
    expect(atlased.length).toBeGreaterThan(0);
    for (const m of atlased) {
      const map = (m.material as THREE.MeshStandardMaterial).map!;
      expect((map.image as { width: number }).width).toBe(1024);
      const uv = m.geometry.getAttribute('uv');
      let lo = 1;
      let hi = 0;
      for (let i = 0; i < uv.count; i++) {
        lo = Math.min(lo, uv.getX(i));
        hi = Math.max(hi, uv.getX(i));
      }
      expect(hi - lo).toBeLessThanOrEqual(128 / 1024 + 1e-6); // one tile wide (the pattern is 128 texels)
    }
    for (const m of meshes) expect(m.geometry.getAttribute('color')).toBeTruthy();
  });

  it('hide collapses a proxy to a point and show restores its exact positions, without a rebuild', () => {
    const parent = new THREE.Group();
    const batch = new PlantBatch(parent);
    for (const [id, x] of [['a', 1], ['b', 3]] as const) {
      const r = new THREE.Group();
      r.position.set(x, 1, 1);
      r.add(plantModel('turnip_seed', 'full'));
      batch.put(id, r);
    }
    batch.sync();
    const mesh = parent.children[0] as THREE.Mesh;
    const before = Float32Array.from(mesh.geometry.getAttribute('position').array);
    batch.setHidden('a', true);
    batch.sync();
    expect(parent.children[0]).toBe(mesh);
    const pos = mesh.geometry.getAttribute('position');
    expect(Array.from(pos.array).some((v, i) => v !== before[i])).toBe(true);
    expect(batch.stats.proxies).toBe(1);
    batch.setHidden('a', false);
    expect(Array.from(pos.array)).toEqual(Array.from(before));
  });

  it('PLAY TEST 28 DEC: two plants shown again in one frame both reach the graphics card (the second wiped the first: an empty ripe bed)', () => {
    const parent = new THREE.Group();
    const batch = new PlantBatch(parent);
    for (const [id, x] of [['a', 1], ['b', 2]] as const) {
      const r = new THREE.Group();
      r.position.set(x, 1, 1);
      r.add(plantModel('turnip_seed', 'full'));
      batch.put(id, r);
    }
    batch.setHidden('a', true);
    batch.setHidden('b', true);
    batch.sync();
    // what the renderer does with the first upload of a new buffer: everything is copied, no range is left
    const gpu = new Map<THREE.BufferAttribute, Float32Array>();
    for (const m of parent.children as THREE.Mesh[]) {
      const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
      gpu.set(pos, Float32Array.from(pos.array));
      pos.clearUpdateRanges();
    }
    batch.setHidden('a', false);
    batch.setHidden('b', false);
    for (const [pos, buf] of gpu) {
      for (const r of pos.updateRanges) buf.set((pos.array as Float32Array).subarray(r.start, r.start + r.count), r.start);
      expect(Array.from(buf)).toEqual(Array.from(pos.array));
    }
  });

  it('a drop or a change rebuilds only its region; an emptied region leaves no mesh', () => {
    const parent = new THREE.Group();
    const batch = new PlantBatch(parent);
    const a = new THREE.Group();
    a.position.set(1, 1, 1);
    a.add(plantModel('turnip_seed', 'full'));
    const b = new THREE.Group();
    b.position.set(BATCH_REGION + 1, 1, 1);
    b.add(plantModel('turnip_seed', 'full'));
    batch.put('a', a);
    batch.put('b', b);
    batch.sync();
    const inB = parent.children.filter((m) => m.name === `plantBatch 1,0`);
    expect(inB.length).toBeGreaterThan(0);
    batch.drop('a');
    batch.sync();
    expect(parent.children.some((m) => m.name === 'plantBatch 0,0')).toBe(false);
    for (const m of inB) expect(parent.children).toContain(m); // region 1,0 untouched
    batch.clear();
    expect(parent.children).toHaveLength(0);
  });
});

describe('LAND PLATE S4: realm plants on the batch', () => {
  const young = (seed: string): Plant => ({ seed: seed as Plant['seed'], plantedAt: 0, readyAt: 10_000_000 });

  it('still plants are batched; a shake hides one in the batch (no rebuild) while the instanced drawer shakes it, then shows it again', () => {
    const scene = new THREE.Scene();
    const plants = new RealmPlants3d(scene);
    const set: Record<string, Plant> = {};
    for (let i = 0; i < 40; i++) set[`${20 + (i % 10)},0,${20 + Math.floor(i / 10)}`] = young(blockSeeds[i % blockSeeds.length]!);
    plants.set(set, 1000);
    plants.update(0.016, 0, 1000);
    expect(plants.counts.batched).toBe(40);
    const meshes = scene.getObjectByName('realmPlants')!.children.filter((c) => c.name.startsWith('plantBatch'));
    plants.shake('20,0,20');
    plants.update(0.016, 0, 1000);
    expect(plants.counts.batched).toBe(39);
    plants.update(1, 1, 1000);
    expect(plants.counts.batched).toBe(40);
    // the same merged meshes: hiding and showing never rebuilt them
    for (const m of meshes) expect(m.parent).toBeTruthy();
  });

  it('NB2: a tap ray through a seed tree crown (not its foot) picks that plant', () => {
    const scene = new THREE.Scene();
    const plants = new RealmPlants3d(scene);
    plants.set({ '50,8,48': { seed: 'planks_seed', plantedAt: 0, readyAt: 600_000 } }, 500_000); // grown-ish (small stage), unripe
    // a steep camera ray from above and in front through the middle of the crown (~0.5 above the host top), not near the foot
    const crown = new THREE.Vector3(50.5, 9.5, 48.5);
    const from = crown.clone().add(new THREE.Vector3(0, 6, 6));
    const ray = new THREE.Ray(from, crown.clone().sub(from).normalize());
    expect(plants.pickPlant(ray)).toMatchObject({ x: 50, y: 8, z: 48 });
    // the same ray moved a column aside misses it
    const miss = new THREE.Ray(from.clone().add(new THREE.Vector3(1.5, 0, 0)), ray.direction);
    expect(plants.pickPlant(miss)).toBeNull();
  });
});
