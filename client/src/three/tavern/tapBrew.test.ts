import { expect, it } from 'vitest';
import { createNewPlayer, remember, TAP_CAP, tapStands, type FurnitureItem, type TavernView } from '@pixel-hotel/shared';
import { tapBrew } from './tapBrew.ts';

const start = createNewPlayer();
const { roomId } = start.tavern;
const stand = tapStands(start.items, roomId)[0]!;
const bar = start.items.find(i => i.uid === stand.onItemUid)!;
const near: FurnitureItem = { ...bar, typeId: 'brewing_barrel', uid: 901, x: 80, y: 120, onItemUid: null };
const far = { ...near, uid: 900, x: 360 };
const away = { ...near, uid: 902, roomId: roomId + 1 };
const items = [bar, stand, far, away, near];
const dry = { uid: stand.uid, slot: 0, item: 'root_ale' as const };
const view: Pick<TavernView, 'roomId' | 'brews' | 'taps' | 'lastLoaded' | 'tray' | 'serveQueue' | 'toTap'> = {
  roomId, brews: [], taps: [], lastLoaded: remember({}, 'tap', dry.uid, dry.slot, dry.item), tray: [], serveQueue: [],
};
const brew = (b: FurnitureItem, readyAt: number) => ({ barrelUid: b.uid, drink: dry.item, readyAt });

it('offers the remembered recipe at the closest free barrel even when short, without spending crops', () => {
  const bag = Object.freeze({ turnip: 1 });
  expect(tapBrew(dry, items, view, bag, 10, near)).toEqual({ barrel: near, drink: dry.item, label: 'Recipe', readyAt: null });
  expect(tapBrew(dry, items, view, { turnip: 2, potato: 1 }, 10, far)?.barrel).toBe(far);
  expect(tapBrew(dry, [bar, stand, away], view, {}, 10, near)).toBeNull();
});

it('offers only the slot that Carry to tap would fill, respecting capacity on the other stand', () => {
  const next = { ...stand, uid: 903 };
  const both = [...items, next];
  const other = { standUid: next.uid, slot: 0, drink: dry.item, mugs: TAP_CAP };
  const full = { ...view, taps: [other] };
  expect(tapBrew(dry, both, full, {}, 10, near)?.label).toBe('Recipe');
  expect(tapBrew(dry, both, full, {}, 10, near, false, TAP_CAP + 2)).toBeNull();
  const cider = { ...view, taps: [{ ...other, drink: 'carrot_cider' as const, mugs: 1 }] };
  expect(tapBrew(dry, both, cider, {}, 10, near)?.label).toBe('Recipe');
  const duplicate = { ...view, lastLoaded: remember(view.lastLoaded, 'tap', next.uid, 0, dry.item) };
  expect(tapBrew(dry, both, duplicate, {}, 10, near)?.label).toBe('Recipe');
  expect(tapBrew({ ...dry, uid: next.uid }, both, duplicate, {}, 10, near)).toBeNull();
});

it('chooses ready first, otherwise soonest, and breaks ties by distance', () => {
  const active = { ...view, brews: [brew(away, 1), brew(near, 20), brew(far, 15)] };
  expect(tapBrew(dry, items, active, {}, 10, near)).toMatchObject({ barrel: far, readyAt: 15, label: 'Check barrel' });
  expect(tapBrew(dry, items, active, {}, 15, near)).toMatchObject({ barrel: far, readyAt: 15, label: 'Collect' });
  expect(tapBrew(dry, items, active, {}, 20, near)?.barrel).toBe(near);
  expect(tapBrew(dry, items, { ...view, brews: [brew(far, 20)] }, {}, 10, near)?.barrel).toBe(far);
});

it('never offers an unrelated batch and identifies a replacement even on the same barrel', () => {
  const other = { ...brew(near, 1), drink: 'carrot_cider' as const };
  const busy = { ...view, brews: [other] };
  expect(tapBrew(dry, items, busy, {}, 10, near)?.barrel).toBe(far);
  expect(tapBrew(dry, [bar, stand, near], busy, {}, 10, near)).toBeNull();
  const visit = (readyAt: number) => tapBrew(dry, items, { ...view, brews: [brew(near, readyAt)] }, {}, 10, near);
  expect(visit(20)?.readyAt).not.toBe(visit(30)?.readyAt);
});

it('drops stale visits after unloading, refilling, collecting, leaving, moving the stand or serving', () => {
  const tap = { standUid: dry.uid, slot: 0, drink: 'carrot_cider' as const, mugs: 2 };
  const changes: Partial<typeof view>[] = [
    { lastLoaded: {} }, { lastLoaded: remember({}, 'tap', dry.uid, 0, tap.drink) }, { taps: [tap] },
    { taps: [{ ...tap, slot: 1, drink: dry.item }] }, { roomId: away.roomId },
    { tray: [{ item: dry.item }] }, { serveQueue: [1] }, { toTap: true },
  ];
  for (const change of changes) expect(tapBrew(dry, items, { ...view, ...change }, {}, 10, near)).toBeNull();
  expect(tapBrew(dry, items, view, { root_ale: 1 }, 10, near)).toBeNull();
  expect(tapBrew(dry, [bar, near], view, {}, 10, near)).toBeNull();
  expect(tapBrew(dry, [stand, near], view, {}, 10, near)).toBeNull();
});

it('does not redirect aged drinks or closed seasonal recipes, but finds an existing seasonal brew', () => {
  const aged = { ...dry, item: 'root_ale_aged' as const };
  expect(tapBrew(aged, items, { ...view, lastLoaded: remember({}, 'tap', dry.uid, 0, aged.item) }, {}, 10, near)).toBeNull();
  const winter = { ...dry, item: 'pinewarm_cider' as const };
  const seasonal = { ...view, lastLoaded: remember({}, 'tap', dry.uid, 0, winter.item) };
  expect(tapBrew(winter, items, seasonal, {}, 10, near)).toBeNull();
  expect(tapBrew(winter, items, seasonal, {}, 10, near, true)?.label).toBe('Recipe');
  const batch = { ...brew(far, 1), drink: winter.item };
  expect(tapBrew(winter, items, { ...seasonal, brews: [batch] }, {}, 10, near)?.label).toBe('Collect');
});
