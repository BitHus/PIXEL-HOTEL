// L2c CARNIVAL GAME BOOTHS + THE PRIZE BOOTH (owner L14b / L14c, pack fairness rules). Pure rules on plain data; time and rng are passed in.
//   A booth starts an EXISTING minigame for ONE carnival ticket (a bag item) through the ledger (reason 'carnival'); refused without a
//   ticket, while the fair is closed or while the flag is off. A game pays NO gems and NO gold. A round that reaches the booth's win score
//   pays ONE prize token (bag item 'carnival_token'). The prize booth turns one token into one roll on carnivalPrizes.ts: the odds are
//   shown BEFORE (carnivalOdds, part of the view), rank first, a duplicate is a spare. So one ticket is at most one roll.
//   NO SAVE FIELD: tickets, tokens and pets are bag items; the round in play (CarnivalPlay) lives in the API's memory only, so a round
//   cut off by a reload is simply over (the ticket was spent when it began).
import { CARNIVAL_ALWAYS_OPEN, CARNIVAL_ENABLED, CARNIVAL_TICKETS_PER_GAME, CARNIVAL_WIN_SCORE } from './config.ts';
import { carnivalGateSign, isCarnivalOpen, type CarnivalGateSign } from './carnival.ts';
import { CARNIVAL, CARNIVAL_BOOTHS, CARNIVAL_GAME_IDS, getCarnivalBooth, type CarnivalGameId } from './carnivalGrounds.ts';
import { carnivalOdds, rollCarnivalPrize, type CarnivalOddsRow, type CarnivalPrize } from './carnivalPrizes.ts';
import type { GameState } from './gameState.ts';
import { applyChange, type Change } from './ledger.ts';
import type { MaterialId, Rng } from './types.ts';
import { clothingCount } from './wardrobe.ts';

export const CARNIVAL_TICKET = 'carnival_ticket' as MaterialId;
export const CARNIVAL_TOKEN = 'carnival_token' as MaterialId;

/** The round a ticket paid for (kept by the API in memory, never saved). */
export interface CarnivalPlay {
  booth: string;
  game: CarnivalGameId;
  startedAt: number;
}

export type CarnivalProblem = 'off' | 'closed' | 'unknown' | 'setting_up' | 'ticket' | 'busy';

const bag = (state: Pick<GameState, 'player'>, id: MaterialId): number => state.player.materials[id] ?? 0;
export const carnivalTickets = (state: Pick<GameState, 'player'>): number => bag(state, CARNIVAL_TICKET);
export const carnivalTokens = (state: Pick<GameState, 'player'>): number => bag(state, CARNIVAL_TOKEN);

/** The score a round of `game` needs for a prize token. */
export const carnivalWinScore = (game: CarnivalGameId): number => CARNIVAL_WIN_SCORE[game];

/** Did this round win a token? A score that is not a finite number never wins. */
export function carnivalWon(game: CarnivalGameId, score: number): boolean {
  return Number.isFinite(score) && score >= carnivalWinScore(game);
}

const UNIT: Record<CarnivalGameId, (n: number) => string> = {
  darts: (n) => `${n} points with three darts`,
  claw: () => 'one prize',
  bard_beat: (n) => `a streak of ${n} notes`,
  mug_tower: (n) => `a tower of ${n} mugs`,
  bowling: (n) => `${n} points`,
};

/** The line a booth shows before play: what a round needs for a token. */
export const carnivalWinLine = (game: CarnivalGameId): string => game === 'claw' ? 'Lift out one prize for a prize token.' : `Reach ${UNIT[game](carnivalWinScore(game))} for a prize token.`;

/** FUN 19 Dec: the booth card's 'your best' line from the device best of the game (score only); null for the claw (no score to beat). */
export function carnivalBestLine(game: CarnivalGameId, best: number): string | null {
  if (game === 'claw') return null;
  const b = Number.isFinite(best) ? Math.max(0, Math.floor(best)) : 0;
  if (b <= 0) return 'Your best: no round yet.';
  return `Your best: ${UNIT[game](b)}.${carnivalWon(game, b) ? ' That would win a token.' : ''}`;
}

