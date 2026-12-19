import { describe, expect, it } from 'vitest';
import { ELDER_ENABLED, ELDER_XP_MULT, ENEMIES, RAM_CHARGE_MAX_PX, SENTINEL_BEAM_PX, WICKLING_BURST_PX } from '../config.ts';
import { seededRng } from '../rng.ts';
import { applyElders, elderTierOpen, ELDERS, elderHit, elderRestMs, elderSpeedMult, elderTypeOf, elderWander, elderXp, eldersOnFloor, ramChargeMaxPx, sentinelBeamPx, wicklingBurstPx } from './elders.ts';
import { aimLineOf, newDodgeState } from './ranged.ts';
import { enemyHp, generateFloor } from './generate.ts';
import { blockCenter, dungeonNavGrid } from './grid.ts';
import { applyNewMobs, ramLaneOf } from './newMobs.ts';
import { newRun, type DungeonRun, type Enemy } from './run.ts';
import { step } from './step.ts';
import { B, enemyAt, openMap, testRun } from './testRun.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { addSeen, enemyKey } from '../seen.ts';
import { startRun } from './bank.ts';

const elder = (e: Enemy): Enemy => {
  const t = elderTypeOf(e.kind)!;
  const hp = Math.ceil(e.maxHp * t.hpMult);
  return { ...e, elder: true, hp, maxHp: hp };
};

