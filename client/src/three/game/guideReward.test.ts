import { expect, it } from 'vitest';
import { bonusGuideV2, gain, GEMS_GAIN_ID, GUIDE_V2_NEW, tickGuideV2 } from '@pixel-hotel/shared';
import { guidePopupGains } from './guideReward.ts';

const walked = tickGuideV2(GUIDE_V2_NEW, 'walk').state;
const ready = tickGuideV2(walked, 'view_turned').state;
const traveller = bonusGuideV2(ready, 'traveller_served');
const served = tickGuideV2(traveller.state, 'guest_served');
const gems = (n: number) => gain(GEMS_GAIN_ID, n, 'common');

it('keeps both first-service awards on the visible guide without a second payout animation by the guest', () => {
  const gift = [gems(traveller.gems)];
  const step = [gems(served.gems)];
  expect(guidePopupGains(ready, traveller.state, gift, true)).toEqual([]);
  expect(guidePopupGains(traveller.state, served.state, step, true)).toEqual([]);
  expect(gift[0]!.count + step[0]!.count).toBe(20);
});

it('preserves materials and the original gains, even with no previous traveller bonus', () => {
  const seed = gain('dirt_seed', 2, 'common');
  const direct = tickGuideV2(ready, 'guest_served');
  const gains = [gems(direct.gems), seed];
  expect(guidePopupGains(ready, direct.state, gains, true)).toEqual([seed]);
  expect(gains).toEqual([gems(direct.gems), seed]);
});

it('keeps both popups if the guide cannot show them, and keeps unrelated gifts of the same size', () => {
  const gains = [gems(10)];
  expect(guidePopupGains(ready, traveller.state, gains, false)).toBe(gains);
  expect(guidePopupGains(traveller.state, served.state, gains, false)).toBe(gains);
  expect(guidePopupGains(GUIDE_V2_NEW, walked, gains, true)).toBe(gains);
  expect(guidePopupGains(served.state, served.state, gains, true)).toBe(gains);
});