/**
 * Starts a round at a booth: ONE ticket out of the bag (ledger 'carnival'). Refused while the flag is off, the fair is closed, the booth is
 * unknown or still setting up, another round is running, or there is no ticket. Never touches gems or gold.
 */
export function startCarnivalGame(
  state: GameState, boothId: string, at: number, running: CarnivalPlay | null = null, enabled: boolean = CARNIVAL_ENABLED, alwaysOpen: boolean = CARNIVAL_ALWAYS_OPEN,
): { ok: true; state: GameState; play: CarnivalPlay } | { ok: false; problem: CarnivalProblem } {
  if (!enabled) return { ok: false, problem: 'off' };
  if (!isCarnivalOpen(at, enabled, alwaysOpen)) return { ok: false, problem: 'closed' };
  const booth = getCarnivalBooth(boothId);
  if (!booth || !CARNIVAL_GAME_IDS.includes(booth.game)) return { ok: false, problem: 'unknown' };
  if (!booth.open) return { ok: false, problem: 'setting_up' };
  if (running) return { ok: false, problem: 'busy' };
  if (carnivalTickets(state) < CARNIVAL_TICKETS_PER_GAME) return { ok: false, problem: 'ticket' };
  const paid = applyChange(state, { reason: 'carnival', materials: { [CARNIVAL_TICKET]: -CARNIVAL_TICKETS_PER_GAME } as Partial<Record<MaterialId, number>>, note: `play:${booth.id}` }, at);
  if (!paid) return { ok: false, problem: 'ticket' };
  return { ok: true, state: paid, play: { booth: booth.id, game: booth.game, startedAt: at } };
}

/**
 * What a game's own restart button may do. 'free' = start again (the tavern, or a round that has not begun). 'none' = a round a ticket paid
 * for is being played: starting over would be a second try for one ticket. 'ticket' = that round is over: the next one takes a ticket.
 */
export type CarnivalRestart = 'free' | 'none' | 'ticket';
export function carnivalRestart(r: { paid: boolean; offered: boolean; begun: boolean }): CarnivalRestart {
  if (r.offered) return 'ticket';
  return r.paid && r.begun ? 'none' : 'free';
}

/**
 * Ends the running round with its score: a win pays ONE prize token (ledger 'carnival'), a loss pays nothing. Without a running round of
 * that game nothing happens (won false, the same state): a score alone never pays. A round that began while the fair was open may end
 * after it closed. Never gems, never gold.
 */
export function finishCarnivalGame(state: GameState, running: CarnivalPlay | null, game: CarnivalGameId, score: number, at: number): { state: GameState; won: boolean; counted: boolean } {
  if (!running || running.game !== game) return { state, won: false, counted: false };
  if (!carnivalWon(game, score)) return { state, won: false, counted: true };
  const paid = applyChange(state, { reason: 'carnival', materials: { [CARNIVAL_TOKEN]: 1 } as Partial<Record<MaterialId, number>>, note: `win:${running.booth}` }, at);
  return paid ? { state: paid, won: true, counted: true } : { state, won: false, counted: true };
}

export interface CarnivalDraw {
  prize: CarnivalPrize;
  /** True when the prize is a clothing piece the player already had: it became a SPARE (pack rule). */
  spare: boolean;
}

/**
 * The prize booth: ONE token out, the rolled prize in, in ONE ledger entry ('carnival'). Refused while the flag is off, the fair is closed
 * or the bag holds no token. Rank first, then the kind, then the item (carnivalPrizes.ts); gems are the small capped amount of the table.
 */
