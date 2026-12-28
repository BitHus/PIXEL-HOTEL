// START IN THE TOWN (owner 3 Dec, docs/PLAN-CASTLE-SQUARE.md 3.1): while the castle square is on (CASTLE_SQUARE_ENABLED or ?square=1), a NEW
// game opens on the square (arrival at the south arch), not in the tavern. Nothing about it is stored (no SAVE bump): the start place follows
// from "this game was just made" + the flag. The first-steps guide (guideV2.json) stays the same list; while the player stands on the square a
// step whose target lives elsewhere (the tavern's taps, the land's dirt, the lake's water) points at the Worlds (Travel) button, and the
// Travel map pulses the pin of the place that step needs. F7 (4 Dec): the tavern is no trip, its door stands in the town, so a tavern step
// marks that door (SQUARE_TAVERN_DOOR_TARGET). Pure: the client passes the flag and the step.
import guideV2Data from '../data/guideV2.json';
import { BUILD_CELL, GUIDE_V2_TEXT_MAX_WORDS } from './config.ts';
import type { GuideV2Step, GuideV2Target } from './guideV2.ts';
import { onSquareTavernDoor, squareTavernDoorRect } from './square.ts';
import type { StartVariant } from './startBar.ts';

/** A Travel map pin a guide step needs (client three/game/travelMap3d.ts PinId names). */
export type GuideTravelPin = 'tavern' | 'realm' | 'lakeside' | 'square';

/** The Worlds (Travel) button target: the travel pin is the way there. */
export const WORLDS_TARGET: GuideV2Target = { kind: 'hudButton', button: 'worlds' };

/**
 * F7 (tester 4 Dec night #1): YOUR TAVERN'S DOOR in the town (stalls.json town.tavernDoor). On the square every step that needs the tavern
 * points HERE (a world mark on the door, client three/game/highlight3d.ts): stepping onto it opens the tavern, and inside the step is its own again.
 */
export const SQUARE_TAVERN_DOOR_TARGET: GuideV2Target = { kind: 'cell', where: 'square_tavern_door' };

/** FIRST HOUR 27 DEC: the tavern's own front door, from the inside (the guide's last step: a reason to go to the town). */
const FRONT_DOOR_WHERE = 'front_door';
export const isFrontDoorTarget = (t: GuideV2Target): boolean => t.kind === 'cell' && t.where === FRONT_DOOR_WHERE;

/** Where the door mark stands, in cells (world units): the middle of the tavern door strip (squareTavernDoorRect). */
export function squareTavernDoorSpot(): { x: number; z: number } {
  const r = squareTavernDoorRect();
  return { x: (r.x + r.w / 2) / BUILD_CELL, z: (r.y + r.h / 2) / BUILD_CELL };
}

/**
 * GUIDE AUDIT 19 DEC: a tap whose ground point is on your tavern's doorstep goes to the DOOR, even when the ray also passes through a tap
 * box standing in front of it (the Midwinter booth, BIG-ALL-6, stands 5 rows in front of the door and its tap box is taller than its
 * awning: a tap on the guide's lit door mark opened the Midwinter card and walked you to the booth). Pure; null ground = no doorstep.
 */
export function doorstepTapWins(ground: { x: number; y: number } | null): boolean {
  return ground !== null && onSquareTavernDoor(ground);
}

/**
 * Does a game that was just opened start on the square? Only while the square is on. The 'bar' trial (?start=bar, START BEHIND YOUR BAR)
 * is an explicit opt-in to start behind the bar, so it keeps the bar; an older save opens on the square too (owner 3 Dec late).
 * CR2 (cold reader 8 Dec, real people got lost between the square and the tavern): a player who has never served a guest (servedAny
 * false: a NEW game, or one reloaded before the first serve) opens INSIDE the tavern; the square comes later as its own guide step.
 * A saved mine or crypt run (savedRun) owns the screen: the tavern waits under it, the square is never entered underneath.
 */
export function startsOnSquare(fresh: StartVariant | null, squareOn: boolean, servedAny = true, savedRun = false): boolean {
  return squareOn && fresh === null && servedAny && !savedRun;
}

/**
 * Where a guide step points while the player is ON THE SQUARE: the target itself when it can be found there (a free cell near the avatar,
 * a HUD button), else the Worlds button plus the travel pin of the place it needs. oneWorld: the land has no pin of its own (the tavern's
 * back door opens it), so land steps name the tavern pin.
 */
