import { FISH_EARLY_LOCK_MS, FISH_NIBBLE_MS, fishRecastReady, fishStep, newFishSession, seededRng } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import {
  catchExtras,
  flightElapsed, LAND_GUARD_MS, pressCounts, queueHold, BITE_DROP, castRecovery, FIGHT_MARK_MS, fightMark, READY_MS, bobberPose, biteRings, glide, DIVE_RATE, RING_MS, standAside, ASIDE, fishGlint, GLINT_EVERY_MS, NIBBLE_WEIGHT, NIBBLE_WOBBLE_MS, sagStep, waterRing, CATCH_LEAP_MS, fightLeapNow, openingMove, OPENING_MS, LEAP_GAP_MS, LEAP_GLOW, leapArc, lineHum, lineSag, ROD_MAX, ROD_MIN, rodKick, rodLoad, springStep, thrashSplash, type RodSpring,
} from './fishFeel.ts';

it('keeps the held catch off the ground while showing bycatch, a second fish or the fish behind a star', () => {
  const fish = { itemId: 'mudfin', count: 1, rank: 'common' } as const;
  const star = { itemId: 'drowned_star', count: 1, rank: 'legendary' } as const;
  const pair = { ...fish, count: 2 };
  expect(catchExtras([fish], fish.itemId)).toEqual([]);
  expect(catchExtras([pair, star], fish.itemId)).toEqual([fish, star]);
  expect(catchExtras([pair, star], star.itemId)).toEqual([pair]);
  expect(pair.count).toBe(2);
});

it('a finger down and up before the step runs still pushes the box (a tap), a longer hold stays press and release', () => {
  const reel = { ...newFishSession(seededRng(1)), phase: 'reel' as const };
  const quick: Parameters<typeof queueHold>[0] = [];
  queueHold(quick, true);
  queueHold(quick, false);
  expect(quick).toEqual([{ t: 'tap' }]);
  expect(fishStep(reel, quick, 0, seededRng(1)).boxVel).toBeGreaterThan(reel.boxVel);
  queueHold(quick, false); // its press already went out with an earlier step
  expect(quick).toEqual([{ t: 'tap' }, { t: 'release' }]);
});

const settle = (target: number, ms = 3000): RodSpring => {
  let s: RodSpring = { x: 0, v: 0 };
  for (let t = 0; t < ms; t += 16) s = springStep(s, target, 16);
  return s;
};

describe('rod spring', () => {
  it('settles on the load without running away', () => {
    const s = settle(0.5);
    expect(s.x).toBeCloseTo(0.5, 2);
    expect(Math.abs(s.v)).toBeLessThan(0.01);
  });
  it('a strike kick whips it back past zero, then it comes back to the load', () => {
    let s: RodSpring = { x: rodLoad('under'), v: rodKick('hooked') };
    let min = s.x;
    for (let t = 0; t < 400; t += 16) {
      s = springStep(s, rodLoad('reel', 0), 16);
      min = Math.min(min, s.x);
    }
    expect(min).toBeLessThan(0.2);
    for (let t = 0; t < 2500; t += 16) s = springStep(s, rodLoad('reel', 0), 16);
    expect(s.x).toBeCloseTo(rodLoad('reel', 0), 2);
  });
  it('stays inside its limits and survives a huge frame', () => {
    let s: RodSpring = { x: 0, v: 500 };
    for (let i = 0; i < 20; i++) s = springStep(s, 10, 5000);
    expect(s.x).toBeLessThanOrEqual(ROD_MAX);
    s = { x: 0, v: -500 };
    for (let i = 0; i < 20; i++) s = springStep(s, -10, 16);
    expect(s.x).toBeGreaterThanOrEqual(ROD_MIN);
  });
});

describe('rod load', () => {
  it('reads the moment: float < nibble < under, and the reel grows with the strain', () => {
    expect(rodLoad('float')).toBeLessThan(rodLoad('nibble'));
    expect(rodLoad('nibble')).toBeLessThan(rodLoad('under'));
    expect(rodLoad('reel', 1)).toBeGreaterThan(rodLoad('reel', 0));
    expect(rodLoad('reel', 0.5, 'dive')).toBeGreaterThan(rodLoad('reel', 0.5, 'swim'));
    expect(rodLoad('reel', 1, 'pull')).toBeLessThanOrEqual(ROD_MAX);
    expect(rodLoad('none')).toBe(0);
  });
  it('the bite pulls down, the strike and the catch whip back', () => {
    expect(rodKick('bite')).toBeGreaterThan(0);
    expect(rodKick('hooked')).toBeLessThan(0);
    expect(rodKick('caught')).toBeLessThan(0);
  });
});

