import { describe, expect, it } from 'vitest';
import {
  CAVE_ORE_BAND,
  CRATE_HITS,
  DIG_COLS,
  GEODE_TAPS,
  PICKAXE_COOLDOWN_MS,
  PICK_RHYTHM_LATE_MS,
  PICK_UPGRADE_FINDS_MAX,
  PICK_UPGRADE_FINDS_MIN,
  PICK_UPGRADE_HITS_LESS_CAP,
  PICK_UPGRADE_LATE_CAP_MS,
  PICK_UPGRADE_ORE_GAIN_MAX,
  PICK_UPGRADE_TAPS_LESS_CAP,
  VAULT_WALL_HITS,
} from './config.ts';
import { CAVE_GATE_MS, CAVE_GATE_SEEDS, simulateMine } from './dungeon/caveSim.ts';
import { withSteadyGems } from './dungeon/steadyGems.ts';
import { blockCenter } from './dungeon/grid.ts';
import { MINE_BLOCKS, type MineBlockId } from './dungeon/mineBlocks.ts';
import { findHits, geodeTapsNeeded } from './dungeon/rockFinds.ts';
import { newCaveRun, newDigRun, type DungeonRun, type RockFind } from './dungeon/run.ts';
import { step } from './dungeon/step.ts';
import type { GameState } from './gameState.ts';
import { GEAR_PIECES } from './gear.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { PICK_UPGRADES, applyPickUpgrade, pickBoost, pickFitOf, pickFits, pickUpgradeCost, pickUpgradeProblem, pickUpgradesFor } from './pickUpgrades.ts';
import { seededRng } from './rng.ts';
import { ledgerMaterials } from './testState.ts';
import type { GearId, MaterialId } from './types.ts';

function withGear(gear: GearId[], materials: Partial<Record<MaterialId, number>> = {}): GameState {
  const s = Object.keys(materials).length ? applyChange(createNewPlayer(), { reason: 'debug', materials }, 0)! : createNewPlayer();
  return { ...s, player: { ...s.player, gear } };
}
const picks = GEAR_PIECES.filter((g) => g.slot === 'pickaxe').map((g) => g.id);
/** What the mine itself gives: the drops of its blocks (crystal ...), fossil bone and the deep band blocks. */
const MINE_FINDS = new Set<string>([...MINE_BLOCKS.flatMap((b) => (b.drop ? [b.drop.item] : [])), 'bone', 'marble', 'quartz', 'obsidian']);
const ALL = PICK_UPGRADES.map((u) => u.id);

describe('pick fittings: the data gate', () => {
  it('every fitting fits a forged pickaxe, uses bars + 3-10 MINE finds, and has ONE effect', () => {
    expect(PICK_UPGRADES.length).toBeGreaterThan(0);
    expect(new Set(ALL).size).toBe(ALL.length);
    for (const u of PICK_UPGRADES) {
      expect(picks).toContain(u.pick);
      expect(Object.values(u.bars).reduce((a, n) => a + (n ?? 0), 0)).toBeGreaterThan(0);
      const finds = Object.entries(u.finds);
      const total = finds.reduce((a, [, n]) => a + (n ?? 0), 0);
      expect(total).toBeGreaterThanOrEqual(PICK_UPGRADE_FINDS_MIN);
      expect(total).toBeLessThanOrEqual(PICK_UPGRADE_FINDS_MAX);
      for (const [id] of finds) expect(MINE_FINDS.has(id), id).toBe(true);
      expect(Object.keys(u.effect)).toHaveLength(1);
    }
  });

  it('all fittings together stay inside the caps', () => {
    const b = pickBoost(['steel_pickaxe', ...ALL]);
    expect(b.findHitsLess).toBeLessThanOrEqual(PICK_UPGRADE_HITS_LESS_CAP);
    expect(b.geodeTapsLess).toBeLessThanOrEqual(PICK_UPGRADE_TAPS_LESS_CAP);
    expect(b.rhythmLateMs).toBeLessThanOrEqual(PICK_UPGRADE_LATE_CAP_MS);
  });
});

