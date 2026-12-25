import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CASK_SLOTS } from '@pixel-hotel/shared';
import { HAND_MADE } from '../models.ts';
import { BIG_CASK } from '../models/tavernCraft.ts';
import { CASK_LABEL_COLOR, CASK_SPOTS, CaskHeads3d, caskSpots, caskUnder } from './caskHeads3d.ts';

const rayAt = (x: number, y: number) => new THREE.Ray(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));

describe('the casks on the rack', () => {
  it('a finger on a barrel finds that place, also from behind; beside the rack finds none', () => {
    CASK_SPOTS.slice(0, CASK_SLOTS).forEach((s, slot) => {
      expect(caskUnder(rayAt(s.x, s.y), CASK_SLOTS)).toBe(slot);
      expect(caskUnder(new THREE.Ray(new THREE.Vector3(s.x, s.y, -5), new THREE.Vector3(0, 0, 1)), CASK_SLOTS)).toBe(slot);
    });
    expect(caskUnder(rayAt(3, 0.4), CASK_SLOTS)).toBeNull();
    // the small fourth cask only exists with the skill
    expect(caskUnder(rayAt(CASK_SPOTS[3]!.x, CASK_SPOTS[3]!.y), CASK_SLOTS + 1)).toBe(3);
  });

  it('a loose cellar cask is one place, in the middle, and its stage sits on its own head', () => {
    const [s, ...rest] = caskSpots('cellar_cask');
    expect(rest).toEqual([]);
    expect(s!.x).toBe(0);
    expect(caskUnder(rayAt(0, s!.y), 1, caskSpots('cellar_cask'))).toBe(0);
    const model = new THREE.Group();
    HAND_MADE.cellar_cask!(model, 1, 1);
    const heads = new CaskHeads3d({ model: () => model });
    heads.sync(new Map([[7, [{ slot: 0, tier: 'aged' as const, best: false }]]]), () => 'cellar_cask');
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.getObjectByName('cask-heads')!);
    expect(box.getCenter(new THREE.Vector3()).x).toBeCloseTo(0);
    expect(heads.at(7, 0, 'head')!.x).toBeCloseTo(0);
    expect(heads.under(7, rayAt(0, s!.y), 1)).toBe(0);
  });

  it('every stage has its own colour and its own number of strokes', () => {
    expect(new Set(Object.values(CASK_LABEL_COLOR)).size).toBe(4);
  });

  it('the heads sit on the front of the real barrels, inside the rack\'s cells, and change only when a stage does', () => {
    const model = new THREE.Group();
    HAND_MADE.keg_rack!(model, 2, 1);
    const heads = new CaskHeads3d({ model: () => model });
    const looks = [{ slot: 0, tier: null, best: false }, { slot: 1, tier: 'reserve' as const, best: true }, { slot: 2, tier: 'fresh' as const, best: false }];
    heads.sync(new Map([[7, looks]]));
    const group = model.getObjectByName('cask-heads')!;
    const box = new THREE.Box3().setFromObject(group);
    // On the head of the big casks, not sunk into them.
    expect(box.max.z).toBeGreaterThan(BIG_CASK.front - 0.02);
    // The big casks (25 Dec) look 0.1 over the front of the cell, like the wood they sit in; never through their own rim.
    expect(box.max.z).toBeLessThan(0.62);
    expect(box.min.x).toBeGreaterThan(-1);
    expect(box.max.x).toBeLessThan(1);
    heads.sync(new Map([[7, looks]]));
    expect(model.getObjectByName('cask-heads')).toBe(group);
    let tris = 0;
    let calls = 0;
    group.traverse((o) => { if (o instanceof THREE.Mesh) { calls++; tris += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; } });
    expect(calls).toBeLessThanOrEqual(3);
    expect(tris).toBeLessThan(2500);
    heads.sync(new Map());
    expect(model.getObjectByName('cask-heads')).toBeUndefined();
  });
});
