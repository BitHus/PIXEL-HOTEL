// LR1 LEGENDARY ROAD SIMULATION (owner 9 Dec: "the drops must be random"): how long one legendary block really takes for ONE player, with the
// REAL rules: the splice harvest (farm.ts harvestPlant: a block splice gives BLOCKS, its seed only by chance) and the room break table
// (blocks.ts blockDrops: every harvested road block is placed and punched until it is gone, for its seed chances). Many runs, seeded rng.
//   npm run simulate:legendary [-- runs] [cells]
// The player: plants splices on the farm (PLANTS_ROOM_CAP.farm cells), visits on a schedule (perfect = the moment a cell is ripe; steady
// = 08, 12, 16, 20 h every day; casual = 09 and 21 h), harvests everything ripe, breaks every road block for seeds (the goal block is
// kept), and refills the cells deepest step first with a top-down demand plan. Basic seeds (planks, stone, clay, thatch) are counted, not
// simulated: they multiply (seedRatio about 1.5), so they are the hands-on part, reported as basic seeds used.
import {
  BLOCK_HIT_COOLDOWN_MS,
  PLANTS_ROOM_CAP,
  blockDrops,
  getBlockType,
  harvestPlant,
  isStarterSeed,
  roadStepsFor,
  seededRng,
  spliceGrowMs,
  type RoadStep,
  type Rng,
  type SeedId,
} from '../shared/src/index.ts';

const RUNS = Number(process.argv[2] ?? 400);
const CELLS = Number(process.argv[3] ?? PLANTS_ROOM_CAP.farm);
const H = 3_600_000;
const MARGIN = Number(process.argv[4] ?? 1.3);

type Schedule = 'perfect' | 'steady' | 'casual';
const VISIT_HOURS: Record<Exclude<Schedule, 'perfect'>, number[]> = { steady: [8, 12, 16, 20], casual: [9, 21] };

/** The next visit at or after t (ms from day 0, 00:00). */
function nextVisit(t: number, sched: Schedule, ripeAt: number): number {
  if (sched === 'perfect') return Math.max(t, ripeAt);
  const hours = VISIT_HOURS[sched];
  const from = Math.max(t, ripeAt);
  const day = Math.floor(from / (24 * H));
  for (let d = day; ; d++) for (const hh of hours) {
    const v = d * 24 * H + hh * H;
    if (v >= from) return v;
  }
}

interface Cell {
  step: RoadStep;
  readyAt: number;
}

interface Result {
  hours: number;
  splices: number;
  breaks: number;
  hits: number;
  basics: number;
  gems: number;
  breakGems: number;
}

/** Expected seeds one splice harvest of this result gives (harvest chance + its blocks punched until gone), for the planner only. */
function expectedSeeds(step: RoadStep, rng: Rng): number {
  let seeds = 0;
  const n = 4000;
  for (let i = 0; i < n; i++) seeds += harvestSeeds(step, rng).seeds;
  return seeds / n;
}

/** One harvest of a road splice: the seeds that come (the harvest's own chance + every block broken until gone), breaks, hits, gems. */
function harvestSeeds(step: RoadStep, rng: Rng, keepBlock = false): { seeds: number; breaks: number; hits: number; gems: number; breakGems: number; block: number } {
  const roll = harvestPlant({ seed: step.a as SeedId, with: step.b as SeedId, plantedAt: 0, readyAt: 0 }, rng);
  let seeds = roll.resultQty ?? 1;
  let breaks = 0;
  let hits = 0;
  const gems = roll.gems;
  let breakGems = 0;
  if (keepBlock || !roll.item) return { seeds, breaks, hits, gems, breakGems, block: roll.qty };
  const type = getBlockType(roll.item);
  let blocks = roll.qty;
  while (blocks > 0) {
    blocks--;
    breaks++;
    hits += type.hardness;
    const d = blockDrops(type, rng, { gems: true });
    seeds += d.materials[type.seedId!] ?? 0;
    breakGems += d.gems;
    if ((d.materials[type.id] ?? 0) > 0) blocks++;
  }
  return { seeds, breaks, hits, gems, breakGems, block: 0 };
}

