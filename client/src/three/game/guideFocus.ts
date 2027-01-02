// TUTORIAL 10 DEC (owner: "make the tutorial better, smoother, nicer"; cold reader at 412x915 and 360x780). Pure: ONE clear next
// action at a time in the first minutes of the 3D guide.
// - SERVE FIRST: after the first serve, new guests order on glowing "tap here" cards while the guide pinned the barrel for "Brew ale":
//   two things to press. While a learning order card waits in the tavern, the card is the one pointed thing and the guide says so.
// - THE COOK STEP FOLLOWS THE DISH: the stove pin stayed after the dish was collected, though the next press is the serving hatch.
// - PANEL MARKS: inside the panel a step opens (barrel, stove, food stash, bar menu, bag) the control to press glows, not the panel.
// - CHEER: a finished step gets a short happy word on the guide pill before the next step slides in.
import { recipeViewer } from '../../api/recipeViewer.ts';
import { GUIDE_END_GIVE_UP_MS, GUIDE_END_TRYNEXT_MS, innDoorSpots, type Room, canCookWith, FOOD_TYPES, guideV2CanDoNow, slotShadowed, type GuideV2State, type GuideV2Target, type MaterialId, type StashSlot, knowsRecipe } from '@pixel-hotel/shared';

/** FIRST MINUTES 20 DEC: every guide line is a short full sentence: what to do and with which control (the pill shows it too). */
export const SERVE_FIRST_LINE = 'Press and hold the order card to pour';

export function orderPrompt(drink: boolean, state: string | undefined, autoCarry: boolean) {
  if (state === 'guess') return { line: 'Tap the card to guess the order', hint: 'Pick what you think the guest wants.' };
  if (state === 'refill') return { line: 'Tap the card to refill the tap', hint: 'Choose the drink in your bag to refill.' };
  if (state === 'ready') return { line: 'Tap the glowing order card to serve', hint: 'The order is on your tray. Tap its card to deliver it.' };
  if (!drink) return state === 'waiting'
    ? { line: 'Tap the order card to serve food', hint: 'One tap picks up the dish and serves it.' }
    : { line: 'Wait for the dish to arrive', hint: 'You are fetching the dish.' };
  return {
    line: SERVE_FIRST_LINE,
    hint: autoCarry ? 'Hold to pour. One-tap carry delivers the mug if no other pour is queued.'
      : 'Hold to pour. Tap the card when the mug is ready.',
  };
}

export const BACK_TO_TAVERN_HINT = 'Tap Worlds and pick Your tavern, or walk back the way you came.';
export const UPSTAIRS_HINT = 'Walk to the stairs you came down: they lead up to your tavern.';
/** The decorate step with a wall piece already in the bag: the bag is taught here, once, in a natural moment (BAG 10 DEC tap rule). */
export const BAG_WALL_LINE = 'Open your bag, tap the piece, then Place';

/** The tavern steps after the first serve that wait while a learning order card asks to be served. */
const SERVE_FIRST_STEPS: readonly string[] = ['brew', 'collect_brew', 'load_tap', 'cook', 'decorate']; // owner 13 Dec: no price step (no price setting at all)

/** True = the guide steps aside for the waiting order card (in the tavern, a later tavern step, a learning card waiting). */
export function serveFirstNow(stepId: string | null, inTavern: boolean, learnCardWaiting: boolean): boolean {
  return inTavern && learnCardWaiting && stepId !== null && SERVE_FIRST_STEPS.includes(stepId);
}

/**
 * FIRST HOUR 18 DEC (tester: three guests left while the guide sent the player out to the land): the steps that send you OUT of the
 * tavern wait while a guest's drink can be served right now (its drink is on a tap). Guest rules and numbers are untouched: only the
 * guide's line changes ("Serve your waiting guests first"), and a drink nobody can pour (empty tap) never holds the guide.
 */
export const SERVE_BEFORE_LEAVING_STEPS: readonly string[] = ['land_walk', 'plant_turnip', 'punch', 'harvest_land', 'square'];

