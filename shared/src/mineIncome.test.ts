import { expect, it } from 'vitest';
import { activities, benchmarkGemsPerHour, focusedGems, MINE_HOUR, mineHourGems, mixedBySource, mixedGemsPerHour, walletWithMeasuredMine } from './balance.ts';
import { GEMS } from './config.ts';
import { caveVsDig, mineSimBaseline } from './dungeon/caveSim.ts';
import { withSteadyGems } from './dungeon/steadyGems.ts';
import { tavernHour } from './tavernHourSim.ts';

it('the benchmark hour, the ceiling of gifts and tips, does not grow with the measured mine', () => {
  expect(benchmarkGemsPerHour('new')).toBe(mixedGemsPerHour('new'));
  for (const stage of ['level3', 'level8'] as const) {
    const rock = mixedBySource(stage).get('rock')!;
    expect(benchmarkGemsPerHour(stage)).toBeGreaterThan(0);
    expect(benchmarkGemsPerHour(stage), stage).toBeLessThan(mixedGemsPerHour(stage) - 0.8 * rock);
  }
});

it('the printed cave gate uses steady drops and restores the live chance', () => {
  const live = GEMS.rock.chance;
  const seeds = [101];
  const ms = 60_000;
  const result = caveVsDig(seeds, ms);
  expect(GEMS.rock.chance).toBe(live);
  expect([result.dig, result.cave]).toEqual(withSteadyGems(() => mineSimBaseline(seeds, { ms })));
});

for (const stage of ['level3', 'level8'] as const) {
  it(`${stage}: focused mine includes ore and critters, independent of the historical wallet`, () => {
    const acts = activities(stage);
    const mine = acts.find((a) => a.id === 'mine')!;
    expect(mine.lines.filter((l) => l.source === 'rock').reduce((n, l) => n + l.perHour, 0)).toBe(stage === 'level3' ? 700 : 880);
    expect(mine.lines.some((l) => l.source === 'kill')).toBe(true);
    expect(focusedGems(mine)).toBe(mineHourGems(stage));
    expect(walletWithMeasuredMine(stage).get('mine')).toBeCloseTo(focusedGems(mine) / acts.length);
    const rock = focusedGems({ ...mine, lines: mine.lines.filter((l) => l.source === 'rock') });
    expect(mixedBySource(stage).get('rock')).toBeCloseTo(rock / acts.length);
    const other = acts.filter((a) => a.id !== 'mine').reduce((n, a) => n + focusedGems(a), 0);
    expect(mixedGemsPerHour(stage)).toBeCloseTo((other + mineHourGems(stage)) / acts.length + mixedBySource(stage).get('tavern')!);
  });

  it(`${stage}: normal mine stays at 40–70% of the current tavern, fast mine still earns less than fast service`, () => {
    const normal = tavernHour(stage, 'everyday', 'normal').gems;
    const fast = tavernHour(stage, 'everyday', 'fast').gems;
    const share = mineHourGems(stage) / normal;
    expect(share).toBeGreaterThanOrEqual(0.4);
    expect(share).toBeLessThanOrEqual(0.7);
    // Audit mijn-inkomen.md: 0.4 s decision time, basic and steel picks. Assume the
    // same ore mix and kills per rock as normal play, scaling both with throughput.
    const fastOre = stage === 'level3' ? 933 : 1331;
    const normalOre = MINE_HOUR[stage].filter((l) => l.source === 'rock').reduce((n, l) => n + l.perHour, 0);
    expect(mineHourGems(stage) * fastOre / normalOre).toBeLessThan(fast);
  }, 120_000);
}
