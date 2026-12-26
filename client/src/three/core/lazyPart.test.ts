import { describe, expect, it, vi } from 'vitest';
import { lazyPart } from './lazyPart.ts';

interface Door {
  readonly active: boolean;
  open(): string;
  width: number;
}
function door() {
  let active = false;
  return {
    get active() {
      return active;
    },
    open() {
      active = true;
      return 'open';
    },
    width: 3,
  };
}

describe('lazyPart', () => {
  it('answers with the idle part until it is loaded, then with the real one, on the same object', async () => {
    const lazy = lazyPart<Door>({ active: false }, async () => door());
    const { part } = lazy;
    expect(part.active).toBe(false);
    expect(lazy.loaded).toBe(false);
    await lazy.load();
    expect(lazy.loaded).toBe(true);
    expect(part.open()).toBe('open');
    expect(part.active).toBe(true); // a live getter, not a copy
    expect(part.width).toBe(3);
  });

  it('makes the part once, also for two callers at the same time', async () => {
    const make = vi.fn(async () => door());
    const lazy = lazyPart<Door>({}, make);
    const [a, b] = await Promise.all([lazy.load(), lazy.load()]);
    expect(a).toBe(b);
    await lazy.load();
    expect(make).toHaveBeenCalledTimes(1);
  });

  it('a failed load can be tried again and leaves the idle answers', async () => {
    let line = false;
    const lazy = lazyPart<Door>({ active: false }, async () => {
      if (!line) throw new Error('no line');
      return door();
    });
    await expect(lazy.load()).rejects.toThrow('no line');
    expect(lazy.part.active).toBe(false);
    line = true;
    await lazy.load();
    expect(lazy.part.width).toBe(3);
  });

  it('says which question came too early, and can be awaited', async () => {
    const lazy = lazyPart<Door>({ active: false }, async () => door());
    expect(() => lazy.part.width).toThrow("'width'");
    await expect(Promise.resolve(lazy.part)).resolves.toBeDefined();
  });
});
