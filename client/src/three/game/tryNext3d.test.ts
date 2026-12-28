import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownRoomMark } from './ownRoomSeen.ts';
import { tryNext, type StageView, type TryNextFacts } from '@pixel-hotel/shared';
import { goExplore, goToLand, nextLandGoals } from './tryNext3d.ts';
import { setStageView } from './stageStore.ts';
import { travelPins } from './travelMap3d.ts';

const ripe = { ripe: 3, growing: 0 };
const seeds = { potato: 1, turnip_seed: 3 };
const old: StageView = { staged: false, open: [], next: null };
const locked: StageView = { ...old, staged: true };
const opened: StageView = { ...locked, open: ['land'] };

describe('Try next land destinations', () => {
  afterEach(() => setStageView(null));

  it('uses the working garden door for starter seeds after cooking, keeping hidden map goals out', () => {
    setStageView(locked);
    const bag = { turnip: 1, potato: 1, turnip_seed: 3 };
    const goals = nextLandGoals(ripe, bag, locked, false, ripe, true);
    expect(goals).toMatchObject({ farm: null, land: null, supply: { go: 'land', crop: 'turnip' } });
    expect(goals.supply?.why).toContain('Plant your 3 turnip seeds');
    expect(goals.supply?.why).not.toContain('Seed Barrow');
    expect(nextLandGoals(null, bag, locked, false, null, false).supply?.go).toBe('square');
    expect(nextLandGoals(null, { turnip: 3 }, locked, false, null, true).supply).toMatchObject({ go: 'square', crop: 'potato' });
  });

  it('only offers a ripe harvest when Travel shows the farm', () => {
    for (const stage of [old, locked, opened]) for (const oneWorld of [false, true]) {
      setStageView(stage);
      const pins = travelPins([{ place: 'farm', status: '', locked: null, here: false }], oneWorld,
        null, null, id => !stage.staged || stage.open.includes(id));
      const goals = nextLandGoals(ripe, seeds, stage, oneWorld);
      expect(goals.farm).toEqual(pins.some(p => p.id === 'farm' && !p.staged) ? ripe : null); // BIG-ALL-8: a staged place is a cloud, not a way
      expect(goals.supply?.go).toBe(stage === locked ? 'square' : 'land');
    }
  });

  it('waits for both the latest save and the Travel stage filter to open land', () => {
    expect(nextLandGoals(ripe, seeds, locked)).toMatchObject({ farm: null, supply: { go: 'square' } });
    setStageView(locked);
    expect(nextLandGoals(ripe, seeds, opened)).toMatchObject({ farm: null, supply: { go: 'square' } });
  });

  it('fills the third slot with a reachable quest when the old farm is hidden', () => {
    const facts: TryNextFacts = {
      now: 50, commissions: null, brews: [{ readyAt: 0 }], cooks: [{ readyAt: 0 }], farm: ripe, book: [], gear: [],
      quests: [{ text: 'Serve guests', progress: 1, target: 3, claimed: false, ready: false }],
    };
    const loops = (stage: StageView, oneWorld: boolean) =>
      tryNext({ ...facts, ...nextLandGoals(ripe, { carrot: 3 }, stage, oneWorld) }).map(g => g.loop);
    expect(loops(old, false)).toEqual(['brew', 'cook', 'plant']);
    expect(loops(opened, true)).toEqual(['brew', 'cook', 'quest']);
    expect(loops(locked, false)).toEqual(['brew', 'cook', 'quest']);
  });
});

describe('FH-C1 land plants in Try next and the welcome card', () => {
  it('passes the land counts only while the land is open', () => {
    const land = { ripe: 2, growing: 0 };
    expect(nextLandGoals(null, {}, old, false, land).land).toEqual(land);
    expect(nextLandGoals(null, {}, locked, false, land).land).toBeNull();
    expect(nextLandGoals(null, {}, old, false).land).toBeNull();
    expect(tryNext({ now: 0, commissions: null, brews: [], cooks: [], quests: [], book: [], gear: [], ...nextLandGoals(null, {}, old, false, land) })[0]).toMatchObject({ go: 'land' });
  });

  it('goToLand says the garden door when the land door is on, else opens the Travel map', () => {
    const calls: string[] = [];
    const panels = { close: () => calls.push('close'), show: (n: string) => calls.push(`show:${n}`) } as unknown as Parameters<typeof goToLand>[0]['panels'];
    const toast = ((t: string) => calls.push(t)) as unknown as Parameters<typeof goToLand>[0]['toast'];
    goToLand({ panels, toast, landDoor: true }, 'then punch the ripe plants');
    goToLand({ panels, toast, landDoor: false });
    expect(calls).toEqual(['close', 'Take the garden door in your tavern, then punch the ripe plants.', 'show:travel', 'Pick Your land on the map, then plant your seeds.']);
  });
});

describe('27 DEC places never tried', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('Go picks the place on the map, opens the room list, or taps the Online tile', () => {
    const sent: unknown[] = [];
    vi.stubGlobal('window', { dispatchEvent: (e: CustomEvent) => sent.push([e.type, e.detail]) });
    const click = vi.fn();
    const tile = () => ({ click }) as unknown as HTMLElement;
    goExplore('crypt', tile);
    goExplore('hotel', tile);
    expect(sent).toEqual([['travel-pick', 'crypt'], ['travel-rooms', null]]);
    goExplore('plank_peg', tile); // 28 DEC: the chairs' stall, marked on the town map
    expect(sent.at(-1)).toEqual(['travel-pick', 'plank_peg']);
    expect(click).not.toHaveBeenCalled();
    goExplore('online', tile);
    expect(click).toHaveBeenCalledOnce();
  });
  it('remembers the own room once, also after a reload, and no other room', () => {
    const data = new Map<string, string>();
    const store = { get: (k: string) => data.get(k) ?? null, set: vi.fn((k: string, v: string) => !!data.set(k, v)) };
    const mark = ownRoomMark(store);
    mark(4, undefined);
    mark(4, 7);
    expect(data.size).toBe(0);
    mark(7, 7);
    mark(7, 7);
    ownRoomMark(store)(7, 7);
    expect(store.set).toHaveBeenCalledOnce();
  });
});
