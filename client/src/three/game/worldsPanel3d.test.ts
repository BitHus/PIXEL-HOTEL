// OWN WORLDS: the pure lines of the Your worlds panel (worldsPanel3d.ts).
import { WORLD_KINDS, WORLD_NAME_MAX } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { REFUSAL_TAGS } from '../blocks/ghost3d.ts';
import { KIND_LINE, lockLine, returnRows } from './worldsPanel3d.ts';

const lock = (spare: number): { spare: number; price: number; problem: null } => ({ spare, price: 3000, problem: null });

describe('Your worlds panel', () => {
  it('has a line for every kind of world', () => {
    for (const k of WORLD_KINDS) expect(KIND_LINE[k], k).toMatch(/.{10,}/);
    expect(WORLD_NAME_MAX).toBe(16);
  });

  it('names what comes back, most first, and counts the kinds it leaves out', () => {
    expect(returnRows({ planks: 3, stone: 12, dirt: 3 }, 2)).toEqual({ rows: [{ id: 'stone', n: 12 }, { id: 'dirt', n: 3 }], more: 1 });
    expect(returnRows({}, 8)).toEqual({ rows: [], more: 0 });
  });

  it('says where the lock is: in the bag, for sale, or no world left to keep', () => {
    expect(lockLine({ kept: [], keptMax: 3, lock: lock(1) })).toContain('You have a world lock');
    expect(lockLine({ kept: [], keptMax: 3, lock: lock(0) })).toContain('3,000 gems at Chip & Chisel');
    const kept = [1, 2, 3].map((id) => ({ id })) as never;
    expect(lockLine({ kept, keptMax: 3, lock: lock(0) })).toContain('3 of 3');
  });

  it('every refusal of a lock has its word by the ghost', () => {
    for (const p of ['lock_home', 'lock_there', 'kept_max', 'world_full']) expect(REFUSAL_TAGS[p], p).toBeTruthy();
  });
});
