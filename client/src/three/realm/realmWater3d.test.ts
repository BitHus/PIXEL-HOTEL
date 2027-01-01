// REALM WATER 3D: every water refusal has friendly words; the bucket is its own tool kind (never a block or a punch).
import { describe, expect, it, vi } from 'vitest';
import { newGrid, R_WATER, setCell, type Face, type RealmCell } from '@pixel-hotel/shared';
import { BUCKET_TOOL, createRealmWater3d, WATER_REFUSALS, type RealmWater3dHooks } from './realmWater3d.ts';
import { toolKind } from './realmInput3d.ts';

describe('realm water play', () => {
  it('says something friendly for every water problem the rules can give', () => {
    for (const p of ['leaks', 'holds_water', 'scoop_top', 'too_deep', 'water_cap', 'body_cap', 'no_water', 'running_water', 'no_bucket', 'bucket_empty', 'bucket_full', 'too_small', 'reach', 'taken', 'tree', 'protected']) {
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
        : { kind: 'cast', bobber, water: { tier: 'small_pond', stocked: ['mudfin'] } });
    const castAt = vi.fn(), toast = vi.fn(), bagChanged = vi.fn();
    const gaugeCast = vi.fn((): RealmCell | null => bobber);
    let walking = false;
    const follow = vi.fn((_path: RealmCell[], _arrive: () => void) => { walking = true; });
    const walker = { get walking() { return walking; }, follow, faceTo: vi.fn() };
    const water = createRealmWater3d({
      api: { realmFish }, pond: { fishing: false, ready: () => true, bait: () => undefined, castAt },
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
    expect(h.castAt).toHaveBeenCalledWith(expect.objectContaining({ stocked: ['mudfin'] }));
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

describe('BUCKET 18 DEC: a scoop re-reads the realm so the runoff follows', () => {
  function play(res: object, flowAfter: number) {
    const grid = newGrid(2, 17, 16);
    let flow = 6;
    const refresh = vi.fn(async () => { flow = flowAfter; });
    const toast = vi.fn(), bagChanged = vi.fn();
    const water = createRealmWater3d({
      api: { getRealmBucket: async () => ({ owned: true, water: 0 }), realmFill: vi.fn(async () => res) },
      grid: () => grid, walker: () => ({ faceTo: vi.fn() }), water: () => ({ changed: vi.fn(), flowCount: () => flow, flowsAt: () => false }),
      fx: () => null, active: () => true, sound: vi.fn(), toast, bagChanged, refresh,
    } as unknown as RealmWater3dHooks);
    return { water, refresh, toast, bagChanged };
  }
  const hit: Face = { x: 3, y: 5, z: 3, n: [0, 1, 0] };
  const flush = () => new Promise((r) => setTimeout(r, 0));

  it('a scooped source drains its stream (refresh with the changed chunks, a short toast)', async () => {
    const h = play({ kind: 'filled', cell: hit, natural: false, bucket: 1, changed: [{ cx: 0, cz: 0 }] }, 0);
    await h.water.sync();
    h.water.tap(hit, BUCKET_TOOL, false);
    await flush();
    expect(h.refresh).toHaveBeenCalledWith([{ cx: 0, cz: 0 }]);
    expect(h.toast).toHaveBeenCalledWith('The stream it fed dries up.');
    expect(h.water.slot()).toEqual({ full: true });
  });

  it('natural water that stays changes no chunk: no re-read, no toast', async () => {
    const h = play({ kind: 'filled', cell: hit, natural: true, bucket: 1, changed: [] }, 6);
    await h.water.sync();
    h.water.tap(hit, BUCKET_TOOL, false);
    await flush();
    expect(h.refresh).not.toHaveBeenCalled();
    expect(h.toast).not.toHaveBeenCalled();
    expect(h.bagChanged).toHaveBeenCalled();
  });

  it('a natural puddle says it is gone', async () => {
    const h = play({ kind: 'filled', cell: hit, natural: false, puddle: true, bucket: 1, changed: [{ cx: 0, cz: 0 }] }, 6);
    await h.water.sync();
    h.water.tap(hit, BUCKET_TOOL, false);
    await flush();
    expect(h.toast).toHaveBeenCalledWith('You scooped up the puddle.');
  });
});

describe('SWIM 26 DEC: who takes a tap on water', () => {
  it('a short walk during cooldown cannot spend bait after stopping on own land', () => {
    const grid = newGrid(2, 17, 16);
    const hit: Face = { x: grid.x0 + 5, y: 7, z: grid.z0 + 5, n: [0, 1, 0] };
    setCell(grid, hit.x, hit.y, hit.z, R_WATER);
    const walker = { walking: false };
    let open = false;
    const delayed: Array<() => void> = [];
    const bait = vi.fn();
    const realmFish = vi.fn(async () => ({ kind: 'refused', problem: 'cooldown' }));
    const water = createRealmWater3d({
      api: { realmFish }, rodHeld: () => true,
      pond: { fishing: false, bait, ready(go?: () => void) {
        if (!open && go) delayed.push(go);
        return open;
      } },
      grid: () => grid, walker: () => walker, active: () => true, toast: vi.fn(),
    } as unknown as RealmWater3dHooks);
    expect(water.tap(hit, null, false)).toBe(true);
    walker.walking = true;
    walker.walking = false;
    open = true;
    delayed.forEach(go => go());
    expect(realmFish).not.toHaveBeenCalled();
    expect(bait).not.toHaveBeenCalled();
    water.tap(hit, null, false);
    expect(realmFish).toHaveBeenCalledOnce();
  });

  it('the rod casts; an empty hand or a block leaves the tap to the swimmer', () => {
    const grid = newGrid(2, 17, 16);
    const hit: Face = { x: grid.x0 + 5, y: 7, z: grid.z0 + 5, n: [0, 1, 0] };
    setCell(grid, hit.x, hit.y, hit.z, R_WATER);
    let rod = false;
    const realmFish = vi.fn(async () => ({ kind: 'refused', problem: 'cooldown' }));
    const water = createRealmWater3d({
      api: { realmFish }, pond: { fishing: false, ready: () => true, bait: () => undefined }, rodHeld: () => rod,
      grid: () => grid, walker: () => null, active: () => true, toast: vi.fn(),
    } as unknown as RealmWater3dHooks);
    expect(water.tap(hit, null, false)).toBe(false);
    expect(water.tap(hit, 'stone', false)).toBe(false);
    expect(realmFish).not.toHaveBeenCalled();
    rod = true;
    expect(water.tap(hit, null, false)).toBe(true);
    expect(realmFish).toHaveBeenCalledTimes(1);
  });
});
