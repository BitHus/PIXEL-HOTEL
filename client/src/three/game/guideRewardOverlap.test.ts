import { afterEach, expect, it, vi } from 'vitest';
import { bonusGuideV2, gain, GEMS_GAIN_ID, GUIDE_V2_NEW, tickGuideV2 } from '@pixel-hotel/shared';
import { createMoneyFly } from '../fx/moneyFly3d.ts';
import { guidePopupGains } from './guideReward.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { moneyIn: vi.fn() } }));
vi.mock('../core/haptics3d.ts', () => ({ haptic: vi.fn() }));
vi.mock('../../ui/pixelIcons.ts', () => ({ pixelIconUrl: () => undefined }));

afterEach(() => { vi.unstubAllGlobals(); });

// Use the real payment effect with a minimal element surface. Hold time at the
// launch of another table's delayed payment, when the two grants also resolve.
it.each([false, true])('keeps a simultaneous bill separate from both guide gifts (reduced motion %s)', reduced => {
  const amounts: { textContent?: string }[] = [];
  const createElement = (tag: string) => {
    const node = { style: {}, isConnected: true, appendChild() {}, append() {}, textContent: '' };
    if (tag === 'b') amounts.push(node);
    return node;
  };
  vi.stubGlobal('document', { hidden: false, createElement, body: createElement('body') });
  vi.stubGlobal('window', { setTimeout: () => 1 });
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 780);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('performance', { now: () => 1000 });
  const pill = { getBoundingClientRect: () => ({ left: 250, top: 10, width: 60, height: 36 }) } as unknown as HTMLElement;
  const pay = createMoneyFly(() => pill, { payJuice: true });
  const ready = tickGuideV2(tickGuideV2(GUIDE_V2_NEW, 'walk').state, 'view_turned').state;
  const bonus = bonusGuideV2(ready, 'traveller_served');
  const serve = tickGuideV2(bonus.state, 'guest_served');
  const gifts = [
    ...guidePopupGains(ready, bonus.state, [gain(GEMS_GAIN_ID, bonus.gems, 'common')], true),
    ...guidePopupGains(bonus.state, serve.state, [gain(GEMS_GAIN_ID, serve.gems, 'common')], true),
  ];
  const table = { x: 90, y: 440 };
  pay.fly(table, 9, 0, { note: 'Guest paid', track: () => table });
  for (const gift of gifts) if (gift.itemId === GEMS_GAIN_ID) pay.fly({ x: 200, y: 340 }, gift.count);
  expect(amounts.map(n => n.textContent).filter(Boolean)).toEqual(['+9']);
  expect(pay.inAir()).toBe(reduced ? 0 : 1);
  expect(pay.pending()).toBe(reduced ? 0 : 9);
});
