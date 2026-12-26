// GP3-5 part 2: axe tiers (fewer hits per tree, same wood) and the WIDE HOE (a row of seeds per tap, one seed per plant, farm tills for free).
import { describe, expect, it } from 'vitest';
import { AXE_TREE_HITS, HOE_ENABLED, HOE_ROW } from './config/sweep.ts';
import { AXE_COOLDOWN_MS, TREE_HITS } from './config/lakeside.ts';
import { FARM_START_SOIL, SOIL_STYLE } from './config.ts';
import { isSoil } from './farm.ts';
import { canForge, forgePiece, forgeSlotOpen, nextPiece } from './forge.ts';
import { ownedHoe } from './gear.ts';
import type { GameState } from './gameState.ts';
import { plantSeedRow, roomRowPreview } from './hoeRow.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { plantList } from './room.ts';
import { seededRng } from './rng.ts';
import { axeTierOf, hoeRowLength, rowLine2, rowLine3, treeHitsNeeded } from './sweep.ts';
import { chop } from './woodcut.ts';
import { plantRealmRow, realmRowPreview } from './realm/hoeRow.ts';
import { realmKit } from './realm/testKit.ts';
import { getCell, R_AIR } from './realm/grid.ts';
import { realmKey } from './realm/state.ts';
import { giveBasicTools } from './toolNeed.ts';

const rich = (mats: Parameters<typeof applyChange>[1]['materials'] = {}): GameState => applyChange(giveBasicTools(createNewPlayer(undefined, 0), 'axe'), { reason: 'debug', materials: { copper_bar: 9, iron_bar: 9, turnip_seed: 9, ...mats } }, 0)!;

describe('axe tiers', () => {
  it('the forge chain is copper -> iron -> steel axe; each sets its tier', () => {
    expect(axeTierOf([])).toBe('hand');
    expect(nextPiece([], 'axe')?.id).toBe('basic_axe'); // TOOLS 21 DEC: the free first tier
    expect(nextPiece(['basic_axe'], 'axe')?.id).toBe('copper_axe');
    expect(nextPiece(['copper_axe'], 'axe')?.id).toBe('iron_axe');
    expect(nextPiece(['iron_axe'], 'axe')?.id).toBe('steel_axe');
    let s = rich();
    s = forgePiece(s, 'copper_axe', 1)!;
    expect(axeTierOf(s.player.gear)).toBe('copper');
    s = forgePiece(s, 'iron_axe', 2)!;
    s = forgePiece(s, 'steel_axe', 3)!;
    expect(s.player.gear.filter((g) => g.endsWith('_axe'))).toEqual(['steel_axe']);
    expect(axeTierOf(s.player.gear)).toBe('steel');
  });
  it('hits per tree fall with the tier, never below 1, the steel axe keeps its old 3 swings', () => {
    expect([0, 1, 2, 3].map((i) => treeHitsNeeded(['copper_axe', 'iron_axe', 'steel_axe'].slice(i - 1, i) as never, TREE_HITS))).toEqual([5, 4, 3, 5]);
    expect(treeHitsNeeded(['iron_axe'], 1)).toBe(1);
    expect(Math.max(...Object.values(AXE_TREE_HITS))).toBe(TREE_HITS);
  });
  it('lakeside: swings to fell fall with the tier; the loot of a felled tree is the same rng draw', () => {
    const swings = (gear: string[]): { n: number; loot: unknown } => {
      let s: GameState = { ...rich(), player: { ...rich().player, gear: gear as never } };
      for (let i = 0; i < 20; i++) {
        const r = chop(s, 0, 1000 + i * AXE_COOLDOWN_MS, seededRng(7))!;
        s = r.state;
        if (r.result.kind === 'felled') return { n: i + 1, loot: r.result.loot };
      }
      throw new Error('never felled');
    };
    const hand = swings(['basic_axe']);
    const copper = swings(['copper_axe']);
    const iron = swings(['iron_axe']);
    const steel = swings(['steel_axe']);
    expect([hand.n, copper.n, iron.n, steel.n]).toEqual([5, 4, 3, 3]);
    expect(copper.loot).toEqual(hand.loot);
    expect(steel.loot).toEqual(hand.loot);
  });
});