describe('C-C elders: the data and the floors', () => {
  it('is on; every elder is a plain kind (slime, skeleton, bat) or a Wickling / Tomb Ram with more hp, one harder hit and one move', () => {
    expect(ELDER_ENABLED).toBe(true);
    expect(ELDERS.map((x) => x.kind).sort()).toEqual(['ash_bowman', 'bat', 'laser_sentinel', 'skeleton', 'slime', 'tomb_ram', 'wickling']);
    for (const t of ELDERS) {
      expect(ENEMIES[t.kind]).toBeDefined();
      expect(t.hpMult).toBeGreaterThan(1);
      expect(t.hitPlus).toBeGreaterThanOrEqual(0);
      expect(t.name.length).toBeGreaterThan(0);
      if (t.move === 'creep') expect(t.speedMult).toBeGreaterThan(1);
      if (t.move === 'quick_rest') expect(t.restMult).toBeLessThan(1);
      if (t.move === 'straight') expect(t.wander).toBe(0);
      if (t.move === 'wide_burst' || t.move === 'long_charge' || t.move === 'long_beam') expect(t.reachMult).toBeGreaterThan(1);
    }
    expect(elderTypeOf('bone_king')).toBeNull();
    expect(elderTypeOf('twin_ooze')).toBeNull();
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

const tick = (r: DungeonRun, n = 1): DungeonRun => {
  let x = r;
  for (let i = 0; i < n; i++) x = step(x, [], 100, seededRng(3 + i));
  return x;
};

describe('C-C 19 Dec B: the Tallow Elder (Wickling) and the Barrow Elder (Tomb Ram)', () => {
  it('the pure reach helpers: an elder reaches further, a plain one and another elder kind keep the config value', () => {
    const wick = elder(enemyAt(1, 0, 0, 'wickling'));
    const ram = elder(enemyAt(2, 0, 0, 'tomb_ram'));
    expect(wicklingBurstPx(wick)).toBe(Math.round(WICKLING_BURST_PX * elderTypeOf('wickling')!.reachMult!));
    expect(wicklingBurstPx(wick)).toBeGreaterThan(WICKLING_BURST_PX);
    expect(wicklingBurstPx(enemyAt(3, 0, 0, 'wickling'))).toBe(WICKLING_BURST_PX);
    expect(ramChargeMaxPx(ram)).toBe(Math.round(RAM_CHARGE_MAX_PX * elderTypeOf('tomb_ram')!.reachMult!));
    expect(ramChargeMaxPx(ram)).toBeGreaterThan(RAM_CHARGE_MAX_PX);
    expect(ramChargeMaxPx(enemyAt(4, 0, 0, 'tomb_ram'))).toBe(RAM_CHARGE_MAX_PX);
    expect(ramChargeMaxPx(elder(enemyAt(5, 0, 0, 'skeleton')))).toBe(RAM_CHARGE_MAX_PX);
    // still dodgeable by the same tell: wind-ups are the kind's own (the tell is never shortened)
    expect(elderTypeOf('wickling')!.hpMult).toBeGreaterThan(1);
    expect(Math.ceil(ENEMIES.wickling.hp * elderTypeOf('wickling')!.hpMult)).toBeLessThanOrEqual(8); // two hits of the weakest sword
  });

  it('a Tallow Elder bursts further and one harder: standing just outside a plain burst still hurts', () => {
    const start = blockCenter(4, 4);
    const play = (e: Enemy): { lost: number; gone: boolean } => {
      let r = testRun({ at: start, enemies: [e] });
      r = tick(r); // next to you: the flame starts to grow
      expect(r.enemies[0]!.windupMs).toBe(ENEMIES.wickling.windupMs);
      const mid = (WICKLING_BURST_PX + wicklingBurstPx(elder(e))) / 2; // between the plain and the elder reach
      r = { ...r, player: { ...r.player, x: r.enemies[0]!.x - mid, y: r.enemies[0]!.y } };
      const hp = r.player.hp;
      r = tick(r, ENEMIES.wickling.windupMs / 100);
      return { lost: hp - r.player.hp, gone: r.enemies.length === 0 };
    };
    const plain = play(enemyAt(1, start.x + 30, start.y, 'wickling'));
    const old = play(elder(enemyAt(1, start.x + 30, start.y, 'wickling')));
    expect(plain).toEqual({ lost: 0, gone: true });
    expect(old.gone).toBe(true);
    expect(old.lost).toBeGreaterThanOrEqual(ENEMIES.wickling.hitMin + 1);
    expect(old.lost).toBeLessThanOrEqual(ENEMIES.wickling.hitMax + 1);
  });

  it('a Barrow Elder charges farther than a plain ram (at most its own reach) and its drawn lane shows the whole charge', () => {
    const wide = openMap(34, 7);
    const from = blockCenter(30, 3);
    const run = (e: Enemy): { moved: number; laneLen: number } => {
      let r = testRun({ map: wide, at: blockCenter(26, 3), enemies: [e] });
      r = tick(r);
      const lane = ramLaneOf(r.enemies[0]!, dungeonNavGrid(wide))!;
      r = { ...r, player: { ...r.player, y: r.player.y + 2 * B } }; // step out of the lane
      r = tick(r, ENEMIES.tomb_ram.windupMs / 100 + 25);
      return { moved: from.x - r.enemies[0]!.x, laneLen: Math.hypot(lane.x2 - lane.x1, lane.y2 - lane.y1) };
    };
    const plain = run(enemyAt(1, from.x, from.y, 'tomb_ram', 99));
    const oldRam = elder({ ...enemyAt(1, from.x, from.y, 'tomb_ram'), hp: 99, maxHp: 99 });
    const old = run(oldRam);
    expect(plain.moved).toBeLessThanOrEqual(RAM_CHARGE_MAX_PX + 0.5);
    expect(old.moved).toBeGreaterThan(RAM_CHARGE_MAX_PX + 1);
    expect(old.moved).toBeLessThanOrEqual(ramChargeMaxPx(oldRam) + 0.5);
    expect(old.laneLen).toBeCloseTo(ramChargeMaxPx(oldRam), 0);
    expect(plain.laneLen).toBeCloseTo(RAM_CHARGE_MAX_PX, 0);
  });

  it('a Barrow Elder in its lane hits one harder', () => {
    const map = openMap(16, 7);
    const youAt = blockCenter(8, 3);
    const at = blockCenter(12, 3);
    let r = testRun({ map, at: youAt, enemies: [elder({ ...enemyAt(1, at.x, at.y, 'tomb_ram'), hp: 99, maxHp: 99 })] });
    const hp = r.player.hp;
    r = tick(r, ENEMIES.tomb_ram.windupMs / 100 + 22);
    const lost = hp - r.player.hp;
    expect(lost).toBeGreaterThanOrEqual(ENEMIES.tomb_ram.hitMin + 1);
    expect(lost).toBeLessThanOrEqual(ENEMIES.tomb_ram.hitMax + 1);
  });

  it('on floor 3 of a run with new monsters, the elder is sometimes a Wickling or a Tomb Ram (never an ooze, a mimic or the boss)', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      const plan = applyNewMobs(generateFloor(seed * 389, 3, 2), seed * 389, 3);
      for (const e of applyElders(plan, seed * 389, 3).enemies) if (e.elder) kinds.add(e.kind);
    }
    expect(kinds.has('wickling') || kinds.has('tomb_ram')).toBe(true);
    for (const k of kinds) expect(['slime', 'skeleton', 'bat', 'wickling', 'tomb_ram', 'ash_bowman', 'laser_sentinel']).toContain(k);
  });
});

describe('THE ELDER CRYPT (19 Dec C): the all-elder tier', () => {
  it('applyElders with all: every enemy with an elder type becomes one, on every floor; mimics and the rest stay; same ids and places', () => {
    let elders = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (const n of [1, 2, 3]) {
        const plan = applyNewMobs(generateFloor(seed * 77, n, 2), seed * 77, n);
        const out = applyElders(plan, seed * 77, n, true);
        expect(out.enemies.map((e) => [e.id, e.kind, e.x, e.y, e.mimic])).toEqual(plan.enemies.map((e) => [e.id, e.kind, e.x, e.y, e.mimic]));
        for (const e of out.enemies) {
          const want = !e.mimic && elderTypeOf(e.kind) !== null;
          expect(e.elder === true).toBe(want);
          if (want) elders++;
        }
      }
    }
    expect(elders).toBeGreaterThan(100);
  });

  it('opens only once the Bone King has been felled (the Book kill count; met alone is not enough)', () => {
    expect(elderTierOpen({})).toBe(false);
    expect(elderTierOpen(addSeen({}, enemyKey('bone_king'), 0, 1))).toBe(false);
    expect(elderTierOpen(addSeen({}, enemyKey('bone_king'), 1, 1))).toBe(true);
    expect(elderTierOpen(addSeen({}, enemyKey('skeleton'), 9, 1))).toBe(false);
  });

  it('startRun honours the ask only while the tier is open; the run keeps the mark and floor 1 is all elders', () => {
    const s = createNewPlayer();
    const closed = startRun(s, 7, 1, undefined, [], undefined, undefined, true, true).run;
    expect(closed.elderTier).toBeUndefined();
    expect(closed.enemies.some((e) => e.elder)).toBe(false);
    const open = { ...s, player: { ...s.player, seen: addSeen(s.player.seen, enemyKey('bone_king'), 1, 1) } };
    const plain = startRun(open, 7, 1, undefined, [], undefined, undefined, true).run;
    expect(plain.elderTier).toBeUndefined();
    const tier = startRun(open, 7, 1, undefined, [], undefined, undefined, true, true).run;
    expect(tier.elderTier).toBe(true);
    const pool = tier.enemies.filter((e) => !e.mimic && elderTypeOf(e.kind) !== null);
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.every((e) => e.elder)).toBe(true);
    // the tier needs the elders flag: a run without it never turns into one
    expect(newRun({ seed: 7, xp: 0, gear: [], potions: 0, elderTier: true }).elderTier).toBeUndefined();
  });

  it('the mark rides along: floor 2 of a tier run is all elders too', () => {
    let r: DungeonRun = newRun({ seed: 31, round: 2, xp: 0, gear: [], potions: 0, elders: true, elderTier: true });
    r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(2));
    expect(r.floor).toBe(2);
    const pool = r.enemies.filter((e) => !e.mimic && elderTypeOf(e.kind) !== null);
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.every((e) => e.elder)).toBe(true);
  });

  it('TESTER 19 DEC: on the boss floor 3 of a tier run every elder-capable enemy is an elder (bowmen and sentinels too since 19 Dec D); the Bone King stays plain', () => {
    for (const seed of [31, 77, 1234]) {
      let r: DungeonRun = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, elders: true, elderTier: true });
      for (const f of [2, 3]) {
        r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(f));
        expect(r.floor).toBe(f);
      }
      for (const e of r.enemies) {
        if (e.mimic) continue;
        expect(e.elder === true).toBe(elderTypeOf(e.kind) !== null);
      }
      expect(elderTypeOf('bone_king')).toBeNull();
    }
  });
});

