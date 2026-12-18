import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BAG_SLOTS } from './config.ts';
import { crateCounts, crateEmpty, crateHarvest, crateReplant, crateRipe, crateTake, farmCounts, packFarm, type MovingCrate } from './farmToLand.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { MATERIAL_TYPES } from './materials.ts';
import type { Plant, Room } from './room.ts';
import type { RoomDrop } from './roomDrops.ts';
import type { MaterialId, SeedId } from './types.ts';
import { realmKit, always } from './realm/testKit.ts';
import { realmKey } from './realm/state.ts';

const H = 3_600_000;
const T0 = Date.UTC(2026, 11, 18, 10);
const BLOCKS = ['dirt', 'stone', 'hearthstar', 'moonwell'] as const;
const SEEDS = ['turnip_seed', 'dirt_seed', 'potato_seed'] as const;

function farmOf(s: GameState): Room {
  return s.rooms.find((r) => r.kind === 'farm')!;
}

function withFarm(s: GameState, patch: Partial<Room>): GameState {
  const farm = farmOf(s);
  return { ...s, rooms: s.rooms.map((r) => (r.id === farm.id ? { ...r, ...patch } : r)) };
}

const drop = (id: number, item: string, qty: number, by: 'break' | 'player'): RoomDrop =>
  ({ id, item, qty, rank: 'common', x: 40, y: 40, vx: 0, vy: 0, ageMs: 9e9, state: 'rest', by, from: by === 'player' ? 'drop' : 'block_break', at: T0 }) as unknown as RoomDrop;

/** A busy farm: a precious stack, a mid-growth legendary splice, a ripe turnip, drops of both kinds and one placed piece. */
function busy(): GameState {
  const { s } = realmKit();
  const farm = farmOf(s);
  const plants: Record<string, Plant> = {
    '2,2': { seed: 'turnip_seed' as SeedId, plantedAt: T0 - 2 * H, readyAt: T0 - H },
    '3,2': { seed: 'dirt_seed' as SeedId, with: 'turnip_seed' as SeedId, plantedAt: T0, readyAt: T0 + 5 * H },
  };
  const blocks = {
    '1,1': [
      { id: 'dirt', hits: 0, hitAt: 0 },
      { id: 'hearthstar', hits: 0, hitAt: 0 },
    ],
    '4,4': [{ id: 'stone', hits: 1, hitAt: T0 }],
  } as Room['blocks'];
  let out = withFarm(s, { plants, blocks, drops: [drop(1, 'dirt', 2, 'break'), drop(2, 'turnip', 3, 'player')] });
  out = { ...out, items: [...out.items, { uid: 9001, typeId: out.items[0]?.typeId ?? 'stool', ownerId: out.player.id, roomId: farm.id, x: 48, y: 48, facing: 'down', onItemUid: null }] };
  return out;
}

const bagTotal = (s: GameState, id: string): number => s.player.materials[id as MaterialId] ?? 0;

describe('FH-C2 moving crate: packFarm', () => {
  it('packs every plant with its timers, every block of every stack (precious too), every drop and every placed piece', () => {
    const s = busy();
    const farm = farmOf(s);
    const crate = packFarm(s, farm.id, T0)!;
    expect(crate.blocks).toEqual({ dirt: 1, hearthstar: 1, stone: 1 });
    expect(crate.drops).toEqual({ dirt: 2 });
    expect(crate.ownDrops).toEqual({ turnip: 3 });
    expect(crate.furniture).toEqual([9001]);
    expect(crate.plants.map((p) => p.from)).toEqual(['2,2', '3,2']);
    expect(crate.plants[1]!.plant).toEqual(farm.plants['3,2']);
    expect(crateCounts(crate)).toEqual(farmCounts(s, farm.id));
  });

  it('refuses a room that is not the player\'s farm', () => {
    const s = busy();
    const shop = s.rooms.find((r) => r.kind === 'shop')!;
    expect(packFarm(s, shop.id, T0)).toBeNull();
    expect(packFarm(s, 99999, T0)).toBeNull();
  });

  it('conservation (fast-check): whatever the farm holds, the crate holds exactly the same things', () => {
    const cell = fc.tuple(fc.integer({ min: 0, max: 9 }), fc.integer({ min: 0, max: 9 }));
    fc.assert(
      fc.property(
        fc.array(fc.tuple(cell, fc.array(fc.constantFrom(...BLOCKS), { minLength: 1, maxLength: 3 })), { maxLength: 12 }),
        fc.array(fc.tuple(cell, fc.constantFrom(...SEEDS), fc.option(fc.constantFrom(...SEEDS), { nil: undefined }), fc.integer({ min: -10, max: 10 })), { maxLength: 12 }),
        fc.array(fc.tuple(fc.constantFrom('dirt', 'turnip', 'stone'), fc.integer({ min: 1, max: 9 }), fc.boolean()), { maxLength: 6 }),
        (stacks, plantRows, dropRows) => {
          const blocks: Room['blocks'] = {};
          for (const [[c, r], ids] of stacks) blocks[`${c},${r}`] = ids.map((id) => ({ id: id as never, hits: 0, hitAt: 0 }));
          const plants: Record<string, Plant> = {};
          for (const [[c, r], seed, partner, h] of plantRows)
            plants[`${c},${r + 20}`] = { seed: seed as SeedId, ...(partner ? { with: partner as SeedId } : {}), plantedAt: T0, readyAt: T0 + h * H };
          const drops = dropRows.map(([item, qty, own], i) => drop(i + 1, item, qty, own ? 'player' : 'break'));
          const s = withFarm(busy(), { blocks, plants, drops });
          const id = farmOf(s).id;
          const crate = packFarm(s, id, T0)!;
          expect(crateCounts(crate)).toEqual(farmCounts(s, id));
          expect(crate.plants.length).toBe(Object.keys(plants).length);
          for (const p of crate.plants) expect(p.plant).toEqual(plants[p.from]);
        },
      ),
      { numRuns: 150 },
    );
  });
});