/** A seated guest waits for a drink that is on a tap with mugs (pure: the tavern view's guests and taps). */
export function servableDrinkWaiting(
  guests: readonly { phase: string; order: { item: string } | null }[],
  taps: readonly { drink: string; mugs: number }[],
): boolean {
  return guests.some((g) => g.phase === 'order' && g.order !== null && taps.some((t) => t.mugs > 0 && t.drink === g.order?.item));
}

/**
 * 18E-3 (tester 18 Dec E: "Serve guests" over two 'Root ale' cards while the tap was dry, the pour hold then did nothing): a seated guest
 * waits for something the player can hand over NOW: a drink on a tap with mugs, or a dish with plates in the serving hatch. SERVE FIRST
 * only takes over the guide card for such an order (or a mug already on the tray); an order nobody can serve leaves the step on the card.
 */
export function servableOrderWaiting(
  guests: readonly { phase: string; order: { item: string } | null }[],
  taps: readonly { drink: string; mugs: number }[],
  stash: readonly { dish: string; plates: number }[],
): boolean {
  return servableDrinkWaiting(guests, taps) || guests.some((g) => g.phase === 'order' && g.order !== null && stash.some((s) => s.plates > 0 && s.dish === g.order?.item));
}

/** True = a step that leads out of the tavern steps aside: in the tavern while a servable drink order waits. */
export function serveBeforeLeaving(stepId: string | null, inTavern: boolean, servable: boolean): boolean {
  return inTavern && servable && stepId !== null && SERVE_BEFORE_LEAVING_STEPS.includes(stepId);
}

/**
 * DRY TAPS (SPEELTEST 25 DEC: seven ales in the bag, both taps empty, the guide sent the player to the garden and no guest came any more):
 * in the tavern the ale goes to the tap first. The mugs in the bag lead to the tap, else a finished brew to its barrel; null = the path
 * order goes on. `lesson` = loading a tap is the open lesson and there is room for the mugs in the bag. `busy` = something else is in the hands (a dish on its way, a piece being placed, a batch on the fire).
 */
export function restockStep(o: { inTavern: boolean; brewed: boolean; taps: readonly { mugs: number }[] | null; drinkInBag: boolean; brewReady: boolean; busy: boolean; lesson?: boolean }): 'load_tap' | 'collect_brew' | null {
  if (!o.inTavern || !o.brewed || o.busy || o.taps === null) return null;
  // 27 DEC (play test: 'Walk through the garden door' over 'Carry to tap'): the first ale you took from the barrel goes to the tap at once.
  if (o.lesson) return 'load_tap';
  if (o.taps.some((t) => t.mugs > 0)) return null;
  return o.drinkInBag ? 'load_tap' : o.brewReady ? 'collect_brew' : null;
}

/** A tavern step while you stand in another room of the house (your own room, the hotel): there is no hearth, tap or stove here. */
export const BACK_TO_TAVERN_LINE = 'Go back to your tavern';

/**
 * ONE VOICE (23 Dec, comparison with other games: the frog said 'stretch your legs' over 'Wants Root ale: tap here'): in the tavern a big
 * learning card that can be served now (or a mug in hand) is the only one that gives an order: the guide card is just the frog's face,
 * no other thing is marked and no new talk starts. `busy` = a panel, a piece being placed or a dish on its way: that goes first.
 */
export function orderLeads(o: { inTavern: boolean; learnCard: boolean; servable: boolean; inHand: boolean; busy: boolean }): boolean {
  return o.inTavern && o.learnCard && (o.servable || o.inHand) && !o.busy;
}

/** CALM UI 17 Dec (tester 17: the pill flipped "Serve guests" / "Tap the stove" as order cards changed state): serve-first holds this long. */
export const SERVE_FIRST_HOLD_MS = 2500;
/** Serve-first stays on for SERVE_FIRST_HOLD_MS after the last waiting card, while its other conditions (`base`) still hold. */
export function serveFirstHeld(base: boolean, cardWaiting: boolean, now: number, lastAt: number): { on: boolean; lastAt: number } {
  if (!base) return { on: false, lastAt: -Infinity };
  if (cardWaiting) return { on: true, lastAt: now };
  return { on: now - lastAt < SERVE_FIRST_HOLD_MS, lastAt };
}

