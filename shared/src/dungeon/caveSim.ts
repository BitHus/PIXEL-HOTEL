// MINE CAVES balance probe (docs/PLAN-MINE-CAVES.md 2, slice 1): a SEEDED GREEDY BOT plays the real step() at DUNGEON_TICK_MS (real
// walk speed, pickaxe cooldown, hold-dig rhythm) for a focused hour, in the OLD dig mine or in the cave floors, on the same seeds, and
// counts ore per hour, ore-gem drops per hour, rocks (filler nodes and blocks) per hour and run xp per hour. No fights: every depth
// starts with its enemies and cave-in tiles removed. Pure: the rng is seeded, no clock. Not a rule the game reads; tools and tests run it.
//
// The bot: from where it stands it prices every cell by dig cost (mineGen digDistances: open 1, a block 2 + hits, hard +100). The
// cheapest ore or rare block within `detourMax` is the next goal (both modes), else the EXIT (dig mine: the portal; caves: the
// ladder rock, which it digs). It digs the first solid cell on the cheapest route to the goal (holding: a new tap whenever
// digHoldReady), or walks when the route is open. Exit choice: deeper while there is a deeper depth, else leave and start the next
// visit (seed + visit). A cell it cannot break (hard without the steel pickaxe) is skipped.

import { DUNGEON_TICK_MS, GAS_TELL_MS } from '../config.ts';
import { withSteadyGems } from './steadyGems.ts';
import { seededRng } from '../rng.ts';
import { getMaterialType, isMaterialId } from '../materials.ts';
import type { GearId, MaterialId } from '../types.ts';
import { blockAt } from './grid.ts';
import { CAVE_GEOM } from './caveGen.ts';
import { getMineBlock, MINE_BLOCKS, type MineBlockId } from './mineBlocks.ts';
import { cheapestRoute, DIG_GEOM, digDistances } from './mineGen.ts';
import { digCellCenter, digHoldReady } from './mineStep.ts';
import { hollowLit, ringSolve } from './mineHollow.ts';
import { emptyRunBag, newCaveRun, newDigRun, type DigState, type DungeonInput, type DungeonRun } from './run.ts';
import { shaftOffers, type ShaftId } from './mineShafts.ts';
import { step } from './step.ts';
import { heartGuarded } from './veinHeart.ts';

export type MineSimMode = 'dig' | 'cave';

export interface MineSimOptions {
  mode: MineSimMode;
  seed: number;
  /** Simulated play time (ms of run time); default one hour. */
  ms?: number;
  gear?: GearId[];
  /** M-E: worn clothing ids (the mine gear acts on them); missing = none. */
  worn?: string[];
  /** The bot takes an ore or rare block whose dig cost from where it stands is at most this (default MINE_SIM_DETOUR). */
  detourMax?: number;
  /** RT3: every cave visit carries this seam (caveGen lays its vein on the seam depth). */
  seam?: DungeonRun['seam'];
  /** D4 M1: the bot taps on the beat (every swing a fresh tap sent as the pickaxe comes ready: a perfect rhythm, the upper bound);
   *  false (default) = it holds, as before. */
  rhythm?: boolean;
  /** MINE FLOOR TALLY: false = visits without the tally (the 'before' column); missing = the config switch. */
  tally?: boolean;
  /** RT5 PUZZLE POCKET: false = visits without pockets (the 'before' column); missing = the config switch. The bot always solves a
   *  pocket it meets (the upper bound of what pockets add). */
  pocket?: boolean;
  /** TWO SHAFTS: the bot takes this side at every ladder ('turns' = one after the other), or this very shaft whenever it is offered (else a
   *  plain floor). Missing = plain floors, the baseline. */
  shaft?: 'calm' | 'bold' | 'turns' | ShaftId;
  /** VEIN HEARTS: 'last' (default) = the bot digs a big vein neatly, its heart last (the upper bound); 'first' = it takes every heart first;
   *  'off' = visits without hearts (the 'before' column). */
  hearts?: 'last' | 'first' | 'off';
  /** ORE SIZES: false = visits with only normal ore (the 'before' column); missing = the config switch. */
  sizes?: boolean;
  /** EVERY RUN ANOTHER MINE: false = the rolled caves on every floor (the 'before' column); missing = the config switch. */
  varied?: boolean;
  /** THE CALM MINE: true = the maps of a calm visit (ore against the wall); the insects are left alone. */
  calmMaps?: boolean;
  /** ORE NATURES: false = every ore digs the same (the 'before' column); missing = the config switch. The bot stands out every cobalt hiss. */
  natures?: boolean;
}

