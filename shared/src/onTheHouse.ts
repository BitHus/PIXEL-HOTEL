// 2.27 GX1 + G1 ON THE HOUSE (docs/RESEARCH-GAP-TR-CUBIC-HABBO.md G1; PROPOSAL numbers, owner may change). Pure, no time or rng.
//
// The player gives a SEATED guest who has no open order (not yet ordered, ate already, or has nothing to order) ONE mug or dish from the waiter's
// tray, free. It costs only the player's own mug (the item leaves the tray and is gone: no gems, no gold, no ledger entry pays anything out).
// The guest cheers and is happy (reaction big_smile). Each guest takes ONE treat. The tavern gets a small renown bonus (HOUSE_ROUND_RENOWN),
// capped at HOUSE_ROUND_NIGHT_CAP treats per NIGHT (tally on the running night, TavernNight.treats; outside a night a treat still cheers but gives
// no renown). A mug is worth far more than the 1 renown, and renown never pays money, so nothing loops (onTheHouse.test.ts).

import { HOUSE_ROUND_NIGHT_CAP, HOUSE_ROUND_RENOWN } from './config.ts';
import type { GameState } from './gameState.ts';
import { addRenown } from './renown.ts';
import type { Guest, TavernState } from './tavern.ts';
import { nightActive } from './tavernNight.ts';
import type { MaterialId } from './types.ts';

export type TreatRefusal = 'unknown_guest' | 'not_seated' | 'has_order' | 'already_treated' | 'empty_tray' | 'all_wanted';

const TREATABLE: ReadonlySet<Guest['phase']> = new Set(['settle', 'order', 'eat', 'no_menu']);

/** Why this guest cannot be treated now, or null when they can. A guest with an OPEN order is served normally (serveTap), never treated. */
export function treatRefusal(t: Pick<TavernState, 'guests' | 'tray'>, guestId: number): TreatRefusal | null {
  const g = t.guests.find((x) => x.id === guestId);
  if (!g) return 'unknown_guest';
  if (!g.seated || !TREATABLE.has(g.phase) || g.kind2 === 'bar') return 'not_seated';
  if (g.phase === 'order' && g.order !== null) return 'has_order';
  if (g.treated === true) return 'already_treated';
  if (t.tray.length === 0) return 'empty_tray';
  if (spareMugs(t) === 0) return 'all_wanted';
  return null;
}

/** True when a tap on this guest should give a treat (the 3D hook asks this before serveTap). */
export function canTreat(t: Pick<TavernState, 'guests' | 'tray'>, guestId: number): boolean {
  return treatRefusal(t, guestId) === null;
}

/** Treats given in the running night (0 outside a night). */
export function treatsThisNight(t: Pick<TavernState, 'night'>): number {
  return nightActive(t) ? (t.night!.treats ?? 0) : 0;
}

/** The places on the tray no open order needs: of each kind, what is left after one for every guest who asked for it. */
function spareSlots(t: Pick<TavernState, 'guests' | 'tray'>): number[] {
  const wanted = new Map<MaterialId, number>();
  for (const g of t.guests) if (g.phase === 'order' && g.order) wanted.set(g.order.item, (wanted.get(g.order.item) ?? 0) + 1);
  return t.tray.flatMap((m, i) => {
    const need = wanted.get(m.item) ?? 0;
    if (need > 0) wanted.set(m.item, need - 1);
    return need > 0 ? [] : [i];
  });
}

export interface TreatResult {
  state: GameState;
  /** The mug given away. */
  item: MaterialId;
  /** Renown the treat added (0 when the night's cap was reached or no night runs). */
  renown: number;
}

/** Gives one mug from the tray to the guest. Never touches gems, gold or the ledger. */
export function giveOnTheHouse(state: GameState, guestId: number): TreatResult | { refused: TreatRefusal } {
  const t = state.tavern;
  const why = treatRefusal(t, guestId);
  if (why) return { refused: why };
  const i = spareSlots(t)[0]!;
  const item = t.tray[i]!.item;
  let next: TavernState = {
    ...t,
    tray: t.tray.filter((_, k) => k !== i),
    guests: t.guests.map((g) => (g.id === guestId ? { ...g, treated: true, reaction: 'big_smile' as const } : g)),
  };
  let renown = 0;
  if (nightActive(next) && (next.night!.treats ?? 0) < HOUSE_ROUND_NIGHT_CAP) {
    next = addRenown(next, HOUSE_ROUND_RENOWN);
    next = { ...next, night: { ...next.night!, treats: (next.night!.treats ?? 0) + 1 } };
    renown = HOUSE_ROUND_RENOWN;
  }
  return { state: { ...state, tavern: next }, item, renown };
}

/** For tray hints: the tray holds something no open order needs, so a treat costs nobody a serve. */
export function spareMugs(t: Pick<TavernState, 'guests' | 'tray'>): number {
  return spareSlots(t).length;
}
