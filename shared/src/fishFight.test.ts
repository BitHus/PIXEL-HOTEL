// D3 / F3 fish fight styles (fishFight.ts + fishing.ts styledSwimStep). Numbers in docs/NOTES.md D3 FISH FIGHT STYLES.
import { describe, expect, it } from 'vitest';
import { FISH_BAR, FISH_FIGHT, FISH_SLACK_DRAIN, FISH_TAP_STRAIN_S, FISH_TENSION_EASE, FISH_TICK_MS, FISH_REEL } from './config.ts';
import { BASE_CATCH_TYPES } from './fish.ts';
import { FIGHT_STYLES, type FightStyle, fightStyleOf, sessionFightStyle, slackDrain, straining, STRAIN_MOOD, tensionRise, tensionStep, tensionTap } from './fishFight.ts';
import { newFishSession, step, swimStep, type FishSession, type FishSwim } from './fishing.ts';
import { FISH_BOT_GRIP, FISH_BOTS, botPlay, botSession } from './fishingSim.ts';
import { seededRng } from './rng.ts';
import type { Rank } from './types.ts';

const CATCH: Record<FightStyle, string> = { heavy: 'lantern_carp', dart: 'stripe_pike', dive: 'copper_trout' };

/** A hooked session of a fixed catch (style from the hook). */
function hooked(catchId: string, rank: Rank, seed = 3): FishSession {
  const s = { ...newFishSession(seededRng(seed)), rank, catchId, phase: 'bite' as const, biteMs: 500 };
  return step(s, [{ t: 'tap' }], 0, seededRng(seed));
}

/** 60 s of a fish's path: strain segments (count, mean ms, where they end), speeds and direction changes. */
function watch(style: FightStyle, rank: Rank = 'rare', seed = 11): { strains: number; strainMs: number; ends: number[]; meanSpeed: number; peak: number; turns: number } {
  let f: FishSwim = { fishPos: 50, fishTarget: 50, fishTurnMs: 0, fishSpeedMul: 1, fishVel: 0, fishFace: 'right', fishMood: 'swim' };
  const rng = seededRng(seed);
  let strains = 0;
  let strainTicks = 0;
  const ends: number[] = [];
  let sum = 0;
  let peak = 0;
  let turns = 0;
  for (let i = 0; i < 1200; i++) {
    const n = swimStep(f, rank, rng, FISH_TICK_MS, 1, style);
    const was = straining(style, f.fishMood);
    const is = straining(style, n.fishMood);
    if (is && !was) strains++;
    if (was && !is) ends.push(f.fishPos);
    if (is) strainTicks++;
    if (Math.sign(n.fishVel) !== Math.sign(f.fishVel) && Math.abs(n.fishVel) > 2) turns++;
    sum += Math.abs(n.fishVel);
    peak = Math.max(peak, Math.abs(n.fishVel));
    f = n;
  }
  return { strains, strainMs: strains ? (strainTicks * FISH_TICK_MS) / strains : 0, ends, meanSpeed: sum / 1200, peak, turns };
}

describe('D3 the fight style of a catch comes from its family', () => {
  it('pond = heavy (the catfish too), any deep = dive, river = dart; things have none', () => {
    expect(fightStyleOf('pebble_perch')).toBe('heavy');
    expect(fightStyleOf('lantern_carp')).toBe('heavy');
    expect(fightStyleOf('moss_catfish')).toBe('heavy');
    expect(fightStyleOf('mudfin')).toBe('dart');
    expect(fightStyleOf('stripe_pike')).toBe('dart');
    expect(fightStyleOf('copper_trout')).toBe('dive');
    expect(fightStyleOf('moonscale_eel')).toBe('dive');
    expect(fightStyleOf('old_king_barbel')).toBe('dive');
    expect(fightStyleOf('old_boot')).toBeUndefined();
    expect(fightStyleOf('pearl')).toBeUndefined();
    expect(fightStyleOf('no_such_fish')).toBeUndefined();
  });

  it('every base fish has a style and every style is in the base table (each fights one of three ways)', () => {
    const styles = new Set(BASE_CATCH_TYPES.filter((c) => c.kind === 'fish').map((c) => fightStyleOf(c.id)));
    expect(styles.has(undefined)).toBe(false);
    for (const s of FIGHT_STYLES) expect(styles.has(s)).toBe(true);
  });

  it('the hook sets the style and a slack line; a thing has none; the kill switch gives none', () => {
    const s = hooked('stripe_pike', 'rare');
    expect(s.phase).toBe('reel');
    expect(s.fight).toBe('dart');
    expect(s.tension).toBe(0);
    const boot = hooked('old_boot', 'common');
    expect(boot.fight).toBeUndefined();
    expect(boot.tension).toBeUndefined();
    expect(sessionFightStyle('stripe_pike', false)).toBeUndefined();
  });
});

