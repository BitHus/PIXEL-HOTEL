import { seasonAt, seasonForceFrom, type SeasonLook } from '@pixel-hotel/shared';
import { pageSearch } from '../../api/pageQuery.ts';

/** Call from the active view's update. Windows change at UTC midnight, including after a sleeping tab resumes.
 * undefined = leave the view alone; null = remove the last winter look. */
export function seasonWatch(nowMs = Date.now(), force = seasonForceFrom(pageSearch())) {
  let day = Math.floor(nowMs / 86_400_000);
  let season = seasonAt(nowMs, force);
  return (now: number): SeasonLook | null | undefined => {
    const today = Math.floor(now / 86_400_000);
    if (day === today) return undefined;
    day = today;
    const next = seasonAt(now, force);
    if (next === season) return undefined;
    season = next;
    return next?.look ?? null;
  };
}
