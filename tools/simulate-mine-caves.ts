// MINE CAVES baseline (docs/PLAN-MINE-CAVES.md, slice 1): the seeded greedy bot (shared/src/dungeon/caveSim.ts) plays a focused hour
// in the OLD dig mine and in the cave floors on the same seeds and prints ore/h, gem drops/h, gems/h, rocks/h, xp/h per mode, bare
// pickaxe and steel pickaxe, at two detours. Run: npx tsx tools/simulate-mine-caves.ts [seeds=8] [minutes=60] [sizes = only the ORE SIZES part]

import { mineSimBaseline, simulateMine, type MineSimRow } from '../shared/src/dungeon/caveSim.ts';
import type { GearId } from '../shared/src/types.ts';

const n = Number(process.argv[2] ?? 8);
const minutes = Number(process.argv[3] ?? 60);
const seeds = Array.from({ length: n }, (_, i) => 101 + i * 977);

const fmt = (r: MineSimRow): string =>
  `| ${r.mode.padEnd(4)} | ${String(r.orePerHour).padStart(7)} | ${String(r.gemDropsPerHour).padStart(7)} | ${String(r.oreGemsPerHour).padStart(7)} | ${String(r.rocksPerHour).padStart(7)} | ${String(r.xpPerHour).padStart(6)} | ${String(r.depthsPerHour).padStart(6)} | ${r.stalls} |`;

// ORE SIZES (oreSize.ts): the same seeds with only normal ore and with small and big ones. Gate (oreSize.test.ts): the hour pays the same.
for (const [label, gear, detourMax] of [['bare pickaxe', [], 16], ['bare pickaxe', [], 40], ['steel pickaxe', ['steel_pickaxe'], 40]] as [string, GearId[], number][]) {
  console.log(`\nORE SIZES, cave floors, ${label}, detour ${detourMax}, ${n} seeds x ${minutes} min`);
  let base: number[] = [];
  for (const sizes of [false, true]) {
    const runs = seeds.map((seed) => simulateMine({ mode: 'cave', seed, gear, detourMax, ms: minutes * 60_000, sizes }));
    const h = runs.reduce((a, x) => a + x.hours, 0);
    const v = [(x: (typeof runs)[number]) => x.ore, (x: (typeof runs)[number]) => x.value, (x: (typeof runs)[number]) => x.oreGems, (x: (typeof runs)[number]) => x.xp].map((f) => runs.reduce((a, x) => a + f(x), 0) / h);
    if (!sizes) base = v;
    console.log(`  ${sizes ? 'after ' : 'before'} ${['ore', 'value', 'gems', 'xp'].map((k, i) => `${k}/h ${v[i]!.toFixed(1)} (x${(v[i]! / base[i]!).toFixed(3)})`).join(' | ')} | depths/h ${(runs.reduce((a, x) => a + x.depths, 0) / h).toFixed(1)} | stalls ${runs.reduce((a, x) => a + x.stalls, 0)}`);
  }
}
if (process.argv[4] === 'sizes') process.exit(0);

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

// MINE FLOOR TALLY (mineTally.ts): the cave floors with the tally OFF / ON on the same seeds: item value per hour (baseValue of all bag
// items), tally bonuses per hour and their value; ore per hour must not move (the bonus is a bar, never ore). Gate: value ratio <= 1.15.
for (const [label, gear, detourMax] of [['bare pickaxe', [], 16], ['bare pickaxe', [], 40], ['steel pickaxe', ['steel_pickaxe'], 40]] as [string, GearId[], number][]) {
  const sum = (tally: boolean) => {
    const runs = seeds.map((seed) => simulateMine({ mode: 'cave', seed, gear, detourMax, ms: minutes * 60_000, tally }));
    const h = runs.reduce((a, x) => a + x.hours, 0);
    const per = (f: (x: (typeof runs)[number]) => number): number => Math.round((runs.reduce((a, x) => a + f(x), 0) / h) * 10) / 10;
    return { ore: per((x) => x.ore), value: per((x) => x.value), bonuses: per((x) => x.tallyBonuses), bonusValue: per((x) => x.tallyValue), depths: per((x) => x.depths) };
  };
  const off = sum(false);
  const on = sum(true);
  console.log(`\nMINE FLOOR TALLY, cave floors, ${label}, detour ${detourMax}, ${n} seeds x ${minutes} min`);
  console.log(`  ore/h off ${off.ore} on ${on.ore} | value/h off ${off.value} on ${on.value} (ratio ${(on.value / Math.max(1, off.value)).toFixed(3)}, gate <= 1.15) | depths/h ${on.depths} | bonuses/h ${on.bonuses} worth ${on.bonusValue}`);
}

