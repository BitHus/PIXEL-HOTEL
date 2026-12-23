// STAGED DISCOVERY (shared/src/staging.ts): the last StageView the API gave, for the places that draw a list of places or tiles (the Travel
// map pins, the Menu tiles). No rules: game/staging3d.ts fills it from api.getStaging(). Before the first answer everything shows (an
// older save keeps everything anyway; a new save hides within the first poll).
import { stageStep, type StageId, type StageView } from '@pixel-hotel/shared';
import { type LockProgress, stageLock } from './lockText.ts';

let view: StageView | null = null;
let have: LockProgress = { renown: 0, level: 1 };

/** `progress` = what the player has now (for the lock lines); absent = unchanged (nothing is locked). */
export function setStageView(v: StageView | null, progress?: LockProgress): void {
  view = v;
  if (progress) have = progress;
}

export function stageViewNow(): StageView | null {
  return view;
}

/** Is this staged thing shown now? True until the first answer. */
export function stageOpen(id: StageId): boolean {
  return view === null || !view.staged || view.open.includes(id);
}

/** What the player has now (renown, level), as of the last answer. */
export function lockProgress(): LockProgress {
  return have;
}

/** The line at a closed door, road or stall ('The great hall: 120 of 560 renown. Serve guests: ...'); null = it is open.
 *  `name` = other words for the thing where the ladder's title would puzzle (clothes at the tailor's own stall). */
export function stageLockLine(id: StageId, name = stageStep(id).title): string | null {
  return stageOpen(id) ? null : `${name}: ${stageLock(id, have).locked}`;
}
