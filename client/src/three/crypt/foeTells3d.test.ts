import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DUNGEON_BLOCK, foeMoveReaches, type FoeMove } from '@pixel-hotel/shared';
import { foeTell } from './foeTells3d.ts';
import { blotGeo } from './inkBlot3d.ts';
import { WardFx3d } from './wardFx3d.ts';

const U = DUNGEON_BLOCK;
const move = (kind: FoeMove['kind'], more: Partial<FoeMove> = {}): FoeMove => ({ kind, dx: 1, dy: 0, x: 200, y: 100, ...more });
const foe = (kind: 'slime' | 'skeleton' | 'bat' | 'lid_warden' | 'bell_keeper' | 'bite_book' | 'ink_spirit') => ({ kind, windupMs: 300, hp: 5, x: 100, y: 100 });

describe('foeTell: the shape on the floor is where the rule hits', () => {
  it('a circle on the landing spot, a cone at the enemy, a lane from it to its end', () => {
    expect(foeTell(foe('slime'), move('leap'), foe('slime'), 0.5)).toMatchObject({ shape: 0, x: 200 / U, z: 100 / U, k: 0.5 });
    expect(foeTell(foe('skeleton'), move('sweep'), foe('skeleton'), 0.5)).toMatchObject({ shape: 1, x: 100 / U, fixed: false });
    expect(foeTell(foe('skeleton'), move('sweep', { locked: true }), foe('skeleton'), 0.5)!.fixed).toBe(true);
    expect(foeTell(foe('bat'), move('dive'), foe('bat'), 0.5)).toMatchObject({ shape: 2, len: 100 / U });
  });

  it('its size is the reach of the rule', () => {
    const slime = foeTell(foe('slime'), move('leap'), foe('slime'), 1)!;
    const bat = foeTell(foe('bat'), move('dive'), foe('bat'), 1)!;
    const bone = foeTell(foe('skeleton'), move('sweep'), foe('skeleton'), 1)!;
    for (const [d, inside] of [[-1, true], [1, false]] as const) {
      expect(foeMoveReaches(foe('slime'), move('leap'), { x: 200 + slime.w * U + d, y: 100 })).toBe(inside);
      expect(foeMoveReaches(foe('bat'), move('dive'), { x: 150, y: 100 + bat.w * U + d })).toBe(inside);
      expect(foeMoveReaches(foe('skeleton'), move('sweep'), { x: 100 + bone.len * U + d, y: 100 })).toBe(inside);
    }
  });

  it('the crack, the toll and its ring too; the ring has a safe middle', () => {
    const crack = foeTell(foe('lid_warden'), move('quake'), foe('lid_warden'), 1)!;
    expect(crack).toMatchObject({ shape: 2, fixed: false });
    expect(foeTell(foe('lid_warden'), move('quake', { locked: true }), foe('lid_warden'), 1)!.fixed).toBe(true);
    // Its ends too: no damage past the drawn end, none behind the warden.
    const end = 100 + crack.len * U;
    for (const [x, inside] of [[end - 1, true], [end + 1, false], [101, true], [99, false]] as const) expect(foeMoveReaches(foe('lid_warden'), move('quake'), { x, y: 100 })).toBe(inside);
    const toll = foeTell(foe('bell_keeper'), move('toll'), foe('bell_keeper'), 1)!;
    const ring = foeTell(foe('bell_keeper'), move('ring'), foe('bell_keeper'), 1)!;
    expect([toll.shape, ring.shape]).toEqual([0, 3]);
    for (const [d, inside] of [[-1, true], [1, false]] as const) {
      expect(foeMoveReaches(foe('lid_warden'), move('quake'), { x: 150, y: 100 + crack.w * U + d })).toBe(inside);
      expect(foeMoveReaches(foe('bell_keeper'), move('toll'), { x: 100 + toll.w * U + d, y: 100 })).toBe(inside);
      expect(foeMoveReaches(foe('bell_keeper'), move('ring'), { x: 100 + ring.w * U + d, y: 100 })).toBe(inside);
      expect(foeMoveReaches(foe('bell_keeper'), move('ring'), { x: 100 + toll.w * U + d, y: 100 })).toBe(!inside);
    }
  });

  it('LIBRARY FOES: the blot is a circle where the ink lands, the bite a short lane, both as big as the rule', () => {
    const ink = foeTell(foe('ink_spirit'), move('lob'), foe('ink_spirit'), 0.5)!;
    expect(ink).toMatchObject({ shape: 0, x: 200 / U, z: 100 / U });
    const book = foeTell(foe('bite_book'), move('dive'), foe('bite_book'), 0.5)!;
    expect(book).toMatchObject({ shape: 2, len: 100 / U });
    for (const [d, inside] of [[-1, true], [1, false]] as const) {
      expect(foeMoveReaches(foe('ink_spirit'), move('lob'), { x: 200 + ink.w * U + d, y: 100 })).toBe(inside);
      expect(foeMoveReaches(foe('bite_book'), move('dive'), { x: 150, y: 100 + book.w * U + d })).toBe(inside);
    }
    // What stays on the floor is never wider than what hurt.
    const g = blotGeo().getAttribute('position');
    for (let i = 0; i < g.count; i++) expect(Math.hypot(g.getX(i), g.getZ(i))).toBeLessThanOrEqual(ink.w + 1e-6);
  });

  it('nothing without a blow, broken off, or dead', () => {
    expect(foeTell(foe('slime'), undefined, foe('slime'), 0)).toBeNull();
    expect(foeTell({ ...foe('slime'), windupMs: 0 }, move('leap'), foe('slime'), 0)).toBeNull();
    expect(foeTell({ ...foe('slime'), hp: 0 }, move('leap'), foe('slime'), 0)).toBeNull();
  });
});

describe('WardFx3d', () => {
  it('shows with the ward, breaks when it is spent, then is gone', () => {
    const scene = new THREE.Scene();
    const w = new WardFx3d(scene);
    const mesh = scene.children[0]!;
    const at = { x: 1, z: 1 };
    w.update(0.1, 1, false, at, false);
    expect(mesh.visible).toBe(false);
    w.update(0.1, 1.1, true, at, false);
    expect(mesh.visible).toBe(true);
    w.spend(1.2);
    w.update(0.1, 1.3, false, at, false);
    expect(mesh.visible).toBe(true);
    w.update(0.1, 2, false, at, false);
    expect(mesh.visible).toBe(false);
  });
});