// RT5 PUZZLE POCKET (minePocket.ts): the cave floors with pockets OFF / ON on the same seeds; the bot always solves a pocket it meets
// (the upper bound). Gate (minePocket.test.ts): value and ore per hour at most x1.05.
for (const [label, gear, detourMax] of [['bare pickaxe', [], 16], ['bare pickaxe', [], 40], ['steel pickaxe', ['steel_pickaxe'], 40]] as [string, GearId[], number][]) {
  const sum = (pocket: boolean) => {
    const runs = seeds.map((seed) => simulateMine({ mode: 'cave', seed, gear, detourMax, ms: minutes * 60_000, pocket }));
    const h = runs.reduce((a, x) => a + x.hours, 0);
    const per = (f: (x: (typeof runs)[number]) => number): number => Math.round((runs.reduce((a, x) => a + f(x), 0) / h) * 10) / 10;
    return { ore: per((x) => x.ore), value: per((x) => x.value), pockets: per((x) => x.pockets), depths: per((x) => x.depths), stalls: runs.reduce((a, x) => a + x.stalls, 0) };
  };
  const off = sum(false);
  const on = sum(true);
  console.log(`\nRT5 PUZZLE POCKET, cave floors, ${label}, detour ${detourMax}, ${n} seeds x ${minutes} min`);
  console.log(`  value/h off ${off.value} on ${on.value} (x${(on.value / Math.max(1, off.value)).toFixed(3)}, gate <= 1.05) | ore/h off ${off.ore} on ${on.ore} (x${(on.ore / Math.max(1, off.ore)).toFixed(3)}) | pockets/h ${on.pockets} | depths/h ${off.depths} -> ${on.depths} | stalls ${on.stalls}`);
}

// VEIN HEARTS (veinHeart.ts): the cave floors without hearts, with every vein dug neatly (heart last) and with every heart taken first, on the
// same seeds. Gate (veinHeart.test.ts): neat inside +-15% of without; heart first never above neat.
for (const [label, gear, detourMax] of [['bare pickaxe', [], 16], ['bare pickaxe', [], 40], ['steel pickaxe', ['steel_pickaxe'], 40]] as [string, GearId[], number][]) {
  console.log(`\nVEIN HEARTS, cave floors, ${label}, detour ${detourMax}, ${n} seeds x ${minutes} min`);
  let base = { ore: 1, value: 1 };
  for (const hearts of ['off', 'last', 'first'] as const) {
    const runs = seeds.map((seed) => simulateMine({ mode: 'cave', seed, gear, detourMax, ms: minutes * 60_000, hearts }));
    const h = runs.reduce((a, x) => a + x.hours, 0);
    const per = (f: (x: (typeof runs)[number]) => number): number => Math.round((runs.reduce((a, x) => a + f(x), 0) / h) * 10) / 10;
    const [ore, value] = [per((x) => x.ore), per((x) => x.value)];
    if (hearts === 'off') base = { ore, value };
    console.log(`  ${hearts.padEnd(5)} ore/h ${ore} (x${(ore / base.ore).toFixed(3)}) | value/h ${value} (x${(value / base.value).toFixed(3)}) | gems/h ${per((x) => x.oreGems)} | tally bonuses/h ${per((x) => x.tallyBonuses)} | depths/h ${per((x) => x.depths)} | stalls ${runs.reduce((a, x) => a + x.stalls, 0)}`);
  }
}
