// GUIDE AUTO FOLD (FIXLIST tester 3 Dec evening #4): the I2d hold-open no longer pins the big card open until the first pour.
// It unfolds the card for each NEW step (until the first pour), the card then folds itself after GUIDE_V2_AUTO_FOLD_MS or as soon
// as the player acts in the world. A card the player opened himself is never folded by this. Pure, no DOM.

export interface AutoFoldState {
  open: boolean;
  /** The hold-open unfolded the card, not the player. */
  autoOpened: boolean;
  /** The step the card was last auto-unfolded for (each step unfolds it at most once). */
  shownFor: string | null;
}

/** The card state after a redraw; startTimer = (re)start the fold timer. */
export function autoFoldStep(
  s: AutoFoldState,
  hold: boolean,
  blocked: boolean,
  curId: string | null,
): { next: AutoFoldState; startTimer: boolean } {
  if (hold && !blocked) {
    if (curId !== null && curId !== s.shownFor) {
      if (!s.open || s.autoOpened) return { next: { open: true, autoOpened: true, shownFor: curId }, startTimer: true };
      return { next: { ...s, shownFor: curId }, startTimer: false }; // the player has it open: leave it be
    }
    return { next: s, startTimer: false };
  }
  if (s.autoOpened) return { next: { open: false, autoOpened: false, shownFor: s.shownFor }, startTimer: false };
  return { next: s, startTimer: false };
}

/** The fold timer ran out or the player acted in the world: an auto-unfolded card folds; a player-opened one stays. */
export function autoFoldNow(s: AutoFoldState): AutoFoldState {
  return s.autoOpened ? { open: false, autoOpened: false, shownFor: s.shownFor } : s;
}
