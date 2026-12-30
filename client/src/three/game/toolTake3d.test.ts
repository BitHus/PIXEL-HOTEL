import { describe, expect, it } from 'vitest';
import { OFFER_QUIET_MS, OFFER_SHORT_MS, offerForm, setHandFor, swapTool, toolSwitch, type ToolTakeHooks } from './toolTake3d.ts';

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

describe('toolSwitch: the last thing tapped is what happens', () => {
  const tick = () => new Promise((r) => setTimeout(r));
  const setup = (hand: 'net' | 'pickaxe') => {
    const asked: string[] = [];
    const did: string[] = [];
    let open: (ok: boolean) => void = () => {};
    const want = toolSwitch<'net' | 'pickaxe'>(
      (slot) => (asked.push(slot), new Promise((done) => {
        open = (ok) => {
          if (ok) hand = slot;
          done(ok);
        };
      })),
      (slot) => hand === slot,
      () => void did.push('failed'),
    );
    return { want, asked, did, open: async (ok = true) => (open(ok), await tick()), hand: () => hand };
  };
  it('a second tap on another rock during the switch wins, with one switch', async () => {
    const t = setup('net');
    t.want('pickaxe', () => t.did.push('rock 1'));
    t.want('pickaxe', () => t.did.push('rock 2'));
    await t.open();
    expect([t.did, t.asked, t.want.busy]).toEqual([['rock 2'], ['pickaxe'], false]);
  });
  it('rock, then insect while the net is still in the hand: the net comes back and the insect is what happens', async () => {
    const t = setup('net');
    t.want('pickaxe', () => t.did.push('rock'));
    expect(t.want.busy).toBe(true);
    t.want('net', () => t.did.push('insect'));
    expect(t.asked).toEqual(['pickaxe']); // never two switches at once
    await t.open();
    await t.open();
    expect([t.did, t.asked, t.hand()]).toEqual([['insect'], ['pickaxe', 'net'], 'net']);
  });
  it('a tap on the floor drops it; a tap after that is done again', async () => {
    const t = setup('net');
    t.want('pickaxe', () => t.did.push('rock'));
    t.want.drop();
    await t.open();
    expect([t.did, t.want.busy]).toEqual([[], false]);
    t.want('pickaxe', () => t.did.push('rock 2'));
    await tick();
    expect(t.did).toEqual(['rock 2']);
  });
  it('a failed switch is said once, also while a held dig keeps asking', async () => {
    const t = setup('pickaxe');
    t.want('net', () => t.did.push('insect'));
    t.want('net', () => t.did.push('insect'));
    await t.open(false);
    expect([t.did, t.asked]).toEqual([['failed'], ['net']]);
  });
});
