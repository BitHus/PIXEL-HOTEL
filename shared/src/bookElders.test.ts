import { describe, expect, it } from 'vitest';
import { elderBookLines, elderRecords } from './bookElders.ts';
import { weighInNextLine } from './bookWeighIn.ts';
import { ELDER_ENABLED, WEIGH_IN_ENABLED } from './config.ts';
import { weekStartMs } from './cravings.ts';
import { finishRun, startRun } from './dungeon/bank.ts';
import { ELDERS, elderTypeOf } from './dungeon/elders.ts';
import type { DungeonRun, Enemy } from './dungeon/run.ts';
import { newDodgeState } from './dungeon/ranged.ts';
import { step } from './dungeon/step.ts';
import { B, enemyAt, testRun } from './dungeon/testRun.ts';
import { createNewPlayer } from './newPlayer.ts';
import { addSeen, elderKey, enemyKey, seenCount } from './seen.ts';
import { weighInTarget } from './weighIn.ts';

const elder = (e: Enemy): Enemy => {
  const t = elderTypeOf(e.kind)!;
  const hp = Math.ceil(e.maxHp * t.hpMult);
  return { ...e, elder: true, hp, maxHp: hp };
};

/** Clicks the one enemy until it falls (hp 1). */
const fell = (e: Enemy): DungeonRun => {
  const at = { x: 3 * B + 16, y: 3 * B + 16 };
  let r = testRun({ at, enemies: [{ ...e, x: at.x + 24, y: at.y, hp: 1 }] });
  for (let i = 0; i < 10 && r.enemies.length > 0; i++) r = step(r, i === 0 ? [{ t: 'click_enemy', id: 1 }] : [], 100, () => 0.999);
  return r;
};

describe('BOOK ELDERS: the run remembers elders met and felled', () => {
  it('a felled elder counts for its kind (met too); a plain kill leaves no elder mark', () => {
    const old = fell(elder(enemyAt(1, 0, 0, 'skeleton')));
    expect(old.enemies).toHaveLength(0);
    expect(old.elderKills).toEqual({ skeleton: 1 });
    expect(old.elderMet).toEqual(['skeleton']);
    const plain = fell(enemyAt(1, 0, 0, 'skeleton'));
    expect(plain.enemies).toHaveLength(0);
    expect(plain.elderKills).toBeUndefined();
    expect(plain.elderMet).toBeUndefined();
  });

  it('an elder that only noticed the player is met, not felled', () => {
    const at = { x: 3 * B + 16, y: 3 * B + 16 };
    const r = step(testRun({ at, enemies: [elder(enemyAt(1, at.x + 120, at.y, 'slime', 999))] }), [], 100, () => 0.5);
    expect(r.elderMet).toEqual(['slime']);
    expect(r.elderKills).toBeUndefined();
  });

  it('finishRun writes elder:<kind> (count = felled, 0 = met), also after death; the enemy counts stay as before', () => {
    const { state, run } = startRun(createNewPlayer(undefined, 1), 5, 1);
    const done: DungeonRun = { ...run, status: 'dead', kills: { skeleton: 3 }, met: ['skeleton', 'slime'], elderMet: ['skeleton', 'slime'], elderKills: { skeleton: 2 } };
    const s = finishRun(state, done, 2)!;
    expect(seenCount(s.player.seen, elderKey('skeleton'))).toBe(2);
    expect(s.player.seen[elderKey('slime')]).toEqual({ count: 0, firstSeenAt: 2 });
    expect(seenCount(s.player.seen, enemyKey('skeleton'))).toBe(3);
    // An older run without the fields writes no elder key.
    const { elderMet: _m, elderKills: _k, ...old } = done;
    const s2 = finishRun(state, old, 2)!;
    expect(Object.keys(s2.player.seen).some((k) => k.startsWith('elder:'))).toBe(false);
  });
});

describe('BOOK ELDERS 19 Dec D: the Cinder Elder (bowman) and the Watcher Elder (sentinel)', () => {
  it('a ranged elder that noticed the player is met, felled it counts for its own kind, and the Book names it', () => {
    const at = { x: 3 * B + 16, y: 3 * B + 16 };
    const seen = step({ ...testRun({ at, enemies: [elder(enemyAt(1, at.x + 144, at.y, 'ash_bowman', 99)), elder(enemyAt(2, at.x, at.y + 96, 'laser_sentinel', 99))] }), dodge: newDodgeState() }, [], 100, () => 0.5);
    expect([...(seen.elderMet ?? [])].sort()).toEqual(['ash_bowman', 'laser_sentinel']);
    expect(seen.elderKills).toBeUndefined();
    const bow = fell(elder(enemyAt(1, 0, 0, 'ash_bowman')));
    expect(bow.enemies).toHaveLength(0);
    expect(bow.elderKills).toEqual({ ash_bowman: 1 });
    let book = addSeen({}, elderKey('ash_bowman'), 2, 1);
    book = addSeen(book, elderKey('laser_sentinel'), 0, 1);
    if (!ELDER_ENABLED) return;
    expect(elderBookLines(book)).toEqual(['Cinder Elder: felled 2 times.', 'Watcher Elder: met in the crypt.']);
  });
});

describe('BOOK ELDERS: the Enemies tab lines', () => {
  it('nothing met = no line; only kinds met show, in the data order, calm words', () => {
    expect(elderRecords({})).toEqual([]);
    expect(elderBookLines(createNewPlayer(undefined, 0).player.seen)).toEqual([]);
    const [a, b, c] = ELDERS;
    let seen = addSeen({}, elderKey(c!.kind), 0, 1);
    seen = addSeen(seen, elderKey(a!.kind), 1, 1);
    seen = addSeen(seen, elderKey(b!.kind), 4, 1);
    expect(elderRecords(seen).map((r) => r.kind)).toEqual([a!.kind, b!.kind, c!.kind]);
    if (!ELDER_ENABLED) return;
    expect(elderBookLines(seen)).toEqual([`${a!.name}: felled once.`, `${b!.name}: felled 4 times.`, `${c!.name}: met in the crypt.`]);
    for (const line of elderBookLines(seen)) expect(line).not.toMatch(/gem|gold|coin|\d+ ?\//i);
  });
});

describe('BOOK NEXT WEIGH-IN: the Fish tab look-ahead', () => {
  it.runIf(WEIGH_IN_ENABLED)("names next week's fish, the same for everyone that week", () => {
    const at = weekStartMs(2900) + 3_600_000;
    expect(weighInNextLine({}, at)).toBe(`Next week's weigh-in fish: the ${weighInTarget(2901).name.toLowerCase()}.`);
    expect(weighInNextLine(createNewPlayer(undefined, 0).player.seen, at)).toBe(weighInNextLine({}, at));
  });
});
