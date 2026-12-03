import { describe, expect, it } from 'vitest';
import { CHAIN_GAP_MS, CHAIN_MAX_STEPS, chainHit, chainPitch, newChain } from './chainPitch.ts';

describe('chain pitch (GP3-6)', () => {
  it('climbs inside the gap, caps, and resets after a pause', () => {
    let c = chainHit(newChain(), 0);
    expect(c.step).toBe(0);
    for (let i = 1; i < 10; i++) c = chainHit(c, i * 1000);
    expect(c.step).toBe(CHAIN_MAX_STEPS - 1);
    c = chainHit(c, 9000 + CHAIN_GAP_MS + 1);
    expect(c.step).toBe(0);
  });
  it('pitch rises per step and a clock moved back resets', () => {
    expect(chainPitch(0)).toBe(1);
    expect(chainPitch(2)).toBeGreaterThan(chainPitch(1));
    expect(chainHit({ step: 3, at: 5000 }, 100).step).toBe(0);
  });
});