export function drawCarnivalPrize(
  state: GameState, rng: Rng, at: number, enabled: boolean = CARNIVAL_ENABLED, alwaysOpen: boolean = CARNIVAL_ALWAYS_OPEN,
): ({ ok: true; state: GameState } & CarnivalDraw) | { ok: false; problem: 'off' | 'closed' | 'token' } {
  if (!enabled) return { ok: false, problem: 'off' };
  if (!isCarnivalOpen(at, enabled, alwaysOpen)) return { ok: false, problem: 'closed' };
  if (carnivalTokens(state) < 1) return { ok: false, problem: 'token' };
  const prize = rollCarnivalPrize(rng, enabled);
  if (!prize) return { ok: false, problem: 'off' };
  const materials: Partial<Record<MaterialId, number>> = { [CARNIVAL_TOKEN]: -1 };
  const change: Change = { reason: 'carnival', materials, note: `prize:${prize.kind}:${prize.id}` };
  if (prize.kind === 'gems') change.gems = prize.qty;
  else if (prize.kind === 'furniture') change.addFurniture = [prize.id];
  else if (prize.kind === 'clothing') change.addClothing = [prize.id];
  else materials[prize.id as MaterialId] = 1;
  const spare = prize.kind === 'clothing' && clothingCount(state.player, prize.id) > 0;
  const paid = applyChange(state, change, at);
  if (!paid) return { ok: false, problem: 'token' };
  return { ok: true, state: paid, prize, spare };
}

export interface CarnivalBoothView {
  id: string;
  game: CarnivalGameId;
  name: string;
  keeper: string;
  blurb: string;
  /** "Reach ... for a prize token." */
  winLine: string;
  /** False = still setting up. */
  open: boolean;
  /** Open, the fair is open and the bag holds a ticket. */
  canPlay: boolean;
}

export interface CarnivalView {
  /** The carnival flag of this page. False = there is no carnival at all (no exit, no tickets). */
  on: boolean;
  gate: CarnivalGateSign;
  tickets: number;
  tokens: number;
  ticketsPerGame: number;
  booths: CarnivalBoothView[];
  prizeBooth: { id: string; name: string; keeper: string; canDraw: boolean };
  /** The odds of one prize roll, shown before any token is spent. */
  odds: CarnivalOddsRow[];
}

/** Everything the grounds, the booth cards and the prize card show. Read only. */
export function carnivalView(state: GameState, at: number, tzOffsetMin: number, enabled: boolean = CARNIVAL_ENABLED, alwaysOpen: boolean = CARNIVAL_ALWAYS_OPEN): CarnivalView {
  const gate = carnivalGateSign(at, tzOffsetMin, enabled, alwaysOpen);
  const tickets = carnivalTickets(state);
  const tokens = carnivalTokens(state);
  return {
    on: enabled,
    gate,
    tickets,
    tokens,
    ticketsPerGame: CARNIVAL_TICKETS_PER_GAME,
    booths: CARNIVAL_BOOTHS.map((b) => ({
      id: b.id, game: b.game, name: b.name, keeper: b.keeper, blurb: b.blurb, winLine: carnivalWinLine(b.game), open: b.open,
      canPlay: enabled && gate.open && b.open && tickets >= CARNIVAL_TICKETS_PER_GAME,
    })),
    prizeBooth: { id: CARNIVAL.prizeBooth.id, name: CARNIVAL.prizeBooth.name, keeper: CARNIVAL.prizeBooth.keeper, canDraw: enabled && gate.open && tokens > 0 },
    odds: carnivalOdds(),
  };
}

/** The calm line for a refusal. No pressure words. */
export function carnivalProblemLine(p: CarnivalProblem | 'token'): string {
  switch (p) {
    case 'closed': return 'The carnival is closed for now.';
    case 'setting_up': return 'This booth is still setting up.';
    case 'ticket': return 'You have no carnival ticket. Quests give tickets.';
    case 'token': return 'You have no prize token. Win a round at a game booth.';
    case 'busy': return 'Finish the round you are playing first.';
    default: return 'Nothing happens here yet.';
  }
}
