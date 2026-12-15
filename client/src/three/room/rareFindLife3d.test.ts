import { describe, expect, it } from 'vitest';
import { GATHER_S, gatherStep, livePose } from './rareFindLife3d.ts';

describe('RF-A3 rare-find live parts: pose maths', () => {
  it('still = the rest pose; rise rings and glints hide while still', () => {
    expect(livePose({ spin: 0.5, bob: [0.05, 0.3] }, 3.2, true)).toEqual({ dy: 0, dx: 0, rotY: 0, rotZ: 0, scale: 1, visible: true });
    expect(livePose({ rise: [1.2, 1.25] }, 0.3, true).visible).toBe(false);
    expect(livePose({ glint: [0.2, 4] }, 0.1, true).visible).toBe(false);
  });

  it('spin turns, bob stays inside its amplitude, a beat pulses then rests', () => {
    expect(livePose({ spin: 0.5 }, 2, false).rotY).toBeCloseTo(1);
    for (let t = 0; t < 5; t += 0.13) expect(Math.abs(livePose({ bob: [0.05, 0.3] }, t, false).dy)).toBeLessThanOrEqual(0.05 + 1e-9);
    expect(livePose({ beat: 1 }, 0.07, false).scale).toBeGreaterThan(1.1);
    expect(livePose({ beat: 1 }, 0.6, false).scale).toBe(1);
  });

  it('a glint crosses once then waits hidden; a rise ring climbs and shrinks away', () => {
    expect(livePose({ glint: [0.2, 4] }, 0.2, false).visible).toBe(true);
    expect(livePose({ glint: [0.2, 4] }, 2, false).visible).toBe(false);
    const a = livePose({ rise: [1.2, 1.25] }, 0.1, false);
    const b = livePose({ rise: [1.2, 1.25] }, 1.0, false);
    expect(b.dy).toBeGreaterThan(a.dy);
    expect(b.dy).toBeLessThanOrEqual(1.2);
    expect(b.scale).toBeLessThan(a.scale);
  });
});

describe('MI-14 stage curtain drapes: gather follows the switch', () => {
  it('eases from shut (1) to gathered and back in GATHER_S, never past the target', () => {
    const open = 0.32;
    let k = 1;
    for (let t = 0; t < GATHER_S - 0.05; t += 0.05) k = gatherStep(k, open, 0.05, 1 - open);
    expect(k).toBeGreaterThan(open);
    k = gatherStep(k, open, 0.1, 1 - open);
    expect(k).toBe(open);
    expect(gatherStep(open, 1, 0.05, 1 - open)).toBeGreaterThan(open);
    expect(gatherStep(0.99, 1, 1, 1 - open)).toBe(1);
  });
});
