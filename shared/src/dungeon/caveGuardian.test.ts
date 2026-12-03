import { describe, expect, it } from 'vitest';
import { CAVE_COLS, CAVE_GUARDIAN_ADDS, CAVE_GUARDIAN_EVERY, CAVE_GUARDIAN_HP_MULT, CAVE_LODE_MAX, CAVE_LODE_MIN, ENEMIES, PICKAXE_COOLDOWN_MS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { generateCaveFloor } from './caveGen.ts';
import { guardianBlocksLadder, guardianPhase, guardianStep, livingGuardian } from './caveGuardian.ts';
import { enemyHp } from './layoutCommon.ts';
import { getLootTable } from './loot.ts';
import { getMineBlock } from './mineBlocks.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';

const SEEDS = Array.from({ length: 30 }, (_, i) => 900 + i * 37);
const cr = (seed: number, depth: number): DungeonRun => newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth });

describe('GP3-8 lode veins', () => {
  it('depth 1 has none; from depth 2 connected veins of CAVE_LODE_MIN..MAX nodes of one ore kind (two from depth 6)', () => {
    for (const seed of SEEDS) {
      expect(generateCaveFloor(seed, 1).lodes).toEqual([]);
      for (const depth of [2, 4, 6, 9]) {
        const p = generateCaveFloor(seed, depth);
        expect(p.lodes.length).toBeLessThanOrEqual(depth >= 6 ? 2 : 1);
        for (const vein of p.lodes) {
          expect(vein.length).toBeGreaterThanOrEqual(CAVE_LODE_MIN);
          expect(vein.length).toBeLessThanOrEqual(CAVE_LODE_MAX);
          const kind = p.dig!.kinds[vein[0]!]!;
          expect(kind).not.toBe('');
          expect(getMineBlock(kind as never).filler).not.toBe(true);
          for (const c of vein) expect(p.dig!.kinds[c]).toBe(kind);
          const seen = new Set([vein[0]!]);
          const stack = [vein[0]!];
          while (stack.length) {
            const c = stack.pop()!;
            for (const n of [c + 1, c - 1, c + CAVE_COLS, c - CAVE_COLS]) {
              if (vein.includes(n) && !seen.has(n)) {
                seen.add(n);
                stack.push(n);
              }
            }
          }
          expect(seen.size).toBe(vein.length);
        }
      }
    }
  });
  it('most floors from depth 2 have a vein; the ladder never hides in one', () => {
    let withVein = 0;
    for (const seed of SEEDS) {
      const p = generateCaveFloor(seed, 3);
      if (p.lodes.length > 0) withVein++;
      for (const v of generateCaveFloor(seed, 7).lodes) expect(v.includes(generateCaveFloor(seed, 7).ladder)).toBe(false);
    }
    expect(withVein).toBeGreaterThanOrEqual(SEEDS.length * 0.7);
  });
});

