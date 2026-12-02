import * as THREE from 'three';
import { REALM_CHUNK, type RealmTreeView } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { treeVariation } from '../models/trees.ts';
import { CHOP_REPEAT_MS, choppingTool, fallEase, fallMatrix, jiggleLean, lookKeyOf, treeRayHit, treeSignature, treesByLook, trunkCellsOf } from './realmTrees3d.ts';

const tree = (x: number, z: number, kind = 'oak', stage: RealmTreeView['stage'] = 'grown', y = 4): RealmTreeView => ({
  key: `${x},${y},${z}`,
  x,
  y,
  z,
  kind: kind as RealmTreeView['kind'],
  wild: true,
  stage,
  hits: 0,
  readyInMs: 0,
  blocksUp: stage === 'grown' || stage === 'young' ? 2 : 1,
});

describe('realm trees 3D (WG2)', () => {
  it('groups trees by look (one InstancedMesh each) and keeps only the chunks in view', () => {
    const list = [tree(1, 1), tree(3, 1), tree(5, 1, 'pine'), tree(1, 3, 'oak', 'stump'), tree(REALM_CHUNK + 2, 1)];
    const all = treesByLook(list, () => true);
    expect([...all.keys()].sort()).toEqual(['oak:full:none', 'oak:stump:none', 'pine:full:none']);
    expect(all.get('oak:full:none')!.trees).toHaveLength(3);
    const first = treesByLook(list, (cx, cz) => cx === 0 && cz === 0);
    expect(first.get('oak:full:none')!.trees).toHaveLength(2); // the tree in chunk 1 is out of view
    expect(lookKeyOf({ kind: 'fruit', stage: 'young', fruit: 'rowan' })).toBe('fruit:young:rowan');
  });

  it('trunk cells: 1..blocksUp above the host (a stump and a sprout fill one)', () => {
    const cells = trunkCellsOf([tree(2, 2), tree(6, 6, 'oak', 'stump')]);
    expect([...cells].sort()).toEqual(['2,5,2', '2,6,2', '6,5,6']);
  });

  it('the signature changes with a stage, not with the hit count', () => {
    const a = tree(2, 2);
    expect(treeSignature([a])).toBe(treeSignature([{ ...a, hits: 3 }]));
    expect(treeSignature([a])).not.toBe(treeSignature([{ ...a, stage: 'stump' }]));
  });

  it('fall and jiggle curves stay in range and end at rest', () => {
    expect(fallEase(0)).toBe(0);
    expect(fallEase(1)).toBe(1);
    expect(fallEase(2)).toBe(1);
    expect(fallEase(0.5)).toBeLessThan(0.5); // slow start
    expect(jiggleLean(0)).toBe(0);
    expect(jiggleLean(1)).toBe(0);
    for (let k = 0; k <= 1; k += 0.05) expect(Math.abs(jiggleLean(k))).toBeLessThanOrEqual(0.07);
    expect(CHOP_REPEAT_MS).toBeGreaterThanOrEqual(400);
  });

  it('a fall tips the crown toward the given direction and keeps the foot on the host', () => {
    const v = treeVariation(3, 3);
    const m = fallMatrix(3.5, 5, 3.5, v, 1, 0, 1, new THREE.Matrix4());
    const top = new THREE.Vector3(0, 2, 0).applyMatrix4(m);
    const foot = new THREE.Vector3(0, 0, 0).applyMatrix4(m);
    expect(foot.x).toBeCloseTo(3.5);
    expect(foot.y).toBeCloseTo(5);
    expect(top.x).toBeGreaterThan(4.5); // lies toward +x
    expect(top.y).toBeLessThan(5.8);
  });

  it('a ray down onto a tree hits it; a ray past it does not', () => {
    const t = tree(4, 4);
    const down = new THREE.Ray(new THREE.Vector3(4.5, 30, 4.5), new THREE.Vector3(0, -1, 0));
    const hit = treeRayHit(down, [t, tree(10, 10)]);
    expect(hit?.tree.key).toBe(t.key);
    expect(hit!.t).toBeLessThan(30 - 5); // the crown is hit above the host's top
    const past = new THREE.Ray(new THREE.Vector3(20.5, 30, 20.5), new THREE.Vector3(0, -1, 0));
    expect(treeRayHit(past, [t])).toBeNull();
  });

  it('the empty hand (or an axe) chops; blocks and seeds do not', () => {
    expect(choppingTool(null)).toBe(true);
    expect(choppingTool('steel_axe')).toBe(true);
    expect(choppingTool('stone')).toBe(false);
    expect(choppingTool('oak_sapling')).toBe(false);
    expect(choppingTool('pickaxe')).toBe(false);
  });
});
