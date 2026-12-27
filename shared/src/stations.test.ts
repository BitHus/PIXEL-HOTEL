import { describe, expect, it } from 'vitest';
import { startCook, stoves } from './cooking.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { FOOD_TYPES, getMaterialType, isMaterialId } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { allOpen, stageStep, stallGoodOpen } from './staging.ts';
import { ovenCells } from './kitchenFixtures.ts';
import {
  collectWork, maxWork, OVEN_UID, returnOrphanWorks, startWork, STATION_RECIPES, stationAt, stationMaking, stationRecipe, stationRecipes, stationUids, workMs, workOf,
} from './stations.ts';
import type { MaterialId } from './types.ts';

const T = 1_000;
const give = (s: GameState, m: Partial<Record<MaterialId, number>>): GameState => applyChange(s, { reason: 'debug', materials: m }, 0)!;
/** A start tavern with a hand mill and a prep table on free cells of its kitchen (uids `mill`, `prep`). */
function kitchen(m: Partial<Record<MaterialId, number>> = {}): { s: GameState; mill: number; prep: number } {
  const got = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', addFurniture: ['grain_mill', 'prep_table'] }, 0)!;
  const [a, b] = got.items.slice(-2);
  const put = new Map([[a!.uid, 400], [b!.uid, 464]]);
  const items = got.items.map((i) => (put.has(i.uid) ? { ...i, roomId: got.tavern.roomId, x: put.get(i.uid)!, y: 400 } : i));
  return { s: give({ ...got, items }, m), mill: a!.uid, prep: b!.uid };
}
const run = (s: GameState, uid: number, id: string, qty: number, at: number) => {
  const going = startWork(s, uid, id, qty, at)!;
  return collectWork(going, uid, workOf(going.tavern.works, uid)!.readyAt)!;
};

