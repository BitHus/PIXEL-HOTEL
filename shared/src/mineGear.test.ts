import { describe, expect, it } from 'vitest';
import { getClothing } from './clothing.ts';
import {
  DIG_CAVEIN_DAMAGE,
  DIG_CAVEIN_TELL_MS,
  DIG_GLINT_BLOCKS,
  DUNGEON_BLOCK,
  GAS_DAMAGE,
  MINE_GEAR_FINDS_MAX,
  MINE_GEAR_FINDS_MIN,
  MINE_GEAR_GLINT_CAP,
  MINE_GEAR_HAZARD_LESS_CAP,
  MINE_GEAR_ORE_GAIN_MAX,
  MINE_GEAR_TELL_CAP_MS,
  MINE_UNLOCK_LEVEL,
} from './config.ts';
import { startMine } from './dungeon/bank.ts';
import { CAVE_GATE_MS, CAVE_GATE_SEEDS, simulateMine } from './dungeon/caveSim.ts';
import { withSteadyGems } from './dungeon/steadyGems.ts';
import { blockAt } from './dungeon/grid.ts';
import { MINE_BLOCKS } from './dungeon/mineBlocks.ts';
import { digHazardTick, glintingCells, helmGlintCells, runGlintBlocks } from './dungeon/mineStep.ts';
import { newCaveRun, newRun, type DungeonRun } from './dungeon/run.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType } from './materials.ts';
import { MINE_GEAR, applyMineGear, isMineGearId, mineGearCost, mineGearProblem, mineWearOf, wornHazardDamage, type MineWear } from './mineGear.ts';
import { createNewPlayer } from './newPlayer.ts';
import { packPool } from './packs.ts';
import { PICK_UPGRADES } from './pickUpgrades.ts';
import { ledgerMaterials } from './testState.ts';
import type { MaterialId } from './types.ts';
import { giveBasicTools } from './toolNeed.ts';

const ALL = MINE_GEAR.map((g) => g.id);
/** What the mine itself gives: the drops of its blocks (crystal ...), fossil bone and the deep band blocks. */
const MINE_FINDS = new Set<string>([...MINE_BLOCKS.flatMap((b) => (b.drop ? [b.drop.item] : [])), 'bone', 'marble', 'quartz', 'obsidian']);
const BARS = new Set(['copper_bar', 'iron_bar', 'mithril_bar']);

function withMaterials(materials: Partial<Record<MaterialId, number>>): GameState {
  return applyChange(giveBasicTools(createNewPlayer(), 'pickaxe'), { reason: 'debug', materials }, 0)!;
}
const enough = (): GameState => withMaterials({ copper_bar: 9, iron_bar: 9, crystal: 9, quartz: 9, bone: 20, marble: 9, obsidian: 9 });

