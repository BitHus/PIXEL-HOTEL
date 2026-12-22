import { describe, expect, it } from 'vitest';
import { COMBO_WINDOW_MS, ENEMY_STOP_PX, FIGHT2_STOP_PX, FINISHER_MULT, FINISHER_PUSH_PX, FINISHER_REACH, FINISHER_RECOVER_MS, HIT_PUSH_PX, PLAYER_ATTACK_COOLDOWN_MS, PLAYER_ATTACK_REACH, STAGGER_MS, ENEMY_MISS_RANGE } from '../config.ts';
import { seededRng } from '../rng.ts';
import { comboStepOf, finisherDamage, finisherTargets, nextComboStep, staggerMsOf } from './fight2.ts';
import { blockCenter } from './grid.ts';
import { newCaveRun, newDigRun, newMineRun, newRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { FIGHT2_ENABLED } from '../config.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { startMine, startRun } from './bank.ts';
import { distance, step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

type Hit = Extract<RunEvent, { t: 'hit' }>;
const at = blockCenter(5, 5);
const f2 = (o: Parameters<typeof testRun>[0]): DungeonRun => ({ ...testRun(o), fight2: true });
/** Plays `ms` in 100 ms steps (inputs on the first step), collecting every event. */
function play(r: DungeonRun, ms: number, inputs: DungeonInput[] = [], seed = 1): { r: DungeonRun; ev: RunEvent[] } {
  const rng = seededRng(seed);
  const ev: RunEvent[] = [];
  for (let t = 0; t < ms; t += 100) {
    r = step(r, t === 0 ? inputs : [], 100, rng);
    ev.push(...r.events);
  }
  return { r, ev };
}
const hitsOf = (ev: RunEvent[]): Hit[] => ev.filter((e): e is Hit => e.t === 'hit');

describe('C1 fight 2: the combo', () => {
  it('a hit inside the window is the next step, outside it step 1, after 3 comes 1', () => {
    expect(comboStepOf({}, 0)).toBe(1);
    expect(comboStepOf({ combo: { step: 1, at: 1000 } }, 1000 + COMBO_WINDOW_MS)).toBe(2);
    expect(comboStepOf({ combo: { step: 2, at: 1000 } }, 1350)).toBe(3);
    expect(comboStepOf({ combo: { step: 1, at: 1000 } }, 1001 + COMBO_WINDOW_MS)).toBe(1);
    expect(comboStepOf({ combo: { step: 3, at: 1000 } }, 1100)).toBe(1);
  });

  it('holding the button walks 1, 2, 3, 1 ... and the finisher rests longer', () => {
    const { r, ev } = play(f2({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 500)] }), 3000, [{ t: 'attack', id: 1, hold: true }]);
    const steps = hitsOf(ev).map((h) => h.step);
    expect(steps.slice(0, 7)).toEqual([1, 2, 3, 1, 2, 3, 1]);
    expect(hitsOf(ev).filter((h) => h.finisher).length).toBe(steps.filter((s) => s === 3).length);
    expect(r.player.combo).toBeDefined();
    expect(nextComboStep(r, r.player.combo!.at + 100)).toBe(((r.player.combo!.step % 3) + 1) as 1 | 2 | 3);
  });

  it('single taps slower than the window never reach the finisher', () => {
    let r = f2({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 500)] });
    const all: RunEvent[] = [];
    for (let i = 0; i < 4; i++) {
      const out = play(r, COMBO_WINDOW_MS + 200, [{ t: 'attack', id: 1 }]);
      r = out.r;
      all.push(...out.ev);
    }
    expect(hitsOf(all).map((h) => h.step)).toEqual([1, 1, 1, 1]);
  });

  it('the finisher does the rolled damage x FINISHER_MULT rounded up (one roll)', () => {
    expect(finisherDamage(5)).toBe(Math.ceil(5 * FINISHER_MULT));
    const r0 = f2({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 500)] });
    r0.player.attackMin = r0.player.attackMax = 5;
    const { ev } = play(r0, 1500, [{ t: 'attack', id: 1, hold: true }]);
    expect(hitsOf(ev).slice(0, 3).map((h) => h.damage)).toEqual([5, 5, 8]);
    // The third hit lands 2 cooldowns after the first; the fourth waits the recover on top (it also has to step back in).
    const times = (() => {
      let r = f2({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 500)] });
      const rng = seededRng(1);
      const out: number[] = [];
      for (let t = 0; t < 2500; t += 100) {
        r = step(r, t === 0 ? [{ t: 'attack', id: 1, hold: true }] : [], 100, rng);
        if (r.events.some((e) => e.t === 'hit')) out.push(r.player.attackReadyAt);
      }
      return out;
    })();
    expect(times[2]! - times[1]!).toBe(PLAYER_ATTACK_COOLDOWN_MS + FINISHER_RECOVER_MS);
  });
});

