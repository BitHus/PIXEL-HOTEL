import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// pourControl listens on window / document and animates with requestAnimationFrame: small stubs are enough (no DOM needed).
beforeEach(() => {
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('document', { addEventListener: () => {}, hidden: false });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => vi.unstubAllGlobals());

async function control(coming: { on: boolean }) {
  const { createPourControl } = await import('./pourControl.ts');
  let t = 0;
  const log: string[] = [];
  const c = createPourControl({
    stands: () => [{ standUid: 7, screen: { x: 100, y: 100 }, zoom: 1 }],
    taps: () => [{ standUid: 7, slot: 0, drink: 'root_ale', mugs: 5 }],
    drinkName: (id) => id,
    blocked: () => false,
    onStart: () => log.push('start'),
    onFill: () => {},
    onEnd: (ms) => log.push(`end ${ms}`),
    glug: () => {},
    toast: (s) => log.push(`toast ${s}`),
    onTapAway: () => log.push('away'),
    coming: () => coming.on,
    onEarly: () => log.push('early'),
    now: () => t,
  });
  return { c, log, at: (ms: number) => (t = ms) };
}

describe('CR5: a press on the way to the tap is held for the pour, never cancels it', () => {
  it('claims a press while the avatar walks to the tap and pours from the moment it arrives', async () => {
    const coming = { on: true };
    const { c, log, at } = await control(coming);
    expect(c.claims({ x: 0, y: 0 })).toBe(true);
    c.down({ x: 300, y: 500 });
    expect(log).toEqual(['early']);
    expect(c.pressing).toBe(false); // nothing fills on the way
    at(400);
    coming.on = false;
    c.wait(7, 'root_ale'); // the avatar stands at the tap, the finger is still down
    expect(c.pressing).toBe(true);
    expect(log).toContain('start');
    at(1400);
    c.up();
    expect(log).toContain('end 1000'); // the fill time counts from the arrival, not from the press
  });

  it('a press let go before the avatar arrives pours nothing (the order stays)', async () => {
    const coming = { on: true };
    const { c, log } = await control(coming);
    c.down({ x: 300, y: 500 });
    c.up();
    coming.on = false;
    c.wait(7, 'root_ale');
    expect(c.pressing).toBe(false);
    expect(log.filter((l) => l.startsWith('end'))).toEqual([]);
  });

  it('a hold on the order card (holdStart) on the way pours on arrival too', async () => {
    const coming = { on: true };
    const { c, log, at } = await control(coming);
    c.holdStart();
    coming.on = false;
    at(100);
    c.wait(7, 'root_ale');
    expect(c.pressing).toBe(true);
    at(1100);
    c.holdEnd();
    expect(log).toContain('end 1000');
  });

  it('nothing coming and nothing waiting: no claim (the press walks or acts as usual)', async () => {
    const { c } = await control({ on: false });
    expect(c.claims({ x: 0, y: 0 })).toBe(false);
  });
});