describe('pick fittings: the ladder', () => {
  it('a fitting fits its pickaxe and every better one, never the basic pickaxe', () => {
    expect(pickFits([], 'copper_pickaxe')).toBe(false);
    expect(pickFits(['copper_pickaxe'], 'copper_pickaxe')).toBe(true);
    expect(pickFits(['copper_pickaxe'], 'iron_pickaxe')).toBe(false);
    expect(pickFits(['steel_pickaxe'], 'copper_pickaxe')).toBe(true);
    expect(pickUpgradesFor([]).length).toBe(0);
    expect(pickUpgradesFor(['steel_pickaxe']).length).toBe(PICK_UPGRADES.length);
  });

  it('a fitting keeps working after a better pickaxe is forged (the ladder never loses one)', () => {
    const wedge = PICK_UPGRADES.find((u) => u.effect.findHitsLess)!;
    expect(pickBoost([wedge.pick, wedge.id]).findHitsLess).toBeGreaterThan(0);
    expect(pickBoost(['steel_pickaxe', wedge.id]).findHitsLess).toBeGreaterThan(0);
    expect(pickBoost([wedge.id]).findHitsLess).toBe(0); // no pickaxe: inert
    expect(pickBoost(['steel_pickaxe', wedge.id], false).findHitsLess).toBe(0); // kill switch
    expect(pickFitOf(['steel_pickaxe'])).toBeUndefined();
  });

  it('fitting uses the bars and finds through the ledger (reason forge) and adds the id to gear once', () => {
    for (const u of PICK_UPGRADES) {
      const cost = pickUpgradeCost(u);
      const s = withGear(['steel_pickaxe'], cost);
      expect(pickUpgradeProblem(s, u.id)).toBeNull();
      const next = applyPickUpgrade(s, u.id, 5)!;
      expect(next.player.gear).toContain(u.id);
      for (const [id, n] of Object.entries(cost)) expect(next.player.materials[id as MaterialId] ?? 0).toBe((s.player.materials[id as MaterialId] ?? 0) - (n ?? 0));
      const last = next.ledger[next.ledger.length - 1]!;
      expect(last.reason).toBe('forge');
      expect(ledgerMaterials(next)).toEqual(next.player.materials);
      expect(pickUpgradeProblem(next, u.id)).toBe('owned');
      expect(applyPickUpgrade(next, u.id, 6)).toBeNull();
    }
  });

  it('refuses without the pickaxe tier or the finds', () => {
    const chisel = PICK_UPGRADES.find((u) => u.pick === 'iron_pickaxe')!;
    expect(pickUpgradeProblem(withGear(['copper_pickaxe'], pickUpgradeCost(chisel)), chisel.id)).toBe('no_pick');
    expect(pickUpgradeProblem(withGear(['iron_pickaxe']), chisel.id)).toBe('missing');
    expect(pickUpgradeProblem(withGear(['iron_pickaxe']), 'nope')).toBe('unknown');
  });

  it('only a mine visit carries the fit snapshot', () => {
    const gear: GearId[] = ['steel_pickaxe', ...ALL];
    expect(newCaveRun({ seed: 3, xp: 0, gear, potions: 0, seam: null }).player.pickFit).toEqual(pickBoost(gear));
    expect(newDigRun({ seed: 3, xp: 0, gear: ['steel_pickaxe'], potions: 0 }).player.pickFit).toBeUndefined();
  });
});

// The effects on the real step(), on a clean dig floor (the minePlay.test helper pattern).
const idx = (c: number, r: number): number => r * DIG_COLS + c;
function run(extra: Partial<DungeonRun['player']> = {}): DungeonRun {
  const r0 = newDigRun({ seed: 7, xp: 0, gear: [], potions: 0 });
  const at = blockCenter(10, 10);
  const dig = { ...r0.dig!, hazards: [], rare: [], kinds: r0.dig!.kinds.map((k) => (k === '' ? 'stone' : k)) as (MineBlockId | '')[] };
  for (const c of [7, 8, 9, 10, 11, 12]) dig.kinds[idx(c, 10)] = '';
  const blocks = dig.kinds.map((k) => (k === '' ? 'floor' : 'wall')) as ('floor' | 'wall')[];
  return { ...r0, enemies: [], dig, map: { ...r0.map, blocks, exit: { c: 40, r: 60 }, spawn: at }, player: { ...r0.player, x: at.x, y: at.y, ...extra } };
}
function withKind(r: DungeonRun, kind: MineBlockId, find: RockFind): DungeonRun {
  const kinds = r.dig!.kinds.slice();
  kinds[idx(11, 10)] = kind;
  const blocks = r.map.blocks.slice();
  blocks[idx(11, 10)] = 'wall';
  return { ...r, dig: { ...r.dig!, kinds, finds: { [idx(11, 10)]: find } }, map: { ...r.map, blocks } };
}
const dig = (tap?: boolean) => ({ t: 'click_dig' as const, c: 11, r: 10, ...(tap ? { tap: true } : {}) });
const fit = (o: Partial<{ findHitsLess: number; geodeTapsLess: number; rhythmLateMs: number }>) => ({ pickFit: { findHitsLess: 0, geodeTapsLess: 0, rhythmLateMs: 0, ...o } });