export interface MineSimResult {
  mode: MineSimMode;
  seed: number;
  hours: number;
  /** Ore and rare items that entered the bag (coal, ores, crystal, gold nugget, diamond). */
  ore: number;
  /** Gem piles dropped by broken ore and rare blocks (their gemRank roll; source 'rock'), and the gems in them. */
  gemDrops: number;
  oreGems: number;
  /** Filler (stone, dirt, clay) blocks or nodes broken by the bot's swings (Blaster bursts not counted). */
  rocks: number;
  /** Ore and rare blocks or nodes broken. */
  oreNodes: number;
  /** Run xp (ore, rare blocks, exits). */
  xp: number;
  /** Depths finished (exits taken) and visits started. */
  depths: number;
  visits: number;
  /** Times the bot found nothing to do for MINE_SIM_STALL_MS and gave the visit up (0 = healthy). */
  stalls: number;
  /** MINE FLOOR TALLY: the baseValue of every item that entered the bag, the tally bonuses paid and their baseValue. */
  value: number;
  tallyBonuses: number;
  tallyValue: number;
  /** RB2 (simulate:jewels): every item that entered the bag, by id (loot events). */
  items: Record<string, number>;
  /** RT5: puzzle-pocket chests opened. */
  pockets: number;
}

/** The bot's default detour: an ore block at most this dig cost away is worth it (about 4 stone blocks of digging). */
export const MINE_SIM_DETOUR = 16;
const MINE_SIM_STALL_MS = 20_000;
/** RT5: lanterns and the chest are never ore goals or blocks to dig through (a lantern flips, it never breaks). */
const PUZZLE_KINDS: ReadonlySet<MineBlockId | ''> = new Set<MineBlockId>(['lantern_dark', 'lantern_lit', 'hollow_chest']);
const ORE_ITEMS: ReadonlySet<MaterialId> = new Set(MINE_BLOCKS.filter((b) => b.drop && !b.filler).map((b) => b.drop!.item));

function startVisit(mode: MineSimMode, seed: number, gear: readonly GearId[], seam: DungeonRun['seam'] | null = null, tally?: boolean, worn: readonly string[] = [], pocket?: boolean, hearts?: MineSimOptions['hearts'], sizes?: boolean, varied?: boolean, calmMaps?: boolean, natures?: boolean): DungeonRun {
  const o = { seed, xp: 0, gear, potions: 0, worn };
  return mode === 'cave' ? newCaveRun({ ...o, seam, hollow: false, ...(calmMaps ? { calm: true } : {}), ...(tally === false ? { tally: false } : {}), ...(pocket === false ? { pocket: false } : {}), ...(hearts === 'off' ? { hearts: false } : {}), ...(sizes === false ? { sizes: false } : {}), ...(varied === false ? { varied: false } : {}), ...(natures === false ? { natures: false } : {}) }) : newDigRun(o);
}

/** No fights in the probe: the depth's enemies and cave-in tiles go (D4: gas pockets too; they hold nothing). */
const calm = (r: DungeonRun): DungeonRun => ({ ...r, enemies: [], ...(r.dig ? { dig: { ...r.dig, hazards: [], mobs: 0, ...(r.dig.finds ? { finds: noGas(r.dig.finds) } : {}) } } : {}) });
const noGas = (finds: NonNullable<DigState['finds']>): NonNullable<DigState['finds']> =>
  Object.fromEntries(Object.entries(finds).filter(([, f]) => f.kind !== 'gas'));

