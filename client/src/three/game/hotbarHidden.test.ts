import { describe, expect, it } from 'vitest';
import { inventoryMode } from './inventory3d.ts';

describe('inventoryMode', () => {
  it('keeps the normal bar for rooms and the public bag for town and beach', () => {
    expect(inventoryMode(false, false, false)).toBe('play');
    expect(inventoryMode(false, true, false)).toBe('browse');
  });
  it('lets the realm take over even if the square never ran its exit', () => {
    expect(inventoryMode(false, true, true)).toBe('play');
    expect(inventoryMode(true, true, true)).toBe('hidden');
  });
  it('hides during placement and returns to public browsing when placement ends', () => {
    expect(inventoryMode(true, false, false)).toBe('hidden');
    expect(inventoryMode(true, true, false)).toBe('hidden');
    expect(inventoryMode(false, true, false)).toBe('browse');
  });
});
