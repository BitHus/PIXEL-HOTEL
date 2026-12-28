import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { allSeedIds, getMaterialType, isBlockId, paletteColor, seedProduct, type Rank } from '@pixel-hotel/shared';
import { plantModel } from './plants3d.ts';
import { SEED_TREE_TRI_BUDGET, seedTreeModel, triangles, trunkColour } from './seedTrees3d.ts';
import { seedLook } from '../fx/seedLooks.ts';
import { seedRankMarks } from '../fx/seedRank.ts';

const blockSeeds = allSeedIds().filter(id => isBlockId(seedProduct(id)));
const STAGES = ['sprout', 'small', 'half', 'full'] as const;
const meshesOf = (o: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  o.traverse((x) => (x as THREE.Mesh).isMesh && out.push(x as THREE.Mesh));
  return out;
};

describe('seed trees 9 Dec (block seeds grow a tree in their own colours and pattern)', () => {
  it('fits a single cell at each quarter turn, from the mound to the ripe fork', () => {
    const cell = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
    for (const id of blockSeeds) {
      for (const stage of STAGES) {
        const model = plantModel(id, stage);
        for (let turn = 0; turn < 4; turn++) {
          model.rotation.y = turn * Math.PI / 2;
          const box = new THREE.Box3().setFromObject(model, true);
          expect(cell.containsBox(box), id + stage).toBe(true);
          expect(box.min.y).toBe(0);
          expect(box.max.y).toBeCloseTo({ sprout: 0.475, small: 0.671, half: 1, full: 1 }[stage], 2);
        }
        // Any twist during a shake or brush stays inside the inscribed circle.
        let radius = 0;
        for (const mesh of meshesOf(model)) {
          const points = mesh.geometry.getAttribute('position');
          for (let i = 0; i < points.count; i++) radius = Math.max(radius, Math.hypot(points.getX(i), points.getZ(i)));
        }
        expect(radius).toBeLessThanOrEqual(.5);
        const crown = model.getObjectByName('crown') as THREE.Mesh;
        const stone = plantModel('stone_seed', stage).getObjectByName('crown') as THREE.Mesh;
        expect(crown.geometry).toBe(stone.geometry);
        expect(!!model.getObjectByName('fruit')).toBe(stage === 'full');
      }
    }
  });
  it('every block seed builds four stages: at most 3 meshes, the crown patterned, real blocks only when ripe', () => {
    expect(blockSeeds.length).toBeGreaterThanOrEqual(25);
    for (const id of blockSeeds) {
      for (const st of STAGES) {
        const ms = meshesOf(seedTreeModel(id, st));
        expect(ms.length, `${id} ${st}`).toBeLessThanOrEqual(3);
        const crown = ms.find((m) => m.name === 'crown');
        expect((crown?.material as THREE.MeshStandardMaterial | undefined)?.map, `${id} ${st}`).toBeTruthy();
        expect(ms.some((m) => m.name === 'fruit'), `${id} ${st}`).toBe(st === 'full');
      }
    }
  });
  it(`every stage stays within ${SEED_TREE_TRI_BUDGET} triangles; a full farm of 80 grown trees within 80 x the budget`, () => {
    let farm = 0;
    for (const id of blockSeeds) {
      for (const st of STAGES) expect(triangles(seedTreeModel(id, st)), `${id} ${st}`).toBeLessThanOrEqual(SEED_TREE_TRI_BUDGET);
    }
    for (let i = 0; i < 80; i++) farm += triangles(plantModel(blockSeeds[i % blockSeeds.length]!, 'full'));
    expect(farm).toBeLessThanOrEqual(80 * SEED_TREE_TRI_BUDGET);
    console.log(`seed trees: full farm of 80 = ${farm} triangles`);
  });
  it('copies share geometry and materials (so the realm and the farm instance them)', () => {
    const a = meshesOf(plantModel('stone_seed', 'full'));
    const b = meshesOf(plantModel('stone_seed', 'full'));
    a.forEach((m, i) => {
      expect(m.geometry).toBe(b[i]!.geometry);
      expect(m.material).toBe(b[i]!.material);
    });
  });
  it('the trunk is never near-black and every tree shape is used by some block seed', () => {
    for (const id of blockSeeds) expect(trunkColour(seedLook(id))).not.toMatch(/^(ink|outline|black)$/);
    expect(new Set(blockSeeds.map((id) => seedLook(id).tree)).size).toBe(6);
  });
});