/** The bot's next input, or null (keep doing what it does). `banned` = cells it gave up on. */
function decide(r: DungeonRun, detourMax: number, banned: Set<number>, rhythm = false, hearts: MineSimOptions['hearts'] = 'last'): DungeonInput | null {
  const d = r.dig!;
  const p = r.player;
  const cols = r.map.cols;
  // Holding on a block: tap again as soon as the swing would land (or be queued).
  if (p.targetDig != null && d.kinds[p.targetDig]) {
    if (!p.pendingDig && digHoldReady(r.timeMs, p.pickReadyAt)) return { t: 'click_dig', c: p.targetDig % cols, r: Math.floor(p.targetDig / cols), ...(rhythm ? { tap: true } : {}) };
    return null;
  }
  if (p.path.length > 0) return null;
  // RT5: a puzzle pocket on this floor is solved first (the fewest taps, then the chest).
  const h = d.hollow;
  if (h?.pocket && d.kinds[h.chest] === 'hollow_chest' && !banned.has(h.chest)) {
    const target = h.open ? h.chest : h.lanterns[ringSolve(hollowLit(d))?.[0] ?? -1];
    if (target !== undefined) return { t: 'click_dig', c: target % cols, r: Math.floor(target / cols) };
  }
  const g = d.cave ? CAVE_GEOM : DIG_GEOM;
  const here = blockAt(p);
  const from = here.r * cols + here.c;
  const canBreak = (k: MineBlockId | ''): boolean => k !== '' && !PUZZLE_KINDS.has(k) && !getMineBlock(k).unbreakable && (!getMineBlock(k).hard || p.minesMithril);
  // RT5: the bot never plans a dig through a lantern or the chest (they never break): as bedrock for its routes.
  const kinds = h?.pocket ? d.kinds.map((k) => (PUZZLE_KINDS.has(k) ? ('bedrock' as const) : k)) : d.kinds;
  const cost = digDistances(kinds, from, g);
  let goal = -1;
  let best = Infinity;
  const waits = new Set((d.hearts ?? []).flatMap((h) => (heartGuarded(d, h.cell) ? (hearts === 'first' ? h.vein.filter((c) => c !== h.cell) : [h.cell]) : [])));
  d.kinds.forEach((k, cell) => {
    // D4 M2: a buried crate is worth the detour (a geode is rare ore: every bot opens it, 30 Dec).
    const find = d.finds?.[cell]?.kind;
    if (k === '' || banned.has(cell) || !canBreak(k) || (getMineBlock(k).filler && find !== 'crate' && find !== 'cap') || waits.has(cell)) return;
    if (cost[cell]! <= detourMax && cost[cell]! < best) {
      best = cost[cell]!;
      goal = cell;
    }
  });
  const exit = r.map.exit.r * cols + r.map.exit.c;
  if (goal < 0) goal = exit;
  const route = cheapestRoute(kinds, from, goal, g);
  if (!route) {
    banned.add(goal);
    return null;
  }
  const solid = route.find((cell) => d.kinds[cell] !== '');
  if (solid !== undefined) {
    if (!canBreak(d.kinds[solid]!)) {
      banned.add(goal);
      return null;
    }
    return { t: 'click_dig', c: solid % cols, r: Math.floor(solid / cols), ...(rhythm ? { tap: true } : {}) };
  }
  const at = digCellCenter(goal, cols);
  return { t: 'click_point', x: at.x, y: at.y };
}

/** MINE FLOOR TALLY: the value of what entered the bag (loot events) and the tally bonuses among it. */
function countValue(out: MineSimResult, events: DungeonRun['events']): void {
  for (const e of events) {
    // SAVE 95: a lantern chest goes home closed: its contents count the same.
    for (const l of e.t === 'loot' ? [e] : e.t === 'chest_found' ? e.loot : []) {
      out.items[l.item] = (out.items[l.item] ?? 0) + l.qty;
      if (isMaterialId(l.item)) out.value += getMaterialType(l.item).baseValue * l.qty;
    }
    if (e.t === 'tally_bonus' && isMaterialId(e.item)) {
      out.tallyBonuses += 1;
      out.tallyValue += getMaterialType(e.item).baseValue * e.qty;
    }
  }
}

