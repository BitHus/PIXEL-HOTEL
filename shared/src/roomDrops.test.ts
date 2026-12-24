import { describe, expect, it } from 'vitest';
import { getBlockType } from './blockTypes.ts';
import { hitBlock, placeBlock, type BlockContext } from './blocks.ts';
import { BAG_SLOTS, BUILD_CELL, DROP_LIFE_MS, DROP_OWNER_DELAY_MS, DROP_PICKUP_DELAY_MS, FARM_START_SOIL, ROOM_DROP_CAP, SAVE_VERSION, SEED_GROW_MS } from './config.ts';
import { hitPlant, plantSeed } from './farm.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { QUEST_DATA, questProgress } from './questBoard.ts';
import { readSave } from './save.ts';
import {
  addRoomDrops,
  bankExpiredDrops,
  takeDropsAlong,
  canDropItem,
  dropItem,
  dropSpot,
  roomDropsHere,
  roomDropsOf,
  stepRoomDrops,
  type RoomDrop,
} from './roomDrops.ts';
import { ledgerMaterials } from './testState.ts';
import type { Point, Rng } from './types.ts';

const free: BlockContext = { standing: [], from: null };
const rich = (): GameState => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', gems: 1000, materials: { dirt: 20, turnip_seed: 5 } }, 0)!;
const hotelId = (s: GameState): number => s.player.hotelRoomId;
const dropsIn = (s: GameState, id: number): readonly RoomDrop[] => roomDropsOf(s.rooms.find((r) => r.id === id)!);
const always = (v: number): Rng => () => v;
const mid = (c: number, r: number): Point => ({ x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL });
const soft = (b: string) => ({ ...getBlockType(b), hardness: 1 });

/** A hotel with one dirt block at 3,3 broken on the ground (rng 0 = the block and its seed both drop). */
function broken(): { s0: GameState; s: GameState; id: number } {
  const s0 = rich();
  const id = hotelId(s0);
  const placed = placeBlock(s0, id, 3, 3, 'dirt', 10, free);
  if (!placed.ok) throw new Error(placed.problem);
  const r = hitBlock(placed.state, id, 3, 3, 1000, 0, always(0), null, soft, true);
  if (!r.ok || r.kind !== 'broken') throw new Error('not broken');
  return { s0: placed.state, s: r.state, id };
}

/** Steps the room drops in 100 ms steps from `from` to `to` with the avatar at `at`. */
function run(s: GameState, id: number, at: Point, from: number, to: number) {
  let st = s;
  const picked: RoomDrop[] = [];
  const full: RoomDrop[] = [];
  for (let t = from + 100; t <= to; t += 100) {
    const r = stepRoomDrops(st, id, at, 100, t);
    st = r.state;
    picked.push(...r.picked);
    full.push(...r.full);
  }
  return { s: st, picked, full };
}

