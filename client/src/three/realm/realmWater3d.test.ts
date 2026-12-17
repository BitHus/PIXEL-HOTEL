// REALM WATER 3D: every water refusal has friendly words; the bucket is its own tool kind (never a block or a punch).
import { describe, expect, it, vi } from 'vitest';
import { newGrid, type Face, type RealmCell } from '@pixel-hotel/shared';
import { BUCKET_TOOL, createRealmWater3d, WATER_REFUSALS, type RealmWater3dHooks } from './realmWater3d.ts';
import { toolKind } from './realmInput3d.ts';

describe('realm water play', () => {
  it('says something friendly for every water problem the rules can give', () => {
    for (const p of ['leaks', 'holds_water', 'scoop_top', 'too_deep', 'water_cap', 'body_cap', 'no_water', 'no_bucket', 'bucket_empty', 'bucket_full', 'too_small', 'reach', 'taken', 'tree', 'protected']) {
      expect(WATER_REFUSALS[p], p).toBeTruthy();
      expect(WATER_REFUSALS[p]).not.toMatch(/_/); // never an id
    }
    expect(WATER_REFUSALS.cooldown).toBe('');
  });

  it('the bucket is a tool of its own', () => {
    expect(toolKind(BUCKET_TOOL)).toBe('bucket');
    expect(toolKind(null)).toBe('fist');
    expect(toolKind('stone')).toBe('block');
  });
});

describe('casting from a water gauge', () => {
  async function approach(secondWalk = false) {
    const grid = newGrid(2, 17, 16);
    const post: Face = { x: grid.x0 + 5, y: 7, z: grid.z0 + 5, n: [0, 1, 0] };
    const bobber = { x: post.x + 1, y: 5, z: post.z };
    const bank = { x: post.x + 2, y: 6, z: post.z };
    const realmFish = vi.fn()
      .mockResolvedValueOnce({ kind: 'walk', path: [{ ...bank, x: bank.x + 1 }, bank] })
      .mockResolvedValueOnce(secondWalk
        ? { kind: 'walk', path: [bank] }
        : { kind: 'cast', bobber, water: { tier: 'small_pond' } });
    const castAt = vi.fn(), toast = vi.fn(), bagChanged = vi.fn();
    const gaugeCast = vi.fn((): RealmCell | null => bobber);
    let walking = false;
    const follow = vi.fn((_path: RealmCell[], _arrive: () => void) => { walking = true; });
    const walker = { get walking() { return walking; }, follow, faceTo: vi.fn() };
    const water = createRealmWater3d({
      api: { realmFish }, pond: { fishing: false, bait: () => undefined, castAt },
      gaugeCast, walker: () => walker, grid: () => grid, active: () => true,
      toast, bagChanged,
    } as unknown as RealmWater3dHooks);
    const tap = () => water.tap(post, null, false);
    expect(tap()).toBe(true);
    await Promise.resolve();
    expect(water.busy).toBe(false);
    expect(follow).toHaveBeenCalledTimes(1);
    const arrive = async () => {
      walking = false;
      follow.mock.calls[0]![1]();
      await Promise.resolve();
    };
    return { tap, arrive, realmFish, castAt, toast, gaugeCast, follow, bagChanged };
  }

  it('consumes a second tap during the walk without casting ahead of the avatar', async () => {
    const h = await approach();
    expect(h.tap()).toBe(true);
    expect(h.realmFish).toHaveBeenCalledTimes(1);
    expect(h.castAt).not.toHaveBeenCalled();
    await h.arrive();
    expect(h.realmFish).toHaveBeenCalledTimes(2);
    expect(h.castAt).toHaveBeenCalledTimes(1);
  });

  it('leaves bait alone when the player puts the rod away before arrival', async () => {
    const h = await approach();
    h.gaugeCast.mockReturnValue(null);
    await h.arrive();
    expect(h.realmFish).toHaveBeenCalledTimes(1);
    expect(h.castAt).not.toHaveBeenCalled();
    expect(h.bagChanged).not.toHaveBeenCalled();
  });

  it('explains an unreachable cast instead of following a second walk', async () => {
    const h = await approach(true);
    await h.arrive();
    expect(h.realmFish).toHaveBeenCalledTimes(2);
    expect(h.follow).toHaveBeenCalledTimes(1);
    expect(h.castAt).not.toHaveBeenCalled();
    expect(h.toast).toHaveBeenCalledWith(WATER_REFUSALS.reach);
  });
});