describe('D3 the three styles move differently (swimStep with a style)', () => {
  it('HEAVY: slow (lowest mean speed), long steady pulls (over 1.5 s) up to the top of the bar', () => {
    const h = watch('heavy');
    const d = watch('dart');
    expect(h.strains).toBeGreaterThan(3);
    expect(h.strainMs).toBeGreaterThan(1500);
    expect(h.meanSpeed).toBeLessThan(d.meanSpeed);
    expect(h.peak).toBeLessThan(d.peak);
    expect(Math.min(...h.ends)).toBeGreaterThan(FISH_BAR * 0.6);
  });

  it('DARTING: many short dashes (under half a heavy pull), both ways, and the most turns', () => {
    const d = watch('dart');
    const h = watch('heavy');
    expect(d.strains).toBeGreaterThan(8);
    expect(d.strainMs).toBeLessThan(h.strainMs / 2);
    expect(d.ends.some((p) => p < 50)).toBe(true);
    expect(d.ends.some((p) => p > 50)).toBe(true);
    expect(d.turns).toBeGreaterThan(h.turns);
  });

  it('DIVING: plunges to the far end (the fastest move of all), then surges back', () => {
    const v = watch('dive', 'ultra_rare');
    expect(v.strains).toBeGreaterThan(3);
    for (const p of v.ends) expect(p).toBeGreaterThan(FISH_BAR * 0.8);
    expect(v.peak).toBeGreaterThan(FISH_REEL.ultra_rare.speed * 1.8);
    // Right after a dive the fish heads back to the low half.
    let f: FishSwim = { fishPos: 90, fishTarget: 92, fishTurnMs: 50, fishSpeedMul: FISH_FIGHT.dive.strainMul, fishVel: 0, fishFace: 'right', fishMood: 'dive' };
    f = swimStep(f, 'ultra_rare', seededRng(4), FISH_TICK_MS, 1, 'dive');
    expect(f.fishMood).toBe('swim');
    expect(f.fishTarget).toBeLessThan(FISH_BAR / 2);
  });

  it('stays in the bar and is deterministic', () => {
    for (const style of FIGHT_STYLES) {
      const run = (): number[] => {
        let f: FishSwim = { fishPos: 50, fishTarget: 50, fishTurnMs: 0, fishSpeedMul: 1, fishVel: 0, fishFace: 'right', fishMood: 'swim' };
        const rng = seededRng(5);
        const out: number[] = [];
        for (let i = 0; i < 600; i++) {
          f = swimStep(f, 'legendary', rng, FISH_TICK_MS, 1.2, style);
          expect(f.fishPos).toBeGreaterThanOrEqual(0);
          expect(f.fishPos).toBeLessThanOrEqual(FISH_BAR);
          out.push(f.fishPos);
        }
        return out;
      };
      expect(run()).toEqual(run());
    }
  });
});