describe('room drops: a break pops its items on the floor', () => {
  it('a broken block gives no materials at the break, the items lie near the cell, the gems stay at the break', () => {
    const { s0, s, id } = broken();
    expect(s.player.materials.dirt).toBe(s0.player.materials.dirt); // the placed one is gone from the bag, nothing came back yet
    const ds = dropsIn(s, id);
    expect(ds.map((d) => d.item).sort()).toEqual(['dirt', 'dirt_seed']);
    for (const d of ds) {
      expect(d).toMatchObject({ by: 'break', from: 'block_break', at: 1000, state: 'pop' });
      expect(Math.hypot(d.x - mid(3, 3).x, d.y - mid(3, 3).y)).toBeLessThan(1);
    }
    const e = s.ledger.at(-1)!;
    expect(e.reason).toBe('block_break');
    expect(e.materials).toBeUndefined();
    expect(new Set(ds.map((d) => d.id)).size).toBe(2);
    expect(s.nextUid).toBe(s0.nextUid + 2);
  });

  it('the magnet takes them after the pickup delay: one pickup entry each, the bag and the ledger agree', () => {
    const { s0, s, id } = broken();
    const early = run(s, id, mid(3, 3), 1000, 1000 + DROP_PICKUP_DELAY_MS - 100);
    expect(early.picked).toHaveLength(0);
    const done = run(early.s, id, mid(3, 3), 1000 + DROP_PICKUP_DELAY_MS - 100, 2500);
    expect(done.picked.map((d) => d.item).sort()).toEqual(['dirt', 'dirt_seed']);
    expect(dropsIn(done.s, id)).toHaveLength(0);
    expect(done.s.player.materials.dirt).toBe(s0.player.materials.dirt! + 1);
    expect(done.s.player.materials.dirt_seed).toBe(1);
    const picks = done.s.ledger.filter((e) => e.reason === 'pickup');
    expect(picks).toHaveLength(2);
    expect(ledgerMaterials(done.s).dirt).toBe(done.s.player.materials.dirt);
    expect(done.s.player.seen.dirt_seed?.count).toBe(1); // the Book counts at pickup, once
  });

  it('a far avatar leaves them lying; no pickup', () => {
    const { s, id } = broken();
    const r = run(s, id, { x: 2000, y: 2000 }, 1000, 3000);
    expect(r.picked).toHaveLength(0);
    expect(dropsIn(r.s, id)).toHaveLength(2);
  });

  it('a bag with every slot taken still takes a new kind (owner 24 Dec: you always pick it up; the bag tab grows)', () => {
    const { s, id } = broken();
    const full: GameState = { ...s, player: { ...s.player, materials: Object.fromEntries(Array.from({ length: BAG_SLOTS }, (_, i) => [`x${i}`, 1])) as never } };
    const r = run(full, id, mid(3, 3), 1000, 3000);
    expect(r.picked.map((d) => d.item).sort()).toEqual(['dirt', 'dirt_seed']);
    expect(r.full).toHaveLength(0);
    expect(dropsIn(r.s, id)).toHaveLength(0);
  });

  it('leaving takes along what a break left lying; what the player dropped on purpose stays', () => {
    const { s, id } = broken();
    const own = addRoomDrops(s, id, { x: 40, y: 40 }, [{ item: 'wood', qty: 1 }], { by: 'player', from: 'drop', now: 1000 }).state;
    const left = takeDropsAlong(own, id, 1500);
    expect(dropsIn(left, id).map((d) => d.item)).toEqual(['wood']);
    expect(left.player.materials.dirt_seed).toBe((own.player.materials.dirt_seed ?? 0) + 1);
    expect(takeDropsAlong(left, id, 1600)).toBe(left);
  });

  it('a harvest on the farm pops the crop (and the seed back) and the quest counts the harvest once', () => {
    let s = rich();
    const farm = s.player.farmRoomId;
    const p = plantSeed(s, farm, FARM_START_SOIL.c, FARM_START_SOIL.r, 'turnip_seed', 1000, free);
    if (!p.ok) throw new Error(p.problem);
    s = p.state;
    const ripe = 1000 + SEED_GROW_MS.common + 1;
    const h = hitPlant(s, farm, FARM_START_SOIL.c, FARM_START_SOIL.r, ripe, 0, always(0), null, true);
    if (!h.ok) throw new Error(h.problem);
    const ds = dropsIn(h.state, farm);
    expect(ds.length).toBeGreaterThan(0);
    expect(ds.every((d) => d.by === 'break' && d.from === 'harvest')).toBe(true);
    expect(h.state.ledger.at(-1)!.reason === 'harvest' || h.state.ledger.some((e) => e.reason === 'harvest')).toBe(true);
    const q = QUEST_DATA.achievements.find((x) => x.reasons.includes('harvest'))!;
    expect(questProgress(h.state, q, 0)).toBe(1);
    const turnips = h.state.player.materials.turnip ?? 0;
    const r = run(h.state, farm, mid(FARM_START_SOIL.c, FARM_START_SOIL.r), ripe, ripe + 2000);
    expect(dropsIn(r.s, farm)).toHaveLength(0);
    expect((r.s.player.materials.turnip ?? 0) - turnips).toBe(ds.filter((d) => d.item === 'turnip').reduce((a, d) => a + d.qty, 0));
    expect(questProgress(r.s, q, 0)).toBe(1); // the pickup does not count as another harvest
  });

  it('without `ground` a break works as before (items straight in the bag)', () => {
    const s0 = rich();
    const id = hotelId(s0);
    const placed = placeBlock(s0, id, 3, 3, 'dirt', 10, free);
    if (!placed.ok) throw new Error(placed.problem);
    const r = hitBlock(placed.state, id, 3, 3, 1000, 0, always(0), null, soft);
    if (!r.ok) throw new Error(r.problem);
    expect(dropsIn(r.state, id)).toHaveLength(0);
    expect(r.state.player.materials.dirt_seed).toBe(1);
  });
});

