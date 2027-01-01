import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// pourControl listens on window / document and animates with requestAnimationFrame: small stubs are enough (no DOM needed).
beforeEach(() => {
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('document', { addEventListener: () => {}, hidden: false });
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => vi.unstubAllGlobals());

async function control(coming: { on: boolean }, pass?: (s: { x: number; y: number }) => boolean) {
  const { createPourControl } = await import('./pourControl.ts');
  let t = 0;
  const log: string[] = [];
  const c = createPourControl({
    ...(pass ? { passTap: pass } : {}),
    stands: () => [{ standUid: 7, screen: { x: 100, y: 100 }, zoom: 1 }],
    taps: () => [{ standUid: 7, slot: 0, drink: 'root_ale', mugs: 5 }],
    drinkName: (id) => id,
    blocked: () => false,
    onStart: () => log.push('start'),
    onFill: (fill, ms) => { if (fill === 0 && ms === 0) log.push('dry'); },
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
    vi.useFakeTimers();
    c.down({ x: 300, y: 500 });
    expect(log).toEqual([]); // the line waits until the press is clearly a hold (a quick tap may go through)
    vi.advanceTimersByTime(200);
    vi.useRealTimers();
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

  it('COLD READER round 2: a quick tap on the way to the tap on a clear target goes through and says nothing', async () => {
    const coming = { on: true };
    const taps: string[] = [];
    const { c, log } = await control(coming, (s) => (taps.push(`${s.x},${s.y}`), true));
    vi.useFakeTimers();
    c.down({ x: 300, y: 500 });
    c.up({ x: 300, y: 500 });
    vi.advanceTimersByTime(500);
    vi.useRealTimers();
    expect(taps).toEqual(['300,500']);
    expect(log).toEqual([]); // no 'Walking to the tap' line
    coming.on = false;
    c.wait(7, 'root_ale');
    expect(c.pressing).toBe(false);
  });
  it('nothing coming and nothing waiting: no claim (the press walks or acts as usual)', async () => {
    const { c } = await control({ on: false });
    expect(c.claims({ x: 0, y: 0 })).toBe(false);
  });
});

describe('COLD READER round 2: a quick tap on a clear target while the pour waits', () => {
  it('goes through: no mug is poured, no Hold to pour, the pour still waits', async () => {
    const { c, log } = await control({ on: false }, () => true);
    c.wait(7, 'root_ale');
    c.down({ x: 110, y: 100 }); // next to the stand (the barrel beside the tap used to pour a short mug)
    c.up({ x: 110, y: 100 });
    expect(log.filter((l) => l.startsWith('end') || l === 'away')).toEqual([]);
    expect(c.waiting).not.toBeNull();
    expect(c.pressing).toBe(false);
  });
  it('not a clear target: a quick tap at the stand pours as before, away from it says Hold to pour', async () => {
    const { c, log, at } = await control({ on: false }, () => false);
    c.wait(7, 'root_ale');
    c.down({ x: 400, y: 400 });
    at(90);
    c.up({ x: 400, y: 400 });
    expect(log).toEqual(['start', 'dry', 'away']); // and no drop stays in the glass
    c.down({ x: 100, y: 100 });
    at(150);
    c.up({ x: 100, y: 100 });
    expect(log.some((l) => l.startsWith('end'))).toBe(true);
  });
  it('a hold (no tapAt) always pours, passTap is not asked', async () => {
    let asked = 0;
    const { c, log, at } = await control({ on: false }, () => (asked++, true));
    c.wait(7, 'root_ale');
    c.down({ x: 400, y: 400 });
    at(1000);
    c.up();
    expect(asked).toBe(0);
    expect(log).toContain('end 1000');
  });
});

describe('the first glass always ends in the green', () => {
  const setup = async () => {
    let frame: () => void = () => {};
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => ((frame = f), 1));
    const k = await control({ on: false });
    k.c.wait(7, 'root_ale', true);
    return { ...k, tick: () => frame() };
  };
  it('held far too long: it stops at the middle of the window', async () => {
    const { c, log, at } = await setup();
    c.down({ x: 100, y: 100 });
    at(2500);
    c.up();
    expect(log).toContain('end 1000');
  });
  it('let go early: the tap runs on to the green by itself, once', async () => {
    const { c, log, at, tick } = await setup();
    c.down({ x: 400, y: 400 });
    at(300);
    c.up();
    c.up();
    tick();
    expect(log).toEqual(['start']);
    at(1010);
    tick();
    c.up();
    expect(log).toEqual(['start', 'end 1000']);
  });
  it('a quick tap elsewhere still pours nothing', async () => {
    const { c, log, at } = await setup();
    c.down({ x: 400, y: 400 });
    at(90);
    c.up();
    expect(log).toEqual(['start', 'dry', 'away']);
  });
});

describe('POUR AT THE TAP (26 Dec)', () => {
  async function atTap() {
    const { createPourControl } = await import('./pourControl.ts');
    let t = 0;
    let mugsLeft = true;
    const log: string[] = [];
    const c = createPourControl({
      stands: () => [{ standUid: 7, screen: { x: 100, y: 100 }, zoom: 1 }],
      taps: () => [{ standUid: 7, slot: 0, drink: 'root_ale', mugs: 5 }, { standUid: 7, slot: 1, drink: 'root_ale', mugs: 5 }],
      drinkName: (id) => id, blocked: () => false, onFill: () => {}, glug: () => {}, toast: () => {},
      onStart: (_uid, slot) => log.push(`start ${slot}`), onEnd: (ms) => log.push(`end ${ms}`), onTapAway: () => log.push('away'),
      atTap: (s) => (s.x < 200 ? { standUid: 7, slot: 1 } : null), reach: (s) => log.push(`reach ${s.slot}`), holdOnly: true, now: () => t,
      again: () => (mugsLeft ? { standUid: 7, slot: 0 } : null),
    });
    return { c, log, at: (ms: number) => (t = ms), empty: () => (mugsLeft = false) };
  }
  it('a press on the tap you stand at asks for the pour and it runs under the same finger, from the chosen tap', async () => {
    const { c, log, at } = await atTap();
    expect(c.claims({ x: 400, y: 100 })).toBe(false);
    expect(c.claims({ x: 100, y: 100 })).toBe(true);
    c.down({ x: 100, y: 100 });
    c.wait(7, 'root_ale', false, 1, true);
    at(1000);
    c.up();
    expect(log).toEqual(['reach 1', 'start 1', 'end 1000']);
  });
  it('waiting for nobody claims only the stand, so any other press walks on; a quick tap pours nothing', async () => {
    const { c, log, at } = await atTap();
    c.wait(7, 'root_ale', false, 1, true);
    expect(c.claims({ x: 400, y: 600 })).toBe(false);
    c.down({ x: 100, y: 100 });
    at(90);
    c.up({ x: 100, y: 100 });
    expect(log).toEqual(['start 1', 'away']);
  });
  it('POURING VIEW: right after a mug the Hold button asks for the next one and pours it under the same finger; none left = nothing', async () => {
    const { c, log, at, empty } = await atTap();
    c.holdStart();
    c.wait(7, 'root_ale', false, 0, true);
    at(1000);
    c.holdEnd();
    expect(log).toEqual(['reach 0', 'start 0', 'end 1000']);
    c.done();
    c.holdStart();
    c.holdEnd(); // let go before the tap was ready: nothing is poured by itself
    c.wait(7, 'root_ale', false, 0, true);
    expect(log).toEqual(['reach 0', 'start 0', 'end 1000', 'reach 0']);
    c.cancel();
    empty();
    c.holdStart();
    expect(log).toHaveLength(4);
  });
});
