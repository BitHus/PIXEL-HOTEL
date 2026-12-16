import { afterEach, describe, expect, it } from 'vitest';
import { tryNext, type StageView, type TryNextFacts } from '@pixel-hotel/shared';
import { nextLandGoals } from './tryNext3d.ts';
import { setStageView } from './stageStore.ts';
import { travelPins } from './travelMap3d.ts';

const ripe = { ripe: 3, growing: 0 };
const seeds = { potato: 1, turnip_seed: 3 };
const old: StageView = { staged: false, open: [], next: null };
const locked: StageView = { ...old, staged: true };
const opened: StageView = { ...locked, open: ['land'] };

describe('Try next land destinations', () => {
  afterEach(() => setStageView(null));

  it('only offers a ripe harvest when Travel shows the farm', () => {
    for (const stage of [old, locked, opened]) for (const oneWorld of [false, true]) {
      setStageView(stage);
      const pins = travelPins([{ place: 'farm', status: '', locked: null, here: false }], oneWorld,
        null, null, id => !stage.staged || stage.open.includes(id));
      const goals = nextLandGoals(ripe, seeds, stage, oneWorld);
      expect(goals.farm).toEqual(pins.some(p => p.id === 'farm') ? ripe : null);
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