describe('room drops: the cap', () => {
  it('past ROOM_DROP_CAP a drop merges into the nearest pile of the same item; with none it overflows', () => {
    let s = rich();
    const id = hotelId(s);
    for (let i = 0; i < ROOM_DROP_CAP; i++) s = addRoomDrops(s, id, { x: 40 + i, y: 40 }, [{ item: i === 5 ? 'wood' : 'dirt', qty: 1 }], { by: 'break', from: 'block_break', now: 1 }).state;
    expect(dropsIn(s, id)).toHaveLength(ROOM_DROP_CAP);
    const m = addRoomDrops(s, id, { x: 44, y: 40 }, [{ item: 'wood', qty: 2 }, { item: 'stone', qty: 1 }], { by: 'break', from: 'block_break', now: 5 });
    expect(dropsIn(m.state, id)).toHaveLength(ROOM_DROP_CAP);
    expect(dropsIn(m.state, id).find((d) => d.item === 'wood')!.qty).toBe(3);
    expect(m.overflow).toEqual([{ item: 'stone', qty: 1 }]);
  });
});

describe('room drops: the player drops an item', () => {
  it('takes it from the bag in the same change, at the feet, and the dropper cannot take it back before the delay', () => {
    const s0 = rich();
    const feet = { x: 100, y: 100 };
    const r = dropItem(s0, 'dirt', 4, feet, 5000);
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.player.materials.dirt).toBe(s0.player.materials.dirt! - 4);
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'drop', materials: { dirt: -4 } });
    expect(r.drop).toMatchObject({ item: 'dirt', qty: 4, by: 'player', from: 'drop', ownerPickupAt: 5000 + DROP_OWNER_DELAY_MS });
    const id = r.state.currentRoomId;
    const soon = run(r.state, id, feet, 5000, 5000 + DROP_OWNER_DELAY_MS - 100);
    expect(soon.picked).toHaveLength(0);
    const back = run(soon.s, id, feet, 5000 + DROP_OWNER_DELAY_MS - 100, 5000 + DROP_OWNER_DELAY_MS + 1000);
    expect(back.picked).toHaveLength(1);
    expect(back.s.player.materials.dirt).toBe(s0.player.materials.dirt);
    expect(back.s.player.seen.dirt?.count).toBe(s0.player.seen.dirt?.count); // not a new find
    expect(ledgerMaterials(back.s).dirt).toBe(back.s.player.materials.dirt);
  });

  it('lands beside the dropper toward the asked side, on a free spot, and stays there until they step to it', () => {
    const feet = { x: 100, y: 100 };
    const down = dropSpot(feet, { x: 0, y: 1 }, () => true);
    expect(down.x).toBeCloseTo(100);
    expect(down.y).toBeCloseTo(144);
    expect(dropSpot(feet, { x: 0, y: 1 }, (p) => p.y < 100).y).toBeLessThan(100); // a wall in front: the nearest free turn
    expect(dropSpot(feet, { x: 0, y: 1 }, () => false)).toEqual(feet);
    const r = dropItem(rich(), 'dirt', 4, down, 0);
    if (!r.ok) throw new Error(r.problem);
    const id = r.state.currentRoomId;
    const stood = run(r.state, id, feet, 0, 20_000);
    expect(stood.picked).toHaveLength(0);
    expect(run(stood.s, id, down, 20_000, 21_000).picked).toHaveLength(1);
  });

  it('refuses a bad amount, more than the bag holds, unknown items and rooms without drops', () => {
    const s = rich();
    for (const q of [0, -1, 1.5, Number.NaN]) expect(dropItem(s, 'dirt', q, { x: 0, y: 0 }, 1)).toEqual({ ok: false, problem: 'bad_qty' });
    expect(dropItem(s, 'dirt', 999, { x: 0, y: 0 }, 1)).toEqual({ ok: false, problem: 'not_enough' });
    expect(dropItem(s, 'nope', 1, { x: 0, y: 0 }, 1)).toEqual({ ok: false, problem: 'not_material' });
    expect(dropItem(s, 'dirt', 1, { x: 0, y: 0 }, 1, false)).toEqual({ ok: false, problem: 'off' });
    const lake = { ...s, currentRoomId: s.player.lakesideRoomId };
    expect(dropItem(lake, 'dirt', 1, { x: 0, y: 0 }, 1)).toEqual({ ok: false, problem: 'no_room' });
    expect(canDropItem('dirt')).toBe(true);
    expect(roomDropsHere('farm')).toBe(true);
    expect(roomDropsHere('lakeside')).toBe(false);
  });

  it('a drop of a room you are not in goes back to the bag when its life ends (offline, time passed in)', () => {
    const s0 = rich();
    const r = dropItem(s0, 'dirt', 3, { x: 100, y: 100 }, 0);
    if (!r.ok) throw new Error(r.problem);
    const away = { ...r.state, currentRoomId: r.state.player.farmRoomId };
    expect(bankExpiredDrops(away, DROP_LIFE_MS - 1).banked).toHaveLength(0);
    const b = bankExpiredDrops(away, DROP_LIFE_MS);
    expect(b.banked).toHaveLength(1);
    expect(b.state.player.materials.dirt).toBe(s0.player.materials.dirt);
    expect(b.state.ledger.at(-1)).toMatchObject({ reason: 'pickup', note: 'expired drop' });
    expect(dropsIn(b.state, hotelId(s0))).toHaveLength(0);
  });
});

