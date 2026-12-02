import { describe, expect, it } from 'vitest';
import { defaultEffects, envelope, ParticlePool, parseEffects, PARTICLE_CAP, scaledCount, settleOffset, type Spawn } from './particles3d.ts';

const sp = (over: Partial<Spawn> = {}): Spawn => ({ x: 0, y: 0, z: 0, vx: 1, vy: 2, vz: 0, life: 1, gravity: 0, size0: 0.1, size1: 0.1, r: 1, g: 1, b: 1, ...over });

describe('ParticlePool', () => {
  it('never holds more than its cap and refuses the rest', () => {
    const p = new ParticlePool();
    let ok = 0;
    for (let i = 0; i < PARTICLE_CAP + 50; i++) if (p.spawn(sp())) ok++;
    expect(ok).toBe(PARTICLE_CAP);
    expect(p.n).toBe(PARTICLE_CAP);
  });
  it('the Light limit lowers the live cap', () => {
    const p = new ParticlePool();
    p.limit = 80;
    for (let i = 0; i < 150; i++) p.spawn(sp());
    expect(p.n).toBe(80);
  });
  it('moves with velocity and gravity, and frees a particle at the end of its life', () => {
    const p = new ParticlePool();
    p.spawn(sp({ life: 1, gravity: 10, vy: 0 }));
    p.step(0.5);
    expect(p.pos[0]).toBeCloseTo(0.5);
    expect(p.pos[1]).toBeLessThan(0);
    p.step(0.6);
    expect(p.n).toBe(0);
  });
  it('removing one keeps the others intact (swap with the last)', () => {
    const p = new ParticlePool();
    p.spawn(sp({ life: 0.1, x: 1 }));
    p.spawn(sp({ life: 5, x: 2 }));
    p.spawn(sp({ life: 5, x: 3 }));
    p.step(0.2);
    expect(p.n).toBe(2);
    const xs = [p.pos[0]!, p.pos[3]!].sort();
    expect(xs[0]).toBeCloseTo(2.2);
    expect(xs[1]).toBeCloseTo(3.2);
    expect(p.life[0]).toBe(5);
  });
  it('freed slots are reused (the pool never grows)', () => {
    const p = new ParticlePool();
    for (let round = 0; round < 50; round++) {
      for (let i = 0; i < 100; i++) p.spawn(sp({ life: 0.05 }));
      p.step(0.1);
    }
    expect(p.n).toBe(0);
  });
  it('ignores a spawn without life', () => {
    expect(new ParticlePool().spawn(sp({ life: 0 }))).toBe(false);
  });
});

describe('maths', () => {
  it('envelope fades in then out and is 0 at the ends', () => {
    expect(envelope(0)).toBe(0);
    expect(envelope(1)).toBe(0);
    expect(envelope(0.12)).toBeCloseTo(0.88);
    expect(envelope(0.9)).toBeCloseTo(0.1);
  });
  it('settleOffset starts low, rests at 0 and overshoots once', () => {
    expect(settleOffset(0)).toBeCloseTo(-0.12);
    expect(settleOffset(1)).toBe(0);
    expect(settleOffset(0.45)).toBeCloseTo(0);
    expect(settleOffset(0.72)).toBeGreaterThan(0);
    expect(settleOffset(0.72)).toBeLessThan(0.05);
  });
  it('Light scales counts down but keeps at least one', () => {
    expect(scaledCount(10, 'full')).toBe(10);
    expect(scaledCount(10, 'light')).toBe(4);
    expect(scaledCount(1, 'light')).toBe(1);
    expect(scaledCount(0, 'light')).toBe(0);
  });
  it('the default is Full on PC and Light on a phone; stored values win', () => {
    expect(defaultEffects(false, false)).toBe('full');
    expect(defaultEffects(true, false)).toBe('light');
    expect(parseEffects('full', 'light')).toBe('full');
    expect(parseEffects('nope', 'light')).toBe('light');
    expect(parseEffects(null, 'full')).toBe('full');
  });
});
