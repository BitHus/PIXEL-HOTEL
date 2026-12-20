import { GEMS_GAIN_ID, type GainList, type GuideV2State } from '@pixel-hotel/shared';

/** The traveller bonus and the pour step are two grants at one handover.
 * If the guide shows their amount, don't also fly those gems from beside the diner. */
export function guidePopupGains(before: GuideV2State, next: GuideV2State, gains: GainList, shown: boolean): GainList {
  const firstServe = next.done.includes('pour') && !before.done.includes('pour');
  const traveller = next.bonus.includes('pour') && !before.bonus.includes('pour');
  return shown && (firstServe || traveller) ? gains.filter(g => g.itemId !== GEMS_GAIN_ID) : gains;
}