describe('SAVE 46 migration (45 -> 46)', () => {
  it('gives every room an empty drops list', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(50);
    const old = createNewPlayer(undefined, 0);
    const r = readSave(JSON.stringify({ version: 45, savedAt: 1, state: old }));
    expect(r.ok).toBe(true);
    const s = (r as { ok: true; state: GameState }).state;
    expect(s.rooms.every((x) => Array.isArray(x.drops) && x.drops.length === 0)).toBe(true);
  });
});

describe('room break drops reach the avatar from punch range (owner: picked up automatically)', () => {
  it('ONE radius since 2 Dec: a drop 100 px away is pulled everywhere (break, player drop, mine), one beyond the radius is not', async () => {
    const { stepDrops, magnetRadiusOf } = await import('./drops.ts');
    const { BREAK_MAGNET_PX, DROP_MAGNET_PX, DROP_PICKUP_DELAY_MS, BLOCK_REACH } = await import('./config.ts');
    const d = { id: 1, item: 'stone', qty: 1, x: 100, y: 0, vx: 0, vy: 0, ageMs: DROP_PICKUP_DELAY_MS + 1, state: 'rest' } as never;
    expect(BREAK_MAGNET_PX).toBeGreaterThan(DROP_MAGNET_PX); // your own breaks come from every punch reach (24 Dec)
    expect(DROP_MAGNET_PX).toBeGreaterThanOrEqual((BLOCK_REACH + 0.5) * BUILD_CELL);
    for (const item of ['stone', 'gem', 'gold', 'turnip']) expect(magnetRadiusOf(item)).toBe(DROP_MAGNET_PX);
    const near = stepDrops([d], { x: 0, y: 0 }, 50, () => true);
    expect((near.drops[0] as { state?: string } | undefined)?.state ?? 'picked').not.toBe('rest');
    const out = { ...(d as object), x: DROP_MAGNET_PX + 1 } as never;
    const far = stepDrops([out], { x: 0, y: 0 }, 50, () => true);
    expect((far.drops[0] as { state: string }).state).toBe('rest');
  });
});

describe('pickup filter (Rare and better): common drops are not magnet-pulled, walking onto them still takes them', () => {
  it('rare filter leaves common drops lying 90 px away; all takes them; touching takes them with either', () => {
    const { s, id } = broken();
    const lying = dropsIn(s, id);
    expect(lying.length).toBeGreaterThan(0);
    expect(lying.every((d) => d.rank === 'common')).toBe(true);
    const far = { x: mid(3, 3).x + 90, y: mid(3, 3).y };
    const go = (pickup: 'all' | 'rare', at: Point) => {
      let st = s;
      const picked: RoomDrop[] = [];
      for (let t = 1100; t <= 6000; t += 100) {
        const r = stepRoomDrops(st, id, at, 100, t, { pickup });
        st = r.state;
        picked.push(...r.picked);
      }
      return { st, picked };
    };
    expect(go('all', far).picked.length).toBeGreaterThan(0);
    const rare = go('rare', far);
    expect(rare.picked).toEqual([]);
    expect(dropsIn(rare.st, id).length).toBe(lying.length);
    const d0 = dropsIn(rare.st, id)[0]!;
    expect(go('rare', { x: d0.x, y: d0.y }).picked.length).toBeGreaterThan(0);
  });
});
