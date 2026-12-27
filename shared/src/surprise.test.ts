import { describe, expect, it } from 'vitest';
import { floorRng } from './dungeon/layoutCommon.ts';
import surpriseData from '../data/surprises.json';
import { CLOTHING } from './clothing.ts';
import { SURPRISE_TIERS } from './config/surprise.ts';
import { LOOT_TABLES } from './dungeon/loot.ts';
import { CATCH_TYPES } from './fish.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { CROP_TYPES, MATERIAL_TYPES } from './materials.ts';
import { seededRng } from './rng.ts';
import {
  BURIED_CHEST_SALT,
  LADDER_TABLES,
  MINE_CHEST_SALT,
  MINE_POUCH_SALT,
  SURPRISE_SOURCES,
  spliceMilestoneTier,
  SURPRISE_THEMES,
  allSetPieces,
  bandOdds,
  buriedChestAt,
  containerSheet,
  firstSurprise,
  fishChest,
  ladderItemIds,
  ladderTable,
  nightCrate,
  nightCrateTier,
  oddsSheet,
  openSurprise,
  placeMinePouches,
  rollTier,
  runChest,
  runChestOdds,
  seedPouch,
  spliceChest,
  surpriseSetOn,
  tavernPouch,
  type RunEnd,
  type SurpriseMode,
  type TierOdds,
} from './surprise.ts';
import type { Rng } from './types.ts';

const MODES: SurpriseMode[] = ['tavern', 'fish', 'mine', 'crypt', 'farm', 'realm'];

describe('surprise ladder data', () => {
  it('every mode has a first table and one table per tier, and the crypt tables are untouched', () => {
    for (const m of MODES) {
      expect(ladderTable(m, 'first').fixed?.length).toBeGreaterThan(0);
      for (const t of SURPRISE_TIERS) expect(ladderTable(m, t).tier).toBe(t);
    }
    expect(ladderTable('event', 'gold').tier).toBe('gold'); // the event chest is always gold: one table
    expect(LADDER_TABLES).toHaveLength(MODES.length * 5 + 1);
    expect(LOOT_TABLES.map((t) => t.id)).toEqual(['wooden_chest', 'golden_chest', 'boss', 'slime', 'bat', 'skeleton', 'mimic', 'bone_king']);
    expect(LOOT_TABLES.some((t) => 'ladder' in t)).toBe(false);
  });

  it('every theme has five pieces (1 bronze, 2 silver, 1 gold, 1 diamond) on five slots, decor is furniture', () => {
    const furni = new Set(FURNITURE_TYPES.map((f) => f.id));
    for (const th of Object.values(SURPRISE_THEMES)) {
      for (const d of th.decor) expect(furni.has(d), d).toBe(true);
      if (th.mode === 'event') continue; // an event brings its own decor, no clothes set
      expect(th.pieces.map((p) => p.tier).sort()).toEqual(['bronze', 'diamond', 'gold', 'silver', 'silver']);
      expect(new Set(th.pieces.map((p) => p.slot)).size).toBe(5);
    }
    expect(allSetPieces()).toHaveLength(30);
  });

  it('set piece ids clash with no material, furniture, crop, seed or fish; a piece that is clothing (V6) is ONE row on its own slot', () => {
    const taken = new Set([...MATERIAL_TYPES.map((m) => m.id), ...FURNITURE_TYPES.map((f) => f.id), ...CROP_TYPES.flatMap((c) => [c.id, c.seed]), ...CATCH_TYPES.map((c) => c.id)]);
    const ids = allSetPieces().map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(taken.has(id), id).toBe(false);
    for (const p of allSetPieces()) {
      const rows = CLOTHING.filter((c) => c.id === p.id);
      expect(rows.length, p.id).toBeLessThanOrEqual(1);
      if (rows[0]) expect(rows[0].slot, p.id).toBe(p.slot);
    }
  });

  it('no ladder table, set or source holds gems, gold, tickets or tokens', () => {
    for (const id of ladderItemIds()) {
      expect(['gold', 'gems', 'gem'].includes(id), id).toBe(false);
      expect(/ticket|token/.test(id), id).toBe(false);
    }
    const raw = JSON.stringify(LADDER_TABLES) + JSON.stringify(surpriseData);
    expect(raw).not.toMatch(/"item":"(gold|gems|gem)"/);
    expect(raw).not.toMatch(/ticket|token/);
  });
});

