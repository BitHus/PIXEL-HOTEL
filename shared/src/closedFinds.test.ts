// SAVE 95: pouches and chests closed in the bag: found once, kept over a save, opened once.
import { describe, expect, it } from 'vitest';
import { bagFind, findStacks, openFinds } from './closedFinds.ts';
import { SAVE_VERSION } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { readSave, toSaveText } from './save.ts';
import { firstSurprisePending, payOpening } from './surpriseGrant.ts';
import { finishRun, startMine, startRun } from './dungeon/bank.ts';
import { giveBasicTools } from './toolNeed.ts';

const fresh = (): GameState => createNewPlayer(undefined, 0);
const load = (text: string): GameState => {
  const r = readSave(text);
  if (!r.ok) throw new Error(r.problem);
  expect(r.dropped).toBe(0);
  return r.state;
};
const reload = (s: GameState): GameState => load(toSaveText(s, 5));
/** The same state as a file of an older version. */
const asVersion = (s: GameState, version: number): string => JSON.stringify({ ...JSON.parse(toSaveText(s, 5)), version });

describe('closed finds', () => {
  it('finding one pays nothing yet; opening pays once, in one ledger line that takes the find out', () => {
    const s = fresh();
    const g = bagFind(s, { source: 'mine_pouch', tier: 'gold' }, seededRng(3), 10);
    expect(g.state.player.closedFinds).toEqual([g.find]);
    expect([g.state.player.materials, g.state.player.wardrobe, g.state.items, g.state.player.seen, g.state.player.xp]).toEqual([s.player.materials, s.player.wardrobe, s.items, s.player.seen, s.player.xp]);
    expect(g.state.ledger.at(-1)).toMatchObject({ reason: 'pickup', findsIn: [g.find.id], note: 'found mine_pouch gold' });
    const o = openFinds(g.state, [g.find.id, g.find.id], 20);
    expect(o.opened).toHaveLength(1);
    expect(o.state.player.closedFinds).toEqual([]);
    expect(o.state.ledger).toHaveLength(g.state.ledger.length + 1);
    expect(o.state.ledger.at(-1)).toMatchObject({ findsOut: [g.find.id], note: 'surprise mine_pouch gold' });
    expect(o.state.player.wallet).toEqual(s.player.wallet);
    for (const l of o.opened[0]!.loot.filter((x) => x.kind === 'floor')) expect((o.state.player.materials[l.item as 'coal'] ?? 0) - (s.player.materials[l.item as 'coal'] ?? 0)).toBe(l.qty);
    expect(openFinds(o.state, [g.find.id], 30)).toEqual({ state: o.state, opened: [] });
    expect(payOpening(o.state, { source: 'mine_pouch', tier: 'gold' }, seededRng(1), 30, g.find.id)).toBeNull();
    expect(applyChange(g.state, { reason: 'pickup', removeFinds: [g.find.id, g.find.id] }, 30)).toBeNull();
  });

  it('what is inside never changes by saving and loading again', () => {
    const g = bagFind(fresh(), { source: 'fish_chest', tier: 'diamond' }, seededRng(8), 10);
    const back = reload(g.state);
    expect(back).toEqual(g.state);
    expect(openFinds(back, [g.find.id], 20).opened).toEqual(openFinds(g.state, [g.find.id], 20).opened);
  });

  it('two diamonds give two pieces you missed, in either order, and never the same one', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const a = bagFind(fresh(), { source: 'run_chest', tier: 'diamond' }, seededRng(seed), 1);
      const b = bagFind(a.state, { source: 'run_chest', tier: 'diamond' }, seededRng(seed + 500), 2);
      for (const ids of [[a.find.id, b.find.id], [b.find.id, a.find.id]]) {
        const o = openFinds(b.state, ids, 3);
        const missed = o.opened.map((x) => x.loot.find((l) => l.kind === 'set')!.item);
        expect(new Set(missed).size).toBe(2);
        expect(o.state.player.closedFinds).toEqual([]);
      }
    }
  });

  it('the first ever is reserved when found: no second one, and it stays the fixed gift whenever it is opened', () => {
    const s = fresh();
    const one = bagFind(s, { source: 'mine_pouch', tier: 'bronze', first: true }, () => { throw new Error('no rng'); }, 1);
    expect(one.find.first).toBe(true);
    expect([firstSurprisePending(one.state.player, 'mine'), firstSurprisePending(one.state.player, 'fish')]).toEqual([false, true]);
    const two = bagFind(one.state, { source: 'mine_pouch', tier: 'bronze', first: true }, seededRng(1), 2);
    expect(two.find.first).toBeUndefined();
    const later = openFinds(openFinds(two.state, [two.find.id], 3).state, [one.find.id], 4);
    expect(later.opened[0]).toMatchObject({ first: true });
    expect(later.state.player.wardrobe.grit_kerchief).toBeGreaterThanOrEqual(1);
  });

  it('equal ones are one stack, the best first; the first ever and an extra full one stand apart', () => {
    let s = fresh();
    for (const [source, tier, extra] of [['mine_pouch', 'bronze'], ['mine_chest', 'gold', true], ['mine_pouch', 'bronze'], ['run_chest', 'bronze', true], ['run_chest', 'bronze']] as const)
      s = bagFind(s, { source, tier, ...(extra ? { extra } : {}) }, seededRng(1), 1).state;
    const stacks = findStacks(s.player.closedFinds);
    expect(stacks.map((x) => [x.key, x.name, x.ids.length])).toEqual([
      ['find:mine_chest:gold', 'Gold mine chest', 1],
      ['find:mine_pouch:bronze', 'Bronze mine pouch', 2],
      ['find:run_chest:bronze:extra', 'Bronze crypt chest (extra full)', 1],
      ['find:run_chest:bronze', 'Bronze crypt chest', 1],
    ]);
  });
});

