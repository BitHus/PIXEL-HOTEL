import { expect, it } from 'vitest';
import { catchBadge, ThreeCasts, threeCastText, threeCastWait } from './threeCasts.ts';

const monday = Date.UTC(2026, 11, 14);

it('only reserves a line for an active round and spends one try per accepted cast', () => {
  const game = new ThreeCasts();
  expect(game.accept()).toBeNull();
  const start = game.start(monday);
  expect(game.finish(null, null)).toBeNull();
  expect(game.round?.tries).toBe(0);
  const first = game.accept(start)!;
  expect(game.accept()).toBeNull();
  expect(game.finish(first, null)).toMatchObject({ tries: 1, pending: false, done: false });
  expect(game.finish(first, null)).toBeNull();
  expect(game.accept(start)).toBeNull();
  const second = game.accept()!;
  expect(game.finish(first, { id: start.target.id, cm: 90 })).toBeNull();
  game.finish(second, { id: 'old_boot', cm: null });
  const third = game.accept()!;
  expect(third).toMatchObject({ tries: 3, pending: true, done: false });
  expect(game.accept()).toBeNull();
  const result = game.finish(third, null)!;
  expect(result.done).toBe(true);
  expect(threeCastText(result)).toBe('3/3 casts · No match');
  expect(game.accept()).toBeNull();
});

it('keeps only the longest matching catch, including a third cast across Monday', () => {
  const game = new ThreeCasts();
  const id = game.start(monday - 1).target.id;
  const nextId = new ThreeCasts().start(monday).target.id;
  expect(nextId).not.toBe(id);
  game.finish(game.accept(), { id: nextId, cm: 120 });
  expect(game.round?.best).toBe(0);
  game.finish(game.accept(), { id, cm: 22 });
  const last = game.accept();
  expect(last?.target.endsAt).toBe(monday);
  const result = game.finish(last, { id, cm: 19 })!;
  expect(result.target.id).toBe(id);
  expect(threeCastText(result)).toBe('3/3 casts · Best 22 cm');
  const retry = game.start(monday);
  expect(retry).toMatchObject({ target: { id: nextId }, tries: 0, best: 0, done: false });
  game.finish(game.accept(), null);
  game.finish(game.accept(), { id: nextId, cm: 10 });
  expect(game.finish(game.accept(), { id: nextId, cm: 27 })).toMatchObject({ best: 27, done: true });
});

it('ignores a late line or start response after clearing or restarting the goal', () => {
  const game = new ThreeCasts();
  const original = game.start(monday);
  const line = game.accept();
  game.clear();
  expect(game.finish(line, null)).toBeNull();
  const next = game.start(monday);
  expect(game.accept(original)).toBeNull();
  expect(game.finish(line, { id: next.target.id, cm: 100 })).toBeNull();
  expect(game.round).toBe(next);
});

it('shows the carried target and score on the line and labels the catch across Monday', () => {
  const game = new ThreeCasts();
  const old = game.start(monday - 1).target;
  const fresh = new ThreeCasts().start(monday).target;
  const first = game.accept()!;
  expect(threeCastWait(first)).toBe(old.name + ' 1/3');
  game.finish(first, { id: old.id, cm: 22 });
  const second = game.accept()!;
  expect(threeCastWait(second)).toBe(old.name + ' 2/3 - Beat 22 cm');
  const result = game.finish(second, { id: fresh.id, cm: 100 })!;
  expect(result.best).toBe(22);
  expect(catchBadge(result, old.id, monday - 1)).toBe('Fish of the week');
  expect(catchBadge(result, old.id, monday)).toBe('Round target');
  expect(catchBadge(result, fresh.id, monday)).toBe('This week, outside round');
  expect(catchBadge(null, fresh.id, monday)).toBe('Fish of the week');
  expect(catchBadge(null, old.id, monday)).toBeUndefined();
});

it('retries a final miss only once using the current week and never spends a cast on retry', () => {
  const game = new ThreeCasts();
  const old = game.start(monday - 1);
  game.finish(game.accept(), { id: old.target.id, cm: 22 });
  const second = game.finish(game.accept(), null)!;
  expect(game.retry(second, monday)).toBeNull();
  const final = game.finish(game.accept(), null)!;
  const next = game.retry(final, monday)!;
  expect(next.target.id).not.toBe(old.target.id);
  expect(next).toMatchObject({ tries: 0, pending: false, best: 0, done: false });
  expect(game.retry(final, monday)).toBeNull();
  expect(game.round).toBe(next);
  game.clear();
  expect(game.retry(final, monday)).toBeNull();
  expect(game.round).toBeNull();
});

it('gives the cast back when a chest was on the line: the asked fish could not bite', () => {
  const game = new ThreeCasts();
  game.start(monday);
  game.finish(game.accept(), null);
  game.finish(game.accept(), null);
  expect(game.finish(game.accept(), null, true)).toMatchObject({ tries: 2, pending: false, done: false });
  expect(game.accept()).toMatchObject({ tries: 3 });
});