function runOne(goal: string, sched: Schedule, rng: Rng, expect: Map<string, number>): Result {
  const steps = roadStepsFor(goal);
  const bySeed = new Map(steps.map((s) => [s.seed, s]));
  const order = [...steps].sort((p, q) => q.depth - p.depth);
  const have = new Map<string, number>();
  const cells: Cell[] = [];
  // Days are counted from the FIRST visit (the first planting), not from midnight.
  const start = sched === 'perfect' ? 0 : VISIT_HOURS[sched][0]! * H;
  let t = start;
  let splices = 0;
  let breaks = 0;
  let hits = 0;
  let basics = 0;
  let gems = 0;
  let breakGems = 0;
  const isBasic = (s: string): boolean => isStarterSeed(s as SeedId) && !bySeed.has(s);
  for (let guard = 0; guard < 100_000; guard++) {
    // Harvest everything ripe.
    for (let i = cells.length - 1; i >= 0; i--) {
      const c = cells[i]!;
      if (c.readyAt > t) continue;
      cells.splice(i, 1);
      if (c.step.seed === goal) {
        const r = harvestSeeds(c.step, rng, true);
        if (r.block > 0) return { hours: (t - start) / H, splices, breaks, hits, basics, gems: gems + r.gems, breakGems };
        continue;
      }
      const r = harvestSeeds(c.step, rng);
      have.set(c.step.seed, (have.get(c.step.seed) ?? 0) + r.seeds);
      breaks += r.breaks;
      hits += r.hits;
      gems += r.gems;
      breakGems += r.breakGems;
    }
    // Plan top-down: want = seeds still needed in hand beyond what grows (expected).
    const want = new Map<string, number>([[goal, cells.some((c) => c.step.seed === goal) ? 0 : 1]]);
    for (const s of order) {
      const growing = cells.filter((c) => c.step.seed === s.seed).length;
      const e = s.seed === goal ? 1 : expect.get(s.seed)!;
      const missing = Math.max(0, (want.get(s.seed) ?? 0) - (s.seed === goal ? 0 : have.get(s.seed) ?? 0) - growing * e);
      // A keen player plants a safety margin (seeds are random): MARGIN x the expected need, while cells are free.
      let need = Math.ceil((missing * MARGIN) / e - 1e-9);
      while (need > 0 && cells.length < CELLS) {
        const okA = isBasic(s.a) || (have.get(s.a) ?? 0) >= 1;
        const okB = isBasic(s.b) || (have.get(s.b) ?? 0) >= (s.a === s.b ? 2 : 1);
        if (!okA || !okB) break;
        for (const p of [s.a, s.b]) {
          if (isBasic(p)) basics++;
          else have.set(p, have.get(p)! - 1);
        }
        cells.push({ step: s, readyAt: t + spliceGrowMs(s.a as SeedId, s.b as SeedId) });
        splices++;
        need--;
      }
      // What could not be planted becomes demand on the two parents.
      for (const p of [s.a, s.b]) if (!isBasic(p)) want.set(p, (want.get(p) ?? 0) + need);
    }
    if (cells.length === 0) throw new Error('stuck');
    const ripe = Math.min(...cells.map((c) => c.readyAt));
    t = nextVisit(t + 1, sched, ripe);
  }
  throw new Error('no end');
}

function pct(xs: number[], p: number): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
}

const rngE = seededRng(99);
const allSteps = [...roadStepsFor('hearthstar_seed'), ...roadStepsFor('moonwell_seed')];
const expect = new Map(allSteps.map((s) => [s.seed, expectedSeeds(s, rngE)]));
console.log(`=== LR1 LEGENDARY ROAD: one player, ${CELLS} farm cells, ${RUNS} runs per line (real harvest + break rolls) ===`);
console.log('Seeds per splice harvest of each step (harvest chance + its blocks punched until gone):');
for (const [k, v] of [...expect].sort()) console.log(`  ${k.padEnd(20)} ${v.toFixed(2)}`);
console.log('goal             player   days (median / 90%)   splices  blocks broken  punches  basic seeds  hands-on h  gems: breaks / splice harvests');
for (const goal of ['hearthstar_seed', 'moonwell_seed']) {
  for (const sched of ['perfect', 'steady', 'casual'] as Schedule[]) {
    const rng = seededRng(1234);
    const rs = Array.from({ length: RUNS }, () => runOne(goal, sched, rng, expect));
    const med = (f: (r: Result) => number): number => pct(rs.map(f), 0.5);
    // Hands-on (estimate): 3 taps a splice (plant, splice, harvest) at 1.5 s, a block placed 1 s + its punches, and the basic seeds farmed:
    // a basic seed nets about 0.48 seeds a planting (seedRatio - 1) at about 7 s of plant + harvest + 3 blocks placed and punched.
    const handsOn = (r: Result): number => (r.splices * 3 * 1.5 + r.breaks * 1 + (r.hits * BLOCK_HIT_COOLDOWN_MS) / 1000 + (r.basics / 0.48) * 7) / 3600;
    console.log(
      `${goal.padEnd(16)} ${sched.padEnd(8)} ${(med((r) => r.hours) / 24).toFixed(1).padStart(5)} / ${(pct(rs.map((r) => r.hours), 0.9) / 24).toFixed(1).padEnd(14)} ${String(med((r) => r.splices)).padStart(7)}  ${String(med((r) => r.breaks)).padStart(9)}      ${String(med((r) => r.hits)).padStart(5)}  ${String(med((r) => r.basics)).padStart(8)}     ${med(handsOn).toFixed(1).padStart(5)}       ${med((r) => r.breakGems)} / ${med((r) => r.gems)}`,
    );
  }
}
console.log(`Punches = block hits at ${BLOCK_HIT_COOLDOWN_MS} ms (about ${(BLOCK_HIT_COOLDOWN_MS / 1000).toFixed(2)} s each, plus placing). Basic seeds multiply (they are farmed alongside).`);
