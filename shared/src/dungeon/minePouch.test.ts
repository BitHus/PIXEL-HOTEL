import { describe, expect, it } from 'vitest';
import { DROP_LIFE_MS } from '../config.ts';
import { giveBasicTools } from '../toolNeed.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import { firstSurprisePending, grantRunSurprises } from '../surpriseGrant.ts';
import type { GameState } from '../gameState.ts';
import { finishRun, startMine } from './bank.ts';
import { actionMeaning } from './combat.ts';
import { hidePouches, pouchInReach, pouchNodeKind, pouchOnBreak } from './minePouch.ts';
import { digCellCenter } from './mineStep.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';

const cave = (seed: number, first = false, depth = 1): DungeonRun => ({ ...newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth, pouches: { first } }), enemies: [] });
const quiet = (r: DungeonRun): DungeonRun => ({ ...r, dig: { ...r.dig!, hazards: [] } });
/** Breaks a node by hand (the hook a swing calls). */
const breakAt = (r: DungeonRun, cell: number): DungeonRun => {
  const n = { ...r, events: [] };
  pouchOnBreak(n, cell, r.dig!.kinds[cell] as never, digCellCenter(cell, r.map.cols));
  return n;
};
/** A run with one pouch lying `dx` px beside the player. */
const lying = (dx: number, seed = 5): DungeonRun => {
  const r = quiet(cave(seed));
  return { ...r, pouches: { hid: {}, popped: 1, made: 1, ground: [{ id: 1, tier: 'silver', x: r.player.x + dx, y: r.player.y, bornMs: r.timeMs }] } };
};
const opens = (r: DungeonRun) => r.events.filter((e) => e.t === 'pouch_open');

describe('mine pouches: where they hide', () => {
  it('only in ore and plain stone, never in a find or the ladder rock, the same for the same seed; the floor itself is unchanged', () => {
    let ore = 0, stone = 0, inOre = 0, inStone = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = cave(seed);
      const plain = newCaveRun({ seed, xp: 0, gear: [], potions: 0 });
      expect(r.dig).toEqual(plain.dig);
      expect(r.map).toEqual(plain.map);
      expect(plain.pouches).toBeUndefined();
      const hid = r.pouches!.hid;
      expect(hidePouches(seed, 1, r.dig!)).toEqual(hid);
      r.dig!.kinds.forEach((k, cell) => {
        const kind = pouchNodeKind(k);
        const free = !r.dig!.finds?.[cell] && cell !== r.dig!.ladder;
        if (hid[cell]) expect(free && kind !== 'fill').toBe(true);
        if (!free) return;
        if (kind === 'ore') { ore++; if (hid[cell]) inOre++; }
        if (kind === 'stone') { stone++; if (hid[cell]) inStone++; }
      });
    }
    expect(Math.abs(inOre / ore - 1 / 28)).toBeLessThan(0.012);
    expect(Math.abs(inStone / stone - 1 / 40)).toBeLessThan(0.008);
    expect(['dirt', 'clay', 'bedrock', 'hollow_chest', 'lantern_dark', ''].map((k) => pouchNodeKind(k as never))).toEqual(Array(6).fill('fill'));
  });

  it('at most 2 pop on one floor', () => {
    let r = cave(3);
    r = { ...r, pouches: { ...r.pouches!, hid: { 1: 'bronze', 2: 'gold', 3: 'silver' } } };
    const kinds = r.dig!.kinds.map((k, i) => (i <= 3 ? ('stone' as const) : k));
    r = { ...r, dig: { ...r.dig!, kinds } };
    for (const c of [1, 2, 3]) r = breakAt(r, c);
    expect(r.pouches!.ground.map((p) => p.tier)).toEqual(['bronze', 'gold']);
  });

  it('the first one ever is sure within 12 ore nodes, bronze', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let r = cave(seed, true);
      r = { ...r, pouches: { ...r.pouches!, hid: {} } };
      const ore = r.dig!.kinds.flatMap((k, i) => (pouchNodeKind(k) === 'ore' ? [i] : []));
      let n = 0;
      while (r.pouches!.ground.length === 0 && n < 20) r = breakAt(r, ore[n++ % ore.length]!); // a small floor: the count goes on on the next one
      expect(n).toBeLessThanOrEqual(12);
      expect(r.pouches!.ground[0]).toMatchObject({ tier: 'bronze', first: true });
      expect(r.pouches!.firstIn).toBeUndefined();
    }
  });
});