describe('line', () => {
  it('slack while waiting (more on a longer line), taut in the bite, straight at full strain', () => {
    expect(lineSag('float', 4)).toBeGreaterThan(lineSag('float', 1));
    expect(lineSag('under', 4)).toBeLessThan(lineSag('float', 1));
    expect(lineSag('reel', 3, 1)).toBe(0);
    expect(lineSag('reel', 3, 0)).toBeGreaterThan(0);
  });
  it('hums only under high strain, never at its ends', () => {
    for (let t = 0; t < 2; t += 0.013) {
      expect(Math.abs(lineHum(0.2, 0.5, t))).toBe(0);
      expect(lineHum(1, 0, t)).toBeCloseTo(0, 9);
      expect(Math.abs(lineHum(1, 0.5, t))).toBeLessThanOrEqual(0.03);
    }
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => Math.abs(lineHum(1, 0.5, i * 0.011))))).toBeGreaterThan(0.02);
  });
});

describe('R21-FISH-2 a nibble never looks like the bite', () => {
  const ages = Array.from({ length: 33 }, (_, i) => (i / 32) * NIBBLE_WOBBLE_MS);
  it('the bobber stays afloat on a nibble and is gone at the bite, also without motion', () => {
    for (const still of [false, true])
      for (const a of ages) expect(bobberPose('nibble', a, 0, still).drop).toBeLessThan(BITE_DROP / 5);
    // Gone, stick and all (the model is 0.165 high), back up when the window closes.
    expect(bobberPose('under', 1e9, 1).drop).toBeGreaterThan(0.165);
    expect(bobberPose('under', 1e9, 0).drop).toBe(0);
  });
  it('a rarer fish nibbles heavier, and even a legendary nibble stays afloat', () => {
    const peak = (w: number, part: 'drop' | 'tilt'): number => Math.max(...ages.map((a) => Math.abs(bobberPose('nibble', a, 0, false, w)[part])));
    const ranks = ['common', 'rare', 'ultra_rare', 'legendary'] as const;
    for (let i = 1; i < ranks.length; i++) for (const part of ['drop', 'tilt'] as const)
      expect(peak(NIBBLE_WEIGHT[ranks[i]!], part)).toBeGreaterThan(peak(NIBBLE_WEIGHT[ranks[i - 1]!], part) * 1.05);
    expect(peak(NIBBLE_WEIGHT.legendary, 'drop')).toBeLessThan(BITE_DROP / 5);
  });
  it('a glint runs over a rare back, more often when rarer; never on a common fish', () => {
    for (let ms = 0; ms < 5000; ms += 50) {
      expect(fishGlint('common', ms).size).toBe(0);
      const g = fishGlint('rare', ms);
      expect(g.size).toBeGreaterThanOrEqual(0);
      expect(Math.abs(g.at)).toBeLessThanOrEqual(0.5);
    }
    expect(GLINT_EVERY_MS.legendary).toBeLessThan(GLINT_EVERY_MS.ultra_rare);
    expect(GLINT_EVERY_MS.ultra_rare).toBeLessThan(GLINT_EVERY_MS.rare);
    expect(fishGlint('rare', 0, true)).toEqual(fishGlint('rare', 1234, true)); // reduced motion: still
  });
  it('the wobble starts and ends upright and outlives the rule pulse without a jump', () => {
    expect(bobberPose('nibble', 0, 0).tilt).toBeCloseTo(0, 9);
    expect(Math.abs(bobberPose('float', NIBBLE_WOBBLE_MS - 1, 0).tilt)).toBeLessThan(0.02);
    expect(bobberPose('float', NIBBLE_WOBBLE_MS, 0)).toEqual({ drop: 0, tilt: 0 });
  });
  it('only the bite draws the line straight and bends the rod deep', () => {
    expect(lineSag('nibble', 4)).toBeGreaterThan(lineSag('under', 4) * 5);
    expect(rodLoad('under')).toBeGreaterThan(rodLoad('nibble') * 3);
    expect(rodKick('bite')).toBeGreaterThan(rodKick('nibble') * 3);
  });
  it('the line eases into its belly and snaps tight on the bite', () => {
    expect(sagStep(0.2, 0.1, 'nibble', 16)).toBeGreaterThan(0.18);
    expect(sagStep(0.2, 0.01, 'under', 200)).toBeLessThan(0.02);
    expect(sagStep(0.2, 0.1, 'float', 5000)).toBeCloseTo(0.1, 6);
  });
  it('the nibble ring stays small and faint, the wide ring is wide and bright, both fade out', () => {
    const peak = (kind: 'small' | 'wide'): number => Math.max(...Array.from({ length: 60 }, (_, i) => waterRing(kind, i * 20).opacity));
    for (let ms = 0; ms <= 1200; ms += 20) expect(waterRing('small', ms).scale).toBeLessThanOrEqual(1.7);
    expect(peak('small')).toBeLessThan(peak('wide') * 0.6);
    for (const kind of ['small', 'wide'] as const) for (const ms of [0, RING_MS[kind], 1e9]) expect(waterRing(kind, ms).opacity).toBe(0);
    expect(waterRing('wide', 1e9).scale).toBe(5);
  });
});

