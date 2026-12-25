// L2c: a tiny bus between the tavern's minigames and the carnival booths. A minigame says "a round ended with this score"
// (reportMinigame, one line in its finish); the carnival listens while a paid round runs (carnival3d.ts). Nobody listening = nothing
// happens: in the tavern the games stay free, score-only fun. No rules, no rewards here.
import { carnivalRestart, type CarnivalGameId, type CarnivalRestart } from '@pixel-hotel/shared';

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

// ---------- one ticket is one round: a game's own restart button at a booth ----------
// While a round a ticket paid for is played (setPaidRound) the game offers no restart at all; once it is over the carnival offers the next
// ticketed round (offerPaidAgain) and the button reads PAID_AGAIN_LABEL and goes to the carnival. The offer stays while the panel is open,
// also when it was refused (no ticket left): there is never a free round behind it. The rule: shared carnivalGames.ts carnivalRestart.

/** The restart button's words while the next ticketed round is offered. */
export const PAID_AGAIN_LABEL = 'Again: 1 ticket';
let paidRound: CarnivalGameId | null = null;
const offers = new Map<CarnivalGameId, () => void>();

/** The game whose paid round runs now (null = none). */
export function setPaidRound(game: CarnivalGameId | null): void {
  paidRound = game;
}

/** The carnival offers (run) or takes back (null) the next ticketed round of `game`. */
export function offerPaidAgain(game: CarnivalGameId, run: (() => void) | null): void {
  if (run) offers.set(game, run);
  else offers.delete(game);
}

/** What a restart of `game` may do now. `begun` = the round has started (or has just ended). */
export const restartOf = (game: CarnivalGameId, begun: boolean): CarnivalRestart =>
  carnivalRestart({ paid: paidRound === game, offered: offers.has(game), begun });

/** The player asks for a (re)start: true = the game may start by itself; false = it does nothing (the carnival took it, or a paid round runs). */
export function mayRestart(game: CarnivalGameId, begun: boolean): boolean {
  const r = restartOf(game, begun);
  if (r === 'ticket') offers.get(game)?.();
  return r === 'free';
}

/** The restart button for this moment: its words, and gone while a paid round is played. */
export function againButton(b: HTMLButtonElement, game: CarnivalGameId, free: string, begun: boolean): void {
  const r = restartOf(game, begun);
  b.hidden = r === 'none';
  b.textContent = r === 'ticket' ? PAID_AGAIN_LABEL : free;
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
