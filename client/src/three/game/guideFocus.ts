// TUTORIAL 10 DEC (owner: "make the tutorial better, smoother, nicer"; cold reader at 412x915 and 360x780). Pure: ONE clear next
// action at a time in the first minutes of the 3D guide.
// - SERVE FIRST: after the first serve, new guests order on glowing "tap here" cards while the guide pinned the barrel for "Brew ale":
//   two things to press. While a learning order card waits in the tavern, the card is the one pointed thing and the guide says so.
// - THE COOK STEP FOLLOWS THE DISH: the stove pin stayed after the dish was collected, though the next press is the serving hatch.
// - PANEL MARKS: inside the panel a step opens (barrel, stove, food stash, bar menu, bag) the control to press glows, not the panel.
// - CHEER: a finished step gets a short happy word on the guide pill before the next step slides in.
import type { GuideV2Target } from '@pixel-hotel/shared';

export const SERVE_FIRST_LINE = 'Serve your waiting guests first';
export const SERVE_FIRST_SHORT = 'Serve guests';
/** The decorate step with a wall piece already in the bag: the bag is taught here, once, in a natural moment (BAG 10 DEC tap rule). */
export const BAG_WALL_LINE = 'Open your bag, tap the piece, then Place';
export const BAG_WALL_SHORT = 'Open your bag';

/** The tavern steps after the first serve that wait while a learning order card asks to be served. */
const SERVE_FIRST_STEPS: readonly string[] = ['brew', 'cook', 'prices', 'decorate'];

/** True = the guide steps aside for the waiting order card (in the tavern, a later tavern step, a learning card waiting). */
export function serveFirstNow(stepId: string | null, inTavern: boolean, learnCardWaiting: boolean): boolean {
  return inTavern && learnCardWaiting && stepId !== null && SERVE_FIRST_STEPS.includes(stepId);
}

const HATCH: GuideV2Target = { kind: 'building', building: 'tavern', object: 'serving_hatch' };

/** The cook step marks the stove until a cooked dish is in the bag, then the serving hatch (where it goes out to guests). */
export function cookTarget(stepId: string | null, own: GuideV2Target | null, dishInBag: boolean): GuideV2Target | null {
  if (stepId !== 'cook' || own === null || !dishInBag) return own;
  return HATCH;
}

/**
 * The control to mark inside an open panel or the bag drawer, per step: the first selector that finds a visible element wins.
 * brew = the first Brew a player can press (root ale), cook = the first Cook, then the dish row in the food stash; prices = the bar
 * panel's Menu tab, then the first price +; decorate = the bag's Place button (the wall piece picked). `wallCell` = the bag cell of a
 * wall piece (progress3d knows its id).
 */
export function panelMarkSelectors(stepId: string | null, wallCell: string | null = null): readonly string[] {
  switch (stepId) {
    case 'brew':
      return ['.brewing-panel button.primary:not(:disabled)'];
    case 'cook':
      return ['.cooking-panel button.primary:not(:disabled)', '.stash-panel .stash-dish'];
    case 'prices':
      return ['.menu-panel.menu-tab-serve .tab-btn[aria-label="Menu"]', '.menu-panel:not(.menu-tab-serve) .menu-price .cook-step:last-child:not(:disabled)'];
    case 'decorate':
      return ['.inv3d .inv3d-acts .inv3d-act.primary:not(:disabled)', ...(wallCell ? [wallCell] : [])];
    default:
      return [];
  }
}

/** A few happy words for a finished step (picked by how many are done, so a row of steps does not repeat one word). */
const CHEERS: readonly string[] = ['Nice!', 'Well done!', 'Great!', 'Lovely!', 'Good work!'];
export function cheerWord(doneCount: number): string {
  return CHEERS[Math.max(0, doneCount) % CHEERS.length] ?? 'Nice!';
}
/** How long the cheer shows on the pill (ms): short and happy, never in the way of the next step. */
export const GUIDE_CHEER_MS = 1600;
