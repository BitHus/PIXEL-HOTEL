import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReadyThing } from '@pixel-hotel/shared';
import { setOnlineLinks, type OnlineLinks } from '../online/onlineLinks.ts';
import { createHomeGo } from './homeGo3d.ts';

const thing = (t: Partial<ReadyThing>): ReadyThing => ({ kind: 'brewing', item: null, name: '', state: '', count: 1, ...t });

describe('homeGo3d: a tap on a picture brings you there', () => {
  let square = true;
  let kind = 'hotel';
  let land = false;
  const goPlace = vi.fn();
  const openKind = vi.fn(async () => {});
  const visit = vi.fn();
  const openCommissions = vi.fn();
  const walkToPlants = vi.fn();
  const make = () => createHomeGo({
    places: { goPlace, openKind, dataPlaceIn: () => square, away: () => land, switching: false },
    roomKind: () => kind, tavern: { visit, openCommissions }, realm: { get active() { return land; }, get world() { return land ? 0 : null; }, walkToPlants },
    busy: () => false, arriving: () => false,
  });
  beforeEach(() => {
    vi.useFakeTimers();
    square = true; kind = 'hotel'; land = false;
    for (const f of [goPlace, openKind, visit, openCommissions, walkToPlants]) f.mockClear();
  });
  afterEach(() => { vi.useRealTimers(); setOnlineLinks(null); });

  it('walks to the barrel only once the tavern is in', async () => {
    make().go(thing({ uid: 7 }));
    expect(goPlace).toHaveBeenCalledWith('shop');
    await vi.advanceTimersByTimeAsync(500);
    expect(visit).not.toHaveBeenCalled();
    square = false; kind = 'shop';
    await vi.advanceTimersByTimeAsync(200);
    expect(visit).toHaveBeenCalledExactlyOnceWith(7);
  });

  it('in the tavern already: no trip, straight to the stove', () => {
    square = false; kind = 'shop';
    make().go(thing({ kind: 'cooking', uid: 9 }));
    expect(goPlace).not.toHaveBeenCalled();
    expect(visit).toHaveBeenCalledWith(9);
  });

  it('a second choice ends the wait of the first', async () => {
    const w = make();
    w.go(thing({ uid: 7 }));
    w.go(thing({ kind: 'land', cells: ['1,2,3'] }));
    land = true; square = false; kind = 'shop';
    await vi.advanceTimersByTimeAsync(300);
    expect(walkToPlants).toHaveBeenCalledWith(['1,2,3']);
    land = false;
    await vi.advanceTimersByTimeAsync(300);
    expect(visit).not.toHaveBeenCalled();
  });

  it('the gift box, the board and an old farm open directly', () => {
    const openGifts = vi.fn();
    setOnlineLinks({ openGifts } as unknown as OnlineLinks);
    const w = make();
    w.go(thing({ kind: 'gift' }));
    w.go(thing({ kind: 'commissions' }));
    w.go(thing({ kind: 'farm', room: 'cellar' }));
    expect(openGifts).toHaveBeenCalledOnce();
    expect(openCommissions).toHaveBeenCalledOnce();
    expect(openKind).toHaveBeenCalledWith('cellar');
  });
});