/** When the next task needs a station (or the garden door) upstairs, point at the actual cellar exit. */
export function cellarReturn(room: Room, step: string | undefined) {
  if (room.kind !== 'cellar' || !step || !['pour', 'load_tap', 'brew', 'collect_brew', 'cook', 'land_walk', 'plant_turnip', 'punch', 'harvest_land'].includes(step)) return null;
  const exit = innDoorSpots(room).find(d => d.id === 'cellar_to_tavern');
  return exit ? { kind: 'world' as const, x: exit.col + exit.w / 2, y: 0, z: exit.row + 0.5, box: false, uid: undefined } : null;
}

const HATCH: GuideV2Target = { kind: 'building', building: 'tavern', object: 'serving_hatch' };

/** The hatch can save before its confirmation reaches the guide. On replay, let the player restock it themselves. */
export function recoverCookStep(guide: GuideV2State, stash: readonly StashSlot[]): boolean {
  return !guide.paid?.includes('cook') && stash.some(s => s.plates > 0) && guideV2CanDoNow(guide, 'cook');
}

/** The cook step marks the stove until a cooked dish is in the bag, then the serving hatch (where it goes out to guests). */
export function cookTarget(stepId: string | null, own: GuideV2Target | null, dishInBag: boolean): GuideV2Target | null {
  if (stepId !== 'cook' || own === null || !dishInBag) return own;
  return HATCH;
}

/**
 * OW-2 (owner 10 Dec: "stuck at cook turnip, nothing explains the next step"): the cook step is FOUR presses apart in time (Cook at the
 * stove, wait, take the dish from the stove, stock it in the serving hatch) but the card said "Cook a dish" through all of them. The phase
 * comes from state only (the stove batches, the bag, the clock), so it is right again after closing a panel midway or a reload.
 * stock = a cooked dish waits in the bag; ready = a batch is done on the stove; cooking = a batch is on the fire; start = nothing yet.
 */
export type CookPhase = 'start' | 'cooking' | 'ready' | 'stock';

/** Seeds stay in the bag until chosen. Only a selected seed with the drawer
 * closed is ready to plant. Never put it in a slot on the player's behalf. */
export function turnipPrompt(bag: { count: number; held: boolean; open: boolean }, slotVisible: boolean, filtered: boolean) {
  if (bag.count < 1) return { aim: 'none', line: 'Buy turnip seeds: Seed Barrow, green sign' } as const;
  if (bag.held) return bag.open ? { aim: 'bag', line: 'Tap the bag button to close your bag' } as const : null;
  if (bag.open && filtered) return { aim: 'search', line: 'Clear the search to see turnip seeds' } as const;
  if (bag.open) return { aim: 'cell', line: 'Tap the turnip seeds in your bag' } as const;
  if (slotVisible) return { aim: 'slot', line: 'Tap the turnip seeds on your hotbar' } as const;
  return { aim: 'bag', line: 'Tap the bag button to find your seeds' } as const;
}

export type CookGarden = 'plant' | 'growing' | 'harvest' | null;

/** A brew can use up both starter turnips. Keep any other cookable recipe available. */
export function cookNeedsGarden(bag: Partial<Record<MaterialId, number>>): boolean {
  return !FOOD_TYPES.some(f => knowsRecipe(recipeViewer(), f.id) && !slotShadowed(f.id) && canCookWith(bag, f));
}

export function cookGardenAction(seeds: number, plants: readonly { seed: string; with?: string; readyAt: number }[], now: number): CookGarden {
  let action: CookGarden = seeds > 0 ? 'plant' : null;
  for (const p of plants) {
    if (p.seed !== 'turnip_seed' || p.with) continue;
    if (p.readyAt <= now) return 'harvest';
    action = 'growing';
  }
  return action;
}

export function cookGardenHint(phase: CookPhase | null, action: CookGarden, atDoor: boolean, onLand: boolean, clock: string | null = null) {
  if (phase !== 'start' || !action) return null;
  if (!onLand) return atDoor ? { line: 'Walk through the garden door for turnips' } : null;
  if (action === 'harvest') return { line: 'Press Harvest on your ripe turnip' };
  if (action === 'growing') return { line: clock ? cropGrowingLine(clock) : 'Wait for your turnips to grow' };
  return { line: 'Tap dirt or grass to plant turnip seeds' };
}

