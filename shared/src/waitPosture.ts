// D6 / A15 (owner 14 Dec): you read from a waiting guest's posture how long they still wait, no clock needed: calm first, then the
// fingers drum on the table, from the warn mark on they look up and wave. Built on tray.ts guestPatience (the same numbers as the
// order mark and the 'order_wait' call). Look only: nothing here changes a guest. Pure.

import { WAIT_CALM_FRAC } from './config.ts';
import type { Guest } from './tavern.ts';
import { guestPatience } from './tray.ts';

export type WaitPosture = 'calm' | 'fidget' | 'call';

/** How a guest waits for the order right now; null = not waiting for an order (walking in, eating, leaving...). */
export function waitPosture(g: Pick<Guest, 'phase' | 'order' | 'patienceMs' | 'kind2'>): WaitPosture | null {
  if (g.phase !== 'order' || !g.order) return null;
  const p = guestPatience(g);
  if (p.warn) return 'call';
  return p.frac > WAIT_CALM_FRAC ? 'calm' : 'fidget';
}
