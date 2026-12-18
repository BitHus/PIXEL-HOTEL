import { describe, expect, it } from 'vitest';
import { BLINK, blinkAlpha, blinkSlow, CEREMONY_MS, ceremonyPose, DUST_GAP_MS, DUST_MIN_WALK_MS, dustStart, dustStep, rankBang, rollBeats, SPLICE_ROLL_MS } from './feelPass.ts';

describe('blink', () => {
  it('rises to its peak and fades to nothing', () => {
    const b = BLINK.perfect;
    expect(blinkAlpha('perfect', 0, false)).toBe(0);
    expect(blinkAlpha('perfect', b.flashMs * 0.2, false)).toBeCloseTo(b.peak);
    expect(blinkAlpha('perfect', b.flashMs, false)).toBe(0);
    expect(blinkAlpha('perfect', b.flashMs * 0.2, true)).toBe(0);
  });
  it('slows only for a blink, never with reduced motion, and stays short', () => {
    expect(blinkSlow(10, 50, 0.3, false)).toBe(0.3);
    expect(blinkSlow(60, 50, 0.3, false)).toBe(1);
    expect(blinkSlow(10, 50, 0.3, true)).toBe(1);
    for (const b of Object.values(BLINK)) expect(b.slowMs).toBeLessThanOrEqual(160);
  });
});

describe('dust', () => {
  it('puffs on a start and on a stop after a real walk', () => {
    const s = dustStart();
    expect(dustStep(s, true, 0, false)).toBe('start');
    expect(dustStep(s, true, 100, false)).toBeNull();
    expect(dustStep(s, false, DUST_MIN_WALK_MS + 10, false)).toBe('stop');
  });
  it('a tiny step makes no stop puff, a flicker makes no second puff', () => {
    const s = dustStart();
    dustStep(s, true, 0, false);
    expect(dustStep(s, false, 50, false)).toBeNull();
    expect(dustStep(s, true, 100, false)).toBeNull(); // within the gap
    expect(dustStep(s, false, 100 + DUST_MIN_WALK_MS, false)).toBe('stop');
    expect(DUST_GAP_MS).toBeGreaterThan(0);
  });
  it('reduced motion never puffs', () => {
    const s = dustStart();
    expect(dustStep(s, true, 0, true)).toBeNull();
    expect(dustStep(s, false, 1000, true)).toBeNull();
  });
});

describe('rank bang', () => {
  it('common is quiet, each higher rank pops bigger', () => {
    expect(rankBang('common')).toBeNull();
    const r = rankBang('rare')!.sparks;
    const u = rankBang('ultra_rare')!.sparks;
    const l = rankBang('legendary')!.sparks;
    expect(r).toBeLessThan(u);
    expect(u).toBeLessThan(l);
  });
});

describe('precious ceremony', () => {
  it('the beam comes down onto the block and fades out', () => {
    expect(ceremonyPose(0)!.bottom).toBeCloseTo(3);
    expect(ceremonyPose(CEREMONY_MS * 0.35)!.bottom).toBeCloseTo(0);
    expect(ceremonyPose(CEREMONY_MS * 0.99)!.alpha).toBeLessThan(0.05);
    expect(ceremonyPose(CEREMONY_MS)).toBeNull();
  });
});

describe('splice roll', () => {
  it('beats speed up and stay inside the roll', () => {
    const b = rollBeats();
    for (let i = 1; i < b.length; i++) expect(b[i]!).toBeGreaterThan(b[i - 1]!);
    expect(b[b.length - 1]!).toBeLessThan(SPLICE_ROLL_MS / 1000);
    expect(b[1]! - b[0]!).toBeGreaterThan(b[b.length - 1]! - b[b.length - 2]!);
  });
});