describe('wide hoe rows (the row rule, kept behind HOE_ENABLED)', () => {
  it('owner 3 Dec: the wide hoe is off: not forged, no slot in the forge, and an owned hoe (old save) plants ONE cell', () => {
    expect(HOE_ENABLED).toBe(false);
    expect(ownedHoe([])).toBeNull();
    expect(nextPiece([], 'hoe')?.id).toBe('wide_hoe'); // the data stays for old saves
    expect(canForge(rich(), 'wide_hoe')).toBe(false);
    expect(forgePiece(rich(), 'wide_hoe', 1)).toBeNull();
    expect(forgeSlotOpen('hoe')).toBe(false);
    expect(forgeSlotOpen('pickaxe')).toBe(true);
    expect(hoeRowLength(['wide_hoe'])).toBe(1);
    expect(hoeRowLength(['wide_hoe'], false)).toBe(1);
    expect(hoeRowLength([])).toBe(1);
    expect(HOE_ROW).toBeLessThanOrEqual(3);
  });
  it('rows run ACROSS the swing: a swing along x gives cells above and below, nearest first', () => {
    expect(rowLine2({ c: 2, r: 5 }, { c: 4, r: 5 }, 3)).toEqual([{ c: 4, r: 6 }, { c: 4, r: 4 }]);
    expect(rowLine2({ c: 5, r: 2 }, { c: 5, r: 4 }, 3)).toEqual([{ c: 6, r: 4 }, { c: 4, r: 4 }]);
    expect(rowLine2({ c: 2, r: 5 }, { c: 4, r: 5 }, 1)).toEqual([]);
    expect(rowLine2({ c: 2, r: 2 }, { c: 2, r: 2 }, 3)).toEqual([]);
    expect(rowLine3({ x: 1, y: 4, z: 5 }, { x: 3, y: 3, z: 5 }, 3)).toEqual([{ x: 3, y: 3, z: 6 }, { x: 3, y: 3, z: 4 }]);
  });

  describe('farm', () => {
    const free = { standing: [], from: null };
    const farmId = (s: GameState): number => s.player.farmRoomId;
    const start = { c: FARM_START_SOIL.c, r: FARM_START_SOIL.r };
    const from = { x: start.c * 32 + 16, y: start.r * 32 + 16 };

    it('plants the row, one seed each (ledger), and tills a bare floor cell of the row for free', () => {
      const s = rich();
      const room = s.rooms.find((r) => r.id === farmId(s))!;
      // pick a target on a soil row whose side cell is bare floor: the start patch is 6 x 2, so one side is out of the patch
      const target = { c: start.c + 2, r: start.r };
      const res = plantSeedRow(s, farmId(s), target.c, target.r, 'turnip_seed', 1000, { ...free, from }, 3);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.planted.length).toBe(3);
      expect(plantList(res.state.rooms.find((r) => r.id === farmId(s))!).length).toBe(plantList(room).length + 3);
      expect(res.state.player.materials.turnip_seed).toBe(6);
      for (const p of res.planted) expect(isSoil(res.state.rooms.find((r) => r.id === farmId(s))!, p.c, p.r)).toBe(true);
      expect(res.state.player.wallet).toEqual(s.player.wallet); // tilling is free
      const plants = res.state.ledger.filter((e) => e.reason === 'plant');
      expect(plants.length).toBe(3);
    });
    it('stops when the bag runs out; never plants more seeds than the bag has; refuses the first cell like a normal tap', () => {
      const s = rich({ turnip_seed: 2 });
      const one = plantSeedRow(s, farmId(s), start.c + 2, start.r, 'turnip_seed', 1000, { ...free, from }, 3);
      expect(one.ok && one.planted.length).toBe(2);
      const none = rich({ turnip_seed: 0 });
      expect(plantSeedRow(none, farmId(none), start.c + 2, start.r, 'turnip_seed', 1000, { ...free, from }, 3)).toMatchObject({ ok: false, problem: 'empty' });
    });
    it('length 1 or no avatar = the normal single plant (no tilling)', () => {
      const s = rich();
      const a = plantSeedRow(s, farmId(s), start.c, start.r, 'turnip_seed', 1000, { ...free, from }, 1);
      expect(a.ok && a.planted.length).toBe(1);
      const b = plantSeedRow(s, farmId(s), start.c, start.r, 'turnip_seed', 1000, free, 3);
      expect(b.ok && b.planted.length).toBe(1);
      expect(roomRowPreview(s, farmId(s), start.c + 2, start.r, 'turnip_seed', { ...free, from }, 3).length).toBe(2);
      expect(SOIL_STYLE).toBe('soil');
    });
  });

  describe('realm', () => {
    it('plants the host and the side hosts across the swing, one seed each, same plants as single taps', () => {
      const { s, g, body } = realmKit({ dirt_seed: 5, dirt: 4 });
      const host = { x: Math.floor(body.x) + 2, y: Math.floor(body.y) - 1, z: Math.floor(body.z) };
      const res = plantRealmRow(s, g, host, 'dirt_seed', 1000, body, 3);
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.planted.length).toBeGreaterThan(1);
      expect(res.planted.length).toBeLessThanOrEqual(3);
      expect(Object.keys(res.state.realm.plants).length).toBe(res.planted.length);
      expect(res.state.player.materials.dirt_seed).toBe(5 - res.planted.length);
      for (const c of res.planted) expect(res.state.realm.plants[realmKey(c)]?.seed).toBe('dirt_seed');
      expect(realmRowPreview(s, g, host, 'dirt_seed', body, 3).length).toBe(res.planted.length - 1);
      expect(getCell(g, host.x, host.y + 1, host.z)).toBe(R_AIR);
    });
    it('one seed left = one plant; body null or length 1 = the normal tap', () => {
      const { s, g, body } = realmKit({ dirt_seed: 1 });
      const host = { x: Math.floor(body.x) + 2, y: Math.floor(body.y) - 1, z: Math.floor(body.z) };
      const a = plantRealmRow(s, g, host, 'dirt_seed', 1000, body, 3);
      expect(a.ok && a.planted.length).toBe(1);
      const b = plantRealmRow(s, g, host, 'dirt_seed', 1000, null, 3);
      expect(b.ok && b.planted.length).toBe(1);
    });
  });
});