/** One bot for a focused stretch of play (default an hour) in one mode, from one seed. */
export function simulateMine(o: MineSimOptions): MineSimResult {
  const ms = o.ms ?? 3_600_000;
  const gear = o.gear ?? [];
  const detourMax = o.detourMax ?? MINE_SIM_DETOUR;
  const rng = seededRng(o.seed);
  const out: MineSimResult = { mode: o.mode, seed: o.seed, hours: ms / 3_600_000, ore: 0, gemDrops: 0, oreGems: 0, rocks: 0, oreNodes: 0, xp: 0, depths: 0, visits: 1, stalls: 0, value: 0, tallyBonuses: 0, tallyValue: 0, items: {}, pockets: 0 };
  let run = calm(startVisit(o.mode, o.seed, gear, o.seam, o.tally, o.worn, o.pocket, o.hearts, o.sizes, o.varied, o.calmMaps, o.natures));
  let floor = run.floor;
  let banned = new Set<number>();
  let lastProgress = 0;
  let gasUntil = -1;
  let t = 0;
  const nextVisit = (): void => {
    out.xp += run.xpGained;
    run = calm(startVisit(o.mode, o.seed + out.visits * 7919, gear, o.seam, o.tally, o.worn, o.pocket, o.hearts, o.sizes, o.varied, o.calmMaps, o.natures));
    out.visits += 1;
    floor = run.floor;
    banned = new Set();
    lastProgress = t;
  };
  while (t < ms) {
    if (run.status === 'exit_choice') {
      const deeper = run.floor < run.maxFloors;
      const offers = o.shaft && deeper ? shaftOffers(run) : null;
      const side = o.shaft === 'calm' ? 0 : o.shaft === 'bold' ? 1 : o.shaft === 'turns' ? out.depths % 2 : -1;
      const shaft = side < 0 ? offers?.find((x) => x.id === o.shaft)?.id : offers?.[side]?.id;
      run = step(run, [{ t: 'choose_exit', choice: deeper ? 'deeper' : 'leave', ...(shaft ? { shaft } : {}) }], 0, rng);
      countValue(out, run.events);
      out.depths += 1;
      lastProgress = t;
    }
    if (run.status === 'left' || run.status === 'dead') {
      nextVisit();
      continue;
    }
    if (run.floor !== floor) {
      run = calm(run);
      floor = run.floor;
      banned = new Set();
    }
    const input = t < gasUntil ? null : decide(run, detourMax, banned, o.rhythm === true, o.hearts);
    const before = { x: run.player.x, y: run.player.y };
    run = step(run, input ? [input] : [], DUNGEON_TICK_MS, rng);
    // M3: no falling roof either (a wall vein's rich side lays its cave-in tiles while it is dug).
    if (run.dig?.hazards.some((h) => h.loose)) run = { ...run, dig: { ...run.dig, hazards: run.dig.hazards.filter((h) => !h.loose) } };
    // ORE NATURES: cobalt's gas costs the bot the time to step back, never hp.
    if (run.events.some((e) => e.t === 'gas_hiss' && e.ore)) {
      run = { ...run, dig: { ...run.dig!, hazards: run.dig!.hazards.filter((h) => h.kind !== 'gas') } };
      gasUntil = t + GAS_TELL_MS;
    }
    t += DUNGEON_TICK_MS;
    if (run.player.x !== before.x || run.player.y !== before.y) lastProgress = t; // walking is progress too (long walks to the ladder)
    countValue(out, run.events);
    for (const e of run.events) {
      if (e.t === 'dig_broken') {
        lastProgress = t;
        if (getMineBlock(e.kind).filler) out.rocks += 1;
        else out.oreNodes += 1;
      } else if (e.t === 'dig') lastProgress = t;
      else if (e.t === 'gem_drop') {
        out.gemDrops += 1;
        out.oreGems += e.qty;
      } else if (e.t === 'loot' && ORE_ITEMS.has(e.item as MaterialId)) out.ore += e.qty;
      else if (e.t === 'dig_too_hard') banned.add(e.cell);
      else if (e.t === 'hollow_chest') out.pockets += 1;
    }
    // An endless bag: what came in is counted (loot events), so the bag never fills and never pushes ore out.
    if (run.bag.slots.length > 0) run = { ...run, bag: emptyRunBag() };
    if (t - lastProgress >= MINE_SIM_STALL_MS) {
      out.stalls += 1;
      nextVisit();
    }
  }
  out.xp += run.xpGained;
  return out;
}

