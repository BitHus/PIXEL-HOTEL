// D11 CRYPT 2 (cryptFight.ts): a fair first second (no enemy near the spawn) and an even spread (fewer empty fight rooms); enemies are
// only moved, never added or removed.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CRYPT_SPAWN_SAFE_BLOCKS, DUNGEON_BLOCK } from '../config.ts';
import { fixedEnemy, spreadFight } from './cryptFight.ts';
import { generateFloor } from './generate.ts';
import type { FloorPlan } from './layoutCommon.ts';
import { newRun } from './run.ts';
import { step } from './step.ts';
import { seededRng } from '../rng.ts';
import { getTheme } from './themes.ts';

const U = DUNGEON_BLOCK;
const cell = (p: { x: number; y: number }): { c: number; r: number } => ({ c: Math.floor(p.x / U), r: Math.floor(p.y / U) });
const cheb = (a: { c: number; r: number }, b: { c: number; r: number }): number => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));

function emptyFightRooms(p: FloorPlan): { empty: number; rooms: number } {
  let empty = 0;
  let rooms = 0;
  const boss = p.enemies.filter((e) => e.kind === 'bone_king').map(cell);
  p.map.rooms.forEach((rc, i) => {
    if (i === 0) return;
    const inside = (q: { c: number; r: number }): boolean => q.c >= rc.x && q.c < rc.x + rc.w && q.r >= rc.y && q.r < rc.y + rc.h;
    const theme = p.map.roomInfo?.[i]?.theme;
    if (theme && getTheme(theme).enemies === 'none') return;
    if (boss.some(inside)) return;
    rooms++;
    if (!p.enemies.some((e) => inside(cell(e)))) empty++;
  });
  return { empty, rooms };
}

describe('D11 crypt 2: spreadFight', () => {
  it('moves enemies only: same ids, kinds, hp and order; every one on a free floor block, none on a prop, chest, spawn or exit', () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const n of [1, 2, 3]) {
        const plan = generateFloor(seed * 131, n, 2);
        const out = spreadFight(plan, seed * 131, n);
        expect(out.map).toBe(plan.map);
        expect(out.chests).toBe(plan.chests);
        expect(out.enemies.map((e) => [e.id, e.kind, e.mimic, e.hp, e.maxHp])).toEqual(plan.enemies.map((e) => [e.id, e.kind, e.mimic, e.hp, e.maxHp]));
        const cols = plan.map.cols;
        const props = new Set((plan.map.decor ?? []).map((d) => d.r * cols + d.c));
        const chests = new Set(plan.chests.map((c) => cell(c)).map((c) => c.r * cols + c.c));
        const seen = new Set<number>();
        out.enemies.forEach((e, i) => {
          const c = cell(e);
          const k = c.r * cols + c.c;
          expect(plan.map.blocks[k]).toBe('floor');
          expect(seen.has(k)).toBe(false);
          seen.add(k);
          if (e.x === plan.enemies[i]!.x && e.y === plan.enemies[i]!.y) return; // not moved: the layout's own rules hold
          expect(props.has(k)).toBe(false);
          expect(chests.has(k)).toBe(false);
          expect(c).not.toEqual(plan.map.exit);
          expect(fixedEnemy(e)).toBe(false);
          expect(e.x).toBe((c.c + 0.5) * U);
        });
      }
    }
  });

  it('SPAWN SAFE: no enemy but the boss or a mimic starts within CRYPT_SPAWN_SAFE_BLOCKS of the spawn (the layout had ~12% of floors with one)', () => {
    let before = 0;
    for (let seed = 1; seed <= 200; seed++) {
      for (const n of [1, 2, 3]) {
        const plan = generateFloor(seed * 7919, n, 2);
        const sp = cell(plan.map.spawn);
        before += plan.enemies.filter((e) => !fixedEnemy(e) && cheb(cell(e), sp) < CRYPT_SPAWN_SAFE_BLOCKS).length;
        const out = spreadFight(plan, seed * 7919, n);
        for (const e of out.enemies) if (!fixedEnemy(e)) expect(cheb(cell(e), sp)).toBeGreaterThanOrEqual(CRYPT_SPAWN_SAFE_BLOCKS);
      }
    }
    expect(before).toBeGreaterThan(0); // the rule had something to fix
  });

  it('SPREAD: empty fight rooms drop from about a third to about one in ten (fewer enemies than rooms on some floors)', () => {
    let a = { empty: 0, rooms: 0 };
    let b = { empty: 0, rooms: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      for (const n of [1, 2, 3]) {
        const plan = generateFloor(seed * 31, n, 2);
        const x = emptyFightRooms(plan);
        const y = emptyFightRooms(spreadFight(plan, seed * 31, n));
        a = { empty: a.empty + x.empty, rooms: a.rooms + x.rooms };
        b = { empty: b.empty + y.empty, rooms: b.rooms + y.rooms };
      }
    }
    expect(a.empty / a.rooms).toBeGreaterThan(0.2);
    expect(b.empty / b.rooms).toBeLessThan(0.12);
  });

  it('is deterministic and never touches a run without life (the simulation and old runs play as before)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 30 }), fc.integer({ min: 1, max: 3 }), (seed, n) => {
        const plan = generateFloor(seed, n, 2);
        expect(spreadFight(plan, seed, n)).toEqual(spreadFight(plan, seed, n));
      }),
      { numRuns: 25 },
    );
    const plain = newRun({ seed: 77, round: 2, xp: 0, gear: [], potions: 0 });
    expect(plain.enemies).toEqual(generateFloor(77, 1, 2).enemies);
    const life = newRun({ seed: 77, round: 2, xp: 0, gear: [], potions: 0, life: true });
    expect(life.enemies).toEqual(spreadFight(generateFloor(77, 1, 2), 77, 1).enemies);
  });

  it('the next floor of a life run is spread too (deeper)', () => {
    let r = newRun({ seed: 4242, round: 2, xp: 0, gear: [], potions: 0, life: true });
    r = { ...r, status: 'exit_choice' };
    const next = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(next.floor).toBe(2);
    const sp = cell(next.map.spawn);
    for (const e of next.enemies) if (!fixedEnemy(e)) expect(cheb(cell(e), sp)).toBeGreaterThanOrEqual(CRYPT_SPAWN_SAFE_BLOCKS);
    expect(next.enemies.map((e) => e.kind).sort()).toEqual(generateFloor(4242, 2, 2).enemies.map((e) => e.kind).sort());
  });
});
