import { expect, it } from 'vitest';
import { applyChange, createNewPlayer, saveKey, seededRng, toSaveText, type Cook, type FurnitureItem, type TavernClientEvent, type TavernView } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { hatchSupper } from './hatchSupper.ts';

const dry = { t: 'ran_dry', kind: 'stash', uid: 8, slot: 2, n: 3, item: 'roasted_turnip' } as const;
const stove: FurnitureItem = { uid: 1, typeId: 'stove', ownerId: 1, roomId: 1, x: 416, y: 96, facing: 'down', onItemUid: null };
const hatch = { ...stove, uid: 8, typeId: 'serving_hatch' };
const items = [hatch, stove, { ...stove, uid: 2 }, { ...stove, uid: 3 }];
const view: Pick<TavernView, 'roomId' | 'cooks' | 'stash' | 'lastLoaded'> = {
  roomId: 1, cooks: [], stash: [], lastLoaded: { 'stash:8:2': dry.item },
};
const batch: Cook = { stoveUid: 2, food: dry.item, qty: 1, readyAt: 200 };

it('reaches the recipe after the real last plate travels from the hatch to a guest', async () => {
  let now = 1000;
  const start = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const state = applyChange(start, { reason: 'debug', materials: { roasted_turnip: 1 } }, 0)!;
  const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
  const { api } = LocalGameAPI.open(storage, () => now, seededRng(4));
  await api.enterRoom(state.player.shopRoomId);
  expect(await api.addToStash(dry.item)).toBe(1);
  await api.setMenuEntry('root_ale', { on: false });
  const events: TavernClientEvent[] = [];
  api.onTavern(e => events.push(e));
  for (; now < 90000; now += 100) {
    api.update();
    const guest = api.snapshot().tavern.guests.find(g => g.phase === 'order' && g.order?.item === dry.item);
    if (!guest) continue;
    expect(await api.serveGuest(guest.id)).toBe(true);
    break;
  }
  for (; now < 120000 && !events.some(e => e.t === 'served'); now += 100) api.update();
  const sequence = events.filter(e => e.t === 'ran_dry' || e.t === 'served');
  expect(sequence.map(e => e.t)).toEqual(['ran_dry', 'served']);
  const pickup = sequence[0]!;
  if (pickup.t !== 'ran_dry') throw Error('Expected last plate');
  expect(hatchSupper(pickup, api.snapshot().items, await api.getTavern(), (await api.getInventory()).materials, now))
    .toMatchObject({ label: 'Recipe', food: dry.item });
});

it('prefers the earliest matching batch over a spare stove, even while still cooking', () => {
  const cooks = [batch, { ...batch, stoveUid: 3, readyAt: 100 }];
  const plan = (now: number) => hatchSupper(dry, items, { ...view, cooks }, {}, now);
  expect(plan(99)).toMatchObject({ label: 'Check stove', stove: { uid: 3 }, readyAt: 100 });
  expect(plan(100)).toMatchObject({ label: 'Collect', stove: { uid: 3 }, readyAt: 100 });
});

it('opens the same fixed recipe even when missing crops and never takes another dish', () => {
  const cooks: Cook[] = [{ ...batch, stoveUid: 1, food: 'potato_stew' }];
  expect(hatchSupper(dry, items, { ...view, cooks }, {}, 300))
    .toMatchObject({ label: 'Recipe', food: dry.item, stove: { uid: 2 }, readyAt: null });
  expect(hatchSupper(dry, [hatch, stove], { ...view, cooks }, {}, 300)).toBeNull();
  expect(hatchSupper(dry, [hatch, { ...stove, roomId: 9 }], view, {}, 300)).toBeNull();
});

it('skips a hidden recipe, a moved hatch and stock already replenished elsewhere', () => {
  const pie = { ...dry, item: 'fish_pie_pebble_perch' } as const;
  expect(hatchSupper(pie, items, { ...view, lastLoaded: { 'stash:8:2': pie.item } }, {}, 0)).toBeNull();
  expect(hatchSupper(dry, [stove], view, {}, 0)).toBeNull();
  expect(hatchSupper(dry, items, { ...view, lastLoaded: {} }, {}, 0)).toBeNull();
  expect(hatchSupper(dry, items, view, { roasted_turnip: 1 }, 0)).toBeNull();
  const stash = [{ pieceUid: 8, slot: 0, dish: dry.item, plates: 1 }];
  expect(hatchSupper(dry, items, { ...view, stash }, {}, 0)).toBeNull();
});