/** The per-hour averages of both modes over the same seeds. */
export interface MineSimRow {
  mode: MineSimMode;
  orePerHour: number;
  gemDropsPerHour: number;
  oreGemsPerHour: number;
  rocksPerHour: number;
  xpPerHour: number;
  depthsPerHour: number;
  stalls: number;
}

export function mineSimBaseline(seeds: readonly number[], opts: Omit<MineSimOptions, 'mode' | 'seed'> = {}): MineSimRow[] {
  return (['dig', 'cave'] as const).map((mode) => {
    const runs = seeds.map((seed) => simulateMine({ ...opts, mode, seed }));
    const hours = runs.reduce((a, x) => a + x.hours, 0);
    const per = (f: (x: MineSimResult) => number): number => Math.round((runs.reduce((a, x) => a + f(x), 0) / hours) * 10) / 10;
    return {
      mode,
      orePerHour: per((x) => x.ore),
      gemDropsPerHour: per((x) => x.gemDrops),
      oreGemsPerHour: per((x) => x.oreGems),
      rocksPerHour: per((x) => x.rocks),
      xpPerHour: per((x) => x.xp),
      depthsPerHour: per((x) => x.depths),
      stalls: runs.reduce((a, x) => a + x.stalls, 0),
    };
  });
}

/** MINE CAVES slice 3 gate (balance.test, npm run simulate): the seeds and play time of the quick cave-vs-dig check (bare pickaxe, default detour). */
export const CAVE_GATE_SEEDS: readonly number[] = [101, 1078, 2055];
export const CAVE_GATE_MS = 20 * 60_000;

/** Layout gate for both the CLI and tests. Use mineSimBaseline directly for live drop rates. */
export function caveVsDig(seeds: readonly number[] = CAVE_GATE_SEEDS, ms: number = CAVE_GATE_MS): { dig: MineSimRow; cave: MineSimRow; ore: number; gemDrops: number; xp: number } {
  const [dig, cave] = withSteadyGems(() => mineSimBaseline(seeds, { ms })) as [MineSimRow, MineSimRow];
  return { dig, cave, ore: cave.orePerHour / dig.orePerHour, gemDrops: cave.gemDropsPerHour / dig.gemDropsPerHour, xp: cave.xpPerHour / dig.xpPerHour };
}

/** D4 M1 gate: the caves with a PERFECT-rhythm bot (every swing a timed tap) against the old dig mine held as before (the R1 baseline),
 *  same seeds; with caveVsDig (held caves) both ends of the rhythm stay inside +-CAVE_ORE_BAND. */
export function caveRhythmVsDig(seeds: readonly number[] = CAVE_GATE_SEEDS, ms: number = CAVE_GATE_MS): { ore: number; gemDrops: number; xp: number; cave: MineSimRow } {
  const [dig] = mineSimBaseline(seeds, { ms }) as [MineSimRow, MineSimRow];
  const runs = seeds.map((seed) => simulateMine({ mode: 'cave', seed, ms, rhythm: true }));
  const hours = runs.reduce((a, x) => a + x.hours, 0);
  const per = (f: (x: MineSimResult) => number): number => Math.round((runs.reduce((a, x) => a + f(x), 0) / hours) * 10) / 10;
  const cave: MineSimRow = {
    mode: 'cave',
    orePerHour: per((x) => x.ore),
    gemDropsPerHour: per((x) => x.gemDrops),
    oreGemsPerHour: per((x) => x.oreGems),
    rocksPerHour: per((x) => x.rocks),
    xpPerHour: per((x) => x.xp),
    depthsPerHour: per((x) => x.depths),
    stalls: runs.reduce((a, x) => a + x.stalls, 0),
  };
  return { cave, ore: cave.orePerHour / dig.orePerHour, gemDrops: cave.gemDropsPerHour / dig.gemDropsPerHour, xp: cave.xpPerHour / dig.xpPerHour };
}
