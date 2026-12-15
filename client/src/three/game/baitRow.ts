// BAIT TRAY (owner 4 Dec: "a random slideshow with no bait and roast turnip"): the pure rules of the tackle tray (baitRowTray3d.ts).
// It shows ONLY while you stand by fishable water with no line out, on the lakeside or in the realm while the realm is on screen
// (panels, the crypt and the mine hide it in CSS). Numbers only, no DOM.
import type { Point } from '@pixel-hotel/shared';

/** How far from the avatar (world px, the lakeside) water counts as "by the water". */
export const BAIT_NEAR_PX = 112;
/** Arriving at the lake already puts water within reach: the tray waits until you walked this far (world px) or cast. */
export const BAIT_STIR_PX = 24;
/** Has the avatar left the spot it arrived on? */
export function leftArrival(from: Point, now: Point): boolean {
  return Math.hypot(now.x - from.x, now.y - from.y) > BAIT_STIR_PX;
}
/** How often the tray re-checks "by the water" (ms). */
export const BAIT_CHECK_MS = 250;
/** The gap between the tray and the top of the hotbar (incl. its pull-up handle), CSS px. */
export const BAIT_TRAY_GAP = 30;

export interface BaitTrayState {
  /** On the lakeside room, or the realm is running and on screen. */
  place: boolean;
  /** The avatar stands within reach of fishable water. */
  nearWater: boolean;
  /** A line is out or on its way (the fish bar has the screen). */
  lineOut: boolean;
  /** T15B-7 (tester 15 Dec B): the avatar runs the park's parkour course (nothing to fish there; the chip sat next to Jump). */
  parkour?: boolean;
}

/** The tray is shown only by the water, between casts, never on the parkour course. */
export function baitTrayShown(s: BaitTrayState): boolean {
  return s.place && s.nearWater && !s.lineOut && s.parkour !== true;
}

/** Lakeside: is there water within `r` world px of `p` (a ring of samples at r/2 and r, plus the spot itself)? */
export function waterNear(p: Point, isWater: (q: Point) => boolean, r = BAIT_NEAR_PX): boolean {
  if (isWater(p)) return true;
  for (const k of [0.5, 1])
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (isWater({ x: p.x + Math.cos(a) * r * k, y: p.y + Math.sin(a) * r * k })) return true;
    }
  return false;
}

/** The tray's CSS `bottom` (px): just above the hotbar top (or a safe fallback when no hotbar is measured). */
export function baitTrayBottom(viewH: number, hotbarTop: number | null): number {
  const top = hotbarTop !== null && hotbarTop > 0 && hotbarTop <= viewH ? hotbarTop : viewH - 96;
  return Math.round(viewH - top + BAIT_TRAY_GAP);
}