describe('C-C 19 Dec D: the Cinder Elder (Ash Bowman) and the Watcher Elder (Laser Sentinel)', () => {
  const dodgeRun = (o: Parameters<typeof testRun>[0]): DungeonRun => ({ ...testRun(o), dodge: newDodgeState() });
  const playLog = (run: DungeonRun, ticks: number): { run: DungeonRun; log: { at: number; t: string }[] } => {
    const log: { at: number; t: string }[] = [];
    let r = run;
    for (let i = 0; i < ticks; i++) {
      r = step(r, [], 100, () => 0.5);
      for (const e of r.events) log.push({ at: r.timeMs, t: e.t });
    }
    return { run: r, log };
  };

  it('the pure helpers: a Cinder Elder rests shorter after a shot; a Watcher Elder beam reaches further; plain ones keep the config', () => {
    const bow = elder(enemyAt(1, 0, 0, 'ash_bowman'));
    const eye = elder(enemyAt(2, 0, 0, 'laser_sentinel'));
    expect(elderRestMs(bow)).toBe(Math.round(ENEMIES.ash_bowman.attackEveryMs * elderTypeOf('ash_bowman')!.restMult!));
    expect(elderRestMs(bow)).toBeLessThan(ENEMIES.ash_bowman.attackEveryMs);
    expect(elderRestMs(enemyAt(3, 0, 0, 'ash_bowman'))).toBe(ENEMIES.ash_bowman.attackEveryMs);
    expect(sentinelBeamPx(eye)).toBe(Math.round(SENTINEL_BEAM_PX * elderTypeOf('laser_sentinel')!.reachMult!));
    expect(sentinelBeamPx(eye)).toBeGreaterThan(SENTINEL_BEAM_PX);
    expect(sentinelBeamPx(enemyAt(4, 0, 0, 'laser_sentinel'))).toBe(SENTINEL_BEAM_PX);
    expect(sentinelBeamPx(elder(enemyAt(5, 0, 0, 'skeleton')))).toBe(SENTINEL_BEAM_PX);
    expect(elderHit(bow, 3)).toBe(4);
    expect(elderHit(eye, 4)).toBe(5);
    expect(elderXp(bow, ENEMIES.ash_bowman.xp)).toBe(ENEMIES.ash_bowman.xp * ELDER_XP_MULT);
    expect(elderTypeOf('ash_bowman')!.name).toBe('Cinder Elder');
    expect(elderTypeOf('laser_sentinel')!.name).toBe('Watcher Elder');
  });

  it('a Cinder Elder aims the same wind-up (the tell), shoots one harder and nocks the next arrow sooner', () => {
    const at = blockCenter(2, 5);
    const run = (e: Enemy) => {
      const { run: r, log } = playLog(dodgeRun({ at, enemies: [e] }), 70);
      const shots = log.filter((x) => x.t === 'shot').map((x) => x.at);
      const aims = log.filter((x) => x.t === 'windup').map((x) => x.at);
      return { shots, aims, r };
    };
    const plain = run(enemyAt(1, at.x + 144, at.y, 'ash_bowman', 99));
    const old = run(elder({ ...enemyAt(1, at.x + 144, at.y, 'ash_bowman'), hp: 99, maxHp: 99 }));
    expect(old.shots[0]! - old.aims[0]!).toBe(ENEMIES.ash_bowman.windupMs);
    expect(plain.shots[0]! - plain.aims[0]!).toBe(ENEMIES.ash_bowman.windupMs);
    expect(old.shots.length).toBeGreaterThanOrEqual(2);
    expect(old.shots[1]! - old.shots[0]!).toBeLessThan(plain.shots[1]! - plain.shots[0]!);
    // one harder: an elder arrow in flight carries the kind's roll + 1
    let r = dodgeRun({ at, enemies: [elder({ ...enemyAt(1, at.x + 144, at.y, 'ash_bowman'), hp: 99, maxHp: 99 })] });
    let dmg = -1;
    for (let i = 0; i < 20 && dmg < 0; i++) {
      r = step(r, [], 100, () => 0.5);
      const s = r.dodge!.shots[0];
      if (s) dmg = s.damage;
    }
    expect(dmg).toBeGreaterThanOrEqual(ENEMIES.ash_bowman.hitMin + 1);
    expect(dmg).toBeLessThanOrEqual(ENEMIES.ash_bowman.hitMax + 1);
  });

  it('a Watcher Elder warns as long, its beam and warning line reach further (still stopped by walls) and burn one harder', () => {
    const map = openMap(18, 7);
    const eyeAt = blockCenter(16, 3);
    const at = blockCenter(13, 3);
    const run = (e: Enemy) => {
      const { run: r, log } = playLog(dodgeRun({ map, at, enemies: [e] }), 2);
      const b = r.dodge!.beams[0]!;
      const line = aimLineOf(r, r.enemies[0]!, dungeonNavGrid(map))!;
      return { len: b.x1 - b.x2, lineLen: line.x1 - line.x2, warn: b.fireAt - b.warnAt, dmg: b.damage, log };
    };
    const plain = run(enemyAt(1, eyeAt.x, eyeAt.y, 'laser_sentinel', 99));
    const oldEye = elder({ ...enemyAt(1, eyeAt.x, eyeAt.y, 'laser_sentinel'), hp: 99, maxHp: 99 });
    const old = run(oldEye);
    expect(plain.len).toBeCloseTo(SENTINEL_BEAM_PX, 0);
    expect(old.len).toBeGreaterThan(SENTINEL_BEAM_PX + 1);
    expect(old.len).toBeLessThanOrEqual(sentinelBeamPx(oldEye) + 0.5);
    expect(old.lineLen).toBeCloseTo(old.len, 0); // the drawn warning line shows the whole beam
    expect(old.warn).toBe(plain.warn);
    expect(old.warn).toBe(ENEMIES.laser_sentinel.windupMs);
    expect(old.dmg).toBeGreaterThanOrEqual(ENEMIES.laser_sentinel.hitMin + 1);
    expect(old.dmg).toBeLessThanOrEqual(ENEMIES.laser_sentinel.hitMax + 1);
    // a wall still stops it: a short room keeps the elder beam at the wall
    const small = openMap(8, 7);
    const s = playLog(dodgeRun({ map: small, at: blockCenter(3, 3), enemies: [elder({ ...enemyAt(1, blockCenter(6, 3).x, blockCenter(6, 3).y, 'laser_sentinel'), hp: 99, maxHp: 99 })] }), 2).run.dodge!.beams[0]!;
    expect(s.x2).toBeGreaterThanOrEqual(B);
  });

  it('on floor 3 of a dodge run the elder is sometimes a bowman or a sentinel; a tier run floor 1 bowman / sentinel is an elder too', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      let r: DungeonRun = newRun({ seed: seed * 131, round: 2, xp: 0, gear: [], potions: 0, dodge: true, elders: true });
      for (const f of [2, 3]) r = step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(f));
      for (const e of r.enemies) if (e.elder) kinds.add(e.kind);
    }
    expect(kinds.has('ash_bowman') || kinds.has('laser_sentinel')).toBe(true);
    let ranged = 0;
    for (const seed of [31, 77, 1234]) {
      const t = newRun({ seed, round: 2, xp: 0, gear: [], potions: 0, dodge: true, elders: true, elderTier: true });
      for (const e of t.enemies) {
        if (e.kind !== 'ash_bowman' && e.kind !== 'laser_sentinel') continue;
        ranged++;
        expect(e.elder).toBe(true);
        expect(e.maxHp).toBe(Math.ceil(enemyHp(e.kind, 1) * elderTypeOf(e.kind)!.hpMult));
      }
    }
    expect(ranged).toBeGreaterThan(0);
    // a plain floor 1 (no tier) has no elder at all, ranged or not
    expect(newRun({ seed: 31, round: 2, xp: 0, gear: [], potions: 0, dodge: true, elders: true }).enemies.some((e) => e.elder)).toBe(false);
  });
});