// FIRST HARVEST 23 DEC (blind playtest: 'Press Punch on a grown plant' over a seed sown a second ago; nothing said it was still growing).
export function gardenInstruction(step: string | undefined, empty: boolean): string | undefined {
  return step === 'harvest_land' && empty ? 'plant_turnip' : step;
}

export function inHomeGarden(inRealm: boolean, otherWorld: boolean): boolean {
  return inRealm && !otherWorld;
}

/** When the earliest crop is grown (the plants' own clock), or null without plants. */
export function cropReadyAt(plants: readonly { readyAt: number }[]): number | null {
  return plants.length ? Math.min(...plants.map((p) => p.readyAt)) : null;
}
/** 28 DEC: when the first turnip is grown: the cooking waits for that one, not for a potato that is ready sooner. */
export function turnipReadyAt(plants: readonly { seed: string; with?: string; readyAt: number }[]): number | null {
  return cropReadyAt(plants.filter((p) => p.seed === 'turnip_seed' && !p.with));
}
export function cropGrowingLine(clock: string): string {
  return `Your crop is still growing: ${clock}`;
}
/** The steps that wait for a growing crop and let another step lead meanwhile: the harvest, and the cooking when it needs that crop. */
export function gardenStepsAside(guide: GuideV2State, growing: boolean, cookNeedsCrop: boolean): string[] {
  const out: string[] = [];
  if (growing && guideV2CanDoNow(guide, 'harvest_land')) out.push('harvest_land');
  if (cookNeedsCrop && guideV2CanDoNow(guide, 'cook')) out.push('cook');
  return out;
}

// ONE STEP AT A TIME 23 DEC (blind playtest: stove, barrel, taps, serve, stove): a step the player is doing stays on the card until it is
// done; a brew that turns ready meanwhile only shows its own mark over the barrel.
/** The shown step is under way. Cooking counts from standing in the tavern, decorating from holding a piece; the closing trip never does. */
export function stepStarted(id: string, c: { inTavern: boolean; cookPhase: CookPhase; decorating: boolean }): boolean {
  if (id === 'cook') return c.inTavern || c.cookPhase !== 'start';
  if (id === 'decorate') return c.decorating;
  return id !== 'square';
}
/** The step the guide keeps from the last frame, or null (done, stepped aside or never started: the path order picks). */
export function keptStep(guide: GuideV2State, last: string | null, aside: readonly string[], started: boolean): string | null {
  return last !== null && started && !aside.includes(last) && guideV2CanDoNow(guide, last) ? last : null;
}
/** The step's goods are in the player's hands (a finished dish, mugs for the tap): one more tap, so serve-first waits for it. */
export function goodsInHand(stepId: string | null, phase: CookPhase | null): boolean {
  return stepId === 'load_tap' || (stepId === 'cook' && (phase === 'ready' || phase === 'stock'));
}

export function cookPhase(cooks: readonly { readonly readyAt: number }[], now: number, dishInBag: boolean): CookPhase {
  if (dishInBag) return 'stock';
  if (cooks.some((c) => c.readyAt <= now)) return 'ready';
  return cooks.length > 0 ? 'cooking' : 'start';
}
/** Collect keeps the stove open for optional repeats. Follow this dish instead.
 * The toast can precede the inventory poll or outlive the cook step. */
export function cookPress(phase: CookPhase | null, stoveOpen: boolean, carry: boolean, closeMarked = false) {
  if (!phase) return null;
  if (carry) return { line: 'Press the Carry button' };
  if (!stoveOpen) return null;
  if (phase === 'stock') return { line: 'Close the stove, then tap the food counter' };
  if (phase === 'ready' && closeMarked) return { line: 'Close this panel to find the ready stove' };
  if (phase === 'ready') return { line: 'Press Collect to take your dish' };
  return null;
}