export function squareGuideTarget(t: GuideV2Target, oneWorld: boolean): { target: GuideV2Target; pin: SquareTravelPin | null } {
  const land: SquareTravelPin = oneWorld ? 'tavern' : 'realm';
  // F7: the tavern is not a trip from the town: its door stands in the town, so the mark goes on that door (the pin stays for the town map).
  const via = (pin: SquareTravelPin): { target: GuideV2Target; pin: SquareTravelPin } => ({ target: pin === 'tavern' ? SQUARE_TAVERN_DOOR_TARGET : WORLDS_TARGET, pin });
  switch (t.kind) {
    case 'hudButton':
      return { target: t, pin: null };
    case 'cell':
      if (t.where === 'near_avatar') return { target: t, pin: null };
      if (t.where === FRONT_DOOR_WHERE) return { target: WORLDS_TARGET, pin: null };
      return via(t.where === 'water_edge' ? 'lakeside' : land);
    case 'building':
      return via(t.building === 'tavern' ? 'tavern' : land);
    case 'block':
    case 'plot':
      return via(land); // plots (the tavern front, a home, the land edge) are on the land
  }
}

// ---------- F7a: the square-start card line, hint and pointer ----------

/** The card line + hint shown on the square for a step that needs a trip (guideV2.json squareTravel, by pin). */
export interface SquareTravelLine {
  text: string;
  hint: string;
}

type SquareTravelPin = Exclude<GuideTravelPin, 'square'>;
export const SQUARE_TRAVEL_PINS: readonly SquareTravelPin[] = ['tavern', 'realm', 'lakeside'];

/** The problems of the squareTravel data (empty = valid): one line per pin, text at most GUIDE_V2_TEXT_MAX_WORDS words, a hint. */
export function validateSquareTravel(raw: unknown): string[] {
  if (typeof raw !== 'object' || raw === null) return ['squareTravel is not an object'];
  const err: string[] = [];
  for (const pin of SQUARE_TRAVEL_PINS) {
    const l = (raw as Record<string, Record<string, unknown> | undefined>)[pin];
    if (!l || typeof l.text !== 'string' || l.text.trim() === '') err.push(`${pin}: text missing`);
    else if (l.text.trim().split(/\s+/).length > GUIDE_V2_TEXT_MAX_WORDS) err.push(`${pin}: text over ${GUIDE_V2_TEXT_MAX_WORDS} words`);
    if (!l || typeof l.hint !== 'string' || l.hint.trim() === '') err.push(`${pin}: hint missing`);
  }
  return err;
}

function loadSquareTravel(raw: unknown): Readonly<Record<SquareTravelPin, SquareTravelLine>> {
  const errors = validateSquareTravel(raw);
  if (errors.length > 0) throw new Error(`guideV2.json squareTravel: ${errors.join('; ')}`);
  return raw as Record<SquareTravelPin, SquareTravelLine>;
}

export const SQUARE_TRAVEL: Readonly<Record<SquareTravelPin, SquareTravelLine>> = loadSquareTravel((guideV2Data as { squareTravel?: unknown }).squareTravel);

/** What the guide shows on the square for one step: where the mark / pointer goes, the pin to pulse, and the card line (null = the step's own). */
export interface SquareGuide {
  target: GuideV2Target;
  pin: GuideTravelPin | null;
  line: SquareTravelLine | null;
}

/**
 * F7a (tester 4 Dec night #1): the guide's step as the player on the square sees it. Not on the square, or no step = null (the step as
 * it is). A step that can be done on the square keeps its target and line; one that lives elsewhere points at Worlds, pulses its pin and
 * says "Open Worlds and travel to ..." (never "Hold to pour" while no tap is in reach).
 */
export function squareGuide(step: Pick<GuideV2Step, 'target'> | null, onSquare: boolean, oneWorld: boolean): SquareGuide | null {
  if (!step || !onSquare) return null;
  const { target, pin } = squareGuideTarget(step.target, oneWorld);
  return { target, pin, line: pin ? SQUARE_TRAVEL[pin] : null };
}

/**
 * Where the guide POINTER goes on the square: the Worlds button until the Travel map is open, then the pin the step needs on it.
 * F7: a tavern step needs no trip: with nothing open it is 'door' (the world mark on the tavern door shows the way; no HUD button glows).
 * null = no trip needed (the step's own mark shows) or another panel is open.
 */
