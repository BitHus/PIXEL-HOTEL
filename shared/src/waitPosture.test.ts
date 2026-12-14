import { describe, expect, it } from 'vitest';
import { BAR_PATIENCE_MS, BAR_PATIENCE_WARN_MS, GUEST_PATIENCE_MS, GUEST_PATIENCE_WARN_MS, WAIT_CALM_FRAC } from './config.ts';
import type { Guest } from './tavern.ts';
import { waitPosture } from './waitPosture.ts';

const order = { item: 'root_ale' } as unknown as Guest['order'];
const g = (patienceMs: number, o: Partial<Guest> = {}): Pick<Guest, 'phase' | 'order' | 'patienceMs' | 'kind2'> => ({ phase: 'order', order, patienceMs, ...o });

describe('D6 A15 waiting posture', () => {
  it('calm, then fidget, then call at the warn mark (table guest)', () => {
    expect(waitPosture(g(GUEST_PATIENCE_MS))).toBe('calm');
    expect(waitPosture(g(GUEST_PATIENCE_MS * WAIT_CALM_FRAC + 1))).toBe('calm');
    expect(waitPosture(g(GUEST_PATIENCE_MS * WAIT_CALM_FRAC - 1))).toBe('fidget');
    expect(waitPosture(g(GUEST_PATIENCE_WARN_MS + 1))).toBe('fidget');
    expect(waitPosture(g(GUEST_PATIENCE_WARN_MS))).toBe('call');
    expect(waitPosture(g(0))).toBe('call');
  });

  it('a bar guest uses the bar numbers', () => {
    expect(waitPosture(g(BAR_PATIENCE_MS, { kind2: 'bar' }))).toBe('calm');
    expect(waitPosture(g(BAR_PATIENCE_WARN_MS, { kind2: 'bar' }))).toBe('call');
  });

  it('only while an order is open', () => {
    expect(waitPosture(g(1000, { phase: 'eat' }))).toBeNull();
    expect(waitPosture(g(1000, { order: null }))).toBeNull();
    expect(waitPosture(g(1000, { phase: 'to_seat' }))).toBeNull();
  });

  it('the stages only go one way as patience runs down', () => {
    const rank = { calm: 0, fidget: 1, call: 2 } as const;
    let last = 0;
    for (let ms = GUEST_PATIENCE_MS; ms >= 0; ms -= 500) {
      const r = rank[waitPosture(g(ms))!];
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
  });
});
