// D17 CRYPT 3 (bossPhases.ts): the Bone King fights in three phases by hp thirds, his armour falls off, every move is telegraphed
// and can be walked out of or rolled through.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ATTACK_REACH,
  BOSS_ARMOR_PIECES,
  BOSS_EXPOSED_PLUS,
  BOSS_RAIN_RADIUS_PX,
  BOSS_RAIN_SPREAD_PX,
  BOSS_RAIN_WINDUP_MS,
  BOSS_SLAM_HIT,
  BOSS_SLAM_RADIUS_PX,
  BOSS_SLAM_WINDUP_MS,
  BOSS_STAGGER_MS,
  DODGE_COOLDOWN_MS,
  DODGE_SAFE_MS,
  DUNGEON_BLOCK,
  PLAYER_DUNGEON_SPEED,
} from '../config.ts';
import { seededRng } from '../rng.ts';
import { bossExposedPlus, bossMoveReaches, bossNextMove, bossPhaseOf, type BossState } from './bossPhases.ts';
import { newRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { step, windupProgressOf } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const U = DUNGEON_BLOCK;
const KING = 1;

/** The player at the spawn (80, 80), the king one block east; phases on unless `phases` is false. */
function kingRun(o: { hp?: number; boss?: BossState; phases?: boolean; attack?: number } = {}): DungeonRun {
  const r = testRun({ enemies: [{ ...enemyAt(KING, 80 + U, 80, 'bone_king'), ...(o.hp !== undefined ? { hp: o.hp } : {}), ...(o.boss ? { boss: o.boss } : {}) }] });
  const a = o.attack ?? 6;
  return { ...r, ...(o.phases === false ? {} : { bossPhases: true as const }), player: { ...r.player, attackMin: a, attackMax: a } };
}

const king = (r: DungeonRun) => r.enemies.find((e) => e.id === KING)!;
/** Steps `ms` in 100 ms steps (inputs at the first), all events gathered. */
function run(r0: DungeonRun, ms: number, inputs: DungeonInput[] = [], seed = 1): { r: DungeonRun; ev: RunEvent[] } {
  const rng = seededRng(seed);
  let r = step(r0, inputs, 0, rng);
  const ev: RunEvent[] = [...r.events];
  for (let t = 0; t < ms; t += 100) {
    r = step(r, [], 100, rng);
    ev.push(...r.events);
  }
  return { r, ev };
}
const hurt = (ev: RunEvent[]) => ev.filter((e) => e.t === 'enemy_hit').reduce((s, e) => s + (e.t === 'enemy_hit' ? e.damage : 0), 0);

describe('D17 boss phases: thirds and armour', () => {
  it('phase by hp thirds (60 hp: 40 and 20)', () => {
    expect([60, 41, 40, 21, 20, 1].map((hp) => bossPhaseOf(hp, 60))).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it('a run without the switch keeps the old king (no phase, no armour falling)', () => {
    const { r, ev } = run(kingRun({ hp: 42, phases: false }), 0, [{ t: 'click_enemy', id: KING }]);
    expect(king(r).hp).toBe(36);
    expect(king(r).boss).toBeUndefined();
    expect(ev.some((e) => e.t === 'boss_phase')).toBe(false);
  });

  it('a hit across 2/3 starts phase 2: the pauldrons fall, the wind-up is dropped, he staggers', () => {
    const r0 = kingRun({ hp: 42 });
    const wound = { ...r0, enemies: [{ ...king(r0), windupMs: 300 }] };
    const { r, ev } = run(wound, 0, [{ t: 'click_enemy', id: KING }]);
    expect(ev).toContainEqual({ t: 'boss_phase', enemyId: KING, phase: 2, pieces: [...BOSS_ARMOR_PIECES[2]] });
    expect(king(r).boss).toMatchObject({ phase: 2, staggerMs: BOSS_STAGGER_MS, off: [...BOSS_ARMOR_PIECES[2]] });
    expect(king(r).windupMs).toBe(0);
  });

  it('one big hit across both thirds drops all the armour at once (phase 3)', () => {
    const { r, ev } = run(kingRun({ hp: 42, attack: 25 }), 0, [{ t: 'click_enemy', id: KING }]);
    expect(ev).toContainEqual({ t: 'boss_phase', enemyId: KING, phase: 3, pieces: [...BOSS_ARMOR_PIECES[2], ...BOSS_ARMOR_PIECES[3]] });
    expect(king(r).boss?.off).toEqual([...BOSS_ARMOR_PIECES[2], ...BOSS_ARMOR_PIECES[3]]);
  });

  it('without armour he takes more per hit (phase 2 +1, phase 3 +2); never another enemy', () => {
    for (const phase of [2, 3] as const) {
      const r0 = kingRun({ hp: phase === 2 ? 38 : 18, boss: { phase, n: 0, staggerMs: 0, off: [] } });
      const { r } = run(r0, 0, [{ t: 'click_enemy', id: KING }]);
      expect(king(r0).hp - king(r).hp).toBe(6 + (BOSS_EXPOSED_PLUS[phase - 1] ?? 0));
    }
    expect(bossExposedPlus({ bossPhases: true }, { kind: 'skeleton', boss: { phase: 3, n: 0, staggerMs: 0, off: [] } })).toBe(0);
  });

  it('he does nothing while staggered, then his phase moves follow the pattern', () => {
    const r0 = kingRun({ hp: 38, boss: { phase: 2, n: 0, staggerMs: BOSS_STAGGER_MS, off: [] } });
    const quiet = run(r0, BOSS_STAGGER_MS - 100);
    expect(quiet.ev.some((e) => e.t === 'windup' || e.t === 'boss_move')).toBe(false);
    expect(bossNextMove({ phase: 2, n: 0, staggerMs: 0, off: [] })).toBe('slam');
    expect(bossNextMove({ phase: 2, n: 1, staggerMs: 0, off: [] })).toBe('melee');
    expect(bossNextMove({ phase: 3, n: 0, staggerMs: 0, off: [] })).toBe('rain');
    expect(bossNextMove(undefined)).toBe('melee');
  });

  it('killing him in phase 3 still ends the run as before (boss banked)', () => {
    const { r, ev } = run(kingRun({ hp: 5, boss: { phase: 3, n: 0, staggerMs: 0, off: [] } }), 0, [{ t: 'click_enemy', id: KING }]);
    expect(r.bossDefeated).toBe(true);
    expect(ev.some((e) => e.t === 'boss_banked')).toBe(true);
  });
});

describe('D17 boss moves are telegraphed and avoidable', () => {
  const p2 = (): DungeonRun => kingRun({ hp: 38, boss: { phase: 2, n: 0, staggerMs: 0, off: [] } });

  it('the slam: telegraphed (windup + boss_move), it hits a player who stays', () => {
    const { ev } = run(p2(), BOSS_SLAM_WINDUP_MS + 100);
    const mv = ev.find((e) => e.t === 'boss_move');
    expect(mv).toMatchObject({ move: 'slam', ms: BOSS_SLAM_WINDUP_MS });
    const dmg = hurt(ev);
    expect(dmg).toBeGreaterThanOrEqual(BOSS_SLAM_HIT[0]);
    expect(dmg).toBeLessThanOrEqual(BOSS_SLAM_HIT[1]);
  });

  it('the slam misses a player who walks away when it starts', () => {
    const start = run(p2(), 100);
    expect(start.ev.some((e) => e.t === 'boss_move')).toBe(true);
    const { ev } = run(start.r, BOSS_SLAM_WINDUP_MS, [{ t: 'click_point', x: 80, y: 80 + 8 * U }]);
    expect(hurt(ev)).toBe(0);
    expect(ev.some((e) => e.t === 'boss_land' && e.move === 'slam')).toBe(true);
  });

  it('the slam lands where it began, also when he was pushed off that spot', () => {
    const { r } = run(p2(), 100);
    const king = r.enemies.find((e) => e.kind === 'bone_king')!;
    const at = { x: king.x, y: king.y };
    const pushed = { ...r, enemies: r.enemies.map((e) => (e.id === king.id ? { ...e, x: e.x + 20 } : e)) };
    const { ev } = run(pushed, BOSS_SLAM_WINDUP_MS);
    expect(ev.find((e) => e.t === 'boss_land')).toMatchObject({ move: 'slam', ...at });
  });

  it('the slam misses a player who rolls just before it lands (the roll safe window)', () => {
    let { r } = run(p2(), 100);
    const rng = seededRng(3);
    while (king(r).windupMs > DODGE_SAFE_MS - 100) r = step(r, [], 100, rng);
    // A roll toward the king: it stays inside the ring, only the safe window saves it.
    const { ev } = run(r, 400, [{ t: 'dodge', dx: 1, dy: 0 }]);
    expect(ev.some((e) => e.t === 'dodged')).toBe(true);
    expect(hurt(ev)).toBe(0);
  });

  it('the rain marks the player spot; stepping off sideways is safe, staying is hit', () => {
    const r0 = kingRun({ hp: 18, boss: { phase: 3, n: 0, staggerMs: 0, off: [] } });
    const start = run(r0, 100);
    const mv = start.ev.find((e) => e.t === 'boss_move');
    if (mv?.t !== 'boss_move') throw new Error('no rain');
    expect(mv.move).toBe('rain');
    expect(mv.spots?.[0]).toEqual({ x: 80, y: 80 });
    const stay = run(start.r, BOSS_RAIN_WINDUP_MS);
    expect(hurt(stay.ev)).toBeGreaterThan(0);
    // Away from every circle: across the line of the circles.
    const o = mv.spots![1] ?? { x: 80 + BOSS_RAIN_SPREAD_PX, y: 80 };
    const len = Math.hypot(o.x - 80, o.y - 80) || 1;
    let side = { x: 80 - ((o.y - 80) / len) * 2 * U, y: 80 + ((o.x - 80) / len) * 2 * U };
    if (side.x < 48 || side.y < 48) side = { x: 80 + ((o.y - 80) / len) * 2 * U, y: 80 - ((o.x - 80) / len) * 2 * U };
    const go = run(start.r, BOSS_RAIN_WINDUP_MS, [{ t: 'click_point', x: side.x, y: side.y }]);
    expect(hurt(go.ev)).toBe(0);
  });

  it('the client tell reads the move wind-up (0 at the start, about 1 when it lands)', () => {
    const { r } = run(p2(), 100);
    expect(windupProgressOf(r, king(r))).toBeCloseTo(0, 5);
    const later = run(r, BOSS_SLAM_WINDUP_MS - 200).r;
    expect(windupProgressOf(later, king(later))).toBeGreaterThan(0.8);
  });

  it('never unavoidable: every move lasts longer than the roll cooldown, and walking out takes less than its wind-up', () => {
    for (const ms of [BOSS_SLAM_WINDUP_MS, BOSS_RAIN_WINDUP_MS]) expect(ms).toBeGreaterThan(DODGE_COOLDOWN_MS);
    expect((PLAYER_DUNGEON_SPEED * BOSS_SLAM_WINDUP_MS) / 1000).toBeGreaterThan(BOSS_SLAM_RADIUS_PX); // even from his feet
    expect((PLAYER_DUNGEON_SPEED * BOSS_RAIN_WINDUP_MS) / 1000).toBeGreaterThan(2 * BOSS_RAIN_RADIUS_PX);
    // He starts a slam only from ATTACK_REACH: the ring always covers where the player stands then (a real threat, not a random one).
    expect(BOSS_SLAM_RADIUS_PX).toBeGreaterThan(ATTACK_REACH);
  });

  it('property: from any spot in reach, walking straight away from him at the slam start is never hit', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 359 }), fc.integer({ min: 20, max: 38 }), (deg, dist) => {
        const a = (deg * Math.PI) / 180;
        const kx = 5.5 * U;
        const ky = 5.5 * U;
        const at = { x: kx + Math.cos(a) * dist, y: ky + Math.sin(a) * dist };
        const r0 = testRun({ at, enemies: [{ ...enemyAt(KING, kx, ky, 'bone_king'), hp: 38, boss: { phase: 2, n: 0, staggerMs: 0, off: [] } }] });
        const start = run({ ...r0, bossPhases: true }, 100);
        if (!start.ev.some((e) => e.t === 'boss_move')) return true; // (moved out of reach before it started: fine)
        const far = { x: kx + Math.cos(a) * 200, y: ky + Math.sin(a) * 200 };
        const clamp = (v: number) => Math.min(10 * U - 8, Math.max(U + 8, v));
        const { ev } = run(start.r, BOSS_SLAM_WINDUP_MS, [{ t: 'click_point', x: clamp(far.x), y: clamp(far.y) }]);
        // Walls may stop the walk short (the target is clamped into the room): then only a spot still inside the ring may be hit.
        return hurt(ev) === 0 || !bossMoveReaches('slam', { at: { x: kx, y: ky } }, { x: kx, y: ky }, { x: clamp(far.x), y: clamp(far.y) });
      }),
      { numRuns: 60 },
    );
  });

  it('a life run started with the switch fights in phases; the switch off (or no life) does not', () => {
    expect(newRun({ seed: 2, round: 2, xp: 0, gear: [], potions: 0, life: true }).bossPhases).toBe(true);
    expect(newRun({ seed: 2, round: 2, xp: 0, gear: [], potions: 0, life: true, bossPhases: false }).bossPhases).toBeUndefined();
    expect(newRun({ seed: 2, round: 2, xp: 0, gear: [], potions: 0 }).bossPhases).toBeUndefined();
  });
});