describe('FH-C2 moving crate: crateTake', () => {
  it('blocks come back in one block_return entry (no Book find), drops in one pickup entry, furniture to the inventory', () => {
    const s = busy();
    const crate = packFarm(s, farmOf(s).id, T0)!;
    const before = s.ledger.length;
    const r = crateTake(s, crate, T0)!;
    expect(r.bagFull).toBe(false);
    expect(bagTotal(r.state, 'hearthstar')).toBe(bagTotal(s, 'hearthstar') + 1);
    expect(bagTotal(r.state, 'dirt')).toBe(bagTotal(s, 'dirt') + 3);
    expect(bagTotal(r.state, 'turnip')).toBe(bagTotal(s, 'turnip') + 3);
    const entries = r.state.ledger.slice(before);
    expect(entries.map((e) => e.reason)).toEqual(['block_return', 'pickup']);
    expect(r.state.items.find((i) => i.uid === 9001)!.roomId).toBeNull();
    expect(r.crate.plants.length).toBe(2); // plants stay in the crate until harvested or replanted
    expect(r.crate.furniture).toEqual([]);
    expect(crateTake(r.state, r.crate, T0)!.state.player.materials).toEqual(r.state.player.materials); // taking twice gives nothing more
  });

  it('a full bag keeps new kinds in the crate (stacks it already holds still go in); nothing is lost', () => {
    let s = busy();
    const fill: Partial<Record<MaterialId, number>> = {};
    const free = BAG_SLOTS - Object.keys(s.player.materials).length;
    const skip = new Set(['hearthstar', 'stone', 'dirt', 'turnip']);
    for (const m of MATERIAL_TYPES.filter((t) => !s.player.materials[t.id] && !skip.has(t.id)).slice(0, free)) fill[m.id] = 1;
    s = applyChange(s, { reason: 'debug', materials: fill }, T0)!;
    const crate = packFarm(s, farmOf(s).id, T0)!;
    const r = crateTake(s, crate, T0)!;
    const kept = crateCounts(r.crate);
    for (const id of ['hearthstar', 'stone', 'dirt', 'turnip']) {
      const got = bagTotal(r.state, id) - bagTotal(s, id);
      expect(got + (kept[id] ?? 0)).toBe(crateCounts(crate)[id] ?? 0);
    }
    expect(Object.keys(s.player.materials).length).toBe(BAG_SLOTS);
    expect(r.bagFull).toBe(true);
    expect(kept.hearthstar).toBe(1);
    expect(kept.stone).toBeUndefined(); // stone was already a stack in the bag: it still goes in
  });

  it('crateEmpty only after plants, goods and furniture are all out', () => {
    const s = busy();
    const crate = packFarm(s, farmOf(s).id, T0)!;
    expect(crateEmpty(crate)).toBe(false);
    const empty: MovingCrate = { ...crate, plants: [], blocks: {}, drops: {}, ownDrops: {}, furniture: [] };
    expect(crateEmpty(empty)).toBe(true);
  });
});

describe('FH-C2 moving crate: harvest and replant', () => {
  it('a ripe crate plant harvests like a farm plant (one harvest entry); an unripe one is refused with the time left', () => {
    const s = busy();
    const crate = packFarm(s, farmOf(s).id, T0)!;
    expect(crateRipe(crate, T0)).toEqual([0]);
    const no = crateHarvest(s, crate, 1, T0, always(0.5));
    expect(no.ok).toBe(false);
    if (!no.ok) {
      expect(no.problem).toBe('unripe');
      expect(no.leftMs).toBe(5 * H);
    }
    const before = s.ledger.length;
    const r = crateHarvest(s, crate, 0, T0, always(0.5));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.ledger.slice(before).map((e) => e.reason)).toEqual(['harvest']);
    expect(bagTotal(r.state, 'turnip')).toBe(bagTotal(s, 'turnip') + r.roll.qty);
    expect(r.crate.plants.map((p) => p.from)).toEqual(['3,2']);
    expect(crateHarvest(s, crate, 7, T0, always(0.5))).toEqual({ ok: false, problem: 'no_plant' });
  });

  it('replanting on the land keeps the timers, follows the land rules and writes no ledger entry', () => {
    const { s: k, g, ground, body } = realmKit();
    const s = withFarm(k, { plants: { '2,2': { seed: 'turnip_seed' as SeedId, plantedAt: T0 - H, readyAt: T0 + 2 * H } }, blocks: {}, drops: [] });
    const crate = packFarm(s, farmOf(s).id, T0)!;
    const r = crateReplant(s, crate, 0, g, ground, T0 + H, body);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.realm.plants[realmKey(ground)]).toEqual({ seed: 'turnip_seed', plantedAt: T0 - H, readyAt: T0 + 2 * H });
    expect(r.state.ledger.length).toBe(s.ledger.length);
    expect(r.crate.plants).toEqual([]);
    // the same cell again is taken; a host far away is out of reach; air is no host
    const again = crateReplant(r.state, crate, 0, g, ground, T0 + H, body);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.problem).toBe('taken');
    const air = crateReplant(s, crate, 0, g, { x: ground.x, y: ground.y + 3, z: ground.z }, T0, null);
    expect(air.ok).toBe(false);
  });
});
