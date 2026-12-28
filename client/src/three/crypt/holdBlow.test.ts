import { describe, expect, it } from 'vitest';
import { type DungeonInput, type DungeonRun, newCaveRun, seededRng, step } from '@pixel-hotel/shared';
import { createEnemyHold } from './enemyHold.ts';
import { blowComing, blowDue, pauseFight } from './holdBlow.ts';

/** A real run with one tough slime `d` px to the right. */
function run(d: number): DungeonRun {
  const r = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, depth: 1 });
  const e = { id: 7, kind: 'slime', x: r.player.x + d, y: r.player.y, hp: 1e6, maxHp: 1e6, windupMs: 0, cooldownMs: 1e6 };
  return { ...r, enemies: [e] as unknown as DungeonRun['enemies'] };
}
const stand = (r: DungeonRun): DungeonInput => ({ t: 'click_point', x: r.player.x, y: r.player.y });

describe('attack held while the stick steers', () => {
  it('hidden before blur releases both the button and the run before pause discards input', () => {
    const rng = seededRng(1);
    let r = step(run(20), [{ t: 'attack', hold: true }], 0, rng);
    expect(r.player.attackHold).toBe(true);
    let held = true;
    let paused = false;
    pauseFight(() => { held = false; }, (i) => {
      if (!paused) r = step(r, [i], 0, rng);
    }, () => { paused = true; });
    expect(paused).toBe(true);
    expect(held).toBe(false);
    expect(r.player.attackHold).toBe(false);
  });
  it('a finger on an enemy: the blows go on although every goal ends the hold', () => {
    let r = run(20);
    let hits = 0;
    const rng = seededRng(1);
    const apply = (i: DungeonInput): void => {
      r = step(r, [i], 0, rng);
      hits += r.events.filter((e) => e.t === 'hit').length;
    };
    const hold = createEnemyHold(apply, () => true);
    hold.down(r, 7, 0);
    for (let ms = 0; ms < 2000; ms += 50) {
      hold.step(r, ms);
      if (ms % 100 === 0) apply(stand(r));
      r = step({ ...r, enemies: run(20).enemies }, [], 50, rng);
      hits += r.events.filter((e) => e.t === 'hit').length;
    }
    expect(hits).toBeGreaterThanOrEqual(4);
  });
  it('asks again only when ready, not held by the rule, and in reach', () => {
    const r = run(20);
    expect(blowDue(r, true)?.id).toBe(7);
    expect(blowDue({ ...r, player: { ...r.player, attackHold: true } }, false)).toBeNull();
    expect(blowDue({ ...r, player: { ...r.player, attackReadyAt: 1e9 } }, false)).toBeNull();
    expect(blowDue(r, true, 8)).toBeNull();
  });
  it('steering: an enemy a step away is not walked back to; standing still it is', () => {
    expect(blowDue(run(50), true)).toBeNull();
    expect(blowDue(run(50), false)?.id).toBe(7);
  });
  it('a press on an enemy a step away holds the stick back until the blow lands, and never for long', () => {
    const r = step(run(50), [{ t: 'attack', hold: true }], 0, seededRng(1));
    expect(r.player.pendingHit).toBe(true);
    expect(blowComing(r, 100)).toBe(true);
    expect(blowComing(r, 500)).toBe(false);
    expect(blowComing(run(20), 100)).toBe(false);
  });
});