describe('seed trees: every rank keeps its trunk', () => {
  it('rare, ultra rare and legendary block seeds still have the wood mesh (glints merge with the trunk)', () => {
    for (const id of ['glass_seed', 'lava_glass_seed', 'mossy_stone_seed', 'quartz_seed']) {
      for (const st of ['small', 'full'] as const) {
        let wood = false;
        seedTreeModel(id, st).traverse((o) => (wood ||= o.name === 'wood'));
        expect(wood, `${id} ${st}`).toBe(true);
      }
    }
  });
});

describe('seed trees: a rare tree looks like its rare seed', () => {
  const woodOf = (id: string, st: (typeof STAGES)[number]) => (seedTreeModel(id, st).getObjectByName('wood') as THREE.Mesh).geometry;
  /** The colours painted on the wood mesh above the soil and trunk (the leaves on top). */
  const topColours = (id: string, st: (typeof STAGES)[number]): Set<string> => {
    const g = woodOf(id, st), p = g.getAttribute('position'), c = g.getAttribute('color');
    const top = Math.max(...Array.from({ length: p.count }, (_, i) => p.getY(i))) - 0.02;
    const out = new Set<string>();
    for (let i = 0; i < p.count; i++) if (p.getY(i) >= top) out.add(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHexString());
    return out;
  };
  const golds = ['gold', 'butter'].map((n) => paletteColor(n as 'gold').slice(1));

  it('the leaves are golden exactly when the leaves of the seed picture are, in all four stages', () => {
    let golden = 0;
    for (const id of blockSeeds) {
      const want = seedRankMarks(getMaterialType(id).rank).goldLeaves;
      if (want) golden++;
      for (const st of STAGES) {
        const cs = [...topColours(id, st)];
        expect(cs.length, `${id} ${st}`).toBeGreaterThan(0);
        expect(cs.every((c) => golds.includes(c)), `${id} ${st} ${cs.join()}`).toBe(want);
        expect(cs.some((c) => golds.includes(c)), `${id} ${st} ${cs.join()}`).toBe(want);
      }
    }
    expect(golden).toBeGreaterThanOrEqual(26);
  });
  it('rare wears a silver collar, ultra rare a gold one, legendary a gold belt as well, in all four stages', () => {
    const silver = new THREE.Color(paletteColor('silver'));
    const ids = (rank: Rank) => blockSeeds.filter((id) => getMaterialType(id).rank === rank);
    const size = (id: string, st: (typeof STAGES)[number]) => woodOf(id, st).getAttribute('position').count;
    const hasSilver = (id: string, st: (typeof STAGES)[number]) => {
      const c = woodOf(id, st).getAttribute('color');
      return Array.from({ length: c.count }, (_, i) => i).some((i) => Math.abs(c.getX(i) - silver.r) + Math.abs(c.getZ(i) - silver.b) < 1e-4);
    };
    for (const st of STAGES) {
      const plain = size(ids('common')[0]!, st);
      for (const id of ids('rare')) expect(size(id, st) > plain && hasSilver(id, st), `${id} ${st}`).toBe(true);
      for (const id of ids('ultra_rare')) expect(size(id, st) > plain && !hasSilver(id, st), `${id} ${st}`).toBe(true);
      for (const id of ids('legendary')) expect(size(id, st), `${id} ${st}`).toBeGreaterThan(size(ids('ultra_rare')[0]!, st));
    }
  });
});
