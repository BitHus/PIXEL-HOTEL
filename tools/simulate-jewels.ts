// RB2 JEWEL BLOCKS SIMULATION (docs/RESEARCH-RARE-BLOCKS-19DEC.md, ROADMAP RB2): how long the jewel blocks take for ONE player, from the
// REAL supply rules, so the recipe numbers in shared/data/recipes.json are set from measurements, not guesses.
//   npm run simulate:jewels [-- players] [mineSessions] [landSessions]
// SUPPLY (measured here, every number from the real rules):
//   MINE   = the cave-floor bot (shared/src/dungeon/caveSim.ts simulateMine, half the sessions bare pickaxe, half steel) for MINE_MIN a day:
//            crystal, gold nugget, diamond, coal per session (a perfect bot: an upper bound on pace, so real players take LONGER).
//   LAND   = a digger on a fresh gen 2 island (realm newRealmTerrain) who digs whole columns down to y 1 for LAND_MIN a day, hand only
//            (hitsToBreak x BLOCK_HIT_COOLDOWN_MS + WALK_MS a block): every wild stone / granite rolls the REAL terrainSeed with its REAL
//            terrainSpot, so rime (open sky) and gilt (y <= 2) come at the live chances (config REALM_AGENT_FINDS).
//   TREES  = lakeside felling for TREE_MIN a day (8 trees, TREE_REGROW_MS): the REAL fellRoll (resin, amber).
//   WORKS  = one found agent seed spliced onto its material (the REAL harvestPlant: SEED_YIELD blocks, the work seed only by chance),
//            then the work seed replanted until it is gone (harvestPlant again): blocks per agent seed. Ready the NEXT day (3 h grow).
//   Not scarce (counted as there): the common bases and dyes (they multiply), coal (hundreds an hour in the mine).
// PLAYER: each day gathers, then makes every jewel whose inputs are all in the bag, in the list order (agents go to the first jewel
// still waiting for that work). Reports the day of the first jewel and of all of them (p10 / median / p90), keen and casual.
import {
  BLOCK_HIT_COOLDOWN_MS,
  JEWEL_IDS,
  RECIPES,
  TREE_REGROW_MS,
  decodeRealm,
  fellRoll,
  harvestPlant,
  hitsToBreak,
  newRealmTerrain,
  seededRng,
  sevenfoldTotal,
  type Plant,
  type Rng,
  type SeedId,
} from '../shared/src/index.ts';
import { simulateMine } from '../shared/src/dungeon/caveSim.ts';
import { breakable, kindOf, setCell, topSolid } from '../shared/src/realm/grid.ts';
import { terrainSeed, terrainSpot } from '../shared/src/realm/punch.ts';
import { REALM_CINDER_REACH } from '../shared/src/config/blocks.ts';

const PLAYERS = Number(process.argv[2] ?? 400);
const MINE_POOL = Number(process.argv[3] ?? 24);
const LAND_POOL = Number(process.argv[4] ?? 24);
const DAYS_MAX = 120;
const WALK_MS = 400;

interface Profile {
  name: string;
  mineMin: number;
  landMin: number;
  treeMin: number;
  /** RB7: the day the player holds a Hearthstar or Moonwell block (the legendary road runs beside the jewels: NOTES LR1b keen Moonwell
   *  1.2 days, Hearthstar 2.0 at 4 visits a day; 2.5 / 3.0 at 2 visits). */
  legendaryDay: number;
}
const PROFILES: Profile[] = [
  { name: 'keen (30 min mine, 20 min digging, 10 min trees a day)', mineMin: 30, landMin: 20, treeMin: 10, legendaryDay: 2 },
  { name: 'casual (15 min mine, 10 min digging, 5 min trees a day)', mineMin: 15, landMin: 10, treeMin: 5, legendaryDay: 3 },
];

type Bag = Record<string, number>;
const add = (b: Bag, id: string, n: number): void => {
  b[id] = (b[id] ?? 0) + n;
};

/** Mine sessions of `min` minutes, real bot. */
function minePool(min: number): Bag[] {
  const out: Bag[] = [];
  for (let i = 0; i < MINE_POOL; i++) {
    const r = simulateMine({ mode: 'cave', seed: 101 + i * 977, gear: i % 2 === 0 ? [] : ['steel_pickaxe'], ms: min * 60_000 });
    out.push({ ...r.items });
  }
  return out;
}