describe('damaged chest ids and crypt holds', () => {
  const chest = (id: number) => ({ id, source: 'crypt_wooden' as const, tier: 'bronze' as const, roll: 0, loot: [{ item: 'gems', qty: 3 }] });

  it('keeps every repaired chest held until the run ends, without taking an unrelated chest', () => {
    const { state, run } = startRun(fresh(), 7, 1);
    const home = { ...chest(12345), source: 'fish_chest' as const };
    const closedFinds = [home, chest(-3), chest(12345), chest(12345), chest(-4)];
    const back = reload({ ...state, player: { ...state.player, closedFinds }, run: { ...run, heldFinds: [-3, 12345, 12345, 12349] } });
    const ids = back.player.closedFinds!.slice(1, 4).map((f) => f.id);
    expect(new Set(ids).size).toBe(3);
    expect(back.run!.heldFinds).toEqual(ids);
    expect(openFinds(back, ids, 6).opened).toEqual([]);
    expect(reload(back)).toEqual(back);
    const done = finishRun({ ...back, run: null }, { ...back.run!, status: 'left', abandoned: true }, 7);
    expect(done?.player.closedFinds).toEqual([home, chest(12349)]);
  });

  it('clears malformed and stale holds even when no bag list survived', () => {
    const { state, run } = startRun(fresh(), 7, 1);
    for (const heldFinds of [{ bad: true }, [state.nextUid]]) {
      const back = reload({ ...state, run: { ...run, heldFinds: heldFinds as never } });
      expect(back.run!.heldFinds).toEqual([]);
      const next = bagFind(back, { source: 'fish_chest', tier: 'silver' }, seededRng(1), 2);
      expect(openFinds(next.state, [next.find.id], 3).opened).toHaveLength(1);
    }
  });

  it.each([Number.MAX_SAFE_INTEGER + 1, 2 ** 48 - 1])('keeps ids distinct with counter %s, another pickup and another load', (huge) => {
    const s = fresh();
    const closedFinds = [chest(Number.MAX_SAFE_INTEGER), chest(huge), chest(huge), chest(-1)];
    const fixed = reload({ ...s, nextUid: huge, player: { ...s.player, closedFinds } });
    const next = bagFind(fixed, { source: 'mine_pouch', tier: 'silver' }, seededRng(2), 6).state;
    const list = next.player.closedFinds!;
    const ids = list.map((f) => f.id);
    expect(new Set(ids).size).toBe(5);
    expect(ids.every((id) => Number.isSafeInteger(id) && id >= 0 && id < next.nextUid)).toBe(true);
    expect(Number.isSafeInteger(next.nextUid)).toBe(true);
    expect(reload(next)).toEqual(next);
    const opened = openFinds(next, [ids[1]!], 7);
    expect(opened.opened).toHaveLength(1);
    expect(opened.state.player.closedFinds).toEqual(list.filter((_, i) => i !== 1));
  });

  it('does not renumber repaired chests again near the counter limit', () => {
    const s = fresh();
    const closedFinds = [chest(-1), chest(-1), chest(-1), chest(-1)];
    const fixed = reload({ ...s, nextUid: 2 ** 48 - 5, player: { ...s.player, closedFinds } });
    expect(reload(fixed)).toEqual(fixed);
  });

  it('can abandon even with duplicate or malformed holds before any reload', () => {
    const { state, run } = startRun(fresh(), 7, 1);
    const held = chest(state.nextUid);
    const s = { ...state, player: { ...state.player, closedFinds: [held] }, nextUid: held.id + 1 };
    for (const heldFinds of [[held.id, held.id, null, 99999], { bad: true }]) {
      const done = finishRun(s, { ...run, status: 'left', abandoned: true, heldFinds: heldFinds as never }, 7);
      expect(done?.player.closedFinds).toEqual(Array.isArray(heldFinds) ? [] : [held]);
    }
  });
});

