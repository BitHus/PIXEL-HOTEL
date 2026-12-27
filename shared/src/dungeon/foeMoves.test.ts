import { describe, expect, it } from 'vitest';
import { DIVE_PAST_PX, ENEMIES, FOE_BITE_FROM_LEVEL, FOE_BITE_MAX, FOE_BITE_PLUS, FOE_MOVES_ENABLED, LEAP_AIR_MS, MISS_OPEN_STAGGER_MS, PACK_WINDUPS_MAX, QUAKE_LEN_PX, SWEEP_REACH_PX, TOLL_RADIUS_PX, TOLL_RING_PX } from '../config.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { seededRng } from '../rng.ts';
import type { Point } from '../types.ts';
import { startMine, startRun } from './bank.ts';
import { foeMoveKind, foeMoveReaches } from './foeMoves.ts';
import { blockCenter } from './grid.ts';
import type { DungeonInput, DungeonRun, Enemy, RunEvent } from './run.ts';
import { distance, step } from './step.ts';
import { enemyAt, openMap, testRun } from './testRun.ts';

const at = blockCenter(6, 6);
/** A run with the switches, the player at `at` with a lot of hp. */
const c6 = (enemies: Enemy[], extra: Partial<DungeonRun> = {}): DungeonRun => {
  const r = testRun({ at, enemies });
  return { ...r, fight2: true, foeMoves: true, ...extra, player: { ...r.player, hp: 999, maxHp: 999, ...extra.player } };
};
/** Plays until `stop` (or 6 s), the player carried to `spot(run)` each tick; every event. */
function play(r: DungeonRun, stop: (e: RunEvent) => boolean, spot?: (r: DungeonRun) => Point | null, inputs: DungeonInput[] = []): { r: DungeonRun; ev: RunEvent[] } {
  const rng = seededRng(3);
  const ev: RunEvent[] = [];
  for (let t = 0; t < 6000; t += 100) {
    const to = spot?.(r);
    if (to) r = { ...r, player: { ...r.player, x: to.x, y: to.y, path: [] } };
    r = step(r, t === 0 ? inputs : [], 100, rng);
    ev.push(...r.events);
    if (r.events.some(stop)) break;
  }
  return { r, ev };
}
const landed = (e: RunEvent): boolean => e.t === 'foe_land';
const hurt = (ev: RunEvent[]): number => ev.filter((e) => e.t === 'enemy_hit').length;

describe('C6: who has which blow', () => {
  it('slimes and mimics leap, skeletons sweep, bats dive, a warden cracks the floor, a bell tolls; the others and older runs keep theirs', () => {
    const on = { foeMoves: true as const };
    expect((['slime', 'twin_ooze', 'ooze_bit', 'skeleton', 'bat', 'tomb_ram', 'bone_king'] as const).map((kind) => foeMoveKind(on, { kind }))).toEqual(['leap', 'leap', 'leap', 'sweep', 'dive', null, null]);
    expect((['lid_warden', 'bell_keeper'] as const).map((kind) => foeMoveKind(on, { kind }))).toEqual(['quake', 'toll']);
    expect(foeMoveKind(on, { kind: 'skeleton', mimic: true })).toBe('leap');
    expect(foeMoveKind({}, { kind: 'slime' })).toBeNull();
    const old = play({ ...c6([enemyAt(1, at.x + 30, at.y, 'slime', 500)]), foeMoves: undefined }, (e) => e.t === 'enemy_hit');
    expect(old.ev.some(landed)).toBe(false);
    expect(hurt(old.ev)).toBe(1);
  });

  it('a new crypt run has them, a mine visit never', () => {
    expect(startRun(createNewPlayer(), 5, 1).run.foeMoves).toBe(FOE_MOVES_ENABLED ? true : undefined);
    const s = createNewPlayer();
    const mine = startMine({ ...s, player: { ...s.player, level: 9, gear: [...s.player.gear, 'pickaxe'] } } as never, 5);
    if (mine) expect(mine.run.foeMoves).toBeUndefined();
  });
});

