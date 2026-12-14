// SQ6 SEASON TINTS in 3D (shared townGrade.ts TOWN_SEASON_TINTS): the season of the visit, set once before the square's static town is
// baked (squareWorld3d.ts), read by the pieces that carry leaves, blooms and banners (trees, bushes, planters, flower beds, lamp banners)
// and by the ground (autumn's fallen leaves). Summer = the town as it was drawn. `?tseason=spring|summer|autumn|winter` forces one (debug,
// screenshots). Looks only, no rules; 0 triangles and 0 draw calls (colours of baked parts).
import { TOWN_SEASON_TINTS, townLeaf, townSeasonAt, type PaletteName, type TownSeason, type TownSeasonTint } from '@pixel-hotel/shared';
import { pageSearch } from '../../api/pageQuery.ts';

let season: TownSeason = 'summer';

/** The season the next bake uses. */
export function setTownSeason(s: TownSeason): void {
  season = s;
}

export function townSeason(): TownSeason {
  return season;
}

export function seasonTint(): TownSeasonTint {
  return TOWN_SEASON_TINTS[season];
}

/** A leaf colour in this visit's season (pines stay evergreen). */
export function seasonLeaf(name: PaletteName): PaletteName {
  return townLeaf(season, name);
}

/** The season of a moment for this page (`?tseason=` wins). */
export function seasonOfPage(nowMs: number): TownSeason {
  let force: string | null = null;
  try {
    force = new URLSearchParams(pageSearch()).get('tseason');
  } catch {
    force = null;
  }
  return townSeasonAt(nowMs, force);
}
