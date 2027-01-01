import { describe, expect, it, vi } from 'vitest';
import { OFFER_QUIET_MS, TOOL_NEED_TEXT, offerTool, setHandFor, swapTool, toolSwitch, type ToolTakeHooks } from './toolTake3d.ts';

describe('the missing tool hint does not keep coming back', () => {
  it('keeps the free tool action but only explains it once', async () => {
    const said: string[] = [];
    const storage = new Map<string, string>();
    vi.stubGlobal('window', { localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    } });
    try {
      const h = {
        api: { getPlayer: async () => ({ gear: [], equipped: {} }) },
        toast: (line: string, action: { label: string }) => said.push(line + ' ' + action.label),
      } as unknown as ToolTakeHooks;
      offerTool(h, 'axe', false, 0);
      offerTool(h, 'axe', false, OFFER_QUIET_MS - 1);
      offerTool(h, 'axe', false, 100000);
      offerTool(h, 'axe', true, 100001);
      await Promise.resolve();
      expect(said).toEqual([TOOL_NEED_TEXT.axe + ' Take it', 'No axe yet. Take it', 'No axe yet. Take it']);
    } finally {
      vi.unstubAllGlobals();
    }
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

describe('offerTool: the button goes on with what was tapped (1 Jan)', () => {
  const tick = () => new Promise((r) => setTimeout(r));
  const press = async (gear: string[]) => {
    const did: string[] = [];
    let button: { label: string; run(): void } | undefined;
    setHandFor((slot) => Promise.resolve(void did.push(`hold ${slot}`) === undefined));
    offerTool({
      api: { getPlayer: () => Promise.resolve({ gear, equipped: { hand: null } }), forge: (id: string) => Promise.resolve(void gear.push(id)) } as unknown as ToolTakeHooks['api'],
      toast: ((_: string, b?: typeof button) => { button ??= b; }) as unknown as ToolTakeHooks['toast'],
      goOn: () => did.push('cast'),
    }, 'rod', true);
    await tick();
    button!.run();
    await tick();
    return [button!.label, ...did];
  };
  it('a rod from the bag is held and the line goes out; a first, free rod waits for the next tap', async () => {
    expect(await press(['basic_rod'])).toEqual(['Hold rod', 'hold rod', 'cast']);
    expect(await press([])).toEqual(['Take it', 'hold rod']);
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