describe('every container has its floor', () => {
  it('each tier of each mode gives at least its floor rolls, for many seeds', () => {
    for (const m of MODES) {
      for (const tier of SURPRISE_TIERS) {
        const t = ladderTable(m, tier);
        for (let seed = 1; seed <= 300; seed++) {
          const loot = openSurprise({ mode: m, tier }, seededRng(seed));
          const floorQty = loot.filter((l) => l.kind === 'floor').reduce((a, l) => a + l.qty, 0);
          expect(floorQty).toBeGreaterThanOrEqual(t.rolls + (t.sure ? 1 : 0));
          for (const l of loot) expect(l.qty).toBeGreaterThan(0);
        }
      }
    }
  });

  it('diamond always gives a set piece the player still misses', () => {
    const th = SURPRISE_THEMES.old_mooring!;
    const owned = new Set(['mooring_net','oilskin_slicker', 'wader_boots']);
    for (let seed = 1; seed <= 200; seed++) {
      const loot = openSurprise({ mode: 'fish', tier: 'diamond' }, seededRng(seed), { owned });
      expect(loot.some((l) => l.item === 'lanternfish_hood')).toBe(true);
    }
    expect(th.pieces.find((p) => p.tier === 'gold')?.id).toBe('lanternfish_hood');
  });

  it('the first container of every mode is bronze with fixed contents and the bronze set piece (a set that is switched off: a decor piece)', () => {
    for (const m of MODES) {
      const a = firstSurprise(m);
      expect(a.tier).toBe('bronze');
      expect(firstSurprise(m)).toEqual(a);
      const theme = SURPRISE_THEMES[ladderTable(m, 'first').theme]!;
      const on = surpriseSetOn(ladderTable(m, 'first').theme);
      const piece = on ? theme.pieces.find((p) => p.tier === 'bronze')!.id : theme.decor[0]!;
      expect(a.loot.find((l) => l.item === piece)?.kind).toBe(on ? 'set' : 'decor');
      expect(a.loot.filter((l) => l.kind === 'floor').length).toBeGreaterThan(0);
    }
    expect(firstSurprise('tavern').loot).toEqual([
      { item: 'turnip_seed', qty: 2, kind: 'floor' },
      { item: 'cloth', qty: 1, kind: 'floor' },
      { item: 'mug_shelf', qty: 1, kind: 'decor' },
    ]);
  });
});

describe('the odds sheet equals the measured distribution (100,000 rolls, within 0.5 pp)', () => {
  const N = 100_000;
  it('tier odds of every source band and run outcome', () => {
    const all: TierOdds[] = [];
    for (const s of SURPRISE_SOURCES) for (const b of s.tiers ?? []) all.push(b.odds);
    const ends: RunEnd[] = [{ how: 'fell', floor: 1 }, { how: 'fell', floor: 2 }, { how: 'fell', floor: 3 }, { how: 'left', floor: 1 }, { how: 'left', floor: 2 }, { how: 'boss', floor: 3 }];
    for (const e of ends) all.push(runChestOdds(e));
    for (const odds of all) {
      const sheet = oddsSheet('fish', odds).tiers;
      const rng = seededRng(7);
      const n = { bronze: 0, silver: 0, gold: 0, diamond: 0 };
      for (let i = 0; i < N; i++) n[rollTier(odds, rng)]++;
      for (const t of sheet) expect(Math.abs(n[t.tier] / N - t.p), `${odds} ${t.tier}`).toBeLessThan(0.005);
    }
  });

  it('contents of every mode and tier (chance an item is in the container)', () => {
    for (const m of MODES) {
      for (const tier of SURPRISE_TIERS) {
        const sheet = containerSheet(m, tier);
        const seen = new Map<string, number>();
        const rng = seededRng(1000 + SURPRISE_TIERS.indexOf(tier));
        for (let i = 0; i < N; i++) for (const l of openSurprise({ mode: m, tier }, rng)) seen.set(l.item, (seen.get(l.item) ?? 0) + 1);
        for (const id of seen.keys()) expect(sheet.some((l) => l.item === id), `${m} ${tier} ${id} not on the sheet`).toBe(true);
        for (const l of sheet) expect(Math.abs((seen.get(l.item) ?? 0) / N - l.p), `${m} ${tier} ${l.item}`).toBeLessThan(0.005);
      }
    }
  }, 60_000);
});

