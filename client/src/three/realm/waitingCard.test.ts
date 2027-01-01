import { expect, it, vi } from 'vitest';
import { waitingCard } from './waitingCard.ts';

it('waits until the way has been clear for a moment, then shows once', () => {
  let time = 0, blocked = true;
  const later = waitingCard(() => time, 800);
  const show = vi.fn();
  const at = (ms: number) => { time = ms; later.tick(() => blocked); };
  later.offer(show);
  at(0);
  at(5000);
  blocked = false;
  at(5100);
  blocked = true; // the replant offer arrives a moment after the last pick
  at(5300);
  blocked = false;
  at(9000);
  at(9700);
  expect(show).not.toHaveBeenCalled();
  at(9900);
  at(20000);
  expect(show).toHaveBeenCalledOnce();
});

it('a dropped card never shows and asks nothing', () => {
  const later = waitingCard(() => 0, 0);
  const show = vi.fn(), blocked = vi.fn(() => false);
  later.offer(show);
  later.drop();
  later.tick(blocked);
  expect(show).not.toHaveBeenCalled();
  expect(blocked).not.toHaveBeenCalled();
});
