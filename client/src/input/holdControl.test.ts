import { describe, expect, it } from 'vitest';
import { AXE_COOLDOWN_MS, BLOCK_HIT_COOLDOWN_MS, HOLD_PLACE_MS, WOODS_NODES, WOODS_ROCK_COOLDOWN_MS } from '@pixel-hotel/shared';
import { HoldControl, setHoldSteering, type HoldResult, type HoldTarget } from './holdControl.ts';

function setup(answer: (t: HoldTarget, n: number) => HoldResult = () => 'go') {
  let now = 0;
  let walking = false;
  const hits: HoldTarget[] = [];
  const control = new HoldControl({
    now: () => now,
    walking: () => walking,
    hit: async (t) => {
      hits.push(t);
      return answer(t, hits.length);
    },
  });
  const advance = async (ms: number): Promise<void> => {
    for (let i = 0; i < ms; i += 16) {
      now += 16;
      control.tick();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { control, hits, advance, setWalking: (w: boolean) => (walking = w) };
}

describe('HoldControl', () => {
  it('drops the old target while you walk with the stick or keys, and goes on with the next one aimed', async () => {
    let steering = false;
    setHoldSteering(() => steering);
    const a = setup();
    a.control.start({ kind: 'tree', index: 1 });
    await a.advance(100);
    steering = true;
    await a.advance(3000);
    expect(a.hits).toHaveLength(1);
    steering = false;
    await a.advance(3000);
    expect(a.hits).toHaveLength(1); // the old tree is never walked back to
    a.control.retarget({ kind: 'tree', index: 2 });
    await a.advance(100);
    expect(a.hits.at(-1)).toEqual({ kind: 'tree', index: 2 });
    setHoldSteering(() => false);
  });

  it('an answer for the thing you slid away from never stops the hold on the new one', async () => {
    let now = 0;
    const answers: ((r: HoldResult) => void)[] = [];
    const control = new HoldControl({ now: () => now, walking: () => false, hit: () => new Promise((r) => answers.push(r)) });
    control.start({ kind: 'tree', index: 1 });
    control.retarget({ kind: 'tree', index: 2 });
    answers[0]!('stop');
    await Promise.resolve();
    now = 2000;
    control.tick();
    expect(answers).toHaveLength(2);
  });

  it('uses the park pickaxe interval on ore and the axe interval after sliding to a tree', async () => {
    let now = 0;
    const hits: number[] = [];
    const control = new HoldControl({ now: () => now, walking: () => false, hit: async () => { hits.push(now); return 'go'; } });
    control.start({ kind: 'woods', index: WOODS_NODES.findIndex(n => n.kind === 'rock') });
    for (let frame = 1; frame <= 27; frame++) {
      await Promise.resolve();
      now = frame * 1000 / 60;
      control.tick();
    }
    expect(hits).toEqual([0, WOODS_ROCK_COOLDOWN_MS]);
    await Promise.resolve();
    control.retarget({ kind: 'woods', index: WOODS_NODES.findIndex(n => n.kind === 'tree') });
    now += AXE_COOLDOWN_MS;
    control.tick();
    expect(hits).toHaveLength(3);
  });

  it('hits at once on start, then at the cooldown rate, one request per hit', async () => {
    const { control, hits, advance } = setup();
    control.start({ kind: 'block', c: 3, r: 3 });
    await Promise.resolve();
    expect(hits).toHaveLength(1); // the first hit is on press
    await advance(1000);
    expect(hits.length).toBeGreaterThanOrEqual(4);
    expect(hits.length).toBeLessThanOrEqual(1 + Math.floor(1000 / BLOCK_HIT_COOLDOWN_MS));
  });

  it('stops when the thing breaks, and when released', async () => {
    const a = setup((_t, n) => (n === 3 ? 'stop' : 'go'));
    a.control.start({ kind: 'block', c: 1, r: 1 });
    await a.advance(3000);
    expect(a.hits).toHaveLength(3);
    expect(a.control.active).toBe(false);
    const b = setup();
    b.control.start({ kind: 'tree', index: 2 });
    await b.advance(500);
    const n = b.hits.length;
    b.control.stop();
    await b.advance(2000);
    expect(b.hits).toHaveLength(n);
  });

  it('waits while the avatar walks closer, then goes on', async () => {
    const { control, hits, advance, setWalking } = setup((_t, n) => (n === 1 ? 'walk' : 'go'));
    setWalking(true);
    control.start({ kind: 'block', c: 5, r: 5 });
    await advance(1000);
    expect(hits).toHaveLength(1); // walking: no more requests
    setWalking(false);
    await advance(300);
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });

  it('a retry answer does not use up the cooldown', async () => {
    const { control, hits, advance } = setup((_t, n) => (n <= 2 ? 'retry' : 'go'));
    control.start({ kind: 'rock', id: 7 });
    await advance(100);
    expect(hits.length).toBeGreaterThanOrEqual(3); // asked again on the next frames, not 400 ms later
  });

  it('a place line takes the cells in order, one per HOLD_PLACE_MS, and skips nothing', async () => {
    const { control, hits, advance } = setup();
    control.start({ kind: 'line', c: 2, r: 2 });
    control.push([
      { c: 3, r: 2 },
      { c: 4, r: 2 },
    ]);
    await advance(HOLD_PLACE_MS * 4);
    expect(hits).toEqual([
      { kind: 'line', c: 2, r: 2 },
      { kind: 'line', c: 3, r: 2 },
      { kind: 'line', c: 4, r: 2 },
    ]);
    expect(control.lastCell).toEqual({ c: 4, r: 2 });
  });

  it('an answer that arrives after the hold ended is ignored', async () => {
    const { control, hits, advance } = setup(() => 'stop');
    control.start({ kind: 'block', c: 1, r: 1 });
    control.stop();
    control.start({ kind: 'block', c: 2, r: 2 });
    await advance(100);
    await advance(1000);
    expect(hits.some((h) => h.kind === 'block' && h.c === 2)).toBe(true);
  });

  it('slides on to the next thing after one breaks, without lifting the finger', async () => {
    const { control, hits, advance } = setup((t) => (t.kind === 'block' && t.c === 1 ? 'stop' : 'go'));
    control.start({ kind: 'block', c: 1, r: 1 });
    await advance(100);
    expect(control.active).toBe(false); // the first one broke
    expect(control.repeating).toBe(true); // but the finger is still down
    control.retarget({ kind: 'block', c: 2, r: 1 });
    await advance(100);
    expect(hits.some((h) => h.kind === 'block' && h.c === 2)).toBe(true);
    control.stop();
    expect(control.repeating).toBe(false);
  });

  it('BREAK ROW: a broken block with the pointer held STILL carries on to the block under the pointer, at the cooldown', async () => {
    // Owner bug 4 Dec: the first block broke, the finger stayed still, only the ghost showed. Now the hold asks aim() itself.
    let now = 0;
    const hits: { t: HoldTarget; at: number }[] = [];
    const row = [1, 2, 3];
    const control = new HoldControl({
      now: () => now,
      walking: () => false,
      // Each block breaks on its first hit; the cell under the (still) pointer is then the next one in the row.
      hit: async (t) => {
        hits.push({ t, at: now });
        if (t.kind === 'block') row.splice(row.indexOf(t.c), 1);
        return 'broke';
      },
      aim: () => (row.length > 0 ? { kind: 'block', c: row[0]!, r: 0 } : null),
    });
    control.start({ kind: 'block', c: 1, r: 0 });
    for (let i = 0; i < 100; i++) {
      now += 16;
      control.tick();
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(hits.map((h) => (h.t.kind === 'block' ? h.t.c : -1))).toEqual([1, 2, 3]);
    for (let i = 1; i < hits.length; i++) expect(hits[i]!.at - hits[i - 1]!.at).toBeGreaterThanOrEqual(BLOCK_HIT_COOLDOWN_MS);
    expect(control.repeating).toBe(true); // nothing left under the pointer: waits, the finger is still down
    control.stop();
    expect(control.repeating).toBe(false);
  });

  it('a plain stop (refused, unripe) does NOT carry on by itself (no loop on the same cell)', async () => {
    let asked = 0;
    const hits: HoldTarget[] = [];
    const control = new HoldControl({
      now: () => 0,
      walking: () => false,
      hit: async (t) => {
        hits.push(t);
        return 'stop';
      },
      aim: () => {
        asked++;
        return { kind: 'plant', c: 1, r: 1 };
      },
    });
    control.start({ kind: 'plant', c: 1, r: 1 });
    for (let i = 0; i < 10; i++) {
      control.tick();
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(hits).toHaveLength(1);
    expect(asked).toBe(0);
  });

  it('retargets a running hold and keeps the cooldown', async () => {
    const { control, hits, advance } = setup();
    control.start({ kind: 'block', c: 1, r: 1 });
    control.retarget({ kind: 'block', c: 5, r: 5 });
    await advance(BLOCK_HIT_COOLDOWN_MS * 2);
    expect(hits.at(-1)).toEqual({ kind: 'block', c: 5, r: 5 });
  });
});
