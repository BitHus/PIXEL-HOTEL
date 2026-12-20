import { describe, expect, it, vi } from 'vitest';
import { Scene } from 'three';
import {
  buySeeds, createNewPlayer, onSquareTavernDoor, squarePath, squareScene, squareTavernArrival,
  squareView, stallFront, squareLookup, squareViewItems, type GameAPI, type GameState,
} from '@pixel-hotel/shared';
import { doorIntentFresh, doorStep } from '../game/doorIntent.ts';
import { createPublicGuard } from '../hotel/publicGuard.ts';
import { OwnAvatar3d } from '../people/ownAvatar.ts';
import { seedCountIncreased, tavernDoorTarget, walkFromSeeds } from './seedReturn.ts';

const barrow = (s: GameState) => squareView(s).stalls.find(v => v.id === 'seed_barrow')!;
const start = stallFront('seed_barrow')!;
const square = squareScene();
const keeper = () => new OwnAvatar3d(new Scene(), createNewPlayer(undefined, 0).look, start);
const advance = (me: OwnAvatar3d) => {
  for (let n = 0; n < 800 && me.c.walking; n++) me.update(.05, n * .05);
  expect(me.c.walking).toBe(false);
};

describe('Walk back after buying seeds', () => {
  it('requires an increase of the chosen seed at this stall, including when a pack is bought', () => {
    const s = createNewPlayer(undefined, 0);
    s.player.materials.turnip_seed = 0;
    const picked = barrow(s).rows.find(r => r.id === 'turnip_seed')!;
    expect(picked.owned).toBe(0);
    expect(seedCountIncreased(picked, barrow(s))).toBe(false);
    expect(seedCountIncreased(picked, barrow(buySeeds(s, 'potato_seed', 1, 1)!))).toBe(false);
    for (const qty of [1, 5]) {
      const after = buySeeds(s, 'turnip_seed', qty, 1)!;
      const v = barrow(after);
      expect(seedCountIncreased(picked, v)).toBe(true);
      expect(seedCountIncreased(picked, { ...v, id: 'odd_shelf' })).toBe(false);
      expect(seedCountIncreased(picked, { ...v, open: false })).toBe(false);
      expect(seedCountIncreased(v.rows.find(r => r.id === picked.id)!, v)).toBe(false);
      expect(after.player.wallet.gems).toBe(s.player.wallet.gems - qty * picked.price);
    }
  });

  it('can walk both ways and offers the door without entering', async () => {
    expect(squarePath(square, squareTavernArrival(), start)?.at(-1)).toEqual(start);
    const me = keeper();
    const api = {} as GameAPI;
    const guard = createPublicGuard(api);
    guard.enter(square, () => me.pos, { lookup: squareLookup, viewItems: squareViewItems(square), anchor: squareTavernArrival() });
    const arrived = vi.fn();
    await walkFromSeeds(api, me, () => true, vi.fn(), arrived);
    expect(arrived).not.toHaveBeenCalled();
    advance(me);
    expect(arrived).toHaveBeenCalledOnce();
    guard.exit();
    expect(onSquareTavernDoor(me.pos)).toBe(true);
    const still = { leaning: false, dtMs: 16, walking: false };
    const armed = doorStep(doorIntentFresh(), { ...still, key: null });
    expect(doorStep(armed.s, { ...still, key: 'tavern' })).toMatchObject({ offer: true, go: false });
  });

  it('yields to another walk on the way and while awaiting a slow path', async () => {
    for (const pending of [true, false]) {
      const me = keeper();
      const path = squarePath(square, start, tavernDoorTarget())!;
      const arrived = vi.fn();
      const trip = walkFromSeeds({ walk: async () => path }, me, () => true, vi.fn(), arrived);
      if (!pending) {
        await trip;
        me.update(.1, 0);
        expect(me.c.walking).toBe(true);
      }
      const other = stallFront('plank_peg')!;
      me.follow(squarePath(square, me.pos, other)!);
      await trip;
      advance(me);
      expect(me.pos).toEqual(other);
      expect(arrived).not.toHaveBeenCalled();
      expect(onSquareTavernDoor(me.pos)).toBe(false);
    }
  });

  it('ignores a stale path and reports a blocked path only while still there', async () => {
    const me = keeper();
    const blocked = vi.fn();
    await walkFromSeeds({ walk: async to => squarePath(square, start, to) }, me, () => false, blocked);
    await walkFromSeeds({ walk: async () => null }, me, () => false, blocked);
    expect(me.c.walking).toBe(false);
    expect(blocked).not.toHaveBeenCalled();
    await walkFromSeeds({ walk: async () => null }, me, () => true, blocked);
    expect(blocked).toHaveBeenCalledOnce();
  });
});
