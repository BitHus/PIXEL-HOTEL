import { ITEM_TIP_MS, TAP_MAX_MOVE_PX } from '@pixel-hotel/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setVibrationOn } from '../three/core/haptics3d.ts';
import { attachItemTip, tipHoldStep } from './itemTip.ts';
import { tradeNote } from './itemTradeNote.ts';

describe('item tip hold', () => {
  it('waits, then fires at the hold time', () => {
    expect(tipHoldStep(0, 0)).toBe('wait');
    expect(tipHoldStep(ITEM_TIP_MS - 1, 3)).toBe('wait');
    expect(tipHoldStep(ITEM_TIP_MS, 3)).toBe('fire');
  });
  it('cancels once the finger or mouse moved past the tap limit', () => {
    expect(tipHoldStep(ITEM_TIP_MS + 100, TAP_MAX_MOVE_PX)).toBe('cancel');
  });
});

describe('delegated item inspection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function slot(mouseHold = true) {
    vi.useFakeTimers();
    const win = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', { createElement: () => ({
      style: { setProperty() {} }, setAttribute() {}, remove() {},
    }) });
    vi.stubGlobal('getComputedStyle', () => ({ position: 'relative', visibility: 'visible' }));
    const root = Object.assign(new EventTarget(), {
      dataset: { tipItem: 'bucket' }, isConnected: true, classList: { remove() {} },
      getClientRects: () => [{}], append() {}, closest: (): EventTarget => root,
      contains: (node: EventTarget): boolean => node === root,
    });
    const showCard = vi.fn();
    const opened = vi.fn();
    const el = root as unknown as HTMLElement;
    attachItemTip(el, el, opened, { mouseHold, showCard });
    const send = (target: EventTarget, name: string, extra = {}) => target.dispatchEvent(
      Object.assign(new Event(name, { cancelable: true }), { button: 0, pointerType: 'mouse', pointerId: 1, clientX: 0, clientY: 0, detail: 1 }, extra),
    );
    const press = (pointerType = 'mouse') => send(root, 'pointerdown', { pointerType });
    return { root, win, send, press, showCard, opened };
  }

  it('rechecks a slightly early timeout and guards only the release of that hold', () => {
    const { press, send, root, win, showCard, opened } = slot();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
    press();
    clock.mockReturnValue(ITEM_TIP_MS - 0.25);
    vi.advanceTimersByTime(ITEM_TIP_MS);
    expect(showCard).not.toHaveBeenCalled();
    clock.mockReturnValue(ITEM_TIP_MS);
    vi.advanceTimersByTime(1000);
    expect(showCard).toHaveBeenCalledWith('bucket');
    expect(opened).toHaveBeenCalledTimes(1);
    send(win, 'pointerup');
    expect(send(win, 'click', { detail: 0 })).toBe(true);
    expect(send(win, 'click', { pointerId: 2 })).toBe(true);
    expect(send(win, 'click')).toBe(false);
    expect(send(win, 'click')).toBe(true);
  });

  it('a finger hold buzzes, but not with Vibration off', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    for (const on of [false, true]) {
      setVibrationOn(on);
      const { press, showCard } = slot();
      press('touch');
      vi.advanceTimersByTime(ITEM_TIP_MS);
      expect(showCard).toHaveBeenCalledTimes(1);
      expect(vibrate).toHaveBeenCalledTimes(on ? 1 : 0);
      vi.useRealTimers();
    }
  });

  it('does not swallow the next press when the card absorbed the release', () => {
    const { press, send, root, win, showCard } = slot();
    press('touch');
    vi.advanceTimersByTime(ITEM_TIP_MS);
    expect(showCard).toHaveBeenCalledTimes(1);
    send(win, 'pointerup');
    send(win, 'pointerdown');
    expect(send(win, 'click')).toBe(true);
  });

  it.each(['dragstart', 'scroll', 'pointerup', 'pointercancel', 'pointermove', 'blur', 'removed', 'reused'])('cancels on %s', reason => {
    const { press, send, root, win, showCard } = slot();
    press();
    vi.advanceTimersByTime(ITEM_TIP_MS - 1);
    if (reason === 'removed') root.isConnected = false;
    else if (reason === 'reused') root.dataset.tipItem = 'stone';
    else send(reason === 'scroll' || reason === 'dragstart' ? root : win, reason, { clientX: TAP_MAX_MOVE_PX });
    vi.advanceTimersByTime(10);
    expect(showCard).not.toHaveBeenCalled();
    expect(send(root, 'click')).toBe(true);
  });

  it('leaves default mouse presses alone and retains right-click inspection', () => {
    const { press, send, root, showCard } = slot(false);
    press();
    vi.advanceTimersByTime(ITEM_TIP_MS);
    expect(showCard).not.toHaveBeenCalled();
    expect(send(root, 'contextmenu')).toBe(false);
    expect(showCard).toHaveBeenCalledWith('bucket');
  });
});

describe('trade note on the card', () => {
  it('bound claw prizes say they are not tradeable', () => {
    expect(tradeNote('claw_plush_mouse')).toMatch(/Not tradeable/);
  });
  it('plain items and unknown ids give no note', () => {
    expect(tradeNote('root_ale')).toBeNull();
    expect(tradeNote('no_such_thing')).toBeNull();
  });
});