/** Land digging sessions of `min` minutes on fresh gen 2 islands: whole columns down to y 1, the real terrain roll per wild rock. */
function landPool(min: number): Bag[] {
  const out: Bag[] = [];
  for (let i = 0; i < LAND_POOL; i++) {
    const seed = 7 + i * 1231;
    const g = decodeRealm(newRealmTerrain(seed, undefined, 2));
    const rng = seededRng(seed ^ 0x5eed);
    const got: Bag = {};
    let ms = 0;
    const end = min * 60_000;
    while (ms < end) {
      const x = g.x0 + Math.floor(rng() * g.size);
      const z = g.z0 + Math.floor(rng() * g.size);
      for (let y = topSolid(g, x, z); y >= 1 && ms < end; y--) {
        if (!breakable(g, x, y, z)) break;
        const k = kindOf(g, x, y, z);
        ms += (hitsToBreak(k, {}) ?? 1) * BLOCK_HIT_COOLDOWN_MS + WALK_MS;
        if (k === 't:stone' || k === 't:granite') {
          add(got, 'rocks', 1);
          terrainSeed(k, got as never, rng, terrainSpot(g, { x, y, z }));
        }
        setCell(g, x, y, z, 0);
      }
    }
    out.push(got);
  }
  return out;
}

/**
 * CINDER 19 Dec: a keen player who KNOWS where live cinder lies digs only the rock under the vent (REALM_CINDER_REACH columns round it),
 * whole columns, for `min` minutes. The pocket never refills, so `ever` = every wild rock in reach (the island's whole cinder supply).
 */
function ventDig(min: number): { day: number; ever: number; rocks: number }[] {
  const out: { day: number; ever: number; rocks: number }[] = [];
  for (let i = 0; i < LAND_POOL; i++) {
    const seed = 7 + i * 1231;
    const g = decodeRealm(newRealmTerrain(seed, undefined, 2));
    const rng = seededRng(seed ^ 0xc1d);
    let vent: [number, number] | null = null;
    for (let z = g.z0; z < g.z0 + g.size && !vent; z++) for (let x = g.x0; x < g.x0 + g.size && !vent; x++) for (let y = 0; y < g.h; y++) if (kindOf(g, x, y, z) === 'lava') vent = [x, z];
    if (!vent) continue;
    const got: Bag = {};
    let ms = 0;
    let day = 0;
    const r = REALM_CINDER_REACH;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        const x = vent[0] + dx;
        const z = vent[1] + dz;
        for (let y = topSolid(g, x, z); y >= 1; y--) {
          if (!breakable(g, x, y, z)) continue;
          const k = kindOf(g, x, y, z);
          ms += (hitsToBreak(k, {}) ?? 1) * BLOCK_HIT_COOLDOWN_MS + WALK_MS;
          if (k === 't:stone' || k === 't:granite') {
            add(got, 'rocks', 1);
            terrainSeed(k, got as never, rng, terrainSpot(g, { x, y, z }));
          }
          setCell(g, x, y, z, 0);
          if (ms <= min * 60_000) day = got.cinder_seed ?? 0;
        }
      }
    out.push({ day, ever: got.cinder_seed ?? 0, rocks: got.rocks ?? 0 });
  }
  return out;
}

/** Felling for `min` minutes: 8 trees, each back after TREE_REGROW_MS (the swing time is small next to the regrow). */
function treeDay(min: number, rng: Rng): Bag {
  const fells = 8 * (1 + Math.floor((min * 60_000) / TREE_REGROW_MS));
  const b: Bag = {};
  for (let i = 0; i < fells; i++) for (const [id, n] of Object.entries(fellRoll(rng).loot)) add(b, id, n ?? 0);
  return b;
}

const AGENT: Record<string, string> = { rimed: 'rime_seed', gilded: 'gilt_seed', ember: 'cinder_seed' };
/** The agent and material seed of a rare work block id ('gilded_marble' -> gilt_seed + marble_seed), or null. */
function workOf(id: string): { agent: string; material: string } | null {
  const [w, ...rest] = id.split('_');
  const agent = AGENT[w!];
  return agent ? { agent, material: `${rest.join('_')}_seed` } : null;
}

