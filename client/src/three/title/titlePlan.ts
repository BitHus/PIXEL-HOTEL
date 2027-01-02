// Which title a device gets (pure, tested): the photo of it that three.html already shows, or the moving 3D one on top. The photo needs no
// Three.js, so on a slow phone the game's own code has the line and the processor to itself.
import { type DeviceHints, tierFromHints } from '../core/quality3d.ts';

export interface LineHints {
  /** navigator.connection, null where the browser does not tell (Safari, Firefox). */
  effectiveType: string | null;
  saveData: boolean;
}

/** live = the 3D title; quick = the 3D title when its code is in by LIVE_BY_MS, else the photo; photo = the photo, nothing else is fetched. */
export type TitlePlan = 'live' | 'quick' | 'photo';

/** On a phone the 3D title may come in until this long after the page opened, ms. Later, the line is the game's. */
export const LIVE_BY_MS = 2500;

export function titlePlan(device: DeviceHints, line: LineHints): TitlePlan {
  if (!device.touch) return 'live';
  const slowLine = line.saveData || (line.effectiveType !== null && line.effectiveType !== '4g');
  return slowLine || tierFromHints(device) === 'low' ? 'photo' : 'quick';
}

export function readLine(): LineHints {
  const c = (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean } }).connection;
  return { effectiveType: c?.effectiveType ?? null, saveData: c?.saveData === true };
}
