// THE GUIDE LANE (owner bug 2 Dec): the CSS value --ft-bottom on #ui = where panels, the chat drawer and toasts may start under
// the guide card (guideCard3d.ts). It must always come from the card's box AFTER the card is drawn in its new state.
// Pure: the caller passes the measured box.

/** Gap under the card. */
export const GUIDE_LANE_GAP = 6;

/** The --ft-bottom value for a card that shows (its layout top and height, CSS px) or not ('0px'). */
export function guideLaneBottom(visible: boolean, top: number, height: number): string {
  if (!visible || height <= 0) return '0px';
  return `${Math.round(top + height + GUIDE_LANE_GAP)}px`;
}
