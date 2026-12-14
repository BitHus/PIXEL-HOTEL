// D2 CRYPT LIFE (cryptLife.ts): breakables carved out of one wooden chest, personality (sleeping bat, headless skeleton), landmark choice.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BAT_WAKE_PX, DUNGEON_BLOCK, ENEMY_CHASE_RANGE, LANDMARK_REST_HEAL, SKELETON_HEAD_SEARCH_MS, SMASH_PER_FLOOR, SMASH_PER_ROOM } from '../config.ts';
import { seededRng } from '../rng.ts';
import { applySmash, landmarkChoiceOpen } from './cryptLife.ts';
import { generateFloor } from './generate.ts';
import { blockCenter } from './grid.ts';
import { newRun, type DungeonRun, type RunEvent } from './run.ts';
import { step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';
import { LANDMARK_KINDS } from './themes.ts';

const U = DUNGEON_BLOCK;
const lifeRun = (seed: number): DungeonRun => newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, life: true });
const has = (r: DungeonRun, t: RunEvent['t']): boolean => r.events.some((e) => e.t === t);

describe('D2 C3 breakables', () => {
  it('a run without life is exactly as before (no breakables, every chest of the layout)', () => {
    const r = newRun({ seed: 5, round: 2, xp: 0, gear: [], potions: 0 });
    expect(r.life).toBeUndefined();
    expect(r.smash).toBeUndefined();
    expect(r.chests).toEqual(generateFloor(5, 1, 2).chests);
  });

  it('places up to 6 on wall-side floor blocks of the main rooms (not the spawn room), never on a chest, prop, enemy or by the exit', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const n of [1, 2, 3]) {
        const plan = generateFloor(seed, n, 2);
        const { plan: out, smash } = applySmash(plan, seed, n);
        const m = plan.map;
        expect(smash.items.length).toBeGreaterThan(0);
        expect(smash.items.length).toBeLessThanOrEqual(SMASH_PER_FLOOR);
        const perRoom = new Map<number, number>();
        for (const b of smash.items) {
          const c = Math.floor(b.x / U);
          const r = Math.floor(b.y / U);
          expect(m.blocks[r * m.cols + c]).toBe('floor');
          const room = m.rooms.findIndex((q) => c >= q.x && c < q.x + q.w && r >= q.y && r < q.y + q.h);
          expect(room).toBeGreaterThan(0);
          perRoom.set(room, (perRoom.get(room) ?? 0) + 1);
          expect(Math.max(Math.abs(c - m.exit.c), Math.abs(r - m.exit.r))).toBeGreaterThan(1);
          expect(plan.chests.some((x) => Math.floor(x.x / U) === c && Math.floor(x.y / U) === r)).toBe(false);
          expect((m.decor ?? []).some((d) => d.c === c && d.r === r)).toBe(false);
        }
        for (const k of perRoom.values()) expect(k).toBeLessThanOrEqual(SMASH_PER_ROOM);
        // The carving: ONE plain wooden chest leaves the floor and one breakable holds it.
        const wooden = plan.chests.filter((c) => c.kind === 'wooden' && !c.mimic);
        if (wooden.length >= 2) {
          expect(smash.stash).not.toBeNull();
          expect(out.chests).toHaveLength(plan.chests.length - 1);
          const gone = plan.chests.find((c) => !out.chests.includes(c))!;
          expect(gone.id).toBe(smash.stash!.chestId);
          expect(gone.kind).toBe('wooden');
          expect(gone.mimic).toBe(false);
          expect(smash.items.some((b) => b.id === smash.stash!.breakableId)).toBe(true);
        } else expect(out.chests).toEqual(plan.chests);
        // Deterministic.
        expect(applySmash(plan, seed, n)).toEqual({ plan: out, smash });
      }
    }
  });

  it('property: the chests left plus the carved one are always the layout chests', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 31 - 1 }), fc.integer({ min: 1, max: 3 }), (seed, n) => {
        const plan = generateFloor(seed, n, 2);
        const { plan: out, smash } = applySmash(plan, seed, n);
        const ids = [...out.chests.map((c) => c.id), ...(smash.stash ? [smash.stash.chestId] : [])].sort((a, b) => a - b);
        expect(ids).toEqual(plan.chests.map((c) => c.id).sort((a, b) => a - b));
      }),
      { numRuns: 40 },
    );
  });

  it('loot stays level: breaking the stash gives exactly what opening the carved chest gives (same rolls, gold, items, gems)', () => {
    let checked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const run = lifeRun(seed);
      const stash = run.smash?.stash;
      if (!stash) continue;
      const holder = run.smash!.items.find((b) => b.id === stash.breakableId)!;
      const chest = generateFloor(seed, 1, 2).chests.find((c) => c.id === stash.chestId)!;
      // A: the run as it is, the player on the stash, one tap.
      const a = step({ ...run, enemies: [], player: { ...run.player, x: holder.x, y: holder.y } }, [{ t: 'smash', id: holder.id }], 0, seededRng(99));
      // B: the same run with the chest back and no breakables, the player on the chest (it opens in the first tick).
      const b = step({ ...run, enemies: [], smash: { items: [], stash: null }, chests: [...run.chests, chest], player: { ...run.player, x: chest.x, y: chest.y } }, [], 100, seededRng(99));
      expect(has(a, 'smash')).toBe(true);
      expect(has(b, 'chest')).toBe(true);
      const items = (r: DungeonRun): string[] =>
        [...r.bag.slots.map((s) => (s.kind === 'material' ? `${s.id}x${s.qty}` : s.typeId)), ...(r.drops ?? []).map((d) => `${d.item}x${d.qty}`)].sort();
      expect(a.bag.gold).toBe(b.bag.gold);
      expect(items(a)).toEqual(items(b));
      expect(a.pickups.reduce((s, g) => s + g.qty, 0)).toBe(b.pickups.reduce((s, g) => s + g.qty, 0));
      expect(a.smash!.stash).toBeNull();
      checked++;
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('an empty one breaks with nothing; a tap from afar walks there and breaks it on arrival; ACTION Use breaks one in reach', () => {
    const base = testRun({ at: blockCenter(2, 2) });
    const run: DungeonRun = { ...base, life: true, smash: { items: [{ id: 1, kind: 'urn', x: blockCenter(8, 2).x, y: blockCenter(8, 2).y }, { id: 2, kind: 'crate', x: blockCenter(2, 3).x, y: blockCenter(2, 3).y }], stash: null } };
    let r = step(run, [{ t: 'smash', id: 1 }], 0, seededRng(1));
    expect(r.smash!.items).toHaveLength(2);
    expect(r.player.targetSmash).toBe(1);
    for (let i = 0; i < 40 && r.smash!.items.some((b) => b.id === 1); i++) r = step(r, [], 100, seededRng(i));
    expect(r.smash!.items.map((b) => b.id)).toEqual([2]);
    expect(r.bag.slots).toHaveLength(0);
    expect(r.bag.gold).toBe(0);
    // A walk elsewhere drops the target.
    const w = step(run, [{ t: 'smash', id: 1 }, { t: 'click_point', x: blockCenter(5, 8).x, y: blockCenter(5, 8).y }], 0, seededRng(1));
    expect(w.player.targetSmash).toBeNull();
    const u = step(run, [{ t: 'use' }], 0, seededRng(1));
    expect(u.events.find((e) => e.t === 'smash')).toMatchObject({ id: 2, stash: false });
    expect(has(u, 'no_use')).toBe(false);
  });

  it('every floor of a life run gets its own breakables', () => {
    let r = lifeRun(3);
    const first = r.smash!.items;
    r = { ...r, status: 'exit_choice' };
    r = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(2));
    expect(r.floor).toBe(2);
    expect(r.smash!.items.length).toBeGreaterThan(0);
    expect(r.smash!.items).not.toEqual(first);
  });
});