describe('SMOOTH 25 DEC', () => {
  it('the dive has no jump: soft start, no overshoot, all the way under within 0.25 s', () => {
    let s = { x: 0, v: 0 };
    let worst = 0;
    for (let ms = 0; ms < 250; ms += 16) {
      const n = glide(s, BITE_DROP, 16, DIVE_RATE);
      worst = Math.max(worst, n.x - s.x);
      expect(n.x).toBeGreaterThanOrEqual(s.x);
      expect(n.x).toBeLessThanOrEqual(BITE_DROP);
      s = n;
    }
    expect(worst).toBeLessThan(BITE_DROP * 0.2);
    expect(s.x).toBeGreaterThan(BITE_DROP * 0.95);
  });
  it('the same curve at 60 and at 15 pictures a second', () => {
    let a = { x: 0, v: 0 };
    for (let i = 0; i < 16; i++) a = glide(a, 1, 16, 10);
    let b = { x: 0, v: 0 };
    for (let i = 0; i < 4; i++) b = glide(b, 1, 64, 10);
    expect(a.x).toBeCloseTo(b.x, 9);
  });
  it('the bite sends three rings, then one now and then, the same at every frame rate', () => {
    const count = (step: number): number => {
      let n = 0;
      for (let ms = 0; ms < 1600; ms += step) n += biteRings(ms, ms + step);
      return n;
    };
    expect(biteRings(0, 400)).toBe(3);
    expect(count(16)).toBe(count(80));
  });
  it('the angler stands across the line only when it runs toward or away from the camera', () => {
    expect(Math.abs(standAside(0, 0))).toBeCloseTo(ASIDE, 9);
    expect(Math.abs(standAside(Math.PI, 0))).toBeCloseTo(ASIDE, 9);
    expect(standAside(Math.PI / 2, 0)).toBeCloseTo(0, 9);
    expect(standAside(0.3, 0)).toBeGreaterThan(0); // toward the side the line already leans to
    expect(standAside(-0.3, 0)).toBeLessThan(0);
  });
});

