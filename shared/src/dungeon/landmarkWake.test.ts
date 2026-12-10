import { describe, expect, it } from 'vitest';
import whisperData from '../../data/cryptWhispers.json';
import { DUNGEON_BLOCK, LANDMARK_WAKE_BLOCKS } from '../config.ts';
import { generateFloor } from './generate.ts';
import { floorLandmark, landmarkNear, landmarkWhisper } from './landmarkWake.ts';
import { LANDMARK_KINDS } from './themes.ts';

describe('landmark wake (look only)', () => {
  it('every landmark kind has lines, short enough to read', () => {
    for (const k of LANDMARK_KINDS) {
      const lines = (whisperData.lines as Record<string, string[]>)[k];
      expect(lines?.length, k).toBeGreaterThan(0);
      for (const l of lines!) expect(l.length).toBeLessThanOrEqual(70);
    }
  });

  it('finds the floor landmark on generated crypt floors', () => {
    let found = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { map } = generateFloor(seed, 1, 2);
      const lm = floorLandmark(map);
      if (lm) {
        found++;
        expect(LANDMARK_KINDS).toContain(lm.kind);
      }
    }
    expect(found).toBeGreaterThanOrEqual(18);
  });

  it('wakes only within the reach (block centre to point)', () => {
    const lm = { c: 10, r: 6 };
    const B = DUNGEON_BLOCK;
    expect(landmarkNear(lm, 10.5 * B, 6.5 * B, B)).toBe(true);
    expect(landmarkNear(lm, (10.5 + LANDMARK_WAKE_BLOCKS - 0.01) * B, 6.5 * B, B)).toBe(true);
    expect(landmarkNear(lm, (10.5 + LANDMARK_WAKE_BLOCKS + 0.01) * B, 6.5 * B, B)).toBe(false);
  });

  it('the line is fixed per seed and floor, and varies across seeds', () => {
    expect(landmarkWhisper(77, 2, 'statue')).toBe(landmarkWhisper(77, 2, 'statue'));
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) seen.add(landmarkWhisper(s, 1, 'fountain'));
    expect(seen.size).toBeGreaterThan(1);
    // An unknown kind falls back to the statue's lines (never undefined).
    expect(typeof landmarkWhisper(5, 1, 'nope')).toBe('string');
  });
});
