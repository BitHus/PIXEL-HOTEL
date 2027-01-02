import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SWEEP_QUEUE_MAX, redirectSweep, startSweep, sweepOver, sweepTarget, type SweepLook } from './sweepQueue.ts';

const c = (x: number, y = 5, z = 0) => ({ x, y, z });
const k = (p: { x: number; y: number; z: number }) => `${p.x},${p.y},${p.z}`;

describe('hold and sweep queue', () => {
  it.each(['block', 'ground'] as const)('walking back after harvest cannot target the exposed %s until a new press', (host) => {
    const q = startSweep(c(0), host);
    sweepOver(q, c(1), 'ripe');
    expect(sweepTarget(q, p => p.x === 0 ? 'none' : 'ripe')).toEqual(c(1));
    expect(sweepTarget(q, () => host)).toBeNull();
    redirectSweep(q, c(1), host);
    expect(sweepTarget(q, () => host)).toBeNull();
    expect(sweepTarget(startSweep(c(1), host), () => host)).toEqual(c(1));
  });

  it.each(['block', 'ground'] as const)('after walking, a fresh pass can resume interrupted and queued %s cells', (look) => {
    const q = startSweep(c(0), look);
    sweepOver(q, c(1), look);
    sweepOver(q, c(2), look);
    redirectSweep(q, c(2), look);
    expect(sweepOver(q, c(2), look)).toBe(false);
    expect(sweepOver(q, c(1), look)).toBe(true);
    expect(sweepOver(q, c(0), look)).toBe(true);
    expect(sweepTarget(q, () => look)).toEqual(c(2));
    expect(sweepTarget(q, p => p.x === 2 ? 'none' : look)).toEqual(c(1));
    expect(sweepTarget(q, p => p.x === 1 ? 'none' : look)).toEqual(c(0));
  });

  it('walking into empty space drops the queue but keeps harvested crop hosts protected', () => {
    const q = startSweep(c(0), 'ripe');
    sweepOver(q, c(1), 'block');
    redirectSweep(q, null, 'none');
    expect(sweepTarget(q, () => 'block')).toBeNull();
    expect(sweepOver(q, c(0), 'block')).toBe(false);
    expect(sweepOver(q, c(1), 'block')).toBe(true);
  });

  it('finishes the block in work first, then the swept ones in order', () => {
    const world = new Map<string, SweepLook>([[k(c(0)), 'block'], [k(c(1)), 'block'], [k(c(2)), 'block']]);
    const look = (p: { x: number; y: number; z: number }) => world.get(k(p)) ?? 'none';
    const q = startSweep(c(0), 'block');
    expect(sweepOver(q, c(1), 'block')).toBe(true);
    expect(sweepOver(q, c(2), 'block')).toBe(true);
    expect(sweepTarget(q, look)).toEqual(c(0));
    expect(sweepTarget(q, look)).toEqual(c(0)); // still there: keep hitting it
    world.set(k(c(0)), 'none'); // broken
    expect(sweepTarget(q, look)).toEqual(c(1));
    world.set(k(c(1)), 'none');
    expect(sweepTarget(q, look)).toEqual(c(2));
    world.set(k(c(2)), 'none');
    expect(sweepTarget(q, look)).toBeNull();
  });

  it('a passing drag skips precious blocks and growing plants; the press cell may be precious', () => {
    const q = startSweep(c(0), 'precious');
    expect(sweepTarget(q, () => 'precious')).toEqual(c(0)); // its own deliberate hold
    expect(sweepOver(q, c(1), 'precious')).toBe(false);
    expect(sweepOver(q, c(2), 'growing')).toBe(false);
    expect(sweepOver(q, c(3), 'ripe')).toBe(true);
    expect(q.queue.map((e) => e.cell)).toEqual([c(3)]);
  });

  it('a harvested plant is done: the sweep never goes on into its host block', () => {
    const world = new Map<string, SweepLook>([[k(c(0)), 'ripe'], [k(c(1)), 'block']]);
    const look = (p: { x: number; y: number; z: number }) => world.get(k(p)) ?? 'none';
    const q = startSweep(c(0), 'ripe');
    sweepOver(q, c(1), 'block');
    expect(sweepTarget(q, look)).toEqual(c(0));
    world.set(k(c(0)), 'block'); // picked: the host block shows again
    expect(sweepTarget(q, look)).toEqual(c(1));
  });

  it('a queued plant that is no longer ripe, or a block already gone, is skipped when its turn comes', () => {
    const world = new Map<string, SweepLook>([[k(c(1)), 'ripe'], [k(c(2)), 'block'], [k(c(3)), 'block']]);
    const look = (p: { x: number; y: number; z: number }) => world.get(k(p)) ?? 'none';
    const q = startSweep(c(0), 'none');
    for (const x of [1, 2, 3]) sweepOver(q, c(x), look(c(x)));
    world.set(k(c(1)), 'block'); // someone picked it
    world.set(k(c(2)), 'none');
    expect(sweepTarget(q, look)).toEqual(c(3));
  });

  it('TESTER 18 DEC M1: a passing drag leaves natural ground alone unless the press started on ground', () => {
    const q = startSweep(c(0), 'block');
    expect(sweepOver(q, c(1), 'ground')).toBe(false); // the grass under your blocks stays
    expect(sweepOver(q, c(2), 'block')).toBe(true);
    expect(sweepOver(q, c(3), 'ripe')).toBe(true);
    expect(q.queue.map((e) => e.cell)).toEqual([c(2), c(3)]);
    const fromCrop = startSweep(c(0), 'ripe');
    expect(sweepOver(fromCrop, c(1), 'ground')).toBe(false);
    const dig = startSweep(c(0), 'ground');
    expect(sweepTarget(dig, () => 'ground')).toEqual(c(0));
    expect(sweepOver(dig, c(1), 'ground')).toBe(true); // a deliberate dig goes on digging
    expect(sweepOver(dig, c(2), 'block')).toBe(true);
  });

  it('TESTER 18 DEC H2: a sweep whose press cell was taken elsewhere (a harvested crop) still takes the ripe crops dragged over', () => {
    const world = new Map<string, SweepLook>([[k(c(1)), 'ripe'], [k(c(2)), 'ripe'], [k(c(3)), 'ground']]);
    const look = (p: { x: number; y: number; z: number }) => world.get(k(p)) ?? 'none';
    const q = startSweep(c(0), 'ripe');
    q.current = null; // the press's own crop is harvested by the press itself
    q.currentLook = null;
    for (const x of [1, 2, 3]) sweepOver(q, c(x), look(c(x)));
    expect(sweepTarget(q, look)).toEqual(c(1));
    world.set(k(c(1)), 'ground');
    expect(sweepTarget(q, look)).toEqual(c(2));
    world.set(k(c(2)), 'ground');
    expect(sweepTarget(q, look)).toBeNull(); // never the ground under them
  });

  it('a drag back over a cell does not take it twice; the queue has a cap', () => {
    const q = startSweep(c(0), 'block');
    expect(sweepOver(q, c(1), 'block')).toBe(true);
    expect(sweepOver(q, c(1), 'block')).toBe(false);
    expect(sweepOver(q, c(0), 'block')).toBe(false);
    for (let x = 2; x < 100; x++) sweepOver(q, c(x), 'block');
    expect(q.queue.length).toBe(SWEEP_QUEUE_MAX);
  });

  it('property: every target is a cell the sweep may take, each at most once per pass, never a skipped kind', () => {
    const looks: SweepLook[] = ['block', 'ground', 'precious', 'ripe', 'growing', 'none'];
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 12 }), fc.constantFrom(...looks)), { maxLength: 40 }), fc.constantFrom(...looks), (path, first) => {
        const world = new Map<string, SweepLook>();
        world.set(k(c(0)), first);
        const q = startSweep(c(0), first);
        for (const [x, l] of path) {
          if (x !== 0 && !world.has(k(c(x)))) world.set(k(c(x)), l);
          sweepOver(q, c(x), world.get(k(c(x)))!);
        }
        const hit: string[] = [];
        for (let i = 0; i < 200; i++) {
          const t = sweepTarget(q, (p) => world.get(k(p)) ?? 'none');
          if (!t) break;
          const l = world.get(k(t))!;
          expect(l === 'block' || l === 'ripe' || (l === 'ground' && first === 'ground') || (l === 'precious' && k(t) === '0,5,0')).toBe(true);
          hit.push(k(t));
          world.set(k(t), 'none'); // one hit breaks it here
        }
        expect(new Set(hit).size).toBe(hit.length);
      }),
      { numRuns: 300 },
    );
  });
});
