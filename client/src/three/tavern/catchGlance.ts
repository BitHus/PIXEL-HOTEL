import { footprintRect, getFurnitureType, isShowcaseFilled, segmentTouchesRect, type FurnitureItem, type Point } from '@pixel-hotel/shared';

/** Pick the nearest mounted record in front or just to one side. Low tables don't hide the wall. */
export function catchInSight(from: Point, yaw: number, items: readonly FurnitureItem[], visible: (uid: number) => boolean): FurnitureItem | null {
  let best: FurnitureItem | null = null;
  let range = 128;
  for (const plaque of items) {
    if (plaque.typeId !== 'best_catch_plaque' || !isShowcaseFilled(plaque) || !visible(plaque.uid)) continue;
    const dx = plaque.x - from.x, dy = plaque.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 18 || distance > range || dx * Math.sin(yaw) + dy * Math.cos(yaw) < -0.15 * distance) continue;
    if (items.some(i => {
      if (i === plaque) return false;
      const type = getFurnitureType(i.typeId);
      return type.blocks && !type.sittable && (type.top?.h ?? type.height) >= 40 && segmentTouchesRect(from, plaque, footprintRect(i));
    })) continue;
    best = plaque;
    range = distance;
  }
  return best;
}

/** Relative to walking direction. The existing rig eases back to its normal pose. */
export function catchTurn(from: Point, yaw: number, target: Point): number {
  const d = Math.atan2(target.x - from.x, target.y - from.y) - yaw;
  return Math.max(-0.88, Math.min(0.88, Math.atan2(Math.sin(d), Math.cos(d))));
}
