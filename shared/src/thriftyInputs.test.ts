import { expect, it } from 'vitest';
import { barrels, returnOrphanBrews, startBrew } from './brewing.ts';
import { returnOrphanCooks, startCook, stoves } from './cooking.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { kitchenRoomIds } from './workRooms.ts';

function kitchen(turnip: number) {
  const state = createNewPlayer(undefined, 1000);
  state.player.skills = { ranks: { thrifty_cook: 2 }, respecs: 0, tree: 2 };
  state.player.materials = { turnip, potato: 1 };
  return state;
}

it('Thrifty cook cannot replace the missing second turnip for root ale', () => {
  const state = kitchen(1);
  const uid = barrels(state.items, kitchenRoomIds(state))[0]!.uid;
  expect(startBrew(state, uid, 'root_ale', 1000, () => 0) === null).toBe(true);
  expect(startBrew(kitchen(2), uid, 'root_ale', 1000, () => 0)?.player.materials.turnip).toBe(2);
});

it('Thrifty cook requires enough turnips for the entire batch before keeping any', () => {
  const state = kitchen(1);
  const uid = stoves(state.items, kitchenRoomIds(state))[0]!.uid;
  expect(startCook(state, uid, 'roasted_turnip', 2, 1000, () => 0) === null).toBe(true);
  expect(startCook(kitchen(2), uid, 'roasted_turnip', 2, 1000, () => 0)?.player.materials.turnip).toBe(2);
});

it('A batch whose stove or barrel is gone gives back only what it used: a kept input is not paid out twice', () => {
  const start = kitchen(4);
  start.player.materials = { turnip: 4, potato: 4 };
  const rooms = kitchenRoomIds(start);
  const barrel = barrels(start.items, rooms)[0]!.uid;
  const stove = stoves(start.items, rooms)[0]!.uid;
  const without = (s: typeof start, uid: number) => ({ ...s, items: s.items.filter((i) => i.uid !== uid) });
  for (const rolls of [[0], [0, 1], [1]]) {
    const rng = () => { let i = 0; return () => rolls[i++ % rolls.length]!; };
    const brewed = returnOrphanBrews(without(startBrew(start, barrel, 'root_ale', 1000, rng())!, barrel), 2000);
    expect(brewed.player.materials).toEqual(start.player.materials);
    expect(brewed.tavern.brews).toEqual([]);
    const cooked = returnOrphanCooks(without(startCook(start, stove, 'roasted_turnip', 4, 1000, rng())!, stove), 2000);
    expect(cooked.player.materials).toEqual(start.player.materials);
    expect(cooked.tavern.cooks).toEqual([]);
  }
});

it.each([false, true])('SAVE 93 preserves the whole save and refunds only spent inputs (kept recorded: %s)', (recorded) => {
  const start = kitchen(4);
  const rooms = kitchenRoomIds(start);
  const barrel = barrels(start.items, rooms)[0]!.uid;
  const stove = stoves(start.items, rooms)[0]!.uid;
  const rng = recorded ? () => 0 : undefined;
  const brewing = startBrew(start, barrel, 'root_ale', 1000, rng)!;
  const both = startCook(brewing, stove, 'roasted_turnip', 2, 1000, rng)!;
  expect(both.tavern.brews[0]!.kept?.turnip).toBe(recorded ? 2 : undefined);
  expect(both.tavern.cooks[0]!.kept?.turnip).toBe(recorded ? 2 : undefined);
  const old = JSON.parse(toSaveText(both, 1100));
  old.version = 93;
  const loaded = readSave(JSON.stringify(old));
  expect(loaded).toMatchObject({ ok: true, migrated: true, dropped: 0 });
  if (!loaded.ok) return;
  const saved = toSaveText(loaded.state, 1200);
  expect(JSON.parse(saved).version).toBeGreaterThanOrEqual(94);
  expect(JSON.parse(saved).state).toEqual(old.state);
  const missing = { ...loaded.state, items: loaded.state.items.filter((i) => i.uid !== barrel && i.uid !== stove) };
  const refunded = returnOrphanCooks(returnOrphanBrews(missing, 2000), 2000);
  expect(refunded.player.materials).toEqual(start.player.materials);
});

it('A batch of an older save (no record of kept inputs) still gives everything back', () => {
  const start = kitchen(2);
  const barrel = barrels(start.items, kitchenRoomIds(start))[0]!.uid;
  const s = startBrew(start, barrel, 'root_ale', 1000)!;
  expect(s.tavern.brews.find((b) => b.barrelUid === barrel)).not.toHaveProperty('kept');
  expect(returnOrphanBrews({ ...s, items: s.items.filter((i) => i.uid !== barrel) }, 2000).player.materials).toEqual(start.player.materials);
});
