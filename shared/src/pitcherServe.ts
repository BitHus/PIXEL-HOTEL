// D22 THE PITCHER, the delivery (pitcher.ts has the pour). Pure: rng and time passed in.
//
// One carry to the table serves every member of the group who still waits for the pitcher's drink: each gets ONE of its mugs through the
// normal deliverOrder (same price, same pour tip, same renown, xp and Book count per mug; the whole round toast comes by itself because all
// are served on one trip). Other mugs on the tray are untouched; a pitcher mug nobody is left to take stays on the tray (still tagged).

import type { GameState } from './gameState.ts';
import { deliverOrder } from './guests.ts';
import { pitcherFor } from './pitcher.ts';
import type { MaterialId, Rng } from './types.ts';

export type Delivery = NonNullable<ReturnType<typeof deliverOrder>>;

/**
 * Serves the pitcher of `guestId`'s group: `guestId` first, then the rest of the group in guest order. Null when no pitcher on the tray
 * serves that guest. `served` = every delivery made (at least one); the state is the one after the last.
 */
export function deliverPitcher(state: GameState, rng: Rng, guestId: number, at = 0): { state: GameState; item: MaterialId; served: Delivery[] } | null {
  const groupId = pitcherFor(state.tavern, guestId);
  if (groupId === null) return null;
  const item = state.tavern.guests.find((g) => g.id === guestId)!.order!.item;
  const ids = [guestId, ...state.tavern.guests.filter((g) => g.id !== guestId && g.groupId === groupId && g.kind2 !== 'bar').map((g) => g.id)];
  const isOurs = (m: { item: MaterialId; pitcher?: number }): boolean => m.pitcher === groupId && m.item === item;
  const others = state.tavern.tray.filter((m) => !isOurs(m));
  const jug = state.tavern.tray.filter(isOurs);
  let s = state;
  const served: Delivery[] = [];
  for (const id of ids) {
    if (jug.length === 0) break;
    const g = s.tavern.guests.find((x) => x.id === id);
    if (!g || g.phase !== 'order' || g.order?.item !== item) continue;
    // Only this pitcher's mug is in reach for this hand-over: the other mugs on the tray are never taken by it.
    const d = deliverOrder({ ...s, tavern: { ...s.tavern, tray: [jug[0]!] } }, rng, id, at);
    if (!d) continue;
    jug.shift();
    served.push(d);
    s = d.state;
  }
  if (served.length === 0) return null;
  return { state: { ...s, tavern: { ...s.tavern, tray: [...others, ...jug] } }, item, served };
}
