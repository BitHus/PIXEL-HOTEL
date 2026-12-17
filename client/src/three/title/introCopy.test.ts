import { readingMs, wordCount } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { ARRIVAL_FROM_SCALE, arrivalGlide, glideScale, INTRO_TEXT, WELCOME_LINES, welcomeLine, welcomeMs, welcomeSpeaker } from './introCopy.ts';

describe('intro copy', () => {
  it('keeps every line short and every button at most 3 words', () => {
    for (const t of Object.values(INTRO_TEXT)) expect(wordCount(t)).toBeLessThanOrEqual(8);
    for (const b of [INTRO_TEXT.play, INTRO_TEXT.next, INTRO_TEXT.back, INTRO_TEXT.go]) expect(wordCount(b)).toBeLessThanOrEqual(3);
  });

  it('says tavern, never inn, and asks no tavern name', () => {
    const all = [...Object.values(INTRO_TEXT), ...WELCOME_LINES].join(' ');
    expect(all).not.toMatch(/\binn\b/i);
    expect(all).not.toMatch(/name (of )?your tavern/i);
  });

  it('puts the tavern name in the welcome line, at most 8 words for a one-word name', () => {
    for (let i = 0; i < WELCOME_LINES.length; i++) {
      const line = welcomeLine("Ada's Tavern", (i + 0.5) / WELCOME_LINES.length);
      expect(line).toContain("Ada's Tavern");
      expect(wordCount(line)).toBeLessThanOrEqual(8);
    }
    expect(welcomeLine('X', 1)).toBe(welcomeLine('X', 0.99));
    expect(welcomeLine('X', -1)).toBe(welcomeLine('X', 0));
  });

  it('a regular speaks, and the bubble stays at reading pace', () => {
    expect(welcomeSpeaker().name.length).toBeGreaterThan(0);
    const line = welcomeLine("Ada's Tavern", 0);
    expect(welcomeMs(line)).toBeGreaterThanOrEqual(readingMs(line));
  });

  it('glides in from wider and ends exactly on the framed view; reduced motion does not glide', () => {
    const g = arrivalGlide(false);
    expect(glideScale(g, 0)).toBeCloseTo(ARRIVAL_FROM_SCALE);
    expect(glideScale(g, g.ms / 2)).toBeGreaterThan(ARRIVAL_FROM_SCALE);
    expect(glideScale(g, g.ms / 2)).toBeLessThan(1);
    expect(glideScale(g, g.ms)).toBe(1);
    expect(g.welcomeAtMs).toBeGreaterThanOrEqual(g.ms);
    const r = arrivalGlide(true);
    expect(r.ms).toBe(0);
    expect(glideScale(r, 0)).toBe(1);
  });
});