describe('D3 line tension: holding through a strain move strains the line, letting go eases it, full = snap', () => {
  it('rises only while held in the strain move; eases faster when let go', () => {
    const o = { style: 'dart' as const, rank: 'rare' as const, power: 1 };
    expect(tensionStep(0, { ...o, mood: 'burst', held: true }, 0.1)).toBeCloseTo(tensionRise('dart', 'rare') * 0.1, 9);
    expect(tensionStep(0.5, { ...o, mood: 'swim', held: true }, 0.1)).toBeLessThan(0.5);
    expect(tensionStep(0.5, { ...o, mood: 'burst', held: false }, 0.1)).toBeCloseTo(0.5 - FISH_TENSION_EASE * 0.1, 9);
    expect(tensionStep(0.5, { ...o, mood: 'swim', held: false }, 0.1)).toBeLessThan(tensionStep(0.5, { ...o, mood: 'swim', held: true }, 0.1));
    expect(tensionStep(0.99, { ...o, mood: 'burst', held: true }, 1)).toBe(1);
  });

  it('the rarer and the bigger the fish, the faster it strains; Reel master slows it', () => {
    for (const style of FIGHT_STYLES) {
      expect(tensionRise(style, 'rare')).toBeGreaterThan(tensionRise(style, 'common'));
      expect(tensionRise(style, 'legendary')).toBeGreaterThan(tensionRise(style, 'ultra_rare'));
      expect(tensionRise(style, 'rare', 1.2)).toBeGreaterThan(tensionRise(style, 'rare', 1));
      expect(tensionRise(style, 'rare', 1, 0.84)).toBeLessThan(tensionRise(style, 'rare'));
    }
    // The fast moves strain fastest.
    expect(tensionRise('dive', 'rare')).toBeGreaterThan(tensionRise('dart', 'rare'));
    expect(tensionRise('dart', 'rare')).toBeGreaterThan(tensionRise('heavy', 'rare'));
  });

  it('a heavy pull held from start to end snaps a rare fish; letting go once halfway keeps it (a common forgives the full pull)', () => {
    const hold = (rank: Rank, letGoHalfway: boolean): number => {
      let t = 0;
      const ticks = FISH_FIGHT.heavy.strainMax / FISH_TICK_MS;
      for (let i = 0; i < ticks; i++) {
        const held = !(letGoHalfway && i >= ticks / 2 && i < ticks / 2 + 6);
        t = tensionStep(t, { style: 'heavy', rank, mood: 'pull', held }, FISH_TICK_MS / 1000);
      }
      return t;
    };
    expect(hold('rare', false)).toBe(1);
    expect(hold('rare', true)).toBeLessThan(1);
    expect(hold('common', false)).toBeLessThan(1);
  });

  it('a tap during a strain move strains the line a little; outside it nothing', () => {
    const o = { style: 'dive' as const, rank: 'ultra_rare' as const };
    expect(tensionTap(0, { ...o, mood: 'dive' })).toBeCloseTo(tensionRise('dive', 'ultra_rare') * FISH_TAP_STRAIN_S, 9);
    expect(tensionTap(0.2, { ...o, mood: 'swim' })).toBe(0.2);
  });

  it('full tension in the reel = the line snaps: escaped with snapped', () => {
    const s0 = hooked('copper_trout', 'rare');
    const s = step({ ...s0, fill: 50, held: true, fishMood: 'dive', fishTurnMs: 5000, fishTarget: 95, tension: 0.99 }, [], FISH_TICK_MS, seededRng(1));
    expect(s.phase).toBe('done');
    expect(s.outcome).toBe('escaped');
    expect(s.events).toContainEqual({ t: 'escaped', snapped: true });
  });

  it('LET IT RUN: while let go in a strain move the catch bar drains only FISH_SLACK_DRAIN as fast', () => {
    expect(slackDrain('heavy', 'pull', false)).toBe(FISH_SLACK_DRAIN);
    expect(slackDrain('heavy', 'pull', true)).toBe(1);
    expect(slackDrain('heavy', 'swim', false)).toBe(1);
    expect(slackDrain(undefined, 'burst', false)).toBe(1);
    // The same out-of-box tick in a pull: let go loses FISH_SLACK_DRAIN of what held loses.
    const s0 = hooked('lantern_carp', 'rare');
    const base = { ...s0, fill: 50, fishMood: 'pull' as const, fishPos: 95, fishTarget: 95, boxPos: 13, boxVel: 0, fishTurnMs: 5000 };
    const slack = step({ ...base, held: false }, [], FISH_TICK_MS, seededRng(2));
    const taut = step({ ...base, held: true }, [], FISH_TICK_MS, seededRng(2));
    expect(50 - slack.fill).toBeCloseTo((50 - taut.fill) * FISH_SLACK_DRAIN, 6);
  });

  it('the strain move of each style has its own mood (the art and the buzz follow it)', () => {
    expect(STRAIN_MOOD).toEqual({ heavy: 'pull', dart: 'burst', dive: 'dive' });
  });
});

describe('D3 letting go at the right moment matters (bots of fishingSim.ts)', () => {
  /** Lands / snaps of n hooked fish of one catch with one bot. */
  const play = (catchId: string, rank: Rank, bot: typeof FISH_BOT_GRIP, n = 60): { won: number; snapped: number } => {
    let won = 0;
    let snapped = 0;
    for (let seed = 1; seed <= n; seed++) {
      const s = botPlay({ ...botSession(rank, seed), catchId }, bot, seed * 7 + 3);
      if (s.outcome === 'caught') won++;
      if (s.events.some((e) => e.t === 'escaped' && e.snapped)) snapped++;
    }
    return { won: won / n, snapped: snapped / n };
  };

  it('a sharp player who never lets go snaps rare heavy and darting fish and ultra rare divers; one who lets go on a red line lands more', () => {
    for (const [style, rank] of [['heavy', 'rare'], ['dart', 'rare'], ['dive', 'ultra_rare']] as const) {
      const id = style === 'dive' ? 'moonscale_eel' : CATCH[style];
      const grip = play(id, rank, FISH_BOT_GRIP);
      const ease = play(id, rank, FISH_BOTS.sharp);
      expect(grip.snapped).toBeGreaterThan(0.1);
      expect(ease.snapped).toBeLessThan(0.03);
      expect(ease.won).toBeGreaterThan(grip.won + 0.05);
    }
  });

  it('common fish forgive: every player lands every common of every style', () => {
    for (const id of ['mudfin', 'pebble_perch', 'pond_loach', 'silver_dace']) {
      for (const bot of Object.values(FISH_BOTS)) expect(play(id, 'common', bot, 40).won).toBe(1);
    }
  });
});