describe('mine gear: the data gate', () => {
  it('three pieces, each a forge-only clothing row: never in a pack, never at the tailor, a hat, an outer and shoes', () => {
    expect(ALL).toEqual(['glowcap_helm', 'padded_mine_coat', 'surefoot_boots']);
    const pool = new Set(packPool('clothing').map((x) => x.id));
    expect(pool.size).toBeGreaterThan(10);
    for (const g of MINE_GEAR) {
      const c = getClothing(g.id);
      expect(c, g.id).toBeDefined();
      expect(c!.source).toBe('forge');
      expect(c!.pack).toBe(false);
      expect(c!.tailor).toBeUndefined();
      expect(c!.free).toBe(false);
      expect(pool.has(g.id)).toBe(false);
    }
    expect(MINE_GEAR.map((g) => getClothing(g.id)!.slot)).toEqual(['hat', 'outer', 'shoes']);
  });

  it(`uses a bar and ${MINE_GEAR_FINDS_MIN} to ${MINE_GEAR_FINDS_MAX} mine finds, all of them things the fittings already ask for`, () => {
    const fittingFinds = new Set(PICK_UPGRADES.flatMap((u) => Object.keys(u.finds)));
    for (const g of MINE_GEAR) {
      const finds = Object.values(g.finds).reduce((a, n) => a + (n ?? 0), 0);
      expect(finds).toBeGreaterThanOrEqual(MINE_GEAR_FINDS_MIN);
      expect(finds).toBeLessThanOrEqual(MINE_GEAR_FINDS_MAX);
      for (const id of Object.keys(g.finds)) {
        expect(MINE_FINDS.has(id), id).toBe(true);
        expect(fittingFinds.has(id), id).toBe(true);
      }
      expect(Object.keys(g.bars).length).toBeGreaterThan(0);
      for (const id of Object.keys(g.bars)) expect(BARS.has(id), id).toBe(true);
    }
  });

  it('a piece is never worth more than what it uses up', () => {
    for (const g of MINE_GEAR) {
      const inputs = Object.entries(mineGearCost(g)).reduce((a, [id, n]) => a + getMaterialType(id as MaterialId).baseValue * (n ?? 0), 0);
      expect(getClothing(g.id)!.baseValue, g.id).toBeLessThanOrEqual(inputs);
    }
  });

  it('one effect each, no two pieces with the same kind, all together inside the caps', () => {
    const kinds = MINE_GEAR.map((g) => Object.keys(g.effect));
    for (const k of kinds) expect(k.length).toBe(1);
    expect(new Set(kinds.flat()).size).toBe(MINE_GEAR.length);
    const all = mineWearOf(ALL)!;
    expect(all.glintPlus).toBeLessThanOrEqual(MINE_GEAR_GLINT_CAP);
    expect(all.hazardLess).toBeLessThanOrEqual(MINE_GEAR_HAZARD_LESS_CAP);
    expect(all.tellMs).toBeLessThanOrEqual(MINE_GEAR_TELL_CAP_MS);
  });
});

describe('mine gear: making a piece at the Forge', () => {
  it('the bar and finds go through the ledger (forge) and ONE wardrobe copy comes in; a second craft is a spare', () => {
    const s0 = enough();
    const s1 = applyMineGear(s0, 'padded_mine_coat', 10)!;
    expect(s1).not.toBeNull();
    expect(s1.player.wardrobe.padded_mine_coat).toBe(1);
    expect(s1.player.materials.iron_bar).toBe(8);
    expect(s1.player.materials.bone).toBe(15);
    expect(s1.player.materials.marble).toBe(7);
    const last = s1.ledger.at(-1)!;
    expect(last.reason).toBe('forge');
    expect(last.note).toBe('mine gear padded_mine_coat');
    expect(ledgerMaterials(s1)).toEqual(s1.player.materials);
    expect(s1.player.wallet.gems).toBe(s0.player.wallet.gems);
    expect(s1.player.wallet.gold).toBe(s0.player.wallet.gold);
    const s2 = applyMineGear(s1, 'padded_mine_coat', 20)!;
    expect(s2.player.wardrobe.padded_mine_coat).toBe(2);
  });

  it('refuses without the things, unknown ids and with the switch off', () => {
    expect(mineGearProblem(giveBasicTools(createNewPlayer(), 'pickaxe'), 'glowcap_helm')).toBe('missing');
    expect(applyMineGear(giveBasicTools(createNewPlayer(), 'pickaxe'), 'glowcap_helm', 0)).toBeNull();
    expect(mineGearProblem(enough(), 'pickup_pry_wedge')).toBe('unknown');
    expect(isMineGearId('pickup_pry_wedge')).toBe(false);
    expect(mineGearProblem(enough(), 'glowcap_helm', false)).toBe('off');
    expect(applyMineGear(enough(), 'glowcap_helm', 0, false)).toBeNull();
    expect(mineGearProblem(enough(), 'glowcap_helm')).toBeNull();
  });
});