/** Blocks one agent seed gives: the splice harvest, then the work seed replanted while it comes back (real harvestPlant). */
function blocksPerAgent(block: string, rng: Rng): number {
  const w = workOf(block)!;
  const plant = (seed: string, withSeed?: string): Plant => ({ seed: seed as SeedId, ...(withSeed ? { with: withSeed as SeedId } : {}), plantedAt: 0, readyAt: 0 }) as Plant;
  let r = harvestPlant(plant(w.material, w.agent), rng);
  let blocks = r.item === block ? r.qty : 0;
  let seeds = r.resultQty ?? 0;
  const workSeed = r.result;
  while (seeds > 0 && workSeed) {
    seeds -= 1;
    r = harvestPlant(plant(workSeed), rng);
    if (r.item === block) blocks += r.qty;
    seeds += r.seedQty;
  }
  return blocks;
}

const pct = (xs: number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
};
const show = (xs: number[]): string => {
  const f = (d: number): string => (d > DAYS_MAX ? `>${DAYS_MAX}` : String(d));
  return `p10 ${f(pct(xs, 0.1))} / median ${f(pct(xs, 0.5))} / p90 ${f(pct(xs, 0.9))} days`;
};

const jewels = JEWEL_IDS.map((id) => {
  const r = RECIPES.find((x) => x.makes === id);
  if (!r) throw new Error(`no recipe for ${id}`);
  return { id, inputs: r.inputs as Record<string, number> };
});
// RB7 SEVENFOLD: the hearthstar recipe (the moonwell one is the same but for that block); set after all six, it takes one of each.
// Its two settings (sunward / moonward: three jewels + a mine part each) are opened up: sevenfoldTotal = all it takes in the end.
const seven = { id: 'sevenfold', inputs: sevenfoldTotal() };
console.log('JEWEL RECIPES');
for (const j of [...jewels, seven]) console.log(`  ${j.id.padEnd(12)} ${Object.entries(j.inputs).map(([k, v]) => `${v} ${k}`).join(' + ')}`);

// Per-agent yield (measured once, many rolls).
const yRng = seededRng(4242);
const works = [...new Set(jewels.flatMap((j) => Object.keys(j.inputs).filter((k) => workOf(k))))];
const perAgent: Record<string, number> = {};
for (const w of works) {
  let s = 0;
  for (let i = 0; i < 4000; i++) s += blocksPerAgent(w, yRng);
  perAgent[w] = s / 4000;
}
console.log('\nWORK BLOCKS PER FOUND AGENT SEED (real harvestPlant, replanted until gone)');
for (const w of works) console.log(`  ${w.padEnd(20)} ${perAgent[w]!.toFixed(2)}`);

