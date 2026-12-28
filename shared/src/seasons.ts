// ST3-1 SEASON SKIN KIT + ST3-2 TOP-FACE COVER (docs/RESEARCH-STYLE-3DEC.md, owner L5): seasonAt(dateUtcMs) picks the outdoor look of the day
// from shared/data/seasons.json (month-day windows in UTC, a window may wrap the new year). Pure: the time is passed in. The look is for
// OUTSIDE only (realm blocks, roofs, the tavern front, outdoor lanterns); the indoor tavern light rig never reads it.
import data from '../data/seasons.json';
import { MIDWINTER_ENABLED } from './config.ts';
import type { PaletteName } from './palette.ts';

export type SeasonId = 'midwinter' | 'january';

export interface SeasonLook {
  /** 0..1: how far block top faces and roof tops lerp toward snowColor (0 = no cover). */
  snow: number;
  snowColor: PaletteName;
  /** A multiply on outdoor blocks (r, g, b; 1 = unchanged). */
  groundTint: readonly [number, number, number];
  /** The palette colour of outdoor lantern light. */
  lanternLight: PaletteName;
  /** The day sky (palette name). */
  sky: PaletteName;
  /** Decorations are up (dressed trees, table candles, the great hall). False = a calm season: only snow and weather, no festival. */
  festive: boolean;
}

export interface Season {
  id: SeasonId;
  name: string;
  /** The event whose kill switch also turns this look off. */
  event?: string;
  /** Month-day "MM-DD", inclusive, UTC. */
  from: string;
  to: string;
  look: SeasonLook;
}

export const SEASONS = (data as unknown as { seasons: Season[] }).seasons;

/** False when the season's event is switched off (config kill switches). */
function seasonEnabled(s: Season): boolean {
  if (s.event === 'midwinter') return MIDWINTER_ENABLED;
  return true;
}

const mdOf = (text: string): number => {
  const [m, d] = text.split('-').map(Number);
  return (m ?? 1) * 100 + (d ?? 1);
};

/** True when the UTC day of `dateUtcMs` lies inside the season's month-day window (both ends inclusive, wrapping the new year). */
export function inSeasonWindow(s: Pick<Season, 'from' | 'to'>, dateUtcMs: number): boolean {
  const d = new Date(dateUtcMs);
  const md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  const a = mdOf(s.from);
  const b = mdOf(s.to);
  return a <= b ? md >= a && md <= b : md >= a || md <= b;
}

/**
 * The season of a moment (null = no season look). `force` (a debug / URL override such as ?season=midwinter) picks that season whatever
 * the date; a switched-off event's season never shows, forced or not.
 */
export function seasonAt(dateUtcMs: number, force: string | null = null): Season | null {
  if (force !== null) {
    const f = SEASONS.find((s) => s.id === force);
    return f && seasonEnabled(f) ? f : null;
  }
  return SEASONS.find((s) => seasonEnabled(s) && inSeasonWindow(s, dateUtcMs)) ?? null;
}

/** The look of a moment (null = the plain look). */
export function seasonLookAt(dateUtcMs: number, force: string | null = null): SeasonLook | null {
  return seasonAt(dateUtcMs, force)?.look ?? null;
}

/** A season override from a page query (?season=midwinter); null when absent or unknown. Client helper, kept here so it is tested. */
export function seasonForceFrom(search: string): string | null {
  const m = /[?&]season=([^&#]*)/.exec(search);
  const v = m ? decodeURIComponent(m[1]!) : null;
  return v && SEASONS.some((s) => s.id === v) ? v : null;
}