describe('mine gear: worn effects', () => {
  it('only WORN pieces count; none worn or the switch off = undefined', () => {
    expect(mineWearOf([])).toBeUndefined();
    expect(mineWearOf(['tunic', 'trousers'])).toBeUndefined();
    expect(mineWearOf(['glowcap_helm'])).toEqual({ glintPlus: 1, hazardLess: 0, tellMs: 0 });
    expect(mineWearOf(ALL, false)).toBeUndefined();
  });

  it('the coat takes 1 off a hit but never below 1, and a miss stays a miss', () => {
    const coat: MineWear = { glintPlus: 0, hazardLess: 1, tellMs: 0 };
    expect(wornHazardDamage(DIG_CAVEIN_DAMAGE, coat)).toBe(DIG_CAVEIN_DAMAGE - 1);
    expect(wornHazardDamage(1, coat)).toBe(1);
    expect(wornHazardDamage(0, coat)).toBe(0);
    expect(wornHazardDamage(DIG_CAVEIN_DAMAGE)).toBe(DIG_CAVEIN_DAMAGE);
  });

  it('a cave visit carries the worn gear (RunPlayer.mineWear); a crypt run and a bare player do not', () => {
    const o = { seed: 7, xp: 0, gear: [], potions: 0 };
    expect(newCaveRun(o).player.mineWear).toBeUndefined();
    expect(newCaveRun({ ...o, worn: ALL }).player.mineWear).toEqual({ glintPlus: 1, hazardLess: 1, tellMs: 300 });
    expect(newRun({ ...o, worn: ALL }).player.mineWear).toBeUndefined();
  });

  it('startMine reads the look: a worn coat goes along, a coat only in the wardrobe does not', () => {
    const base = applyMineGear(enough(), 'padded_mine_coat', 0)!;
    const lvl = { ...base, player: { ...base.player, level: MINE_UNLOCK_LEVEL } };
    expect(startMine(lvl, 11, 1, 0)!.run.player.mineWear).toBeUndefined();
    const worn = { ...lvl, look: { ...lvl.look, outer: 'padded_mine_coat' } };
    expect(startMine(worn, 11, 1, 0)!.run.player.mineWear?.hazardLess).toBe(1);
  });

  it('in the cave: the coat softens a cave-in and a gas burst, the boots keep the crack up longer, the helm widens the glint', () => {
    const at = (wear?: MineWear, kind: 'cavein' | 'gas' = 'cavein'): DungeonRun => {
      const r = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, ...(wear ? { worn: [] } : {}) });
      const here = blockAt(r.player);
      return { ...r, player: { ...r.player, hp: 30, ...(wear ? { mineWear: wear } : {}) }, events: [], dig: { ...r.dig!, hazards: [{ c: here.c, r: here.r, kind, state: kind === 'gas' ? 'cracking' : 'armed', crackMs: kind === 'gas' ? 100 : 0 }] } };
    };
    const coat: MineWear = { glintPlus: 0, hazardLess: 1, tellMs: 0 };
    const boots: MineWear = { glintPlus: 0, hazardLess: 0, tellMs: 300 };
    // Cave-in: the first tick arms the crack, then it falls after the tell.
    const fall = (r: DungeonRun): { ticks: number; hp: number } => {
      digHazardTick(r);
      let ticks = 0;
      while (r.dig!.hazards[0]!.state === 'cracking' && ticks < 100) {
        digHazardTick(r);
        ticks++;
      }
      return { ticks, hp: r.player.hp };
    };
    const bare = fall(at());
    expect(bare.hp).toBe(30 - DIG_CAVEIN_DAMAGE);
    expect(fall(at(coat)).hp).toBe(30 - (DIG_CAVEIN_DAMAGE - 1));
    const longer = fall(at(boots));
    expect(longer.ticks - bare.ticks).toBe(3); // 300 ms = 3 ticks of 100 ms
    expect(bare.ticks).toBe(DIG_CAVEIN_TELL_MS / 100);
    // Gas: one tick to the burst.
    const gas = (r: DungeonRun): number => {
      digHazardTick(r);
      return 30 - r.player.hp;
    };
    expect(gas(at(undefined, 'gas'))).toBe(GAS_DAMAGE);
    expect(gas(at(coat, 'gas'))).toBe(GAS_DAMAGE - 1);
    // Helm: the glint radius.
    expect(runGlintBlocks({})).toBe(DIG_GLINT_BLOCKS);
    expect(runGlintBlocks({ mineWear: { glintPlus: 1, hazardLess: 0, tellMs: 0 } })).toBe(DIG_GLINT_BLOCKS + 1);
  });

  it('the hazard events say what the worn gear did (saved / held), and only when it did something', () => {
    const at = (wear?: MineWear, kind: 'cavein' | 'gas' = 'cavein'): DungeonRun => {
      const r = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0 });
      const here = blockAt(r.player);
      return { ...r, player: { ...r.player, hp: 30, ...(wear ? { mineWear: wear } : {}) }, events: [], dig: { ...r.dig!, hazards: [{ c: here.c, r: here.r, kind, state: kind === 'gas' ? 'cracking' : 'armed', crackMs: kind === 'gas' ? 100 : 0 }] } };
    };
    const events = (r: DungeonRun) => {
      for (let i = 0; i < 100 && r.dig!.hazards[0]!.state !== 'fallen'; i++) digHazardTick(r);
      return r.events;
    };
    const all: MineWear = { glintPlus: 1, hazardLess: 1, tellMs: 300 };
    const bare = events(at());
    expect(bare.find((e) => e.t === 'cave_crack')).not.toHaveProperty('held');
    expect(bare.find((e) => e.t === 'cave_in')).not.toHaveProperty('saved');
    const worn = events(at(all));
    expect(worn.find((e) => e.t === 'cave_crack')).toMatchObject({ held: 300 });
    expect(worn.find((e) => e.t === 'cave_in')).toMatchObject({ damage: DIG_CAVEIN_DAMAGE - 1, saved: 1 });
    expect(events(at(all, 'gas')).find((e) => e.t === 'gas_burst')).toMatchObject({ damage: GAS_DAMAGE - 1, saved: 1 });
    expect(events(at(undefined, 'gas')).find((e) => e.t === 'gas_burst')).not.toHaveProperty('saved');
    // A burst the player stepped away from saves nothing.
    const away = at(all, 'gas');
    away.player = { ...away.player, x: away.player.x + 400 };
    expect(events(away).find((e) => e.t === 'gas_burst')).toMatchObject({ damage: 0 });
    expect(events(away).find((e) => e.t === 'gas_burst')).not.toHaveProperty('saved');
  });

  it('helmGlintCells: only the rare cells past the bare glint radius, and none without the helm', () => {
    const r = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0 });
    const cols = r.map.cols;
    const p = r.player;
    const near = (blocks: number) => {
      const c = Math.floor(p.x / DUNGEON_BLOCK) + blocks;
      return Math.floor(p.y / DUNGEON_BLOCK) * cols + c;
    };
    const inside = near(DIG_GLINT_BLOCKS - 1);
    const outer = near(DIG_GLINT_BLOCKS + 1);
    const run: DungeonRun = { ...r, dig: { ...r.dig!, rare: [inside, outer] } };
    expect(helmGlintCells(run)).toEqual([]);
    const helm: DungeonRun = { ...run, player: { ...p, mineWear: { glintPlus: 1, hazardLess: 0, tellMs: 0 } } };
    expect(glintingCells(helm)).toContain(inside);
    expect(helmGlintCells(helm)).not.toContain(inside);
    expect(helmGlintCells(helm)).toEqual(glintingCells(helm).filter((c) => c !== inside));
  });
});

describe('mine gear: the balance gate', () => {
  it(`a bot wearing every piece digs at most +${MINE_GEAR_ORE_GAIN_MAX * 100}% ore of the same bot bare, no gems added, no stalls`, () => {
    const total = (worn: string[]) => {
      const runs = CAVE_GATE_SEEDS.map((seed) => withSteadyGems(() => simulateMine({ mode: 'cave', seed, ms: CAVE_GATE_MS, rhythm: true, gear: ['steel_pickaxe'], worn })));
      return { ore: runs.reduce((a, x) => a + x.ore, 0), gems: runs.reduce((a, x) => a + x.oreGems, 0), stalls: runs.reduce((a, x) => a + x.stalls, 0) };
    };
    const bare = total([]);
    const worn = total(ALL);
    expect(worn.stalls).toBe(0);
    expect(worn.ore / bare.ore, `ore ${worn.ore} vs ${bare.ore}`).toBeLessThanOrEqual(1 + MINE_GEAR_ORE_GAIN_MAX);
    expect(worn.gems).toBeLessThanOrEqual(bare.gems);
  }, 180_000);
});
