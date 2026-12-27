import { expect, it } from 'vitest';
import { catchUpTavern } from './guests.ts';
import { seededRng } from './rng.ts';
import { setTavernOpen } from './tavern.ts';
import { tavernWorld, withAle } from './tavernTest.ts';

it('freezes an expired arrival timer while closed and keeps any existing orders', () => {
  const s = withAle();
  const due = { ...s, tavern: { ...s.tavern, nextGuestInMs: 0 } };
  const closed = setTavernOpen(due, false);
  const at = due.tavern.updatedAt;
  const away = catchUpTavern(closed, tavernWorld(closed), at + 60_000, seededRng(3));
  expect(away.arrived).toBe(0);
  expect(away.state.tavern.guests).toEqual([]);
  expect(away.state.tavern.nextGuestInMs).toBe(0);

  const open = catchUpTavern(due, tavernWorld(due), at, seededRng(3));
  expect(open.arrived).toBeGreaterThan(0);
  const waiting = setTavernOpen(open.state, false);
  const later = catchUpTavern(waiting, tavernWorld(waiting), at + 60_000, seededRng(3));
  expect(later.arrived).toBe(0);
  expect(later.state.tavern.guests).toEqual(waiting.tavern.guests);
});
