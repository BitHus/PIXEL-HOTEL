// STAGED DISCOVERY (shared/src/staging.ts): the last StageView the API gave, for the places that draw a list of places or tiles (the Travel
// map pins, the Menu tiles). No rules: game/staging3d.ts fills it from api.getStaging(). Before the first answer everything shows (an
// older save keeps everything anyway; a new save hides within the first poll).
import type { StageId, StageView } from '@pixel-hotel/shared';

let view: StageView | null = null;

export function setStageView(v: StageView | null): void {
  view = v;
}

export function stageViewNow(): StageView | null {
  return view;
}

/** Is this staged thing shown now? True until the first answer. */
export function stageOpen(id: StageId): boolean {
  return view === null || !view.staged || view.open.includes(id);
}