describe('C1 fight 2: the finisher cleaves', () => {
  it('hits two inside the cone and the reach, not the one behind the player nor the one too far', () => {
    const target = enemyAt(1, at.x + 30, at.y, 'slime', 500);
    const beside = enemyAt(2, at.x + 28, at.y + 20, 'slime', 500);
    const behind = enemyAt(3, at.x - 30, at.y, 'slime', 500);
    const far = enemyAt(4, at.x + FINISHER_REACH + 30, at.y, 'slime', 500);
    expect(finisherTargets(f2({ at, enemies: [target, beside, behind, far] }), target).map((e) => e.id)).toEqual([1, 2]);
    const r = f2({ at, enemies: [target, beside, behind] });
    const { ev } = play(r, 1000, [{ t: 'attack', id: 1, hold: true }]);
    const fin = hitsOf(ev).find((h) => h.finisher)!;
    expect(fin.ids).toEqual([1, 2]);
    const cleave = hitsOf(ev).filter((h) => h.cleave);
    expect(cleave.map((h) => h.enemyId)).toEqual([2]);
    expect(cleave[0]!.damage).toBe(fin.damage);
    expect(hitsOf(ev).some((h) => h.enemyId === 3)).toBe(false);
  });

  it('draws ONE damage roll for the hit, however many it hits (the rng order stays that of one target)', () => {
    const one = f2({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 500)] });
    const two = f2({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'slime', 500), enemyAt(2, at.x + 28, at.y + 20, 'slime', 500)] });
    // Slimes wander on rng, so compare only the primary's damage rolls of the first three hits (before any enemy tick rng differs).
    const a = hitsOf(play(one, 800, [{ t: 'attack', id: 1, hold: true }]).ev).filter((h) => h.enemyId === 1 && !h.cleave);
    const b = hitsOf(play(two, 800, [{ t: 'attack', id: 1, hold: true }]).ev).filter((h) => h.enemyId === 1 && !h.cleave);
    expect(b[0]!.damage).toBe(a[0]!.damage);
  });
});