/** The card (and pill) line per cook phase (at most 8 words); `cooking` counts down the first batch's seconds. */
export function cookLine(phase: CookPhase, cooks: readonly { readonly readyAt: number }[], now: number): { line: string } {
  switch (phase) {
    case 'start':
      return { line: 'Tap the stove, then press Cook' };
    case 'cooking': {
      const s = Math.max(1, Math.ceil((Math.min(...cooks.map((c) => c.readyAt)) - now) / 1000));
      return { line: `It cooks by itself: ready in ${s} s` };
    }
    case 'ready':
      return { line: 'Done! Tap the stove to take the dish' };
    case 'stock':
      return { line: 'Tap the food counter, then the dish' };
  }
}

/**
 * The control to mark inside an open panel or the bag drawer, per step: the first selector that finds a visible element wins.
 * brew = the first drink a player can brew (root ale), cook = the first Cook, then the dish row in the food stash; decorate = the bag's Place button (the wall piece picked). `wallCell` = the bag cell of a
 * wall piece (progress3d knows its id).
 */
export function panelMarkSelectors(stepId: string | null, wallCell: string | null = null, bagHasWallPiece = false, away = false, phase: CookPhase | null = 'start'): readonly string[] {
  switch (stepId) {
    case 'plant_turnip':
      return ['.inv3d .inv3d-grid [data-id="turnip_seed"]', '.hotbar-bag'];
    case 'square':
      // FIRST MINUTES 1 JAN: 'Buy potato seeds at the Seed Barrow' marked nothing on a shelf of six sacks (the caller stops once owned).
      return ['.stall-panel .stall-shelf [data-seed="potato_seed"]'];
    case 'brew':
      return ['.brew-row .br-item.can'];
    case 'collect_brew':
      return ['.brew-row .panel-close']; // the ready barrel itself is the mark: closing brings it back
    case 'load_tap':
      return ['.station-bag[data-station="taps"] .sb-item.fits'];
    case 'cook':
      if (phase === 'stock') return ['.station-bag[data-station="stash"] .sb-item.fits', '.cooking-panel .panel-close'];
      // The earliest ready batch may be on another stove. Closing restores its world marker.
      if (phase === 'ready') return ['.cooking-panel .collect-btn:not(:disabled)', '.cooking-panel .panel-close'];
      if (phase === 'start') return ['.cooking-panel button.primary:not(:disabled)'];
      return [];
    case 'decorate':
      // T13B-1: the ghost of the wall piece fits = the docked Place button glows.
      // T13B-4: inside the Catalog: Buy (a wall piece picked), else a wall piece card, else the On the wall tile, else Furniture.
      // T13C-2 (tester 13 Dec C): once a wall piece is in the bag (bought outside the tavern, or Cancel) the Catalog marks stop: the glow
      // on Buy asked for a second banner. Away from the tavern nothing glows (the piece cannot go up here; the card says go inside).
      if (bagHasWallPiece && away) return [];
      if (bagHasWallPiece) return ['.place-bar:not([hidden]) .ok:not(:disabled)', '.inv3d .inv3d-acts .inv3d-place:not(:disabled)', ...(wallCell ? [wallCell] : [])];
      return [
        '.place-bar:not([hidden]) .ok:not(:disabled)',
        '.inv3d .inv3d-acts .inv3d-place:not(:disabled)',
        ...(wallCell ? [wallCell] : []),
        // 25 DEC: a chair first (it seats one more guest, and it is the cheapest); the candle stand while a chair is out of reach.
        '.hub-card[data-id="chair"]:not(.poor)',
        '.hub-card[data-id="lamp"]:not(.poor)',
        '.hub-tile[aria-label^="First buys"]',
        '.hub-card[data-wall]:not(.poor):not(.owned)',
        '.hub-tile[aria-label^="On the wall"]',
        '.hub-tile[aria-label^="Furniture"]',
      ];
    default:
      return [];
  }
}

/**
 * FIRST MINUTES 20 DEC (tester clarity #1, #15; owner 20 Dec 'the screen is too busy'): the steps where the guide teaches a press with
 * the hands (walk, turn, serve, brew, plant, punch, harvest, load, cook, decorate). While one of them can be done here and now, chatter,
 * event pennants and 'chatter' toasts wait (#ui.g2-teach). Not while the step only waits (brewing, cooking, growing, the first guest on
 * the way) or needs a trip (the travel line leads): then the world may talk.
 */
