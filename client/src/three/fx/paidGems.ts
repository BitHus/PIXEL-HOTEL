// MONEY PAID AT ONCE (the boss, a chest: the rule already put it in the bag): it still lands as MONEY gems (fx/gems3d.ts), lies a moment and
// hops to you. Draw only. Never the item 'gem': that is the rough jewel.
import { DROP_POP_MS, gemStacks, scatterArc } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import type { GemSpot } from './gems3d.ts';

/** How long paid gems lie before they hop to you (s): the arc and the landing bounce are seen. */
export const PAID_GEM_LIE_S = 0.8;

export function paidGems() {
  const lying: { id: string; value: number; x: number; z: number; from: number | null }[] = [];
  let serial = 0;
  return {
    add(x: number, z: number, qty: number): void {
      const pieces = gemStacks(qty);
      pieces.forEach((p, i) => {
        const o = pieces.length > 1 ? scatterArc(++serial, i, pieces.length) : (serial++, { vx: 0, vy: 0 });
        const k = DROP_POP_MS / 1000 / U;
        lying.push({ id: `paid${serial}`, value: p.value, x: x + o.vx * k, z: z + o.vy * k, from: null });
      });
    },
    /** Puts the gems that lie there now in `out`; one left out flies to the player (GemField). `startAt` = when the blow lets them go. */
    spots(t: number, out: GemSpot[], startAt: (x: number, z: number) => number): void {
      for (let i = lying.length - 1; i >= 0; i--) {
        const g = lying[i]!;
        g.from ??= Math.max(t, startAt(g.x, g.z));
        if (t >= g.from + PAID_GEM_LIE_S) lying.splice(i, 1);
        else if (t >= g.from) out.push({ id: g.id, value: g.value, x: g.x, z: g.z });
      }
    },
    clear(): void {
      lying.length = 0;
    },
  };
}