describe('GP3-8 cave guardian', () => {
  it('only on every CAVE_GUARDIAN_EVERY-th depth: one enemy of an existing kind with more hp, next to the ladder rock, on free floor', () => {
    for (const seed of SEEDS) {
      for (let depth = 1; depth <= 10; depth++) {
        const p = generateCaveFloor(seed, depth);
        if (depth % CAVE_GUARDIAN_EVERY !== 0) {
          expect(p.dig!.guardian).toBeUndefined();
          continue;
        }
        const g = p.dig!.guardian!;
        const e = p.enemies.find((x) => x.id === g.id)!;
        expect(e.kind).toBe('skeleton');
        expect(e.maxHp).toBe(enemyHp('skeleton', depth) * CAVE_GUARDIAN_HP_MULT);
        expect(e.maxHp).toBeGreaterThan(ENEMIES.skeleton.hp);
        const cell = Math.floor(e.y / 32) * CAVE_COLS + Math.floor(e.x / 32);
        expect(p.dig!.kinds[cell]).toBe('');
        const dist = Math.abs((cell % CAVE_COLS) - (p.ladder % CAVE_COLS)) + Math.abs(Math.floor(cell / CAVE_COLS) - Math.floor(p.ladder / CAVE_COLS));
        expect(dist).toBe(1);
        expect(new Set(p.enemies.map((x) => x.id)).size).toBe(p.enemies.length);
      }
    }
  });
  it('is deterministic for a seed and depth', () => {
    expect(generateCaveFloor(77, 5).dig!.guardian).toEqual(generateCaveFloor(77, 5).dig!.guardian);
    expect(generateCaveFloor(77, 5).enemies).toEqual(generateCaveFloor(77, 5).enemies);
  });
  it('phases by hp left: 1 above 2/3, 2 above 1/3, else 3', () => {
    expect(guardianPhase(30, 30)).toBe(1);
    expect(guardianPhase(19, 30)).toBe(2);
    expect(guardianPhase(10, 30)).toBe(3);
    expect(guardianPhase(0, 30)).toBe(3);
  });
  it('the ladder rock cannot be dug while it lives', () => {
    let r = cr(5, 5);
    const g = livingGuardian(r)!;
    expect(guardianBlocksLadder(r)).toBe(true);
    const lc = r.dig!.ladder!;
    const col = lc % CAVE_COLS;
    const row = Math.floor(lc / CAVE_COLS);
    const s = seededRng(1);
    r = { ...r, player: { ...r.player, x: g.x, y: g.y + 32, hp: 9999 }, enemies: r.enemies.map((e) => (e.id === g.id ? { ...e, cooldownMs: 999999 } : e)) };
    r = step(r, [{ t: 'click_dig', c: col, r: row }], 0, s);
    for (let k = 0; k < 8; k++) r = step(r, [{ t: 'click_dig', c: col, r: row }], PICKAXE_COOLDOWN_MS, s);
    expect(r.dig!.kinds[lc]).not.toBe('');
  });
  it('phase 2 and 3 each call CAVE_GUARDIAN_ADDS slimes once; the reward table is an existing one without gold or gems', () => {
    const r = cr(5, 5);
    const g = livingGuardian(r)!;
    const n0 = r.enemies.length;
    r.enemies = r.enemies.map((e) => (e.id === g.id ? { ...e, hp: Math.floor(e.maxHp * 0.5) } : e));
    guardianStep(r);
    expect(r.dig!.guardian!.phase).toBe(2);
    expect(r.enemies.length).toBe(n0 + CAVE_GUARDIAN_ADDS);
    guardianStep(r);
    expect(r.enemies.length).toBe(n0 + CAVE_GUARDIAN_ADDS);
    r.enemies = r.enemies.map((e) => (e.id === g.id ? { ...e, hp: 1 } : e));
    guardianStep(r);
    expect(r.dig!.guardian!.phase).toBe(3);
    expect(r.enemies.length).toBe(n0 + 2 * CAVE_GUARDIAN_ADDS);
    expect(r.events.filter((e) => e.t === 'guardian_phase').length).toBe(2);
    for (const d of getLootTable('skeleton').drops) expect(['gold', 'gems']).not.toContain(d.item);
  });
  it('killing it drops the reward once, sets done and opens the ladder rock', () => {
    let r = cr(5, 5);
    const g = livingGuardian(r)!;
    r = { ...r, enemies: r.enemies.map((e) => (e.id === g.id ? { ...e, hp: 1, cooldownMs: 999999 } : e)), player: { ...r.player, x: g.x + 16, y: g.y, hp: 9999 } };
    const s = seededRng(4);
    let downs = 0;
    for (let k = 0; k < 10 && !r.dig!.guardian!.done; k++) {
      r = step(r, [{ t: 'attack', id: g.id }], 400, s);
      downs += r.events.filter((e) => e.t === 'guardian_down').length;
    }
    expect(r.dig!.guardian!.done).toBe(true);
    expect(downs).toBe(1);
    expect(guardianBlocksLadder(r)).toBe(false);
    expect((r.drops ?? []).length + r.bag.slots.length).toBeGreaterThan(0);
    expect((r.drops ?? []).some((d) => d.item === 'gold' || d.item === 'gems')).toBe(false);
  });
});
