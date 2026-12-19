// RUG STACK 19 DEC (IDEAS E12, owner: nothing overlaps oddly): rugs may lie half over each other (furniture.ts canPlace), but two rugs
// drawn at the same floor height fight for the same pixels (z-fighting: they flicker as the camera turns). Pure, no three.js: each rug
// is lifted onto the highest rug it overlaps that was laid before it (lower uid = laid first), so the newest rug lies on top.
import { footprintRect, getFurnitureType, rectsOverlap, type FurnitureItem, type FurnitureLookup } from '@pixel-hotel/shared';

/** A flat floor piece that may lie over another one: every rug type (rug, shop_rug, rug_runner, patchwork_rug, ...). */
export const isRugType = (typeId: string): boolean => /(^|_)rug($|_)/.test(typeId);

/** Never lift a rug by more than this per rug under it (units), whatever a model reports: a rug is a thin cloth. */
export const RUG_THICK_MAX = 0.12;

/** A hair of air between a rug and the rug under it, so the two faces never share a depth. */
export const RUG_GAP = 0.003;

/**
 * The lift (units, y up) of every rug of the room that lies over an older rug: uid -> lift; rugs flat on the floor are left out.
 * `thick(typeId)` = how high that rug's model rises above its own base (units, capped by RUG_THICK_MAX).
 * Riders and wall pieces are not rugs here; items of other rooms are ignored.
 */
export function rugLifts(items: readonly FurnitureItem[], roomId: number, thick: (typeId: string) => number, types: FurnitureLookup = getFurnitureType): Map<number, number> {
  const rugs = items
    .filter((i) => i.roomId === roomId && i.onItemUid === null && isRugType(i.typeId) && !types(i.typeId).wall)
    .sort((a, b) => a.uid - b.uid)
    .map((i) => ({ uid: i.uid, rect: footprintRect(i, types(i.typeId)), top: 0, thick: Math.max(0, Math.min(RUG_THICK_MAX, thick(i.typeId))) }));
  const out = new Map<number, number>();
  for (let n = 0; n < rugs.length; n++) {
    const rug = rugs[n]!;
    let lift = 0;
    for (let m = 0; m < n; m++) {
      const under = rugs[m]!;
      if (rectsOverlap(rug.rect, under.rect)) lift = Math.max(lift, under.top + RUG_GAP);
    }
    rug.top = lift + rug.thick;
    if (lift > 0) out.set(rug.uid, lift);
  }
  return out;
}
