import { expect, it } from 'vitest';
import { barrels, returnOrphanBrews, startBrew } from './brewing.ts';
import { returnOrphanCooks, startCook, stoves } from './cooking.ts';
import { createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';
import { inputsSpent } from './skillRules.ts';
import { kitchenRoomIds } from './workRooms.ts';

it.each([{ turnip: -3 }, null])('a damaged kept count (%j) in a save never refunds more than was used', (kept) => {
  const start = createNewPlayer(undefined, 1000);
  start.player.materials = { turnip: 4, potato: 4 };
  const rooms = kitchenRoomIds(start);
  const barrel = barrels(start.items, rooms)[0]!.uid;
  const stove = stoves(start.items, rooms)[0]!.uid;
  const both = startCook(startBrew(start, barrel, 'root_ale', 1000)!, stove, 'roasted_turnip', 2, 1000)!;
  const save = JSON.parse(toSaveText(both, 1100));
  save.state.tavern.brews[0].kept = kept;
  save.state.tavern.cooks[0].kept = kept;
  const loaded = readSave(JSON.stringify(save));
  if (!loaded.ok) throw new Error(loaded.problem);
  const missing = { ...loaded.state, items: loaded.state.items.filter((i) => i.uid !== barrel && i.uid !== stove) };
  const back = returnOrphanCooks(returnOrphanBrews(missing, 2000), 2000);
  expect(back.player.materials).toEqual(start.player.materials);
});

it('a real kept count still counts', () => {
  expect(inputsSpent({ turnip: 2, potato: 3, wheat: 1 }, { turnip: -5, potato: 1, wheat: 2 })).toEqual({ turnip: 2, potato: 2 });
});
