import { describe, expect, it } from 'vitest';
import { OFFER_QUIET_MS, OFFER_SHORT_MS, offerForm, setHandFor, swapTool, type ToolTakeHooks } from './toolTake3d.ts';

describe('the missing tool hint does not keep coming back', () => {
  it('whole hint first, quiet while it is read, then the short form, whole again much later', () => {
    expect(offerForm(-Infinity, -Infinity, 1000)).toBe('full');
    expect(offerForm(1000, 1000, 1000 + OFFER_QUIET_MS - 1)).toBeNull();
    expect(offerForm(1000, 1000, 1000 + OFFER_QUIET_MS)).toBe('short');
    expect(offerForm(1000, 60_000, 1000 + OFFER_SHORT_MS)).toBe('full');
  });
});

describe('swapTool: the mine takes the tool it needs without a question (owner 30 Dec)', () => {
  const setup = (bag: string[]) => {
    const said: unknown[][] = [];
    let hand = 'pickaxe';
    setHandFor((slot) => {
      if (!bag.includes(slot)) return Promise.resolve(false);
      hand = slot;
      return Promise.resolve(true);
    });
    const h = { api: { forge: (id: string) => Promise.resolve(void bag.push(id.replace('basic_', ''))) }, toast: (...a: unknown[]) => void said.push(a) } as unknown as ToolTakeHooks;
    return { h, said, hand: () => hand };
  };
  it('a net in the bag is in the hand at once, and nothing is said', async () => {
    const t = setup(['net']);
    expect(await swapTool(t.h, 'net')).toBe(true);
    expect([t.hand(), t.said]).toEqual(['net', []]);
  });
  it('without one the free net is taken in the same go: one line, no button', async () => {
    const t = setup([]);
    expect(await swapTool(t.h, 'net')).toBe(true);
    expect(t.hand()).toBe('net');
    expect(t.said.map((a) => a.length)).toEqual([1]);
  });
});
