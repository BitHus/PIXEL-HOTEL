import { describe, expect, it } from 'vitest';
import { ELDER_ENABLED, ELDER_XP_MULT, ENEMIES } from '../config.ts';
import { seededRng } from '../rng.ts';
import { applyElders, ELDERS, elderHit, elderRestMs, elderSpeedMult, elderTypeOf, elderWander, elderXp, eldersOnFloor } from './elders.ts';
import { generateFloor } from './generate.ts';
import { newRun, type DungeonRun, type Enemy } from './run.ts';
import { step } from './step.ts';
import { B, enemyAt, testRun } from './testRun.ts';

const elder = (e: Enemy): Enemy => {
  const t = elderTypeOf(e.kind)!;
  const hp = Math.ceil(e.maxHp * t.hpMult);
  return { ...e, elder: true, hp, maxHp: hp };
};

describe('C-C elders: the data and the floors', () => {
  it('is on; every elder is a plain kind (slime, skeleton, bat) with more hp, one harder hit and one move', () => {
    expect(ELDER_ENABLED).toBe(true);
    expect(ELDERS.map((x) => x.kind).sort()).toEqual(['bat', 'skeleton', 'slime']);
    for (const t of ELDERS) {
      expect(ENEMIES[t.kind]).toBeDefined();
      expect(t.hpMult).toBeGreaterThan(1);
      expect(t.hitPlus).toBeGreaterThanOrEqual(0);
      expect(t.name.length).toBeGreaterThan(0);
      if (t.move === 'creep') expect(t.speedMult).toBeGreaterThan(1);
      if (t.move === 'quick_rest') expect(t.restMult).toBeLessThan(1);
      if (t.move === 'straight') expect(t.wander).toBe(0);
    }
    expect(elderTypeOf('bone_king')).toBeNull();
    expect(elderTypeOf('tomb_ram')).toBeNull();
  });

  it('floor 1 and 2 hold none, floor 3 and deeper one', () => {
    expect([1, 2, 3, 4].map(eldersOnFloor)).toEqual([0, 0, 1, 1]);
  });

  it('applyElders: same map, chests, ids and places; one plain enemy becomes an elder with more hp; same seed = same result', () => {
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const plan = generateFloor(seed * 131, 3, 2);
      const out = applyElders(plan, seed * 131, 3);
      expect(out.map).toBe(plan.map);
      expect(out.chests).toBe(plan.chests);
      expect(out.enemies.map((e) => [e.id, e.kind, e.x, e.y, e.mimic])).toEqual(plan.enemies.map((e) => [e.id, e.kind, e.x, e.y, e.mimic]));
      const elders = out.enemies.filter((e) => e.elder);
      const pool = plan.enemies.filter((e) => !e.mimic && elderTypeOf(e.kind));
      expect(elders.length).toBe(pool.length > 0 ? 1 : 0);
      for (const e of elders) {
        const before = plan.enemies.find((x) => x.id === e.id)!;
        expect(e.mimic).toBe(false);
        expect(e.maxHp).toBe(Math.ceil(before.maxHp * elderTypeOf(e.kind)!.hpMult));
        expect(e.hp).toBe(e.maxHp);
        seen++;
      }
      expect(applyElders(plan, seed * 131, 3)).toEqual(out);
      // floor 1 holds none: the plan comes back as it was
      const one = generateFloor(seed * 131, 1, 2);
      expect(applyElders(one, seed * 131, 1)).toBe(one);
    }
    expect(seen).toBeGreaterThan(30);
  });

  it('a run without the flag is exactly the run it always was; with it the flag rides along to floor 3', () => {
    const a = newRun({ seed: 99, xp: 0, gear: [], potions: 0 });
    const b = newRun({ seed: 99, xp: 0, gear: [], potions: 0, elders: false });
    expect(b).toEqual(a);
    expect(a.elders).toBeUndefined();
    let r: DungeonRun = newRun({ seed: 99, round: 2, xp: 0, gear: [], potions: 0, elders: true });
    expect(r.elders).toBe(true);
    expect(r.enemies.some((e) => e.elder)).toBe(false); // floor 1: none
    for (let f = 2; f <= 3; f++) {
      r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(f));
      expect(r.floor).toBe(f);
      expect(r.enemies.filter((e) => e.elder).length).toBe(f === 3 ? 1 : 0);
    }
  });
});