describe('pick fittings on the real step()', () => {
  it('the rock helpers: fewer hits on crates and cracked walls, never below the rock itself; geode taps never below 1', () => {
    const crate = { finds: { 3: { kind: 'crate' as const, holds: ['copper' as const] } } };
    expect(findHits(crate, 3, 1, 2)).toBe(CRATE_HITS - 2);
    expect(findHits(crate, 3, 3, 2)).toBe(3);
    expect(findHits({ finds: { 3: { kind: 'vault', cells: [] } } }, 3, 1, 2)).toBe(VAULT_WALL_HITS - 2);
    expect(findHits({ finds: {} }, 3, 2, 2)).toBe(2); // a plain rock is never touched
    expect(geodeTapsNeeded(1)).toBe(GEODE_TAPS - 1);
    expect(geodeTapsNeeded(99)).toBe(1);
  });

  it('a Pry wedge breaks a crate in fewer held swings (still that one block)', () => {
    const swingsToBreak = (extra: Partial<DungeonRun['player']>): number => {
      const s = seededRng(2);
      let r = withKind(run(extra), 'dirt', { kind: 'crate', holds: ['copper'] });
      for (let n = 1; n <= 10; n++) {
        r = step(r, [dig()], 0, s);
        if (r.events.some((e) => e.t === 'dig_broken')) return n;
        r = step(r, [], PICKAXE_COOLDOWN_MS, s);
      }
      return 99;
    };
    expect(swingsToBreak(fit({ findHitsLess: 2 }))).toBe(swingsToBreak({}) - 2);
  });

  it('a Geode chisel opens a geode with one timed tap less', () => {
    const s = seededRng(3);
    let r = withKind(run({ pickReadyAt: PICKAXE_COOLDOWN_MS, ...fit({ geodeTapsLess: 1 }) }), 'crystal', { kind: 'geode', taps: 0 });
    let opened = 0;
    for (let n = 1; n <= GEODE_TAPS; n++) {
      r = step(r, [], PICKAXE_COOLDOWN_MS, s);
      r = step(r, [dig(true)], 0, s);
      if (r.events.some((e) => e.t === 'dig_broken')) {
        opened = n;
        break;
      }
    }
    expect(opened).toBe(GEODE_TAPS - 1);
  });

  it('a Beat grip keeps a late tap timed that would be plain without it', () => {
    const late = PICK_RHYTHM_LATE_MS + 50;
    const timedAt = (extra: Partial<DungeonRun['player']>): boolean => {
      const s = seededRng(1);
      let r = withKind(run(extra), 'dirt', { kind: 'crate', holds: ['copper'] });
      r = step(r, [dig(true)], 0, s);
      r = step(r, [], PICKAXE_COOLDOWN_MS + late, s);
      r = step(r, [dig(true)], 0, s);
      return r.events.some((e) => (e.t === 'dig' || e.t === 'dig_broken') && 'timed' in e && e.timed === true);
    };
    expect(timedAt({})).toBe(false);
    expect(timedAt(fit({ rhythmLateMs: 80 }))).toBe(true);
  });
});

describe('pick fittings: the balance gate', () => {
  it(`a perfect-rhythm bot with every fitting digs at most +${PICK_UPGRADE_ORE_GAIN_MAX * 100}% ore of the same pickaxe bare, no gems added`, () => {
    const total = (gear: GearId[]) => {
      const runs = CAVE_GATE_SEEDS.map((seed) => withSteadyGems(() => simulateMine({ mode: 'cave', seed, ms: CAVE_GATE_MS, rhythm: true, gear })));
      return { ore: runs.reduce((a, x) => a + x.ore, 0), gems: runs.reduce((a, x) => a + x.oreGems, 0), stalls: runs.reduce((a, x) => a + x.stalls, 0) };
    };
    const bare = total(['steel_pickaxe']);
    const fitted = total(['steel_pickaxe', ...ALL]);
    expect(fitted.stalls).toBe(0);
    expect(fitted.ore / bare.ore, `ore ${fitted.ore} vs ${bare.ore}`).toBeLessThanOrEqual(1 + PICK_UPGRADE_ORE_GAIN_MAX);
    expect(fitted.gems / Math.max(1, bare.gems)).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
  }, 180_000);
});