describe('SAVE 94 -> 95', () => {
  it('changes nothing in the save, and nothing already opened is paid again', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(95);
    const opened = openFinds(bagFind(fresh(), { source: 'mine_pouch', tier: 'silver' }, seededRng(2), 1).state, [], 2).state;
    const { closedFinds: _none, ...player } = openFinds(opened, opened.player.closedFinds!.map((f) => f.id), 3).state.player;
    const old = { ...opened, player };
    const now = load(asVersion(old as GameState, 94));
    expect(now).toEqual(old);
    expect(findStacks(now.player.closedFinds)).toEqual([]);
    expect(reload(now)).toEqual(now);
  });

  it('a mine visit with closed pouches and the vault chest on its floor keeps them', () => {
    const miner = giveBasicTools(fresh(), 'pickaxe');
    const start = startMine({ ...miner, player: { ...miner.player, level: 10 } }, 7, 1, 0)!;
    const ground = [{ id: 1, tier: 'gold' as const, x: 40, y: 40, bornMs: 0 }, { id: 2, tier: 'diamond' as const, x: 90, y: 40, bornMs: 0, chest: true as const }];
    const old = { ...start.state, run: { ...start.run, pouches: { ...start.run.pouches!, ground, made: 2 } } };
    expect(load(asVersion(old, 94)).run!.pouches!.ground).toEqual(ground);
  });

  it('a damaged list keeps every find that can be read, with its own id, and one from a newer build stays closed', () => {
    const g = bagFind(fresh(), { source: 'mine_pouch', tier: 'silver' }, seededRng(2), 1);
    const strange = { id: g.find.id, source: 'moon_crate', tier: 'silver', roll: 4 };
    const hurt = { ...g.state, player: { ...g.state.player, closedFinds: [g.find, strange, { source: 'fish_chest', tier: 'gold', roll: 'x' }, null] as never } };
    const r = readSave(toSaveText(hurt, 5));
    if (!r.ok) throw new Error(r.problem);
    expect(r.dropped).toBe(1);
    const list = r.state.player.closedFinds!;
    expect(list.map((f) => f.source)).toEqual(['mine_pouch', 'moon_crate', 'fish_chest']);
    expect(new Set(list.map((f) => f.id)).size).toBe(3);
    expect(r.state.nextUid).toBeGreaterThan(Math.max(...list.map((f) => f.id)));
    const o = openFinds(r.state, list.map((f) => f.id), 9);
    expect(o.opened).toHaveLength(2);
    expect(o.state.player.closedFinds!.map((f) => f.source)).toEqual(['moon_crate']);
  });
});