describe('mine pouches: opening', () => {
  it('lies until walked onto; a use in reach opens it; ACTION says use', () => {
    const far = step(lying(40), [], 1000, seededRng(1));
    expect(opens(far)).toHaveLength(0);
    expect(actionMeaning(far)).toBe('use');
    expect(pouchInReach(far)?.id).toBe(1);
    const used = step(far, [{ t: 'use' }], 0, seededRng(1));
    expect(opens(used)).toHaveLength(1);
    expect(used.pouches!.ground).toHaveLength(0);
    // The pop is seen first, then standing on it opens it.
    expect(opens(step(lying(5), [], 200, seededRng(1)))).toHaveLength(0);
    expect(opens(step(lying(5), [], 600, seededRng(1)))).toHaveLength(1);
  });

  it('is never lost: after 120 s, going deeper, leaving and being carried out all open it', () => {
    const old = lying(200);
    expect(opens(step({ ...old, timeMs: DROP_LIFE_MS }, [], 100, seededRng(1)))).toHaveLength(1);
    const deeper = step({ ...lying(200), status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(opens(deeper)[0]).toMatchObject({ left: true });
    expect(deeper.pouches).toMatchObject({ popped: 0, ground: [], hid: hidePouches(5, 2, deeper.dig!) });
    expect(opens(step(lying(200), [{ t: 'leave' }], 0, seededRng(1)))).toHaveLength(1);
    const hurt = lying(200);
    const dead = step({ ...hurt, player: { ...hurt.player, hp: 0 } }, [], 100, seededRng(1));
    expect(dead.status).toBe('dead');
    expect(opens(dead)).toHaveLength(1);
  });
});

describe('mine pouches: paid at home', () => {
  const player = (): GameState => {
    const s = giveBasicTools(createNewPlayer(undefined, 0));
    return { ...s, player: { ...s.player, level: 5 } };
  };

  it('the first is fixed and marks the mode; the contents reach the bag, never gems, also when the visit ended badly', () => {
    const s = player();
    const start = startMine(s, 7, 1, 0)!;
    expect(start.run.pouches!.firstIn).toBeGreaterThan(0);
    const run: DungeonRun = { ...start.run, status: 'dead', events: [{ t: 'pouch_open', id: 1, tier: 'bronze', x: 1, y: 2, first: true, left: true }] };
    const g = grantRunSurprises(start.state, run, () => { throw new Error('no rng'); }, 5);
    expect(g.opened[0]).toMatchObject({ first: true, depth: 1, seenBefore: [], ownedBefore: [] });
    expect(g.state.player.materials).toMatchObject({ copper_ore: 3, coal: 2 });
    expect(g.state.player.wardrobe.grit_kerchief).toBe(1);
    expect(g.state.player.wallet).toEqual(start.state.player.wallet);
    expect(g.state.ledger.at(-1)).toMatchObject({ reason: 'pickup', note: 'surprise mine_pouch bronze' });
    expect(firstSurprisePending(g.state.player.seen, 'mine')).toBe(false);
    expect(startMine(g.state, 7, 1, 0)!.run.pouches!.firstIn).toBeUndefined();
    expect(finishRun(g.state, run, 6)!.player.materials.copper_ore).toBe(3);
  });

  it('a later one is rolled for its tier and knows what was owned before; no event = the same state', () => {
    const s = player();
    const had = { ...s, player: { ...s.player, wardrobe: { ...s.player.wardrobe, candle_brim_helm: 1, ore_sling_pack: 1 } } };
    const events: DungeonRun['events'] = [{ t: 'pouch_open', id: 1, tier: 'diamond', x: 0, y: 0 }];
    const g = grantRunSurprises(had, { events, floor: 8 }, seededRng(2), 5);
    expect(g.opened[0]!.ownedBefore).toEqual(['candle_brim_helm', 'ore_sling_pack']);
    expect(g.state.player.wardrobe.geode_pauldrons).toBe(1);
    expect(grantRunSurprises(had, { events: [], floor: 1 }, () => { throw new Error('no rng'); }, 5).state).toBe(had);
  });
});
