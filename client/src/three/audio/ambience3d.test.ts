import { describe, expect, it } from 'vitest';
import { AmbienceClock, ambienceScene, cuesFor, gapMs, type AmbientCue } from './ambience3d.ts';

const run = (clock: AmbienceClock, s: Parameters<AmbienceClock['tick']>[0], ms: number): Map<AmbientCue, number> => {
  const n = new Map<AmbientCue, number>();
  let seed = 3;
  const rng = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let t = 0; t < ms; t += 16) for (const c of clock.tick(s, 16, rng)) n.set(c, (n.get(c) ?? 0) + 1);
  return n;
};

describe('ambience scenes', () => {
  it('maps places', () => {
    expect(ambienceScene('shop')).toBe('tavern');
    expect(ambienceScene('farm')).toBe('outdoor');
    expect(ambienceScene('lakeside')).toBe('outdoor');
    expect(ambienceScene('hotel')).toBeNull();
    expect(ambienceScene('mine')).toBe('mine'); // R22-AUDIO-1: drops and draught (actionCues3d.test.ts)
  });
  it('an empty tavern only crackles; guests chatter, a fuller room laughs', () => {
    expect(cuesFor({ scene: 'tavern', crowd: 0, night: false })).toEqual(['crackle']);
    expect(cuesFor({ scene: 'tavern', crowd: 0.2, night: false })).toEqual(['crackle', 'chatter']);
    expect(cuesFor({ scene: 'tavern', crowd: 0.5, night: false })).toContain('laugh');
  });
  it('TAVERN 10 DEC: a cooking stove sizzles, a working barrel bubbles, only in the tavern', () => {
    expect(cuesFor({ scene: 'tavern', crowd: 0, night: false, kitchen: { cooking: true, brewing: false } })).toEqual(['crackle', 'sizzle']);
    expect(cuesFor({ scene: 'tavern', crowd: 0, night: false, kitchen: { cooking: false, brewing: true } })).toEqual(['crackle', 'bubble']);
    expect(cuesFor({ scene: 'outdoor', crowd: 0, night: false, kitchen: { cooking: true, brewing: true } })).toEqual(['wind', 'bird']);
  });
  it('birds by day, crickets by night', () => {
    expect(cuesFor({ scene: 'outdoor', crowd: 0, night: false })).toEqual(['wind', 'bird']);
    expect(cuesFor({ scene: 'outdoor', crowd: 0, night: true })).toEqual(['wind', 'cricket']);
    expect(cuesFor({ scene: null, crowd: 1, night: true })).toEqual([]);
  });
});

describe('AmbienceClock', () => {
  it('plays at the set rates over a minute', () => {
    const n = run(new AmbienceClock(), { scene: 'tavern', crowd: 1, night: false }, 60_000);
    expect(n.get('crackle')!).toBeGreaterThan(15); // 27 Dec: every 0.8 to 4 s, it rattled all evening
    expect(n.get('crackle')!).toBeLessThan(75);
    expect(n.get('chatter')!).toBeGreaterThan(8);
    expect(n.get('laugh') ?? 0).toBeLessThan(8);
  });
  it('a fuller room chatters more', () => {
    expect(gapMs('chatter', 1, () => 0.5)).toBeLessThan(gapMs('chatter', 0.1, () => 0.5));
  });
  it('nothing plays outside the scene, and a scene change restarts', () => {
    const c = new AmbienceClock();
    expect(run(c, { scene: null, crowd: 1, night: false }, 30_000).size).toBe(0);
    const out = run(c, { scene: 'outdoor', crowd: 0, night: true }, 30_000);
    expect(out.get('cricket')!).toBeGreaterThan(5);
    expect(out.has('bird')).toBe(false);
    expect(out.has('crackle')).toBe(false);
  });
});
