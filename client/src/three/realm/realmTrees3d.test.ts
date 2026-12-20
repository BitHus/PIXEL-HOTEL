import * as THREE from 'three';
import { REALM_CHUNK, realmLandmarks, type RealmTreeView } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { treeVariation } from '../models/trees.ts';
import { CHOP_REPEAT_MS, choppingTool, cropsNear, treesCovering, fallEase, fallMatrix, giantTreeKey, jiggleLean, markGiant, lookKeyOf, treeChunkBoxes, treeRayHit, treeSignature, treesByLook, trunkCellsOf, VIEW_CULL_PAD } from './realmTrees3d.ts';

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
  it('G2-2: the island giant (the hollow oak landmark tree) gets the giant art, willows their own, a planted tree on that column never', () => {
    expect(giantTreeKey({ gen: 1, seed: 7 })).toBeNull();
    let seen = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const col = giantTreeKey({ gen: 2, seed });
      const spot = realmLandmarks(2, seed).find((l) => l.def.spot === 'hollow_oak');
      if (!spot) {
        expect(col).toBeNull(); // this island has no old oak
        continue;
      }
      seen++;
      expect(col).toBe(`${spot.plot.x0},${spot.plot.z0}`);
      const [x, z] = col!.split(',').map(Number) as [number, number];
      const list = markGiant([tree(x, z), tree(x + 3, z), tree(x + 5, z, 'willow'), { ...tree(x, z), wild: false }], col);
      expect(list.map((t) => t.giant === true)).toEqual([true, false, false, false]);
      const looks = [...treesByLook(list, () => true).keys()].sort();
      expect(looks).toEqual(['giant:full:none', 'oak:full:none', 'willow:full:none']);
    }
    expect(seen).toBeGreaterThanOrEqual(6);
    expect(markGiant([tree(1, 1)], null)[0]!.giant).toBeUndefined();
  });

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

  it('TESTER 20 DEC B #5: a tree between the camera and a crop is found; one beside it or behind it is not', () => {
    // The crop on (10, 4, 10) (plant middle 10.5, 5.3, 10.5), like the trees; the camera south and a little above.
    const cam = new THREE.Vector3(10.5, 9, 24);
    const crop = { x: 10.5, y: 5.3, z: 10.5 };
    const front = tree(10, 14); // on the line from the camera to the crop
    const beside = tree(20, 14);
    const behind = tree(10, 6);
    const hid = treesCovering(cam, [crop], [front, beside, behind]);
    expect(hid.has(front.key)).toBe(true);
    expect(hid.has(beside.key)).toBe(false);
    expect(hid.has(behind.key)).toBe(false);
    expect(treesCovering(cam, [], [front]).size).toBe(0);
  });

  it('TESTER 20 DEC B #5: cropsNear keeps the plants near the avatar, nearest first, as plant middles', () => {
    const plants = { '3,4,3': {}, '1,4,1': {}, '40,4,40': {} };
    const pts = cropsNear(plants, { x: 0, y: 5, z: 0 });
    expect(pts).toEqual([{ x: 1.5, y: 5.3, z: 1.5 }, { x: 3.5, y: 5.3, z: 3.5 }]);
    expect(cropsNear(plants, null)).toEqual([]);
  });

  it('the empty hand (or an axe) chops; blocks and seeds do not', () => {
    expect(choppingTool(null)).toBe(true);
    expect(choppingTool('steel_axe')).toBe(true);
    expect(choppingTool('stone')).toBe(false);
    expect(choppingTool('oak_sapling')).toBe(false);
    expect(choppingTool('pickaxe')).toBe(false);
  });

  it('G2-1: treeChunkBoxes = per chunk the union of its trees (crown radius + height), holding every drawn tree', () => {
    const list = [tree(1, 1), tree(3, 1, 'pine', 'grown', 6), tree(1, 3, 'oak', 'stump'), tree(REALM_CHUNK + 2, 1)];
    const boxes = treeChunkBoxes(list, VIEW_CULL_PAD);
    expect([...boxes.keys()].sort()).toEqual(['0,0', '1,0']);
    const a = boxes.get('0,0')!;
    // The pine stands 2 higher: its crown top sets the box top; the stump's host top sets the bottom.
    expect(a.max.y).toBeGreaterThan(7 + 2);
    expect(a.min.y).toBeLessThanOrEqual(5);
    // Every tree's foot and crown middle lie inside its chunk box; a crown hangs over the chunk's lower border.
    for (const t of list) {
      const b = boxes.get(`${Math.floor(t.x / REALM_CHUNK)},${Math.floor(t.z / REALM_CHUNK)}`)!;
      expect(b.containsPoint(new THREE.Vector3(t.x + 0.5, t.y + 1, t.z + 0.5))).toBe(true);
    }
    expect(a.min.x).toBeLessThan(0);
    // Smaller than the old whole-height padded chunk box (0..grid height + 6, 4 blocks round).
    expect(a.max.y - a.min.y).toBeLessThan(20);
  });
});
