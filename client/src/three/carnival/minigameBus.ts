// L2c: a tiny bus between the tavern's minigames and the carnival booths. A minigame says "a round ended with this score"
// (reportMinigame, one line in its finish); the carnival listens while a paid round runs (carnival3d.ts). Nobody listening = nothing
// happens: in the tavern the games stay free, score-only fun. No rules, no rewards here.
import type { CarnivalGameId } from '@pixel-hotel/shared';

type Listener = (game: CarnivalGameId, score: number) => void;
const listeners = new Set<Listener>();

/** A round of `game` ended with `score` (mug tower: mugs, bowling: points, bard's beat: best streak, darts: points, claw: prizes lifted). */
export function reportMinigame(game: CarnivalGameId, score: number): void {
  for (const l of [...listeners]) {
    try {
      l(game, score);
    } catch {
      /* a listener's trouble never breaks the game that reported */
    }
  }
}

/** Listen for ended rounds; returns the function that stops listening. */
export function onMinigame(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---------- the next paid round: a game's own 'Play again' after a carnival round ----------
// After a paid booth round the game's panel stays open with its own restart button; a free restart there would count for nothing.
// While the carnival offers the next round (offerPaidAgain), that button reads PAID_AGAIN_LABEL and a restart from the game-over
// state goes to the carnival instead (it takes the next ticket through the GameAPI). Cleared when the panel closes.

/** The restart button's words while the next ticketed round is offered. */
export const PAID_AGAIN_LABEL = 'Again: 1 ticket';
const paid = new Map<CarnivalGameId, () => void>();

/** The carnival offers (run) or takes back (null) the next ticketed round of `game`. */
export function offerPaidAgain(game: CarnivalGameId, run: (() => void) | null): void {
  if (run) paid.set(game, run);
  else paid.delete(game);
}

/** The restart button's words: PAID_AGAIN_LABEL while the next ticketed round is offered, else the game's own. */
export function againLabel(game: CarnivalGameId, free: string): string {
  return paid.has(game) ? PAID_AGAIN_LABEL : free;
}

/** A restart from the game-over state: true = the carnival took it (the next ticketed round starts there; the game does nothing). */
export function paidAgain(game: CarnivalGameId): boolean {
  const run = paid.get(game);
  if (!run) return false;
  paid.delete(game);
  run();
  return true;
}

// ---------- openers: how a booth starts a game that lives somewhere else (the tavern's panels) ----------

const openers = new Map<CarnivalGameId, () => void>();

/** A minigame says how it is opened (its setup calls this once). */
export function registerMinigame(game: CarnivalGameId, open: () => void): void {
  openers.set(game, open);
}

export const hasMinigame = (game: CarnivalGameId): boolean => openers.has(game);

/** Opens the game; false when nobody registered it (the booth then does not take a ticket). */
export function openMinigame(game: CarnivalGameId): boolean {
  const open = openers.get(game);
  if (!open) return false;
  open();
  return true;
}
