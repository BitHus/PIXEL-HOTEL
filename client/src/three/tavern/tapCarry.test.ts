import { createNewPlayer, pourPoint, remember, TAP_CAP, tapStands } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { withStartTap } from '../../../../shared/src/tavernTest.ts';
import { caskTapHint, tapFill } from './tapCarry.ts';

const { tavern, items } = withStartTap(createNewPlayer());
const { roomId, taps } = tavern;
const stand = tapStands(items, roomId)[0]!;
const bar = items.find(i => i.uid === stand.onItemUid)!;
const at = pourPoint(bar, stand);
const arrival = { uid: stand.uid, pos: at };
const ale = 'root_ale';
const cider = 'carrot_cider';
const view = { roomId, taps, lastLoaded: remember({}, 'tap', stand.uid, 1, ale) };

it('previews the exact aged batch against one tap, including reservations and skill capacity', () => {
  const drink = 'root_ale_aged';
  const aged = { ...view, taps: [...taps, { standUid: stand.uid, slot: 1, drink: 'root_ale_aged' as const, mugs: TAP_CAP - 3 }] };
  expect(caskTapHint(items, aged, drink, 4, TAP_CAP)).toBe('Tap 2 fits 3 of 4 mugs.');
  expect(caskTapHint(items, aged, drink, 4, TAP_CAP + 2)).toBe('Tap 2 fits 4 of 4 mugs.');
  expect(caskTapHint(items, view, drink, 4, TAP_CAP)).toMatch(/No matching/);
  expect(caskTapHint(items, aged, 'root_ale_vintage', 4, TAP_CAP)).toMatch(/No matching/);
  expect(caskTapHint(null, aged, drink, 4, TAP_CAP)).toMatch(/upstairs/);
});

it('tops up seven mugs on the first tap before using a remembered tap and stops at the skill cap', () => {
  expect(tapFill(items, view, ale, 7, 9, TAP_CAP)).toEqual({ standUid: stand.uid, slot: 0, qty: 5, at });
  expect(tapFill(items, view, ale, 7, 9, TAP_CAP + 2, arrival)?.qty).toBe(7);
  expect(tapFill(items, view, ale, 2, 9, TAP_CAP, arrival)?.qty).toBe(2);
  expect(tapFill(items, view, ale, 7, 1, TAP_CAP, arrival)?.qty).toBe(1);
  expect(tapFill(items, view, ale, 7, 0, TAP_CAP, arrival)).toBeNull();
});

it('prefers a remembered tap over an unassigned one and protects other drinks, even when dry', () => {
  const dry = { ...view, taps: [] };
  expect(tapFill(items, dry, ale, 7, 7, TAP_CAP)?.slot).toBe(1);
  expect(tapFill(items, dry, cider, 7, 7, TAP_CAP)?.slot).toBe(0);
  expect(tapFill(items, view, cider, 7, 7, TAP_CAP, arrival)).toBeNull();
  const full = { ...view, taps: taps.map(t => ({ ...t, mugs: TAP_CAP })) };
  expect(tapFill(items, full, ale, 7, 7, TAP_CAP, arrival)?.slot).toBe(1);
  expect(tapFill(items, { ...full, lastLoaded: remember({}, 'tap', stand.uid, 1, cider) },
    ale, 7, 7, TAP_CAP, arrival)).toBeNull();
});

it('rechecks the reached stand and its own bar instead of filling another stand remotely', () => {
  const other = { ...stand, uid: stand.uid + 100 };
  expect(tapFill([bar, other], view, ale, 7, 7, TAP_CAP, arrival)).toBeNull();
  expect(tapFill([stand], view, ale, 7, 7, TAP_CAP, arrival)).toBeNull();
  expect(tapFill(items, { ...view, roomId: roomId + 1 }, ale, 7, 7, TAP_CAP, arrival)).toBeNull();
  const far = { ...arrival, pos: { x: at.x + 96, y: at.y } };
  expect(tapFill(items, view, ale, 7, 7, TAP_CAP, far)).toBeNull();
});