describe('sources', () => {
  it('the run chest exists after every end of a run, also a fall on floor 1 (then always bronze)', () => {
    const ends: RunEnd[] = [{ how: 'fell', floor: 1 }, { how: 'fell', floor: 2 }, { how: 'fell', floor: 3 }, { how: 'left', floor: 1 }, { how: 'left', floor: 2 }, { how: 'left', floor: 3 }, { how: 'boss', floor: 3 }];
    for (const e of ends) for (let s = 1; s <= 50; s++) expect(runChest(e, seededRng(s))?.carrier).toBe('chest');
    for (let s = 1; s <= 50; s++) expect(runChest({ how: 'fell', floor: 1 }, seededRng(s))?.tier).toBe('bronze');
    // A fall is one tier under leaving after the last cleared floor.
    expect(runChestOdds({ how: 'fell', floor: 2 })).toEqual([98, 2, 0, 0]);
    expect(runChestOdds({ how: 'fell', floor: 3 })).toEqual([90, 9, 1, 0]);
  });

  it('at most 2 mine pouches a floor, laid out by the floor seed only (its own rng)', () => {
    const nodes = Array.from({ length: 400 }, () => 'ore' as const);
    let some = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const a = placeMinePouches(seed, 2, nodes);
      expect(a.size).toBeLessThanOrEqual(2);
      expect(placeMinePouches(seed, 2, nodes)).toEqual(a);
      some += a.size;
    }
    expect(some).toBeGreaterThan(0);
    expect(placeMinePouches(5, 2, Array.from({ length: 400 }, () => 'fill' as const)).size).toBe(0);
  });

  it('the ladder rng streams share no salt with any other floorRng(seed, N + depth) stream in shared/src', () => {
    // Every source file as text (Vite glob; the ImportMeta.glob type is declared in events/eventFrame.test.ts).
    const files = import.meta.glob('./**/*.ts', { eager: true, query: '?raw', import: 'default' });
    const salts = new Set<number>();
    for (const [f, text] of Object.entries(files)) {
      if (f.endsWith('.test.ts') || f.endsWith('/surprise.ts')) continue;
      for (const m of text.matchAll(/floorRng\(\s*[a-zA-Z]+\s*,\s*(\d+)\s*\+/g)) salts.add(Number(m[1]));
    }
    expect(salts.has(4000)).toBe(true); // mineBands: the scan sees the mine streams
    expect(Math.abs(MINE_CHEST_SALT - MINE_POUCH_SALT)).toBeGreaterThanOrEqual(1000);
    for (const own of [MINE_POUCH_SALT, MINE_CHEST_SALT, BURIED_CHEST_SALT]) for (const s of salts) expect(Math.abs(own - s), `salt ${own} vs ${s}`).toBeGreaterThanOrEqual(1000);
    // And the streams differ in fact: the pouch stream of a depth never equals a mine stream of any depth.
    for (let d = 1; d <= 10; d++) {
      const mine = floorRng(42, MINE_POUCH_SALT + d)();
      for (const s of salts) for (let e = 1; e <= 10; e++) expect(floorRng(42, s + e)()).not.toBe(mine);
    }
  });

  it('a diamond gives a missing silver or gold piece, uniform among the 3', () => {
    const n = new Map<string, number>();
    for (let seed = 1; seed <= 3000; seed++) {
      for (const l of openSurprise({ mode: 'mine', tier: 'diamond' }, seededRng(seed))) if (l.kind === 'set' && l.item !== 'starseam_lantern') n.set(l.item, (n.get(l.item) ?? 0) + 1);
    }
    expect([...n.keys()].sort()).toEqual(['candle_brim_helm', 'geode_pauldrons', 'ore_sling_pack']);
    for (const c of n.values()) expect(Math.abs(c / 3000 - 1 / 3)).toBeLessThan(0.03);
  });

  it('LAST CALL is not clothing yet: no tavern container gives a piece of it, no diamond pouch, gold always one tavern piece', () => {
    expect(surpriseSetOn('last_call')).toBe(false);
    expect(bandOdds(SURPRISE_SOURCES.find((s) => s.id === 'tavern_pouch')!)).toEqual([72, 21, 7, 0]);
    for (const tier of SURPRISE_TIERS) {
      expect(containerSheet('tavern', tier).some((l) => SURPRISE_THEMES.last_call!.pieces.some((p) => p.id === l.item))).toBe(false);
      for (let seed = 1; seed <= 300; seed++) {
        const loot = openSurprise({ mode: 'tavern', tier }, seededRng(seed));
        expect(loot.some((l) => l.kind === 'set')).toBe(false);
        if (tier === 'gold') expect(loot.filter((l) => l.kind === 'decor')).toHaveLength(1);
      }
    }
  });

  it('deeper mine bands give better odds', () => {
    const mine = SURPRISE_SOURCES.find((s) => s.id === 'mine_pouch')!;
    expect(bandOdds(mine, 1)).toEqual([82, 16, 2, 0]);
    expect(bandOdds(mine, 5)).toEqual([70, 23, 6, 1]);
    expect(bandOdds(mine, 10)).toEqual([58, 28, 11, 3]);
  });

  it('the tavern gives none (owner 27 Dec), night crate tiers by guests served, splice chest silver, buried chest fixed by the seed', () => {
    expect(tavernPouch(12, seededRng(1))).toBeNull();
    expect(nightCrate(40)).toBeNull();
    expect([2, 3, 5, 6, 9, 10, 40].map(nightCrateTier)).toEqual([null, 'bronze', 'bronze', 'silver', 'silver', 'gold', 'gold']);
    expect(nightCrate(2)).toBeNull();
    const tiers = [1, 2, 5, 10, 20, 25, 30, 50, 60, 100, 110].map(spliceMilestoneTier);
    expect(tiers).toEqual(['silver', null, 'silver', 'silver', 'silver', 'gold', 'silver', 'gold', 'silver', 'gold', 'silver']);
    expect(spliceChest(25)?.tier).toBe('gold');
    expect(spliceChest(3)).toBeNull();
    let found = 0;
    for (let p = 0; p < 600; p++) {
      const a = buriedChestAt(77, p);
      expect(buriedChestAt(77, p)).toEqual(a);
      if (a) found++;
    }
    expect(found / 600).toBeGreaterThan(0.12);
    expect(found / 600).toBeLessThan(0.22);
    expect(seedPouch(false, seededRng(1))).toBeNull();
  });
});

describe('kill switch: off = everything exactly as now', () => {
  it('every trigger returns nothing and draws no random number', () => {
    let draws = 0;
    const rng: Rng = () => {
      draws++;
      return 0;
    };
    expect(tavernPouch(99, rng, false)).toBeNull();
    expect(nightCrate(99, false)).toBeNull();
    expect(fishChest(rng, false)).toBeNull();
    expect(placeMinePouches(1, 1, ['ore', 'ore', 'stone'], false).size).toBe(0);
    expect(runChest({ how: 'boss', floor: 3 }, rng, false)).toBeNull();
    expect(seedPouch(true, rng, false)).toBeNull();
    expect(spliceChest(1, false)).toBeNull();
    expect(buriedChestAt(1, 1, false)).toBeNull();
    expect(draws).toBe(0);
    // Switched on, the same calls do drop (rng 0 = under every chance).
    expect(fishChest(rng, true)).not.toBeNull();
    expect(runChest({ how: 'boss', floor: 3 }, rng, true)).not.toBeNull();
  });
});