describe('leaps', () => {
  it('the arc starts and ends on its points and peaks at the height halfway', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 2, y: 1, z: -2 };
    expect(leapArc(0, a, b, 1)).toEqual(a);
    expect(leapArc(1, a, b, 1)).toEqual(b);
    expect(leapArc(0.5, a, b, 1).y).toBeCloseTo(1.5, 9);
  });
  it('a fight leap only on a fresh dash, spaced out, by chance', () => {
    expect(fightLeapNow('swim', 'burst', LEAP_GAP_MS, 0.1)).toBe(true);
    expect(fightLeapNow('burst', 'burst', LEAP_GAP_MS, 0.1)).toBe(false);
    expect(fightLeapNow('swim', 'burst', LEAP_GAP_MS - 1, 0.1)).toBe(false);
    expect(fightLeapNow('swim', 'burst', LEAP_GAP_MS, 0.99)).toBe(false);
    expect(fightLeapNow('swim', 'dive', LEAP_GAP_MS, 0)).toBe(false);
  });
  it('F4: each fight style opens in its own way, starts and ends at rest; a thing does nothing', () => {
    const peak = (style: 'heavy' | 'dart' | 'dive', part: 'dip' | 'out' | 'side'): number => {
      let m = 0;
      for (let ms = 0; ms <= OPENING_MS; ms += 10) m = Math.max(m, Math.abs(openingMove(style, ms)[part]));
      return m;
    };
    expect(peak('dive', 'dip')).toBeGreaterThan(0.3);
    expect(peak('heavy', 'out')).toBeGreaterThan(0.4);
    expect(peak('dart', 'side')).toBeGreaterThan(0.25);
    expect(peak('dart', 'dip') + peak('dive', 'side') + peak('heavy', 'side')).toBe(0);
    expect(openingMove('dive', OPENING_MS)).toEqual({ dip: 0, out: 0, side: 0 });
    expect(openingMove(undefined, 300)).toEqual({ dip: 0, out: 0, side: 0 });
  });
  it('every way of fighting leaves its own mark in the first second; a thing or a chest none; reduced motion holds it still', () => {
    for (const style of ['heavy', 'dart', 'dive'] as const) {
      expect(fightMark(style, 0)).toBeNull();
      expect(fightMark(style, FIGHT_MARK_MS)).toBeNull();
      expect(fightMark(style, 400)!.opacity).toBeGreaterThan(0.8); // clear while you look
      expect(fightMark(style, 980)!.opacity).toBeLessThan(0.1); // and gone without a pop
      const [a, b] = [fightMark(style, 300, true)!, fightMark(style, 600, true)!];
      expect({ ...a, opacity: 0 }).toEqual({ ...b, opacity: 0 });
    }
    expect(fightMark('heavy', 800)!.scale).toBeGreaterThan(fightMark('heavy', 200)!.scale);
    expect(fightMark('dart', 500)!.drawn).toBeGreaterThan(fightMark('dart', 100)!.drawn);
    expect(fightMark('dive', 800)!.scale).toBeLessThan(fightMark('dive', 200)!.scale);
    expect(fightMark('dive', 800)!.turn).toBeGreaterThan(fightMark('dive', 200)!.turn);
    expect(fightMark(undefined, 300)).toBeNull();
  });
  it('after a too early pull the float lights up exactly when the next cast can go', () => {
    expect(castRecovery(FISH_EARLY_LOCK_MS - 1)).toEqual({ glow: 0, swell: 1 });
    expect(fishRecastReady(0, FISH_EARLY_LOCK_MS)).toBe(true);
    expect(castRecovery(FISH_EARLY_LOCK_MS)!.glow).toBe(1);
    expect(castRecovery(FISH_EARLY_LOCK_MS + READY_MS / 2)!.swell).toBeGreaterThan(1.2);
    expect(castRecovery(FISH_EARLY_LOCK_MS + READY_MS / 2, true)).toEqual({ glow: 1, swell: 1 });
    expect(castRecovery(FISH_EARLY_LOCK_MS + READY_MS)).toBeNull();
  });
  it('rare things look rare: longer hang time and a stronger glow per rank', () => {
    const ranks = ['common', 'rare', 'ultra_rare', 'legendary'] as const;
    for (let i = 1; i < ranks.length; i++) {
      expect(CATCH_LEAP_MS[ranks[i]!]).toBeGreaterThan(CATCH_LEAP_MS[ranks[i - 1]!]);
      expect(LEAP_GLOW[ranks[i]!]).toBeGreaterThan(LEAP_GLOW[ranks[i - 1]!]);
    }
    expect(LEAP_GLOW.common).toBe(0);
  });
  it('a dive splashes hardest, a calm swim not at all', () => {
    expect(thrashSplash('dive')).toBeGreaterThan(thrashSplash('pull'));
    expect(thrashSplash('pull')).toBeGreaterThan(thrashSplash('burst'));
    expect(thrashSplash('swim')).toBe(0);
  });
});

describe('the line in the air (1 Jan)', () => {
  it('a second tap before the bobber lies still is no early pull; after that it is, and a bite or a reel always hears the thumb', () => {
    expect(pressCounts('wait', null)).toBe(false);
    expect(pressCounts('wait', LAND_GUARD_MS - 1)).toBe(false);
    expect(pressCounts('wait', LAND_GUARD_MS)).toBe(true);
    for (const phase of ['bite', 'reel'] as const) expect(pressCounts(phase, null)).toBe(true);
  });
  it('the quickest bite still waits for the bobber: no nibble and no bite in the air; a normal wait runs on', () => {
    const rng = seededRng(3);
    for (const waitMs of [500, 800, 1800, 1900]) {
      let s = { ...newFishSession(rng), waitMs };
      const seen: string[] = [];
      for (let t = 0; t < 900; t += 16) {
        s = fishStep(s, [], flightElapsed(s.waitMs, 16), rng);
        seen.push(...s.events.map((e) => e.t));
      }
      expect([waitMs, s.phase, seen]).toEqual([waitMs, 'wait', []]);
    }
    expect(flightElapsed(FISH_NIBBLE_MS + 2000, 16)).toBe(16);
  });
});
