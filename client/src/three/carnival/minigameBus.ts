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
