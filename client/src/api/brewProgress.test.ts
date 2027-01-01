import { expect, it } from 'vitest';
import { applyChange, bonusesOf, brewMs, createNewPlayer, saveKey, seededRng, toSaveText } from '@pixel-hotel/shared';
import { stationRings } from '../three/tavern/stationTimer.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

it('keeps the normal brew ring steady when Brew sense improves mid-batch without writing its duration to the save', async () => {
  const state = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { turnip: 8, potato: 4 } }, 0)!;
  state.player.staged = false;
  state.playerCreated = true;
  const uid = state.items.find(i => i.typeId === 'brewing_barrel')!.uid;
  let now = 1000;
  const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, now) }), () => now, seededRng(1));
  await api.enterRoom(state.tavern.roomId);
  expect(await api.startBrew(uid, 'root_ale')).toBe(true);
  const duration = brewMs('root_ale');
  const end = now + duration;
  now += duration / 2;
  const ring = async () => stationRings(await api.getTavern(), now, bonusesOf(api.state.player))[0]!;
  expect((await ring()).fill).toBe(0.5);
  api.commit({ ...api.state, player: { ...api.state.player, skills: { ranks: { brew_sense: 1 }, respecs: 0, tree: 2 } } });
  expect(brewMs('root_ale', bonusesOf(api.state.player))).toBeLessThan(duration);
  expect((await ring()).fill).toBe(0.5);
  expect(api.state.tavern.brews[0]).toStrictEqual({ barrelUid: uid, drink: 'root_ale', readyAt: end });
  now = end;
  expect((await ring()).state).toBe('ready');
});
