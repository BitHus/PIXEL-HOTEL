// TESTER 20 DEC B (live dd55a8de, HIGH): seeds in hand NEXT to a ripe crop (not straight in front): the guide said harvest, the Action
// button said Plant and planted again beside it. A ripe crop right beside the player (one cell around the feet, one step up or down)
// is the Action's target with seeds in hand too: the button reads Punch and harvests. Pure: plants + feet + clock in.
import { isRipe, parseRealmKey, type Plant, type RealmCell } from '@pixel-hotel/shared';

/** The host cell of the nearest ripe plant within one cell of the feet (horizontal, same level +-1), or null. */
export function ripeBeside(plants: Readonly<Record<string, Plant>>, feet: RealmCell, now: number): RealmCell | null {
  let best: RealmCell | null = null;
  let bestD = Infinity;
  for (const [k, p] of Object.entries(plants)) {
    if (!isRipe(p, now)) continue;
    const c = parseRealmKey(k);
    if (!c) continue;
    // the host block sits one below the plant: the plant stands at host.y + 1, beside the feet means host.y + 1 within feet.y +- 1
    if (Math.abs(c.x - feet.x) > 1 || Math.abs(c.z - feet.z) > 1 || Math.abs(c.y + 1 - feet.y) > 1) continue;
    const d = Math.abs(c.x - feet.x) + Math.abs(c.z - feet.z) + Math.abs(c.y + 1 - feet.y) * 0.5;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}