describe('C1 fight 2: real knockback and stagger', () => {
  it('a plain hit pushes HIT_PUSH_PX, the finisher FINISHER_PUSH_PX, straight away from the player', () => {
    const r0 = f2({ at, enemies: [enemyAt(1, at.x + 30, at.y, 'skeleton', 500)] });
    const a = step(r0, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(hitsOf(a.events)).toHaveLength(1);
    expect(a.enemies[0]!.x).toBeCloseTo(at.x + 30 + HIT_PUSH_PX, 6);
    const r1: DungeonRun = { ...r0, player: { ...r0.player, combo: { step: 2, at: 0 } } };
    const b = step(r1, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(hitsOf(b.events)[0]!.finisher).toBe(true);
    expect(b.enemies[0]!.x).toBeCloseTo(at.x + 30 + FINISHER_PUSH_PX, 6);
    expect(b.enemies[0]!.y).toBeCloseTo(at.y, 6);
  });

  it('the push stops at a wall (never ends inside one)', () => {
    const p = blockCenter(9, 5); // the room's floor ends at column 10; the wall starts at x 352
    const r0 = f2({ at: p, enemies: [enemyAt(1, p.x + 30, p.y, 'skeleton', 500)] });
    const r1: DungeonRun = { ...r0, player: { ...r0.player, combo: { step: 2, at: 0 } } };
    const b = step(r1, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(b.enemies[0]!.x).toBeLessThan(11 * 32);
    expect(b.enemies[0]!.x).toBeGreaterThan(p.x + 30);
    expect(b.enemies[0]!.x).toBeLessThan(p.x + 30 + FINISHER_PUSH_PX);
  });

  it('the finisher breaks a running wind-up and the enemy reels STAGGER_MS: no walk, no attack', () => {
    const e = { ...enemyAt(1, at.x + 30, at.y, 'skeleton', 500), windupMs: 400 };
    const r0 = f2({ at, enemies: [e] });
    const r1: DungeonRun = { ...r0, player: { ...r0.player, combo: { step: 2, at: 0 } } };
    let r = step(r1, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(r.enemies[0]!.windupMs).toBe(0);
    const x = r.enemies[0]!.x;
    const ev: RunEvent[] = [];
    const rng = seededRng(2);
    for (let t = 100; t < STAGGER_MS; t += 100) {
      r = step(r, [], 100, rng);
      ev.push(...r.events);
      expect(r.enemies[0]!.x).toBe(x);
    }
    expect(ev.some((v) => v.t === 'enemy_hit' || v.t === 'windup' || v.t === 'enemy_miss')).toBe(false);
    const after: RunEvent[] = [];
    for (let t = 0; t < 600; t += 100) {
      r = step(r, [], 100, rng);
      after.push(...r.events);
    }
    expect(r.enemies[0]!.staggerMs).toBeUndefined();
    expect(r.enemies[0]!.x < x || after.some((v) => v.t === 'windup')).toBe(true); // it acts again
  });

  it('a plain hit does not break a wind-up', () => {
    const e = { ...enemyAt(1, at.x + 30, at.y, 'skeleton', 500), windupMs: 400 };
    const r = step(f2({ at, enemies: [e] }), [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(r.enemies[0]!.windupMs).toBe(300);
    expect(r.enemies[0]!.staggerMs).toBeUndefined();
  });

  it('the Bone King in his armour neither moves nor reels; an elder reels half as long; ranged and new mobs never', () => {
    expect(staggerMsOf({}, { kind: 'bone_king' })).toBe(0);
    expect(staggerMsOf({ bossPhases: true }, { kind: 'bone_king', boss: { phase: 1 } as never })).toBe(0);
    expect(staggerMsOf({ bossPhases: true }, { kind: 'bone_king', boss: { phase: 2 } as never })).toBe(STAGGER_MS / 2);
    expect(staggerMsOf({}, { kind: 'skeleton', elder: true })).toBe(STAGGER_MS / 2);
    expect(staggerMsOf({}, { kind: 'skeleton' })).toBe(STAGGER_MS);
    expect(staggerMsOf({}, { kind: 'ash_bowman' })).toBe(0);
    expect(staggerMsOf({}, { kind: 'tomb_ram' })).toBe(0);
    const king = { ...enemyAt(1, at.x + 30, at.y, 'bone_king', 500), windupMs: 400 };
    const r0 = f2({ at, enemies: [king] });
    const r1: DungeonRun = { ...r0, player: { ...r0.player, combo: { step: 2, at: 0 } } };
    const r = step(r1, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(hitsOf(r.events)[0]!.finisher).toBe(true);
    expect(r.enemies[0]!.x).toBe(at.x + 30);
    expect(r.enemies[0]!.windupMs).toBe(300);
    expect(r.enemies[0]!.staggerMs).toBeUndefined();
  });

  it('enemies stop FIGHT2_STOP_PX away: inside the player reach and under the miss range', () => {
    expect(FIGHT2_STOP_PX).toBeLessThan(PLAYER_ATTACK_REACH);
    expect(FIGHT2_STOP_PX).toBeLessThan(ENEMY_MISS_RANGE);
    const mk = (): DungeonRun => testRun({ at, enemies: [enemyAt(1, at.x + 100, at.y, 'skeleton', 500)] });
    const close = (r: DungeonRun): number => {
      const rng = seededRng(3);
      let min = 999;
      for (let t = 0; t < 4000; t += 100) {
        r = step(r, [], 100, rng);
        min = Math.min(min, distance(r.enemies[0]!, r.player));
      }
      return min;
    };
    expect(close({ ...mk(), fight2: true })).toBeCloseTo(FIGHT2_STOP_PX, 6);
    expect(close(mk())).toBeCloseTo(ENEMY_STOP_PX, 6);
  });
});

describe('C1 fight 2: only a run started with the switch', () => {
  it('newRun sets the mark only when asked; a crypt run without it has no combo, no push, no stagger', () => {
    expect(newRun({ seed: 3, xp: 0, gear: [], potions: 0 }).fight2).toBeUndefined();
    expect(newRun({ seed: 3, xp: 0, gear: [], potions: 0, fight2: true }).fight2).toBe(true);
    expect(newRun({ seed: 3, xp: 0, gear: [], potions: 0, fight2: true, life: true }).fight2).toBe(true);
    const { r, ev } = play(testRun({ at, enemies: [enemyAt(1, at.x + 24, at.y, 'skeleton', 500)] }), 2000, [{ t: 'attack', id: 1, hold: true }]);
    expect(hitsOf(ev).length).toBeGreaterThan(4);
    for (const h of hitsOf(ev)) expect(Object.keys(h).sort()).toEqual(['damage', 'enemyId', 't']);
    expect(r.player.combo).toBeUndefined();
    expect(r.enemies[0]!.staggerMs).toBeUndefined();
    expect(r.enemies[0]!.x).toBe(at.x + 24);
  });

  it('the mine never gets the new hit rules, not even when asked; a crypt run from the bank follows the switch', () => {
    const o = { seed: 3, xp: 0, gear: [], potions: 0, fight2: true } as const;
    expect(newDigRun(o).fight2).toBeUndefined();
    expect(newCaveRun(o).fight2).toBeUndefined();
    expect(newMineRun({ ...o, visit: 1 }).fight2).toBeUndefined();
    const game = createNewPlayer();
    expect(startRun(game, 5, 1).run.fight2).toBe(FIGHT2_ENABLED ? true : undefined);
    const mine = startMine({ ...game, player: { ...game.player, level: 5 } }, 5);
    expect(mine?.run.fight2).toBeUndefined();
  });

  it('is deterministic: the same seed and inputs give the same run', () => {
    const go = (): string => {
      let r = newRun({ seed: 11, xp: 0, gear: [], potions: 0, fight2: true, life: true, dodge: true, mobs: true });
      const rng = seededRng(5);
      const log: string[] = [];
      for (let t = 0; t < 30000; t += 100) {
        const near = r.enemies.reduce<DungeonRun['enemies'][number] | null>((b, e) => (!b || distance(e, r.player) < distance(b, r.player) ? e : b), null);
        const inputs: DungeonInput[] = t % 500 === 0 && near ? [{ t: 'click_enemy', id: near.id } as DungeonInput, { t: 'attack', id: near.id, hold: true }] : [];
        r = step(r, inputs, 100, rng);
        log.push(JSON.stringify(r.events));
      }
      return `${log.join('|')}#${JSON.stringify(r.player)}#${JSON.stringify(r.enemies)}`;
    };
    expect(go()).toBe(go());
  });
});
