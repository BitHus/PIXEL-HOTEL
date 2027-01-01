// 3D: what a game Guest looks like right now (pure): walking a path, sitting at its seat spot, or standing (bar guests, waiting).
// The GameAPI sends the guest list with each one's path; the 3D view animates the path itself (like the 2D GuestViews).
import { canTreat, type TavernView, isDrinkId, riddleOpen, type Guest, type MaterialId, type Point } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';

export { YAW };

/** The same action for a guest's body and its mouse hint. */
export function guestAction(view: Pick<TavernView, 'guests' | 'tray'>, guest: Guest, fromDisc = false): 'serve' | 'guess' | 'treat' | null {
  if (fromDisc && !wantedItem(guest)) return null;
  if (canTreat(view, guest.id)) return 'treat';
  if (guest.phase !== 'order' || !guest.order) return null;
  return riddleOpen(guest.order) ? 'guess' : 'serve';
}

export type GuestPose =
  | { kind: 'walk'; path: Point[] }
  | { kind: 'sit'; at: Point; yaw: number }
  | { kind: 'stand'; at: Point; yaw: number };

export function guestPose(g: Guest): GuestPose {
  if (g.path.length > 0) return { kind: 'walk', path: g.path.map((p) => ({ ...p })) };
  const at = { x: g.x, y: g.y };
  return g.seated ? { kind: 'sit', at, yaw: YAW[g.facing] } : { kind: 'stand', at, yaw: YAW[g.facing] };
}

/** What the guest has in front of them (served and eating or drinking), or null. */
export function servedItem(g: Guest): MaterialId | null {
  return (g.phase === 'eat' || g.phase === 'bar_drink') && g.order ? g.order.item : null;
}

/** What the guest wants (an open order), or null. */
export function wantedItem(g: Guest): MaterialId | null {
  // 2.13: an unguessed riddle hides the wish (riddle3d.ts floats a '?' instead).
  return g.phase === 'order' && g.order && !riddleOpen(g.order) ? g.order.item : null;
}

/** How high each seat's top is in the 3D models (world units); other seats use the avatar's default. throneSeat.test.ts measures every seat on its model. */
const SEAT_HEIGHT: Readonly<Record<string, number>> = {
  chair: 0.52, bar_stool: 0.68, hearth_stool: 0.52, plank_stool: 0.48, waiting_bench: 0.52, bench: 0.46, plank_bench: 0.46, trestle_bench: 0.46,
  blanket_chest: 0.62, minecart_bench: 0.69, market_barrel_seat: 0.69, heartwood_throne: 0.72, bone_throne: 0.64, grand_jelly_throne: 0.6,
  parlour_stool: 0.68, parlour_chair: 0.54, parlour_bench: 0.5, parlour_settle: 0.54, parlour_high_seat: 0.72,
};
export function seatHeight(typeId: string | undefined): number | undefined {
  return typeId ? SEAT_HEIGHT[typeId] : undefined;
}

/** The guest's face: unhappy when they had to call out or disliked the price, happy only when something pleased them.
 * 28 Dec (old tavern): eating and drinking is a calm face, not an evening-long smile. */
export function moodOf(g: Guest): 'neutral' | 'happy' | 'sad' {
  if (g.phase === 'eat' || g.phase === 'bar_drink') return 'neutral';
  if (g.warned || g.reaction === 'frown' || g.reaction === 'shrug') return 'sad';
  return g.reaction ? 'happy' : 'neutral';
}

/** What a served guest does with their order: drink or eat; null otherwise. */
export function gestureOf(g: Guest): 'drink' | 'eat' | null {
  const item = servedItem(g);
  if (!item) return null;
  return isDrinkId(item) ? 'drink' : 'eat';
}