for (const prof of PROFILES) {
  const mines = minePool(prof.mineMin);
  const lands = landPool(prof.landMin);
  const mean = (pool: Bag[], id: string): number => pool.reduce((a, b) => a + (b[id] ?? 0), 0) / pool.length;
  const tRng = seededRng(99);
  const trees = Array.from({ length: 200 }, () => treeDay(prof.treeMin, tRng));
  console.log(`\n${prof.name.toUpperCase()}`);
  console.log(`  mine a day: crystal ${mean(mines, 'crystal').toFixed(2)}, gold nugget ${mean(mines, 'gold_nugget').toFixed(2)}, diamond ${mean(mines, 'diamond').toFixed(3)}, coal ${mean(mines, 'coal').toFixed(0)}`);
  console.log(`  digging a day: rocks ${mean(lands, 'rocks').toFixed(0)}, rime ${mean(lands, 'rime_seed').toFixed(2)}, gilt ${mean(lands, 'gilt_seed').toFixed(2)}, cinder ${mean(lands, 'cinder_seed').toFixed(2)}`);
  const vents = ventDig(prof.landMin);
  const avg = (k: 'day' | 'ever' | 'rocks'): string => (vents.reduce((a, v) => a + v[k], 0) / vents.length).toFixed(2);
  console.log(`  digging the vent pocket instead: cinder ${avg('day')} that day; the pocket holds ${avg('rocks')} rocks = ${avg('ever')} cinder ever (never refills)`);
  console.log(`  trees a day: resin ${mean(trees, 'resin').toFixed(2)}, amber ${mean(trees, 'amber').toFixed(2)}`);

  const firsts: number[] = [];
  const alls: number[] = [];
  const sevens: number[] = [];
  const perJewel: Record<string, number[]> = Object.fromEntries(JEWEL_IDS.map((id) => [id, [] as number[]]));
  for (let p = 0; p < PLAYERS; p++) {
    const rng = seededRng(1000 + p);
    const bag: Bag = {};
    const agents: Bag = {};
    const growing: { block: string; ready: number; n: number }[] = [];
    const made = new Set<string>();
    let first = DAYS_MAX + 1;
    let all = DAYS_MAX + 1;
    let sevenDay = DAYS_MAX + 1;
    for (let day = 1; day <= DAYS_MAX && sevenDay > DAYS_MAX; day++) {
      for (const [id, n] of Object.entries(mines[Math.floor(rng() * mines.length)]!)) add(bag, id, n);
      for (const [id, n] of Object.entries(lands[Math.floor(rng() * lands.length)]!)) add(agents, id, n);
      for (const [id, n] of Object.entries(treeDay(prof.treeMin, rng))) add(bag, id, n);
      // ripe works from yesterday's splices
      for (const g of growing.filter((x) => x.ready <= day)) add(bag, g.block, g.n);
      for (let i = growing.length - 1; i >= 0; i--) if (growing[i]!.ready <= day) growing.splice(i, 1);
      // splice today's agents onto the work the first waiting jewel still lacks (counting what already grows)
      for (const agent of Object.keys(AGENT).map((k) => AGENT[k]!)) {
        while ((agents[agent] ?? 0) > 0) {
          let target: string | null = null;
          for (const j of jewels) {
            if (made.has(j.id)) continue;
            for (const [k, need] of Object.entries(j.inputs)) {
              if (workOf(k)?.agent !== agent) continue;
              const have = (bag[k] ?? 0) + growing.filter((g) => g.block === k).reduce((a, g) => a + g.n, 0);
              if (have < need) target = k;
            }
            if (target) break;
          }
          if (!target) break;
          agents[agent]! -= 1;
          growing.push({ block: target, ready: day + 1, n: blocksPerAgent(target, rng) });
        }
      }
      // make what can be made (the free bases and dyes are always there)
      for (const j of jewels) {
        if (made.has(j.id)) continue;
        const scarce = Object.entries(j.inputs).filter(([k]) => k !== 'green_porcelain');
        if (scarce.every(([k, n]) => (bag[k] ?? 0) >= n)) {
          for (const [k, n] of scarce) bag[k]! -= n;
          made.add(j.id);
          perJewel[j.id]!.push(day);
          first = Math.min(first, day);
          if (made.size === jewels.length) all = day;
        }
      }
      // RB7: once all six are set (one each, held, not placed), the Sevenfold takes them + the legendary block + its own mine part
      if (made.size === jewels.length && day >= prof.legendaryDay) {
        const own = Object.entries(seven.inputs).filter(([k]) => !made.has(k) && k !== 'hearthstar');
        if (own.every(([k, n]) => (bag[k] ?? 0) >= n)) {
          for (const [k, n] of own) bag[k]! -= n;
          sevenDay = day;
        }
      }
    }
    firsts.push(first);
    alls.push(all);
    sevens.push(sevenDay);
  }
  console.log(`  FIRST JEWEL: ${show(firsts)}  (target 3-5 keen days)`);
  console.log(`  ALL ${jewels.length}: ${show(alls)}  (target 14-21 keen days)`);
  console.log(`  SEVENFOLD: ${show(sevens)}  (target 28-42 keen days; the legendary block from day ${prof.legendaryDay})`);
  for (const id of JEWEL_IDS) {
    const xs = perJewel[id]!;
    const missing = PLAYERS - xs.length;
    console.log(`    ${id.padEnd(12)} made by ${xs.length}/${PLAYERS}${xs.length ? `, median day ${pct(xs, 0.5)}` : ''}${missing ? ` (${missing} not within ${DAYS_MAX} days)` : ''}`);
  }
}