describe('the kitchen chain: mill, prep table, oven', () => {
  it('every recipe names real items, and its goods come from an earlier station or the land', () => {
    expect(STATION_RECIPES.map((r) => r.id)).toEqual(expect.arrayContaining(['bread', 'sukerbole']));
    for (const r of STATION_RECIPES) {
      expect(isMaterialId(r.makes), r.id).toBe(true);
      expect(r.ms, r.id).toBeGreaterThan(0);
      for (const id of Object.keys(r.inputs)) expect(isMaterialId(id), `${r.id} ${id}`).toBe(true);
    }
    expect(stationMaking('flour')?.station).toBe('mill');
    expect(stationMaking('dough')?.station).toBe('prep');
    expect(stationMaking('potato_stew')).toBeUndefined();
  });

  it('wheat becomes bread: grind, knead, bake, each a batch that takes its time', () => {
    const { s, mill, prep } = kitchen({ wheat: 4 });
    const flour = run(s, mill, stationMaking('flour')!.id, 2, T);
    expect([flour.item, flour.qty, flour.state.player.materials.wheat ?? 0]).toEqual(['flour', 2, 0]);
    const dough = run(flour.state, prep, 'dough', 2, T);
    const going = startWork(dough.state, OVEN_UID, 'bread', 2, T)!;
    expect(collectWork(going, OVEN_UID, T + 1)).toBeNull();
    const xp = going.player.xp;
    const bread = collectWork(going, OVEN_UID, T + workMs(stationRecipe('bread')!))!;
    expect(bread.state.player.materials.bread).toBe(2);
    expect(bread.state.player.xp).toBeGreaterThan(xp);
    expect(bread.state.tavern.works).toEqual([]);
    expect(collectWork(bread.state, OVEN_UID, 9e9)).toBeNull(); // never twice
  });

  it('a better thing is worth more than what goes in', () => {
    for (const r of STATION_RECIPES) {
      const cost = Object.entries(r.inputs).reduce((sum, [id, n]) => sum + getMaterialType(id as MaterialId).baseValue * n!, 0);
      if (r.dish) expect(getMaterialType(r.makes).baseValue, r.id).toBeGreaterThan(cost);
    }
  });

  it('refuses the wrong station, a station in use, a bad count, too little in the bag and an unknown dish', () => {
    const { s, mill, prep } = kitchen({ wheat: 9, flour: 9, dough: 9 });
    const wheat = stationMaking('flour')!.id;
    expect(startWork(s, prep, wheat, 1, T)).toBeNull();
    expect(startWork(s, stoves(s.items, s.tavern.roomId)[0]!.uid, wheat, 1, T)).toBeNull();
    for (const n of [0, -1, 1.5, 99, 5]) expect(startWork(s, mill, wheat, n, T), String(n)).toBeNull();
    const busy = startWork(s, mill, wheat, 1, T)!;
    expect(startWork(busy, mill, wheat, 1, T)).toBeNull();
    const unlearned = { ...s, player: { ...s.player, recipes: ['roasted_turnip'] } };
    expect(stationRecipes('oven', { recipes: [] }).length).toBeLessThanOrEqual(stationRecipes('oven').length);
    expect(startWork(unlearned, prep, 'dough', 1, T)).not.toBeNull(); // an ingredient needs no recipe
    expect(startWork(s, mill, 'nothing', 1, T)).toBeNull();
    expect(s.tavern.works).toEqual([]);
    expect(maxWork({ wheat: 5 }, stationRecipe(wheat)!, 9)).toBe(2);
  });

  it('a loaf is baked in the oven, never on the stove', () => {
    const { s } = kitchen({ dough: 3 });
    expect(startCook(s, stoves(s.items, s.tavern.roomId)[0]!.uid, 'bread', 1, T)).toBeNull();
    expect(FOOD_TYPES.filter((f) => f.at === 'oven').map((f) => f.id)).toEqual(['bread', 'sukerbole']);
  });

  it('the oven in the wall works until something stands in it; its batch then comes back as ingredients', () => {
    const { s } = kitchen({ dough: 2 });
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    expect(stationUids(room, s.items, 'oven')).toEqual([OVEN_UID]);
    const going = startWork(s, OVEN_UID, 'bread', 2, T)!;
    const barrel = applyChange(going, { reason: 'debug', addFurniture: ['barrel'] }, 0)!;
    const uid = barrel.items.at(-1)!.uid;
    const [c, r] = ovenCells(room)[0]!;
    const cells = { x: c * 32 + 16, y: r * 32 + 16 };
    const blocked = { ...barrel, items: barrel.items.map((i) => (i.uid === uid ? { ...i, roomId: room.id, ...cells } : i)) };
    expect(stationAt(blocked, OVEN_UID)).toBeNull();
    const back = returnOrphanWorks(blocked, T);
    expect(back.tavern.works).toEqual([]);
    expect(back.player.materials.dough).toBe(2);
    // Audit 27 Dec: a batch that was READY stays bread.
    const { readyAt } = blocked.tavern.works[0]!;
    const baked = returnOrphanWorks(blocked, readyAt);
    expect(baked.tavern.works).toEqual([]);
    expect([baked.player.materials.bread, baked.player.materials.dough ?? 0]).toEqual([2, 0]);
  });

  it('a mill in the bag keeps its batch; a mill that is gone gives the grain back', () => {
    const { s, mill } = kitchen({ wheat: 4 });
    const going = startWork(s, mill, stationMaking('flour')!.id, 2, T)!;
    const bagged = { ...going, items: going.items.map((i) => (i.uid === mill ? { ...i, roomId: null } : i)) };
    expect(returnOrphanWorks(bagged, T).tavern.works).toHaveLength(1);
    const gone = { ...going, items: going.items.filter((i) => i.uid !== mill) };
    const back = returnOrphanWorks(gone, T);
    expect([back.tavern.works.length, back.player.materials.wheat]).toEqual([0, 4]);
  });

  it('running batches survive a save and load', () => {
    const { s, mill } = kitchen({ wheat: 4, dough: 1 });
    const going = startWork(startWork(s, mill, stationMaking('flour')!.id, 2, T)!, OVEN_UID, 'bread', 1, T)!;
    const r = readSave(toSaveText(going, 2_000));
    expect(r.ok && [r.dropped, r.state.tavern.works]).toEqual([0, going.tavern.works]);
  });

  it('the mill comes later: seed and mill are not for sale before its chapter', () => {
    expect(stageStep('mill').renown).toBeGreaterThan(stageStep('mine').renown!);
    const fresh = createNewPlayer(undefined, 0);
    const later = { ...fresh, tavern: { ...fresh.tavern, renown: stageStep('mill').renown } };
    for (const [kind, id] of [['seeds', 'wheat_seed'], ['furniture', 'grain_mill']] as const) {
      expect(stallGoodOpen(fresh, kind, id), id).toBe(false);
      expect(stallGoodOpen(later, kind, id), id).toBe(true);
      expect(stallGoodOpen(allOpen(fresh), kind, id), id).toBe(true);
    }
  });
});
