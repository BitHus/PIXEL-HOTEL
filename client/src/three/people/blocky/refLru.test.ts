import { describe, expect, it } from 'vitest';
import { RefLru } from './refLru.ts';

describe('RefLru', () => {
  it('evicts the least recently used unreferenced entry over max', () => {
    const ev: string[] = [];
    const c = new RefLru<number>(2, (k) => ev.push(k));
    for (const k of ['a', 'b', 'c']) {
      c.acquire(k, () => 1);
      c.release(k);
    }
    expect(ev).toEqual(['a']);
    expect(c.size).toBe(2);
  });
  it('never evicts referenced entries, trims on release', () => {
    const ev: string[] = [];
    const c = new RefLru<number>(1, (k) => ev.push(k));
    c.acquire('a', () => 1);
    c.acquire('b', () => 2);
    expect(ev).toEqual([]);
    expect(c.size).toBe(2);
    c.release('a');
    expect(ev).toEqual(['a']);
    expect(c.refs('b')).toBe(1);
  });
  it('a hit refreshes recency and does not rebuild', () => {
    const ev: string[] = [];
    let made = 0;
    const c = new RefLru<number>(2, (k) => ev.push(k));
    c.acquire('a', () => ++made);
    c.release('a');
    c.acquire('b', () => ++made);
    c.release('b');
    c.acquire('a', () => ++made);
    c.release('a');
    c.acquire('c', () => ++made);
    c.release('c');
    expect(made).toBe(3);
    expect(ev).toEqual(['b']);
  });
  it('release below zero is harmless', () => {
    const c = new RefLru<number>(1, () => {});
    c.acquire('a', () => 1);
    c.release('a');
    c.release('a');
    expect(c.refs('a')).toBe(0);
  });
});
