// MINE CAVES baseline (docs/PLAN-MINE-CAVES.md, slice 1): the seeded greedy bot (shared/src/dungeon/caveSim.ts) plays a focused hour
// in the OLD dig mine and in the cave floors on the same seeds and prints ore/h, gem drops/h, gems/h, rocks/h, xp/h per mode, bare
// pickaxe and steel pickaxe, at two detours. Run: npx tsx tools/simulate-mine-caves.ts [seeds=8] [minutes=60]

import { mineSimBaseline, type MineSimRow } from '../shared/src/dungeon/caveSim.ts';
import type { GearId } from '../shared/src/types.ts';

const n = Number(process.argv[2] ?? 8);
const minutes = Number(process.argv[3] ?? 60);
const seeds = Array.from({ length: n }, (_, i) => 101 + i * 977);

const fmt = (r: MineSimRow): string =>
  `| ${r.mode.padEnd(4)} | ${String(r.orePerHour).padStart(7)} | ${String(r.gemDropsPerHour).padStart(7)} | ${String(r.oreGemsPerHour).padStart(7)} | ${String(r.rocksPerHour).padStart(7)} | ${String(r.xpPerHour).padStart(6)} | ${String(r.depthsPerHour).padStart(6)} | ${r.stalls} |`;

const configs: [string, GearId[], number][] = [
  ['bare pickaxe', [], 16],
  ['bare pickaxe', [], 40],
  ['steel pickaxe', ['steel_pickaxe'], 16],
];
for (const [label, gear, detourMax] of configs) {
  console.log(`\n${label}, detour ${detourMax}, ${n} seeds x ${minutes} min`);
  console.log('| mode |   ore/h | drops/h |  gems/h | rocks/h |   xp/h | depth/h | stalls |');
  for (const row of mineSimBaseline(seeds, { gear, detourMax, ms: minutes * 60_000 })) console.log(fmt(row));
}