export function squarePointerAt(g: SquareGuide | null, openPanel: string | null): 'worlds' | 'pin' | 'leave' | 'door' | null {
  if (!g || g.pin === null) return null;
  if (openPanel === 'travel') return 'pin';
  // TOWN MAP slice 1: on the square Worlds opens the TOWN MAP; the pointer goes to its way out (the tavern door pin or the Travel map button).
  if (openPanel === 'townMap') return 'leave';
  if (openPanel !== null) return null;
  return g.target === SQUARE_TAVERN_DOOR_TARGET ? 'door' : 'worlds';
}

// ---------- W8 "YOUR LAND": the same travel hint anywhere off the land ----------

/** Where the player stands, as the guide needs it: on the castle square, or in the realm (the land and its wilds). Neither = indoors or at the lake. */
export interface GuideHere {
  onSquare: boolean;
  inRealm: boolean;
  /** In the town park (the lakeside room): the garden door is not here. */
  inPark?: boolean;
  /** On South Beach: its own gate back to the square. */
  inBeach?: boolean;
  /** In the cellar: its stairs lead back up (client guideFocus.ts cellarReturn). */
  inCellar?: boolean;
  /** In the tavern's own room (its front door and garden door are here); false = in another room. */
  inTavern?: boolean;
}

function loadLandLine(raw: unknown, key: string): SquareTravelLine {
  const l = raw as Record<string, unknown> | null | undefined;
  const text = typeof l?.text === 'string' ? l.text.trim() : '';
  if (text === '' || text.split(/\s+/).length > GUIDE_V2_TEXT_MAX_WORDS || typeof l?.hint !== 'string' || l.hint.trim() === '') throw new Error(`guideV2.json ${key}: text (short) and hint needed`);
  return { text, hint: l.hint };
}

/**
 * FH-B LAND CHAPTER: THE GARDEN DOOR in the tavern's kitchen (innDoors 'tavern_to_garden'): while the land door is on, a land step points
 * HERE from indoors (client three/game/highlight3d.ts finds the door's spot in the tavern; in another room there is none, the card line says the way).
 */
export const LAND_DOOR_TARGET: GuideV2Target = { kind: 'cell', where: 'land_door' };

/** Land-door mode (the garden door opens the land): the card line of a land step while the player is indoors (guideV2.json landDoor). */
export const LAND_DOOR_LINE: SquareTravelLine = loadLandLine((guideV2Data as { landDoor?: unknown }).landDoor, 'landDoor');
/** 27 DEC (play test: the frog said the same sentence at every step for the land): why you go out this time, per step. */
export const LAND_DOOR_WHY: Readonly<Record<string, SquareTravelLine>> = Object.fromEntries(
  Object.entries((guideV2Data as { landDoorWhy?: Record<string, string> }).landDoorWhy ?? {}).map(([id, text]) => [id, loadLandLine({ text, hint: LAND_DOOR_LINE.hint }, `landDoorWhy ${id}`)]),
);
/** The same for a player in the town park: the way back to the tavern first (guideV2.json landPark). */
export const LAND_PARK_LINE: SquareTravelLine = loadLandLine((guideV2Data as { landPark?: unknown }).landPark, 'landPark');

/** 28 DEC: the same on South Beach (the park's east gate is not here; guideV2.json landBeach). */
export const LAND_BEACH_LINE: SquareTravelLine = loadLandLine((guideV2Data as { landBeach?: unknown }).landBeach, 'landBeach');
/** 28 DEC: the same in any other room without a garden door (your own room, the Grand Hotel, the castle; guideV2.json landAway). */
export const LAND_AWAY_LINE: SquareTravelLine = loadLandLine((guideV2Data as { landAway?: unknown }).landAway, 'landAway');

/** The front door step (the last one) while the player is not in the tavern: Worlds is the way (guideV2.json townDoorAway). */
export const TOWN_DOOR_AWAY_LINE: SquareTravelLine = loadLandLine((guideV2Data as { townDoorAway?: unknown }).townDoorAway, 'townDoorAway');
/** The same step in the tavern when a potato or its seed is in the bag already: no reason to buy seeds (guideV2.json townDoorStocked). */
export const TOWN_DOOR_STOCKED_LINE: SquareTravelLine = loadLandLine((guideV2Data as { townDoorStocked?: unknown }).townDoorStocked, 'townDoorStocked');

/** True for a step whose target lives on the land (the realm): its blocks, cells, plants and plots. */
export function isLandStep(step: Pick<GuideV2Step, 'target'>): boolean {
  return squareGuideTarget(step.target, false).pin === 'realm';
}