export const HANDS_ON_STEPS: readonly string[] = ['walk', 'turn', 'light_hearth', 'pour', 'brew', 'plant_turnip', 'punch', 'harvest_land', 'collect_brew', 'load_tap', 'cook', 'decorate'];
export function guideTeaching(o: { on: boolean; stepId: string | null; canDoNow: boolean; waiting: boolean; travelling: boolean; serving: boolean }): boolean {
  if (!o.on) return false;
  if (o.serving) return true; // the order card is the lesson: serve first
  return o.stepId !== null && HANDS_ON_STEPS.includes(o.stepId) && o.canDoNow && !o.waiting && !o.travelling;
}

/**
 * FIRST HOUR 27 DEC: the guide's end, `ms` after its last step (the first look at the castle square): 'wait' = look around first, and as long as
 * the player walks or something is open; 'open' = Try next opens; 'toast' = it never got quiet, so a toast offers the panel instead.
 */
export function guideEndStep(ms: number, busy: boolean): 'wait' | 'open' | 'toast' {
  if (ms < GUIDE_END_TRYNEXT_MS) return 'wait';
  if (!busy) return 'open';
  return ms < GUIDE_END_GIVE_UP_MS ? 'wait' : 'toast';
}

/** A few dry innkeeper's words for a finished step (28 Dec: no classroom praise; audio/uiCues3d.ts STEP knows them) (picked by how many are done, so a row of steps does not repeat one word). */
const CHEERS: readonly string[] = ['That will do.', 'Sound work.', 'Neatly done.', 'That is settled.', 'Good work.'];
export function cheerWord(doneCount: number): string {
  return CHEERS[Math.max(0, doneCount) % CHEERS.length] ?? 'Good work.';
}
/** How long the cheer shows on the pill (ms): short and happy, never in the way of the next step. */
export const GUIDE_CHEER_MS = 1600;

/** The aside line in the step list (a barrel step while the ale still brews; shared guideBrewWait BREW_STILL_LINE has the same words). */
export const LIST_ASIDE_LINE = 'Your ale is still brewing';
/** The same for the steps that wait for a crop. */
const ASIDE_LINES: Readonly<Record<string, string>> = { harvest_land: 'Your crop is still growing', cook: 'Cook when your turnips are grown' };
export function asideLine(id: string): string {
  return ASIDE_LINES[id] ?? LIST_ASIDE_LINE;
}
/**
 * T13B-5 (tester 13 Dec B): one row of the open card's step list. The list said "Your ale is ready: tap the barrel ... ready" while the
 * card counted "Ale brewing: 5:50": a step that steps aside says it still brews and is 'later'; otherwise S-9 ('now' only on the card's
 * step, another doable step 'ready', the rest 'later').
 */
export function listRow(text: string, canDoNow: boolean, isCur: boolean, aside: boolean, waits: string = LIST_ASIDE_LINE): { text: string; status: 'now' | 'ready' | 'later' } {
  if (aside) return { text: waits, status: 'later' };
  return { text, status: isCur && canDoNow ? 'now' : canDoNow ? 'ready' : 'later' };
}

/** What can hide the guide card from the player (progress3d.ts reads the DOM, this decides). */
export interface GuideCover {
  panelOpen: boolean;
  menuOpen: boolean;
  /** The card has a layout box (false = display none). */
  cardShown: boolean;
  makerOpen: boolean;
  guideOn: boolean;
  docHidden: boolean;
  /** GUIDE AUDIT 19 DEC: a dialog / item card is open (.confirm-shade in #ui): guideCard3d.css hides the card (visibility: hidden, so
   *  it still has a layout box), and on a phone the order chips hide too (T19C-3). The stuck clock, the guide frog and the turn step's
   *  20 s lapse ran on behind it. */
  dialogOpen: boolean;
}

/** True = nothing of the guide shows, so its clocks (stuck, turn step lapse) stand still. */
export function guideCovered(c: GuideCover): boolean {
  return c.panelOpen || c.menuOpen || !c.cardShown || c.makerOpen || !c.guideOn || c.docHidden || c.dialogOpen;
}
