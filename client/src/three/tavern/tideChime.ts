import { BEACH_TIDE_MS, type Point } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';

const KEY = 'shell-chime-tide';
const tideAt = (now: number) => Math.floor(now / BEACH_TIDE_MS);

/** The opening tide is silent, including after a long absence. A later tide waits for a visible pair.
 * Keep the high-water mark across room changes and clock corrections. No rewards or queued replays. */
export function tideChimeClock(start: number, storage?: SaveStorage) {
  const saved = () => Number(storage?.get(KEY)) || 0;
  let through = Math.max(tideAt(start), saved());
  return {
    due(now: number): boolean {
      return tideAt(now) > through;
    },
    claim(now: number): boolean {
      through = Math.max(through, saved());
      if (tideAt(now) <= through) return false;
      through = tideAt(now);
      storage?.set(KEY, String(through));
      return true;
    },
  };
}

type Piece = Point & { uid: number; typeId: string };

/** Floor coordinates also work for chimes hung above a lamp on a table. Prefer the closest visible pair. */
export function shellPair(items: readonly Piece[]): { lamp: number; chime: number } | null {
  const chimes = items.filter(i => i.typeId === 'shell_chime');
  let nearest: { lamp: number; chime: number } | null = null;
  let range = 96;
  for (const lamp of items) {
    if (lamp.typeId !== 'shell_lamp') continue;
    for (const chime of chimes) {
      const d = Math.hypot(lamp.x - chime.x, lamp.y - chime.y);
      if (d > range) continue;
      range = d;
      nearest = { lamp: lamp.uid, chime: chime.uid };
    }
  }
  return nearest;
}
