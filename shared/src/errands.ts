// GP3-13 ERRAND BOX (docs/RESEARCH-GAMEPLAY-3DEC.md; solo helping). A townsfolk near the square gate asks for 1-2 plain items from the bag.
// Handing them over gives a thank-you note, a small decor gift ONCE and a regular-lite (a regulars-shaped local from errands.json) who
// comes into the tavern from the next UTC day on. NO gems or gold: no faucet. Pure: time is passed in, no rng (the day picks the asker).
// State lives in Player.seen under 'errand:<id>' (count 1 = done, firstSeenAt = the hand-in time): no SAVE bump.
// TK2 (ROADMAP NEXT 10): 20 askers; an errand with `needs` (a staged place) is only offered once staged discovery opened that place, so a
// save is only asked for things it can really get now (errands.json sources, tested). Reward size per errand unchanged.

import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import data from '../data/errands.json';
import { carnivalTicketsForErrand } from './carnival.ts';
import { CARNIVAL_ENABLED, ERRAND_TICKET_HANDINS_MAX } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType } from './materials.ts';
import type { Regular } from './regulars.ts';
import { addSeen } from './seen.ts';
import { STAGE_IDS, type StageId } from './staging.ts';
import type { MaterialId, SeenMap } from './types.ts';

export interface Errand {
  id: string;
  name: string;
  role: string;
  /** TK2: the staged place whose things are asked (absent = things a new save can get). Offered only while that place is open. */
  needs?: StageId;
  /** What they ask for (plain bag materials). */
  ask: Partial<Record<MaterialId, number>>;
  askLine: string;
  thanks: string;
  /** The small decor gift (furniture id), given once. */
  gift: string;
  /** The regular-lite who comes to the tavern the day after. */
  regular: Regular;
}

export const ERRANDS: readonly Errand[] = (data as unknown as { errands: Errand[] }).errands;
/** TK2: what each place can give (errands.json sources; 'start' = a new save: start bag, seed stall, barrel, stove). */
export const ERRAND_SOURCES: Readonly<Record<string, readonly string[]>> = (data as unknown as { sources: Record<string, string[]> }).sources;

const DAY_MS = 86_400_000;
const dayOf = (at: number): number => Math.floor(at / DAY_MS);

export function errandKey(id: string): string {
  return `errand:${id}`;
}

export function errandDone(seen: SeenMap, id: string): boolean {
  return (seen[errandKey(id)]?.count ?? 0) > 0;
}

/** TK2: may this errand be asked of a save with these open places? */
export function errandAskable(e: Errand, open: readonly StageId[]): boolean {
  return e.needs === undefined || open.includes(e.needs);
}

/** Today's asker: the rotation starts at the day index and skips errands already done or whose place is not open yet (`open` = the
 * staged places open, staging.ts unlocked; default all) or who asks for something `who` cannot make; null when none is left. */
export function errandOffer(seen: SeenMap, at: number, open: readonly StageId[] = STAGE_IDS, who?: RecipeKnower): Errand | null {
  const n = ERRANDS.length;
  const start = ((dayOf(at) % n) + n) % n;
  for (let i = 0; i < n; i++) {
    const e = ERRANDS[(start + i) % n]!;
    if (!errandDone(seen, e.id) && errandAskable(e, open) && Object.keys(e.ask).every((id) => knowsRecipe(who, id))) return e;
  }
  return null;
}

/** True when the bag holds everything asked. */
export function errandCanHandIn(state: GameState, e: Errand): boolean {
  return Object.entries(e.ask).every(([id, n]) => (state.player.materials[id as MaterialId] ?? 0) >= (n ?? 0));
}

export interface ErrandResult {
  state: GameState;
  thanks: string;
  gift: string;
  /** L14b: carnival tickets added with the gift (0 while the carnival is off). */
  tickets: number;
}

/** Hands the items over (ledger 'renown', note 'errand'), once per errand. Null when already done or the bag is short.
 * L14b: with the carnival on (`carnival`), the SAME ledger entry also adds the errand's carnival tickets (a bag item; 0 while off). An
 * errand is done once per save, and only the first ERRAND_TICKET_HANDINS_MAX hand-ins add tickets (TK2), so that times the number, ever. */
export function handInErrand(state: GameState, id: string, at: number, carnival: boolean = CARNIVAL_ENABLED): ErrandResult | null {
  const e = ERRANDS.find((x) => x.id === id);
  if (!e || errandDone(state.player.seen, id) || !errandCanHandIn(state, e)) return null;
  const take: Partial<Record<MaterialId, number>> = {};
  for (const [m, n] of Object.entries(e.ask)) take[m as MaterialId] = -(n ?? 0);
  // TK2: only the first ERRAND_TICKET_HANDINS_MAX errands of a save add tickets (the supply stays what it was with three errands).
  const doneBefore = ERRANDS.filter((x) => errandDone(state.player.seen, x.id)).length;
  const tickets = doneBefore < ERRAND_TICKET_HANDINS_MAX ? carnivalTicketsForErrand(carnival) : 0;
  if (tickets > 0) take['carnival_ticket' as MaterialId] = (take['carnival_ticket' as MaterialId] ?? 0) + tickets;
  const paid = applyChange(state, { reason: 'renown', materials: take, addFurniture: [e.gift], note: `errand: ${e.name}` }, at);
  if (!paid) return null;
  const seen = addSeen(paid.player.seen, errandKey(id), 1, at);
  return { state: { ...paid, player: { ...paid.player, seen } }, thanks: e.thanks, gift: e.gift, tickets };
}

/** The regular-lites who may come in now: errands done on an EARLIER UTC day than `at`. Fed to pickRegular as extra locals. */
export function errandRegulars(seen: SeenMap, at: number): Regular[] {
  return ERRANDS.filter((e) => {
    const s = seen[errandKey(e.id)];
    return !!s && s.count > 0 && dayOf(at) > dayOf(s.firstSeenAt);
  }).map((e) => e.regular);
}

/** What the square's errand panel shows: today's asker, the items with how many the bag holds, and whether Hand in works. */
export interface ErrandView {
  id: string;
  name: string;
  role: string;
  askLine: string;
  ask: { id: string; name: string; qty: number; have: number }[];
  giftName: string;
  canHandIn: boolean;
}

export function errandView(state: GameState, at: number, open: readonly StageId[] = STAGE_IDS): ErrandView | null {
  const e = errandOffer(state.player.seen, at, open, state.player);
  if (!e) return null;
  return {
    id: e.id,
    name: e.name,
    role: e.role,
    askLine: e.askLine,
    ask: Object.entries(e.ask).map(([id, n]) => ({
      id,
      name: getMaterialType(id as MaterialId).name,
      qty: n ?? 0,
      have: state.player.materials[id as MaterialId] ?? 0,
    })),
    giftName: getFurnitureType(e.gift).name,
    canHandIn: errandCanHandIn(state, e),
  };
}
