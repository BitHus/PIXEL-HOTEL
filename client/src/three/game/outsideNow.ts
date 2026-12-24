// The hour and the snow outside, for the drawn close looks (drawn/sky.ts): the town's own clock and season, `?hour=H` and `?season=` included.
import { localHourOf } from '@pixel-hotel/shared';
import { pageSearch } from '../../api/pageQuery.ts';
import { hourOverrideFrom } from '../realm/skyLook.ts';
import { hoursAt, type Outside } from '../drawn/sky.ts';
import { woodsDress } from '../woods/woodsSeason.ts';

export function outsideNow(nowMs = Date.now()): Outside {
  return { hours: hoursAt(hourOverrideFrom(pageSearch()) ?? localHourOf(nowMs, -new Date(nowMs).getTimezoneOffset())), snow: woodsDress(nowMs).snow };
}
