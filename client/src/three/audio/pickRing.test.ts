import { expect, it } from 'vitest';
import { pickRing } from './pickRing.ts';
import { cueMs } from './voiceLimiter.ts';

it('each better pickaxe rings longer than the last, the basic one not at all, and always soft', () => {
  const rings = (['hand', 'copper', 'iron', 'steel'] as const).map((t) => pickRing(t, () => 0.5));
  expect(rings[0]).toEqual([]);
  const ms = rings.slice(1).map(cueMs);
  expect(ms[0]!).toBeLessThan(ms[1]!);
  expect(ms[1]!).toBeLessThan(ms[2]!);
  for (const p of rings.flat()) expect(p.g).toBeLessThanOrEqual(0.12);
});