describe('D2 M2 personality', () => {
  it('a bat sleeps until the player comes within BAT_WAKE_PX (a run without life chases as before)', () => {
    const far = BAT_WAKE_PX + 40; // inside the chase range, outside the wake range
    expect(far).toBeLessThan(ENEMY_CHASE_RANGE);
    const at = blockCenter(2, 5);
    const bat = enemyAt(1, at.x + far, at.y, 'bat');
    const base = testRun({ at, enemies: [bat] });
    let sleepy: DungeonRun = { ...base, life: true };
    let old = base;
    for (let i = 0; i < 20; i++) {
      sleepy = step(sleepy, [], 100, seededRng(i));
      old = step(old, [], 100, seededRng(i));
    }
    expect(sleepy.enemies[0]).toMatchObject({ x: bat.x, y: bat.y });
    expect(sleepy.enemies[0]!.awake).toBeUndefined();
    expect(old.enemies[0]!.x).not.toBe(bat.x);
    // Walk up: it wakes once.
    sleepy = { ...sleepy, player: { ...sleepy.player, x: bat.x - BAT_WAKE_PX + 8 } };
    sleepy = step(sleepy, [], 100, seededRng(5));
    expect(sleepy.events.filter((e) => e.t === 'bat_wake')).toHaveLength(1);
    expect(sleepy.enemies[0]!.awake).toBe(true);
  });

  it('a hit wakes a sleeping bat at any distance', () => {
    const at = blockCenter(2, 5);
    const bat = { ...enemyAt(1, at.x + 150, at.y, 'bat'), hp: 3 };
    const r = step({ ...testRun({ at, enemies: [bat] }), life: true }, [], 100, seededRng(1));
    expect(has(r, 'bat_wake')).toBe(true);
  });

  it('a skeleton at half hp loses its head once, drops its wind-up, never winds up headless, then puts it back on', () => {
    const at = blockCenter(4, 5);
    const sk = { ...enemyAt(1, at.x + 30, at.y, 'skeleton', 12), windupMs: 400 };
    let r: DungeonRun = { ...testRun({ at, enemies: [sk], gear: [] }), life: true };
    r = { ...r, player: { ...r.player, attackMin: 6, attackMax: 6 } };
    r = step(r, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    const off = r.events.find((e) => e.t === 'head_off');
    expect(off).toBeTruthy();
    expect(r.enemies[0]!.windupMs).toBe(0);
    expect(r.enemies[0]!.head).toBeTruthy();
    // The head popped away from the player.
    expect((off as { x: number }).x).toBeGreaterThan(sk.x);
    const seen: RunEvent['t'][] = [];
    for (let i = 0; i < SKELETON_HEAD_SEARCH_MS / 100 + 2 && r.enemies[0]!.head; i++) {
      r = step(r, [], 100, seededRng(i));
      for (const e of r.events) seen.push(e.t);
    }
    expect(seen).toContain('head_on');
    expect(seen.slice(0, seen.indexOf('head_on'))).not.toContain('windup');
    expect(seen).not.toContain('enemy_hit');
    expect(r.enemies[0]!.head).toBeUndefined();
    // Never twice.
    r = { ...r, player: { ...r.player, attackReadyAt: 0, attackMin: 1, attackMax: 1, x: r.enemies[0]!.x - 30, y: r.enemies[0]!.y } };
    r = step(r, [{ t: 'click_enemy', id: 1 }], 0, seededRng(3));
    expect(has(r, 'head_off')).toBe(false);
  });

  it('a mimic and a run without life keep their heads', () => {
    const at = blockCenter(4, 5);
    const sk = enemyAt(1, at.x + 30, at.y, 'skeleton', 12);
    const plain = step({ ...testRun({ at, enemies: [sk] }), player: { ...testRun({ at }).player, attackMin: 6, attackMax: 6 } }, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    expect(has(plain, 'head_off')).toBe(false);
    const mimic = { ...sk, mimic: true };
    const m = step({ ...testRun({ at, enemies: [mimic] }), life: true, player: { ...testRun({ at }).player, attackMin: 6, attackMax: 6 } }, [{ t: 'click_enemy', id: 1 }], 0, seededRng(1));
    expect(has(m, 'head_off')).toBe(false);
  });
});

describe('D2 M10 landmark choice', () => {
  const lmMap = () => ({ ...openMap(), decor: [{ id: 1, kind: LANDMARK_KINDS[0]!, c: 6, r: 6, solid: false }] });
  const nearRun = (hp: number): DungeonRun => {
    const base = testRun({ map: lmMap(), at: blockCenter(5, 6) });
    return { ...base, life: true, player: { ...base.player, hp } };
  };

  it('opens only near the landmark, in a life run, once per floor', () => {
    expect(landmarkChoiceOpen(nearRun(10))).toBe(true);
    expect(landmarkChoiceOpen({ ...nearRun(10), life: undefined })).toBe(false);
    const far = nearRun(10);
    expect(landmarkChoiceOpen({ ...far, player: { ...far.player, ...blockCenter(1, 1) } })).toBe(false);
    const r = step(nearRun(10), [{ t: 'landmark', pick: 'rest' }], 0, seededRng(1));
    expect(landmarkChoiceOpen(r)).toBe(false);
    const again = step(r, [{ t: 'landmark', pick: 'ward' }], 0, seededRng(1));
    expect(again.player.ward).toBeFalsy();
    expect(has(again, 'landmark_pick')).toBe(false);
  });

  it('rest heals LANDMARK_REST_HEAL of max hp (never above max)', () => {
    const r0 = nearRun(5);
    const r = step(r0, [{ t: 'landmark', pick: 'rest' }], 0, seededRng(1));
    const healed = Math.min(r0.player.maxHp - 5, Math.round(r0.player.maxHp * LANDMARK_REST_HEAL));
    expect(r.player.hp).toBe(5 + healed);
    expect(r.events.find((e) => e.t === 'landmark_pick')).toMatchObject({ pick: 'rest', healed });
    const full = step(nearRun(r0.player.maxHp), [{ t: 'landmark', pick: 'rest' }], 0, seededRng(1));
    expect(full.player.hp).toBe(r0.player.maxHp);
  });

  it('the ward eats the next enemy hit and only that one; it gives no gold, gems or items', () => {
    let r = step(nearRun(20), [{ t: 'landmark', pick: 'ward' }], 0, seededRng(1));
    expect(r.player.ward).toBe(true);
    const slime = { ...enemyAt(9, r.player.x + 20, r.player.y, 'slime', 50), windupMs: 100 };
    r = step({ ...r, enemies: [slime] }, [], 100, seededRng(2));
    expect(has(r, 'warded')).toBe(true);
    expect(r.player.hp).toBe(20);
    expect(r.player.ward).toBe(false);
    r = step({ ...r, enemies: [{ ...r.enemies[0]!, windupMs: 100 }] }, [], 100, seededRng(3));
    expect(has(r, 'enemy_hit')).toBe(true);
    expect(r.bag).toEqual({ slots: [], gold: 0, gems: 0 });
  });
});
