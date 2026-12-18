// TAVERN LOOK 13 DEC (docs/PLAN-TAVERN-LOOK-10DEC.md section 8): the free ROOM SHELL (kitchen architecture now; frame, pools, cellar later)
// is on by default; `?shell=0` (or off / false / no) draws the old look, so the owner can compare. Look only: no rule, cell or save.
import { pageSearch } from '../../../api/pageQuery.ts';
import { activeQuality } from '../../core/qualityStage3d.ts';

const OFF_WORDS = ['0', 'off', 'false', 'no'];

/** True unless the query string turns the shell off. */
export function shellOnFrom(search: string): boolean {
  const raw = new URLSearchParams(search).get('shell');
  return raw === null || !OFF_WORDS.includes(raw.trim().toLowerCase());
}

/** The page's choice (tests and tools without a location: on). */
export function shellOn(): boolean {
  return shellOnFrom(pageSearch());
}

/**
 * TAVERN SLICE 5 (18 Dec, plan section 7 "Low quality: drop K5, C5 cobwebs, sill props"): true while the graphics tier is Low. Read when a
 * room's shell is BUILT (a tier change shows at the next room open). Without a stage (tests, tools): false, the full look.
 */
export function shellLow(): boolean {
  return activeQuality()?.tier === 'low';
}

/** CELLAR 13 DEC: the tavern merges lean (same picture, fewer triangles); `?lean=0` draws it the plain lite way for a pixel comparison. */
export function tavernLeanOn(): boolean {
  const raw = new URLSearchParams(pageSearch()).get('lean');
  return raw === null || !OFF_WORDS.includes(raw.trim().toLowerCase());
}
