// EVERY RUN ANOTHER MINE: an hour in the rolled caves against an hour in the drawn, varied ones, same seeds. npx tsx tools/simulate-mine-variety.ts [seeds=12]
import { simulateMine } from '../shared/src/dungeon/caveSim.ts';
import type { GearId } from '../shared/src/types.ts';
const seeds = Array.from({ length: Number(process.argv[2] ?? 12) }, (_, i) => 101 + i * 977);
for (const [label, gear, detourMax] of [['bare', [], 16], ['bare', [], 40], ['steel', ['steel_pickaxe'], 40]] as [string, GearId[], number][]) {
  let base: number[] = [];
  for (const varied of [false, true]) {
    const runs = seeds.map((seed) => simulateMine({ mode: 'cave', seed, gear, detourMax, ms: 3_600_000, varied }));
    const keys = ['ore', 'value', 'oreGems', 'xp', 'depths'] as const;
    const v = keys.map((k) => runs.reduce((a, r) => a + r[k], 0) / runs.reduce((a, r) => a + r.hours, 0));
    if (!varied) base = v;
    console.log(label, detourMax, varied ? 'varied' : 'rolled', keys.map((k, i) => `${k}/h ${v[i]!.toFixed(1)} (x${(v[i]! / base[i]!).toFixed(3)})`).join(' | '), 'stalls', runs.reduce((a, r) => a + r.stalls, 0));
  }
}
