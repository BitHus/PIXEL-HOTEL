import { expect, it, vi } from 'vitest';
import { createNextCast, createOneAtATime, onFreeEscape } from './lineGuards.ts';

type Key = (e: Event) => void;
/** A page's window: its capture listeners hear a key before the others (Node's own EventTarget keeps no phases). */
function page() {
  const early: Key[] = [], late: Key[] = [];
  return {
    addEventListener: (_t: string, f: Key, capture = false) => void (capture ? early : late).push(f),
    dispatchEvent: (e: Event) => [...early, ...late].forEach((f) => f(e)),
  };
}

const esc = (): Event => Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' });

it('Escape that closes a panel leaves the line out, whichever listener came first', () => {
  for (const panelFirst of [true, false]) {
    const win = page();
    let open = true;
    const stop = vi.fn();
    const panel = (): void => win.addEventListener('keydown', () => void (open = false));
    if (panelFirst) panel();
    onFreeEscape(win as unknown as Window, () => !open, stop);
    if (!panelFirst) panel();
    win.dispatchEvent(esc());
    expect(stop).not.toHaveBeenCalled();
    win.dispatchEvent(esc());
    expect(stop).toHaveBeenCalledTimes(1);
  }
});

it('Escape that a text box already used stops nothing', () => {
  const win = page();
  const stop = vi.fn();
  onFreeEscape(win as unknown as Window, () => true, stop);
  const e = esc();
  e.preventDefault();
  win.dispatchEvent(e);
  expect(stop).not.toHaveBeenCalled();
});

it('one step at a time; a failed step never blocks the next one', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const line = createOneAtATime();
  const got: number[] = [];
  line.run(() => Promise.reject(new Error('x')), () => got.push(0));
  expect(line.busy).toBe(true);
  await new Promise((r) => setTimeout(r, 0));
  expect(line.busy).toBe(false);
  line.run(async () => 1, (n) => got.push(n));
  line.clear(); // the line came in: a late answer counts for nothing
  line.run(async () => 2, (n) => got.push(n));
  await new Promise((r) => setTimeout(r, 0));
  expect(got).toEqual([2]);
  vi.restoreAllMocks();
});

it('a cast asked for too soon goes by itself when it may: once, and only the last one', () => {
  let open = false;
  const did: string[] = [];
  const next = createNextCast(() => open);
  expect(next.now(() => did.push('a'))).toBe(false);
  expect(next.now(() => did.push('b'))).toBe(false);
  next.frame();
  expect(did).toEqual([]);
  open = true;
  next.frame();
  next.frame();
  expect(did).toEqual(['b']);
  expect(next.now(() => did.push('c'))).toBe(true); // the asker casts itself
  next.frame();
  open = false;
  next.now(() => did.push('d'));
  next.drop(); // walked away
  open = true;
  next.frame();
  expect(did).toEqual(['b']);
});
