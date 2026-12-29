import { expect, it } from 'vitest';
import { barrels, startBrew } from './brewing.ts';
import { startCook, stoves } from './cooking.ts';
import { createNewPlayer } from './newPlayer.ts';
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