describe('C6: the slime leaps to where you stood', () => {
  const foe = (): Enemy[] => [enemyAt(1, at.x + 90, at.y, 'slime', 500)];

  it('standing still: it starts from afar, flies in the last LEAP_AIR_MS and hurts', () => {
    const first = play(c6(foe()), (e) => e.t === 'windup');
    expect(first.r.enemies[0]!.move).toMatchObject({ kind: 'leap', x: at.x, y: at.y });
    let r = first.r;
    while (r.enemies[0]!.windupMs > LEAP_AIR_MS) {
      expect(r.enemies[0]!.x).toBe(first.r.enemies[0]!.x); // still on the ground: it does not move
      r = step(r, [], 100, seededRng(1));
    }
    const { r: after, ev } = play(r, landed);
    expect(hurt(ev)).toBe(1);
    expect(distance(after.enemies[0]!, after.player)).toBeGreaterThan(20); // it bounced off
  });

  it('walking on is the answer: no hit, and it lies open', () => {
    const aside = { x: at.x, y: at.y + 60 };
    const { r, ev } = play(c6(foe()), landed, (x) => (x.enemies[0]!.move ? aside : null));
    expect(hurt(ev)).toBe(0);
    expect(ev.some((e) => e.t === 'opened')).toBe(true);
    expect(r.enemies[0]!.staggerMs).toBe(MISS_OPEN_STAGGER_MS);
    expect(r.enemies[0]!.x).toBeCloseTo(at.x);
    const next = step({ ...r, player: { ...r.player, x: r.enemies[0]!.x, y: r.enemies[0]!.y + 34 } }, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(next.events).toContainEqual(expect.objectContaining({ t: 'hit', finisher: true }));
  });

  it('running far away opens nothing', () => {
    const far = { x: at.x - 150, y: at.y };
    const { r, ev } = play(c6(foe()), landed, (x) => (x.enemies[0]!.move ? far : null));
    expect(ev.some((e) => e.t === 'opened')).toBe(false);
    expect(ev.some((e) => e.t === 'enemy_miss')).toBe(true);
    expect(r.player.openUntil).toBeUndefined();
  });

  it('a finisher knocks it out of the air', () => {
    let r = play(c6([enemyAt(1, at.x + 34, at.y, 'slime', 500)]), (e) => e.t === 'windup').r;
    r.player.openUntil = r.timeMs + 5000; // the next hit is a finisher
    r = step(r, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(r.enemies[0]!.staggerMs).toBeGreaterThan(0);
    expect(r.enemies[0]!.windupMs).toBe(0);
    expect(r.enemies[0]!.move).toBeUndefined();
  });
});

describe('C6: the skeleton sweeps in front of it', () => {
  const foe = (): Enemy[] => [enemyAt(1, at.x + 34, at.y, 'skeleton', 500)];
  const spotAt = (deg: number, d: number) => (x: DungeonRun): Point | null => {
    const e = x.enemies[0]!;
    if (!e.move?.locked) return null;
    const a = Math.atan2(e.move.dy, e.move.dx) + (deg * Math.PI) / 180;
    return { x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d };
  };

  it('in front = hit, one step back is not enough; beside or behind it = a miss that opens it', () => {
    expect(hurt(play(c6(foe()), landed).ev)).toBe(1);
    expect(hurt(play(c6(foe()), landed, spotAt(0, SWEEP_REACH_PX - 4)).ev)).toBe(1);
    for (const deg of [70, -70, 180]) {
      const { ev } = play(c6(foe()), landed, spotAt(deg, 30));
      expect(hurt(ev)).toBe(0);
      expect(ev.some((e) => e.t === 'opened')).toBe(true);
    }
  });

  it('it turns with you until the lock, then never again', () => {
    const start = play(c6(foe()), (e) => e.t === 'windup').r;
    const below = { x: start.enemies[0]!.x, y: start.enemies[0]!.y + 34 };
    let r = step({ ...start, player: { ...start.player, ...below } }, [], 100, seededRng(1));
    expect(r.enemies[0]!.move!.dy).toBeCloseTo(1);
    while (!r.enemies[0]!.move!.locked) r = step(r, [], 100, seededRng(1));
    r = step({ ...r, player: { ...r.player, ...at } }, [], 100, seededRng(1));
    expect(r.enemies[0]!.move!.dy).toBeCloseTo(1);
  });
});

describe('C6: the bat dives through you', () => {
  const foe = (): Enemy[] => [{ ...enemyAt(1, at.x + 90, at.y, 'bat', 500), awake: true }];

  it('on its line it hurts once and comes out behind you', () => {
    const { r, ev } = play(c6(foe()), () => false);
    expect(hurt(ev)).toBeGreaterThanOrEqual(1);
    expect(hurt(ev)).toBe(ev.filter((e) => e.t === 'foe_land' && e.hit).length);
    expect(r.player.hp).toBeGreaterThanOrEqual(999 - hurt(ev) * ENEMIES.bat.hitMax);
    const one = play(c6(foe()), landed).r;
    let x = one;
    while (x.enemies[0]!.move) x = step(x, [], 100, seededRng(1));
    expect(at.x - x.enemies[0]!.x).toBeGreaterThan(DIVE_PAST_PX - 12);
  });

  it('one step across its line is enough, and it tumbles open', () => {
    const { ev } = play(c6(foe()), landed, (x) => (x.enemies[0]!.move ? { x: x.enemies[0]!.move.x + 40, y: at.y + 24 } : null));
    expect(hurt(ev)).toBe(0);
    expect(ev.some((e) => e.t === 'opened')).toBe(true);
  });

  it('hurts only where the lane is drawn: square ends, nothing past its end or behind its start', () => {
    const first = play(c6(foe()), (e) => e.t === 'windup').r;
    const e = first.enemies[0]!;
    const m = e.move!;
    const end = Math.hypot(m.x - e.x, m.y - e.y);
    for (const [ahead, side, inside] of [[1, 0, true], [end - 1, 16, true], [-1, 0, false], [end + 1, 0, false], [end / 2, 18, false]] as const) {
      const p = { x: e.x + m.dx * ahead - m.dy * side, y: e.y + m.dy * ahead + m.dx * side };
      expect(foeMoveReaches(e, m, p)).toBe(inside);
      // The flight itself too: you stand there once it has taken off.
      expect(hurt(play(c6(foe()), landed, (x) => (x.enemies[0]!.move?.leftPx !== undefined ? p : null)).ev)).toBe(inside ? 1 : 0);
    }
  });

  it('the line ends at the first wall', () => {
    const map = openMap(12, 12);
    const near = { x: 48, y: at.y };
    const r = play(c6([{ ...enemyAt(1, near.x + 80, near.y, 'bat', 500), awake: true }], { map, player: { ...testRun().player, ...near, hp: 999, maxHp: 999 } }), (e) => e.t === 'windup').r;
    expect(r.enemies[0]!.move!.x).toBeGreaterThanOrEqual(32);
    expect(foeMoveReaches(r.enemies[0]!, r.enemies[0]!.move!, near)).toBe(true);
  });
});

describe('blows in a row', () => {
  /** Steps 60 px aside at every new wind-up; the moves that landed until the foe lies open (or hit). */
  const lands = (e: Enemy, dodge: number): { r: DungeonRun; moves: string[]; hits: number; ev: RunEvent[] } => {
    let n = 0;
    let side = 1;
    let mine: unknown;
    const { r, ev } = play(c6([e]), (x) => x.t === 'opened' || x.t === 'enemy_hit', (x) => {
      const m = x.enemies[0]!.move;
      if (!m || m === mine || n >= dodge) return null;
      mine = m;
      n++;
      side = -side;
      return { x: at.x, y: x.player.y + side * 60 };
    });
    return { r, moves: ev.flatMap((x) => (x.t === 'foe_land' ? [x.move] : [])), hits: hurt(ev), ev };
  };
  const twin = (): Enemy => enemyAt(1, at.x + 60, at.y, 'twin_ooze', 500);
  const mimic = (): Enemy => ({ ...enemyAt(1, at.x + 60, at.y, 'skeleton', 500), mimic: true });

  it('a twin ooze hops twice, a mimic three times; only then they lie open', () => {
    for (const [foe, hops] of [[twin(), 2], [mimic(), 3]] as const) {
      const got = lands(foe, 9);
      expect(got.moves).toEqual(Array(hops).fill('leap'));
      expect(got.hits).toBe(0);
      expect(got.ev.some((x) => x.t === 'opened')).toBe(true);
      expect(got.r.enemies[0]!.hops).toBeUndefined();
      expect(got.r.enemies[0]!.staggerMs).toBe(MISS_OPEN_STAGGER_MS);
    }
  });

  it('every hop leaves time to see it first: 0.2 s standing still, then walking out at 72 px/s is enough', () => {
    for (const [foe, hops] of [[twin(), 2], [mimic(), 3]] as const) {
      let r = c6([foe]);
      let since = 0;
      let was: unknown;
      let landings = 0;
      const rng = seededRng(3);
      for (let t = 0; t < 9000 && landings < hops; t += 100) {
        const m = r.enemies[0]!.move;
        const key = m ? `${landings}` : null;
        if (key !== was) since = 0;
        was = key;
        if (m && since >= 200) r = { ...r, player: { ...r.player, y: r.player.y + (landings % 2 ? -7.2 : 7.2) } };
        since += 100;
        r = step(r, [], 100, rng);
        landings += r.events.filter(landed).length;
        expect(r.events.some((x) => x.t === 'enemy_hit')).toBe(false);
      }
      expect(landings).toBe(hops);
    }
  });

  it('a hop that hits ends the row: never two hits from one row', () => {
    for (const foe of [twin(), mimic()]) {
      const got = lands(foe, 1);
      expect(got.moves).toHaveLength(2);
      expect(got.hits).toBe(1);
      expect(got.r.enemies[0]!.hops).toBeUndefined();
      expect(got.r.enemies[0]!.cooldownMs).toBeGreaterThan(500);
    }
  });

  it('running out of the row ends it, a finisher breaks it', () => {
    const first = play(c6([mimic()]), landed, (x) => (x.enemies[0]!.move ? { x: at.x, y: at.y + 60 } : null)).r;
    expect(first.enemies[0]!.hops).toBe(1);
    let away: DungeonRun = { ...first, player: { ...first.player, x: at.x - 140, y: at.y - 100 } };
    for (let t = 0; t < 300; t += 100) away = step(away, [], 100, seededRng(1));
    expect(away.enemies[0]!.hops).toBeUndefined();
    expect(away.enemies[0]!.windupMs).toBe(0);
    let r: DungeonRun = { ...first, player: { ...first.player, x: first.enemies[0]!.x, y: first.enemies[0]!.y + 34, openUntil: first.timeMs + 5000 } };
    r = step(r, [{ t: 'attack', id: 1 }], 100, seededRng(1));
    expect(r.enemies[0]!.hops).toBeUndefined();
    expect(r.enemies[0]!.staggerMs).toBeGreaterThan(0);
  });
});

describe('the Lid Warden cracks the floor', () => {
  const foe = (): Enemy[] => [enemyAt(1, at.x + 60, at.y, 'lid_warden', 500)];
  const spotAt = (ahead: number, side: number) => (x: DungeonRun): Point | null => {
    const e = x.enemies[0]!;
    return e.move?.locked ? { x: e.x + e.move.dx * ahead - e.move.dy * side, y: e.y + e.move.dy * ahead + e.move.dx * side } : null;
  };

  it('stepping back is no use, one step beside the line is', () => {
    expect(hurt(play(c6(foe()), landed, spotAt(QUAKE_LEN_PX - 20, 0)).ev)).toBe(1);
    const { ev } = play(c6(foe()), landed, spotAt(40, 24));
    expect(hurt(ev)).toBe(0);
    expect(ev.some((e) => e.t === 'opened')).toBe(true);
  });
});

describe('the Bell Keeper tolls in two beats', () => {
  const foe = (): Enemy[] => [{ ...enemyAt(1, at.x + 34, at.y, 'bell_keeper', 500), rang: true }];

  it('a wind-up without a blow (a run saved by an older build) does not hang: it walks on and tolls', () => {
    const old = c6([{ ...enemyAt(1, at.x + 120, at.y, 'bell_keeper', 500), rang: true, windupMs: 500 }]);
    expect(step(old, [], 100, seededRng(1)).enemies[0]!.windupMs).toBe(0);
    expect(play(old, landed).ev.some((e) => e.t === 'foe_land' && e.move === 'toll')).toBe(true);
  });

  /** Where you stand during the first and the second beat (px left of it). */
  const beats = (one: number, two: number) => play(c6(foe()), (e) => e.t === 'opened' || e.t === 'enemy_hit' || e.t === 'enemy_miss', (x) => {
    const e = x.enemies[0]!;
    return e.move ? { x: e.x - (e.move.kind === 'ring' ? two : one), y: e.y } : null;
  }).ev;

  it('out for the first, in for the second', () => {
    const near = TOLL_RADIUS_PX - 10;
    const mid = TOLL_RADIUS_PX + 10;
    expect(hurt(beats(near, near))).toBe(1);
    expect(hurt(beats(mid, mid))).toBe(1);
    const good = beats(mid, near);
    expect(hurt(good)).toBe(0);
    expect(good.flatMap((e) => (e.t === 'foe_land' ? [e.move] : []))).toEqual(['toll', 'ring']);
    expect(good.some((e) => e.t === 'opened')).toBe(true);
    expect(hurt(beats(mid, TOLL_RING_PX + 5))).toBe(0);
  });
});

describe('C6: together', () => {
  it('a roll through any of them opens it', () => {
    for (const kind of ['slime', 'skeleton', 'bat', 'twin_ooze', 'lid_warden', 'bell_keeper'] as const) {
      let r = play(c6([{ ...enemyAt(1, at.x + 38, at.y, kind, 500), awake: true, rang: true }]), (e) => e.t === 'windup').r;
      while (r.enemies[0]!.windupMs > 100) r = step(r, [], 100, seededRng(1));
      const ev: RunEvent[] = [];
      r = step(r, [{ t: 'dodge', dx: 1, dy: 0 }], 100, seededRng(1));
      ev.push(...r.events);
      r = step(r, [], 100, seededRng(1));
      ev.push(...r.events);
      expect(hurt(ev), kind).toBe(0);
      expect(ev.some((e) => e.t === 'opened'), kind).toBe(true);
    }
  });

  it('never more than PACK_WINDUPS_MAX blows at once, a dive counted', () => {
    let r = c6([0, 1, 2, 3].map((i) => ({ ...enemyAt(i + 1, at.x + Math.cos(i * 1.6) * 60, at.y + Math.sin(i * 1.6) * 60, i % 2 ? 'bat' : 'slime', 500), awake: true })));
    const rng = seededRng(9);
    let most = 0;
    for (let t = 0; t < 12000; t += 100) {
      r = step(r, [], 100, rng);
      most = Math.max(most, r.enemies.filter((e) => e.windupMs > 0 || e.move?.leftPx !== undefined).length);
    }
    expect(most).toBe(PACK_WINDUPS_MAX);
  });
});

describe('C6: a blow you ignored bites harder from FOE_BITE_FROM_LEVEL on', () => {
  /** The damage of one leap on a player who stands still, at a level, with the roll ready or still resting. */
  const damage = (level: number, resting = false): number => {
    const r = c6([enemyAt(1, at.x + 90, at.y, 'slime', 500)]);
    r.player = { ...r.player, level, ...(resting ? { dodgeReadyAt: 1e9 } : {}) };
    return 999 - play(r, landed).r.player.hp;
  };

  it('levels 1 to 4 take the plain roll; from there on the same blow takes the plus on top', () => {
    for (let level = 1; level < FOE_BITE_FROM_LEVEL; level++) expect(damage(level)).toBe(damage(1));
    expect(damage(1)).toBeLessThanOrEqual(ENEMIES.slime.hitMax);
    expect(damage(FOE_BITE_FROM_LEVEL)).toBe(damage(1) + FOE_BITE_PLUS);
    expect(damage(FOE_BITE_FROM_LEVEL + 1)).toBeGreaterThan(damage(FOE_BITE_FROM_LEVEL));
    expect(damage(40)).toBe(damage(1) + FOE_BITE_MAX);
  });

  it('a roll that still rests never costs extra', () => {
    expect(damage(FOE_BITE_FROM_LEVEL + 3, true)).toBe(damage(1));
  });
});

describe("C6: a pack room's goal", () => {
  const room = (): DungeonRun => c6([enemyAt(1, at.x + 34, at.y, 'skeleton', 4)], { packs: [{ room: 0, ids: [1], woke: true }] });

  it('cleared without a blow on you: the room leaves a ward, and it eats the next blow', () => {
    const { r, ev } = play(room(), (e) => e.t === 'room_clear', undefined, [{ t: 'attack', id: 1, hold: true }]);
    expect(ev.find((e) => e.t === 'room_clear')).toMatchObject({ clean: true });
    expect(r.player.ward).toBe(true);
    const next = play({ ...r, enemies: [enemyAt(9, at.x + 34, at.y, 'skeleton', 500)] }, landed);
    expect(next.ev.some((e) => e.t === 'warded')).toBe(true);
    expect(next.r.player.hp).toBe(r.player.hp);
    expect(next.r.player.ward).toBe(false);
  });

  it('one blow (also one a ward ate) and it is an ordinary clear', () => {
    for (const ward of [false, true]) {
      const r0 = room();
      const hitRun = play({ ...r0, player: { ...r0.player, ward } }, landed).r;
      expect(hitRun.packs![0]!.touched).toBe(true);
      const { r, ev } = play(hitRun, (e) => e.t === 'room_clear', undefined, [{ t: 'attack', id: 1, hold: true }]);
      expect(ev.find((e) => e.t === 'room_clear')).not.toHaveProperty('clean');
      expect(r.player.ward ?? false).toBe(false);
    }
  });
});