/**
 * W8: the guide's step as the player sees it WHERE THEY STAND (the squareGuide pattern, now for the land too).
 * - On the square: squareGuide (every step that lives elsewhere names Worlds and its pin).
 * - In the realm: null (land steps are done right here; the step as it is).
 * - Anywhere else (the tavern, a room, the lake): a LAND step points at the Worlds button, pulses the Your land pin and says "Open Worlds
 *   and travel to your land"; in a room without the garden door: the tavern first; with the land door (FH-B: for everyone) the card names the garden door and the mark stands on it (in the town park: the way back to the tavern). Other steps: null.
 */
export function travelGuide(step: (Pick<GuideV2Step, 'target'> & { id?: string }) | null, here: GuideHere, oneWorld: boolean): SquareGuide | null {
  if (!step) return null;
  if (here.onSquare) return squareGuide(step, true, oneWorld);
  if (isFrontDoorTarget(step.target)) return here.inTavern ? null : { target: WORLDS_TARGET, pin: null, line: TOWN_DOOR_AWAY_LINE };
  if (here.inRealm || !isLandStep(step)) return null;
  if (here.inCellar) return null;
  if (oneWorld && (here.inPark || here.inBeach || here.inTavern === false)) {
    return { target: WORLDS_TARGET, pin: 'tavern', line: here.inBeach ? LAND_BEACH_LINE : here.inPark ? LAND_PARK_LINE : LAND_AWAY_LINE };
  }
  if (oneWorld) return { target: LAND_DOOR_TARGET, pin: null, line: LAND_DOOR_WHY[step.id ?? ''] ?? LAND_DOOR_LINE };
  return { target: WORLDS_TARGET, pin: 'realm', line: SQUARE_TRAVEL.realm };
}

// ---------- 28 DEC: no turnip seeds left ----------

/** The Seed Barrow's counter on the castle square (client three/game/highlight3d.ts puts the ring there). */
export const SEED_STALL_TARGET: GuideV2Target = { kind: 'cell', where: 'seed_stall' };
const SEED_TRIP = (guideV2Data as { seedTrip?: Record<string, unknown> }).seedTrip ?? {};
const SEED_LINES = { square: loadLandLine(SEED_TRIP.square, 'seedTrip square'), tavern: loadLandLine(SEED_TRIP.tavern, 'seedTrip tavern'), away: loadLandLine(SEED_TRIP.away, 'seedTrip away') };

/**
 * The planting step without a turnip seed: the way to the Seed Barrow from where the player stands (the land only named the stall and
 * pointed at nothing). On the square its counter, in the tavern the front door, anywhere else Worlds and the Castle Square pin. null = no trip.
 */
export function seedTrip(stepId: string | null, hasTurnipSeed: boolean, here: GuideHere): SquareGuide | null {
  if (stepId !== 'plant_turnip' || hasTurnipSeed) return null;
  if (here.onSquare) return { target: SEED_STALL_TARGET, pin: null, line: SEED_LINES.square };
  if (here.inTavern) return { target: { kind: 'cell', where: FRONT_DOOR_WHERE }, pin: null, line: SEED_LINES.tavern };
  return { target: WORLDS_TARGET, pin: 'square', line: SEED_LINES.away };
}

// ---------- 28 DEC: the last step is over when the next brew is safe ----------

/** The front door step on the square while you have no potato (guideV2.json townSeedStall). */
export const TOWN_SEED_LINE: SquareTravelLine = loadLandLine((guideV2Data as { townSeedStall?: unknown }).townSeedStall, 'townSeedStall');

/**
 * The front door step (the guide's last): the start holds ONE brew and only a look at the town ended the guide, so the ale ran out before the
 * player knew where a potato comes from. Over = the town was visited AND a potato, its seed or a growing potato is yours. It never holds a
 * player who cannot pay for the seed, nor one whose square is switched off.
 */
export function townStepDone(o: { squareOn: boolean; visited: boolean; hasPotato: boolean; gems: number; seedPrice: number }): boolean {
  return !o.squareOn || (o.visited && (o.hasPotato || o.gems < o.seedPrice));
}

/** On the square that step points at the Seed Barrow's counter until you have a potato; null = no change. */
export function townSeedTrip(step: Pick<GuideV2Step, 'target'> | null, hasPotato: boolean, here: GuideHere): SquareGuide | null {
  return step && isFrontDoorTarget(step.target) && here.onSquare && !hasPotato ? { target: SEED_STALL_TARGET, pin: null, line: TOWN_SEED_LINE } : null;
}