describe('C-C elders: how they fight', () => {
  it('the pure helpers: one harder hit, the one changed move, double xp; a plain enemy is unchanged', () => {
    const sk = elder(enemyAt(1, 0, 0, 'skeleton'));
    const sl = elder(enemyAt(2, 0, 0, 'slime'));
    const bat = elder(enemyAt(3, 0, 0, 'bat'));
    const plain = enemyAt(4, 0, 0, 'skeleton');
    expect(elderHit(sk, 3)).toBe(3 + elderTypeOf('skeleton')!.hitPlus);
    expect(elderHit(plain, 3)).toBe(3);
    expect(elderRestMs(sk)).toBe(Math.round(ENEMIES.skeleton.attackEveryMs * elderTypeOf('skeleton')!.restMult!));
    expect(elderRestMs(plain)).toBe(ENEMIES.skeleton.attackEveryMs);
    expect(elderRestMs(sl)).toBe(ENEMIES.slime.attackEveryMs); // not its move
    expect(elderSpeedMult(sl)).toBe(elderTypeOf('slime')!.speedMult);
    expect(elderSpeedMult(sk)).toBe(1);
    expect(elderWander(bat)).toBe(0);
    expect(elderWander(enemyAt(5, 0, 0, 'bat'))).toBe(ENEMIES.bat.randomMoveChance);
    expect(elderXp(sk, 5)).toBe(5 * ELDER_XP_MULT);
    expect(elderXp(plain, 5)).toBe(5);
  });

  it('a Grave Elder at the end of its wind-up hits one harder and rests shorter', () => {
    const at = { x: 4 * B + 16, y: 4 * B + 16 };
    const sk = { ...elder(enemyAt(1, at.x + 20, at.y, 'skeleton', 999)), windupMs: 100 };
    const r0 = testRun({ at, enemies: [sk] });
    const hp0 = r0.player.hp;
    const r = step(r0, [], 100, seededRng(4));
    const lost = hp0 - r.player.hp;
    expect(lost).toBeGreaterThanOrEqual(ENEMIES.skeleton.hitMin + 1);
    expect(lost).toBeLessThanOrEqual(ENEMIES.skeleton.hitMax + 1);
    expect(r.enemies[0]!.cooldownMs).toBe(elderRestMs(sk));
  });

  it('a Moss Elder walks farther in one tick than a plain slime', () => {
    const at = { x: 2 * B + 16, y: 2 * B + 16 };
    const far = { x: at.x + 150, y: at.y };
    const plain = step(testRun({ at, enemies: [enemyAt(1, far.x, far.y, 'slime', 999)] }), [], 100, seededRng(2));
    const old = step(testRun({ at, enemies: [elder(enemyAt(1, far.x, far.y, 'slime', 999))] }), [], 100, seededRng(2));
    const moved = (r: DungeonRun): number => far.x - r.enemies[0]!.x;
    expect(moved(plain)).toBeGreaterThan(0);
    expect(moved(old)).toBeCloseTo(moved(plain) * elderTypeOf('slime')!.speedMult!, 5);
  });

  it('felled, an elder always drops a find (rng that never wins the drop chance) and gives double xp', () => {
    const at = { x: 3 * B + 16, y: 3 * B + 16 };
    const never = (): number => 0.999;
    const kill = (e: Enemy) => {
      let r = testRun({ at, enemies: [{ ...e, hp: 1 }] });
      const events: DungeonRun['events'] = [];
      for (let i = 0; i < 10 && r.enemies.length > 0; i++) {
        r = step(r, i === 0 ? [{ t: 'click_enemy', id: 1 }] : [], 100, never);
        events.push(...r.events);
      }
      return { r, kill: events.find((x) => x.t === 'kill') };
    };
    const plain = kill(enemyAt(1, at.x + 24, at.y, 'skeleton'));
    const old = kill(elder(enemyAt(1, at.x + 24, at.y, 'skeleton')));
    expect(plain.kill).toBeDefined();
    expect(old.kill).toMatchObject({ t: 'kill', elder: true, xp: ENEMIES.skeleton.xp * ELDER_XP_MULT });
    expect(plain.r.drops?.length ?? 0).toBe(0);
    expect(old.r.drops?.length ?? 0).toBeGreaterThan(0);
  });
});
