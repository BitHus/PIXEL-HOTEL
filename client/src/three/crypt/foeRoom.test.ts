import { describe, expect, it } from 'vitest';
import { DOLL_ROOM, FOE_ROOM, FOE_SHIFT_MAX, foeShifts, type FoeBody } from './foeRoom.ts';

const doll = { x: 0, z: 0 };
const open = () => true;
const b = (x: number, z: number, fixed = false): FoeBody => ({ x, z, fixed });
const gap = (p: FoeBody, q: FoeBody, s: { x: number; z: number }[], i: number, j: number) => Math.hypot(p.x + s[i]!.x - q.x - s[j]!.x, p.z + s[i]!.z - q.z - s[j]!.z);

describe('foes are drawn apart', () => {
  it('leaves bodies with room alone', () => {
    expect(foeShifts([b(2, 0), b(-2, 0)], doll, open)).toEqual([{ x: 0, z: 0 }, { x: 0, z: 0 }]);
  });
  it('two on one spot part, never past the leash', () => {
    const f = [b(1.2, 0), b(1.2, 0)];
    const s = foeShifts(f, doll, open);
    expect(gap(f[0]!, f[1]!, s, 0, 1)).toBeGreaterThan(0.7);
    for (const o of s) expect(Math.hypot(o.x, o.z)).toBeLessThanOrEqual(FOE_SHIFT_MAX + 1e-9);
  });
  it('a foe that strikes stands where the rule has it, the other gives way', () => {
    const f = [b(1, 0, true), b(1.3, 0.3)];
    const s = foeShifts(f, doll, open);
    expect(s[0]).toEqual({ x: 0, z: 0 });
    expect(gap(f[0]!, f[1]!, s, 0, 1)).toBeGreaterThan(Math.min(FOE_ROOM, 0.42 + FOE_SHIFT_MAX) - 0.05);
  });
  it('keeps off the doll and out of the walls', () => {
    const s = foeShifts([b(0.6, 0)], doll, open);
    expect(0.6 + s[0]!.x).toBeCloseTo(DOLL_ROOM);
    expect(foeShifts([b(0.6, 0)], doll, (x) => x < 0.7)).toEqual([{ x: 0, z: 0 }]);
  });
});
