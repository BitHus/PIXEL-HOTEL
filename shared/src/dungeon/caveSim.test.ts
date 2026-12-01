import { describe, expect, it } from 'vitest';
import { simulateMine } from './caveSim.ts';

// The bot is a measuring tool (docs/PLAN-MINE-CAVES.md 2): these only check it plays both modes sanely and is seeded. The numbers
// themselves are the baseline in docs/NOTES.md MINE CAVES slice 1 (npx tsx tools/simulate-mine-caves.ts).
describe('caveSim (seeded greedy mine bot)', () => {
  it('plays the old dig mine and the caves: digs ore, rocks, gains xp, takes exits, never stalls', () => {
    for (const mode of ['dig', 'cave'] as const) {
      const r = simulateMine({ mode, seed: 21, ms: 180_000 });
      expect(r.stalls).toBe(0);
      expect(r.ore).toBeGreaterThan(20);
      expect(r.oreNodes).toBeGreaterThan(10);
      expect(r.xp).toBeGreaterThan(r.ore / 2);
      expect(r.depths).toBeGreaterThanOrEqual(1);
    }
  }, 60_000);

  it('is deterministic for a seed', () => {
    const a = simulateMine({ mode: 'cave', seed: 5, ms: 60_000 });
    const b = simulateMine({ mode: 'cave', seed: 5, ms: 60_000 });
    expect(b).toEqual(a);
  }, 60_000);
});
