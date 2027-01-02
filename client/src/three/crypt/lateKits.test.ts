import { expect, it, vi } from 'vitest';
import { createLateKits } from './lateKits.ts';

function kit(isIn = false) {
  let end = (): void => {};
  const coming = new Promise<void>((ok) => (end = ok));
  const k = { in: isIn, load: () => coming, isIn: () => k.in, come: (ok = true) => { k.in = ok; end(); } };
  return k;
}
const settle = () => new Promise((r) => setTimeout(r, 0));

it('two files that come one after the other give one redraw', async () => {
  const [props, walls, redraw] = [kit(), kit(), vi.fn()];
  createLateKits([props, walls])(redraw);
  props.come();
  await settle();
  expect(redraw).not.toHaveBeenCalled();
  walls.come();
  await settle();
  expect(redraw).toHaveBeenCalledTimes(1);
});

it('one that fails does not keep the other away; nothing new = no redraw', async () => {
  const [a, b, redraw] = [kit(), kit(), vi.fn()];
  createLateKits([a, b])(redraw);
  a.come();
  b.come(false);
  await settle();
  expect(redraw).toHaveBeenCalledTimes(1);

  const [c, d, none] = [kit(), kit(true), vi.fn()];
  createLateKits([c, d])(none);
  c.come(false);
  await settle();
  createLateKits([d])(none);
  await settle();
  expect(none).not.toHaveBeenCalled();
});

it('out and in again while they load: only the last way in redraws', async () => {
  const [a, b, first, second] = [kit(), kit(), vi.fn(), vi.fn()];
  const late = createLateKits([a, b]);
  late(first);
  late(second);
  a.come();
  b.come();
  await settle();
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});
