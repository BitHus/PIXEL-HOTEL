// STAGED DISCOVERY (owner 8 Dec "fewer things but more fun", docs/PLAN-NEXT-8DEC.md job 2). Pure: which places and side features a save
// shows. A NEW player (Player.staged) sees the tavern, the castle square, their hotel room (and the Grand Hotel) and going online; the rest
// arrives one at a time, in the ladder order of shared/data/staging.json, as the tavern's renown grows (serving guests) and the level
// allows, or at once when the save shows it was already used (a first walk-in through a door). Nothing is deleted, nothing is ever taken
// back (renown and level never drop, used stays used). An older save (no Player.staged) keeps everything open. No SAVE bump.
import stagingData from '../data/staging.json';
import { WORLD_LOCK_ID } from './config/worlds.ts';
import { MILL_HARVESTS, STAGE_CARD_AFTER_SERVED, STAGE_CARD_GAP_MS, STAGE_CARD_GUIDE_QUIET_MS, STAGING_ENABLED } from './config/staging.ts';
import type { GameState } from './gameState.ts';
import { getFurnitureType } from './furniture.ts';
import { CROP_TYPES, getMaterialType, isMaterialId } from './materials.ts';
import { STARTER_WARDROBE } from './clothing.ts';
import { isTrophy } from './trophyIds.ts';
import { isBasicTool } from './toolNeed.ts';

/** Always open, never a card. */
export const ALWAYS_OPEN = ['tavern', 'square', 'hotel', 'online'] as const;
export type AlwaysOpenId = (typeof ALWAYS_OPEN)[number];

export const STAGE_IDS = ['land', 'lake', 'crypt', 'mine', 'quests', 'commissions', 'dog', 'tailor', 'mill', 'castle', 'worlds', 'workshop', 'furnitureSets', 'carnival', 'book', 'cellar', 'skills', 'cravings', 'bench', 'showcase', 'wishGroup', 'claw', 'photo', 'trophies', 'bardsBeat'] as const;
export type StageId = (typeof STAGE_IDS)[number];

/**
 * BIG-ALL-0 THE SIX PILLARS (owner 18 Dec): the game is mining, fighting (the crypt), fishing, farming and blocks (your land) and the
 * tavern. The tavern is always open; these four places are the FIRST steps of the ladder, before any side feature (staging.test.ts).
 */
export const PILLAR_STAGES = ['land', 'lake', 'crypt', 'mine'] as const satisfies readonly StageId[];

/**
 * BIG-LAND-6 step 1 (owner 18 Dec: you farm by planting on your land, so the separate farm place goes): the old farm room shows as a
 * Travel pin only while it still has plants on it (a save from before, so nothing growing there is lost); an empty farm room (every new
 * save) has no pin anywhere. Its data stays in the save. null = no farm view.
 */
export function farmPlaceShown(farm: { ripe: number; growing: number } | null | undefined): boolean {
  return farm != null && farm.ripe + farm.growing > 0;
}

export interface StageStep {
  id: StageId;
  /** Tavern renown needed (TavernState.renown). */
  renown: number;
  /** Player level needed (default 1). */
  level: number;
  /** The New card: its title, one line, and what to do first. */
  title: string;
  line: string;
  how: string;
}

/** The problems of the ladder data (empty = valid): every StageId once, in STAGE_IDS order, renown rising except for level-only skills and the cellar (open from the start), texts present. */
export function validateStaging(raw: unknown): string[] {
  const err: string[] = [];
  if (!Array.isArray(raw)) return ['ladder is not a list'];
  const ids = raw.map((s: Record<string, unknown>) => s?.id);
  if (JSON.stringify(ids) !== JSON.stringify(STAGE_IDS)) err.push(`ladder ids must be ${STAGE_IDS.join(', ')} in that order`);
  let last = 0;
  for (const s of raw as Record<string, unknown>[]) {
    const at = String(s?.id);
    if (at === 'skills') {
      if (s.renown !== 0 || s.level !== 2) err.push('skills: level 2 alone');
    } else if (at === 'cellar') {
      if (s.renown !== 0 || s.level !== undefined) err.push('cellar: open from the start (renown 0, no level)'); // owner 30 Dec
    } else if (typeof s.renown !== 'number' || !Number.isInteger(s.renown) || s.renown <= last) err.push(`${at}: renown must be a whole number above the step before`);
    else last = s.renown;
    if (s.level !== undefined && !(typeof s.level === 'number' && Number.isInteger(s.level) && s.level >= 1)) err.push(`${at}: level must be a whole number from 1`);
    for (const k of ['title', 'line', 'how']) if (typeof s[k] !== 'string' || (s[k] as string).trim() === '') err.push(`${at}: ${k} missing`);
  }
  return err;
}

function loadLadder(raw: unknown): readonly StageStep[] {
  const errors = validateStaging(raw);
  if (errors.length > 0) throw new Error(`staging.json: ${errors.join('; ')}`);
  return (raw as (Omit<StageStep, 'level'> & { level?: number })[]).map((s) => ({ ...s, level: s.level ?? 1 }));
}

export const STAGE_LADDER: readonly StageStep[] = loadLadder(stagingData.ladder);

export function stageStep(id: StageId): StageStep {
  return STAGE_LADDER.find((s) => s.id === id)!;
}

/** What the rule reads from a save (plain data; stageFacts builds it). */
export interface StageFacts {
  /** False = an older save: everything open. */
  staged: boolean;
  renown: number;
  level: number;
  /** Things the save shows were already used (they stay open whatever the ladder says). */
  used: StageId[];
  /** A milestone opens the feature but leaves its introduction due. */
  earned?: StageId[];
}

/** The facts of a save. `used` = evidence already in the save: the land entered, a fish caught, a crypt enemy met, a mine visit, a cellar, a crafted piece, a Book reward, a skill bought. */
export function stageFacts(state: GameState): StageFacts {
  const p = state.player;
  const used: StageId[] = [];
  const realm = state.realm;
  if (realm && (realm.spawn !== null || Object.keys(realm.plants ?? {}).length > 0)) used.push('land');
  if (Object.keys(p.biggest ?? {}).length > 0 || Object.keys(p.fishRecords ?? {}).length > 0 || state.woods) used.push('lake');
  if (Object.keys(p.seen ?? {}).some((k) => k.startsWith('enemy:')) || p.dailyCrypt !== undefined) used.push('crypt');
  if (p.mineVisits > 0) used.push('mine');
  if (state.worlds.sought > 0 || state.lens) used.push('worlds'); // OWN WORLDS: a wild world sought once
  // An owned claw cabinet or showcase piece (placed or in the bag) is the thing itself: open at once.
  for (const i of state.items ?? []) {
    const st = furnitureStage(i.typeId);
    if (st) used.push(st);
  }
  if (p.dog) used.push('dog');
  // Wheat seeds used to be available before the new mill threshold. Keep that supply open.
  if (p.seen?.wheat_seed?.count) used.push('mill');
  used.push('cellar'); // every player has one (owner 30 Dec): open at once, no New card
  if ((p.gear ?? []).some((g) => !isBasicTool(g))) used.push('workshop'); // TOOLS 21 DEC: a basic rod, axe or pickaxe is taken on the spot, not at the workshop
  if ((p.benchFound ?? []).length > 0) used.push('workshop', 'bench');
  // TP1: a trophy already taken (Player.seen holds its id) = trophies are in use.
  if (Object.keys(p.seen ?? {}).some(isTrophy)) used.push('trophies');
  if ((p.bookRewards ?? []).length > 0) used.push('book');
  // L2c: a carnival round or prize already in the ledger, or a prize token in the bag = the grounds are in use.
  if (((p.materials as Record<string, number | undefined>).carnival_token ?? 0) > 0 || (state.ledger ?? []).some((e) => e.reason === 'carnival')) used.push('carnival');
  if (Object.keys(p.skills?.ranks ?? {}).length > 0) used.push('skills');
  // EI-R2: any piece beyond the start set (a pack, a deed hat, a tailor buy) = clothes are already in use: the tailor's goods show.
  if (Object.entries(p.wardrobe ?? {}).some(([id, n]) => n > 0 && !STARTER_WARDROBE.includes(id))) used.push('tailor');
  const earned: StageId[] = [];
  if (p.mineDeepest >= 2) earned.push('workshop');
  if (p.splicesFound?.length) earned.push('worlds');
  if (Object.keys(p.seen ?? {}).some((id) => {
    if (!isMaterialId(id) || !p.seen[id]?.count) return false;
    const item = getMaterialType(id);
    return item.group !== 'fish' && item.rank !== 'common';
  })) earned.push('book');
  let harvests = state.quests?.folded?.harvest?.n ?? 0;
  if (harvests < MILL_HARVESTS) {
    for (const e of state.ledger ?? []) {
      if (e.reason === 'harvest' && ++harvests >= MILL_HARVESTS) break;
    }
  }
  if (harvests >= MILL_HARVESTS) earned.push('mill');
  return { earned, staged: p.staged === true, renown: state.tavern?.renown ?? 0, level: p.level, used: STAGE_IDS.filter((id) => used.includes(id)) };
}

/** The staged things open for these facts, in ladder order. Off (enabled false) or an older save = all of them. */
export function unlockedFrom(f: StageFacts, enabled: boolean = STAGING_ENABLED): StageId[] {
  if (!enabled || !f.staged) return [...STAGE_IDS];
  return STAGE_LADDER.filter((s) => f.used.includes(s.id) || f.earned?.includes(s.id) || (f.renown >= s.renown && f.level >= s.level)).map((s) => s.id);
}

/** THE RULE: the staged things this save shows now (ALWAYS_OPEN things are always shown on top of these). */
export function unlocked(state: GameState, enabled: boolean = STAGING_ENABLED): StageId[] {
  return unlockedFrom(stageFacts(state), enabled);
}

/** Is this thing shown? Always-open ids are always true. */
export function isUnlocked(open: readonly StageId[], id: StageId | AlwaysOpenId): boolean {
  return (ALWAYS_OPEN as readonly string[]).includes(id) || open.includes(id as StageId);
}

/** TESTER 22 DEC #5: the staged things you GO to. Once used (stageFacts `used`) a New card for one is old news; a feature (a bench find,
 *  a won hat) keeps its card, there the evidence is what opened it. */
export const PLACE_STAGES: readonly StageId[] = ['land', 'lake', 'crypt', 'mine', 'worlds', 'cellar', 'castle', 'carnival'];

/**
 * The New cards still to show, in ladder order: open things not seen before. A save that is not staged shows none (nothing is new to it).
 * FH-B: `taught` = things the first-steps guide teaches itself (guideV2.ts guideTaught: the land chapter): no card for them.
 * `used` = things already used: a used PLACE gets no card (PLACE_STAGES).
 */
export function stageCardsDue(staged: boolean, open: readonly StageId[], seen: readonly string[], taught: readonly StageId[] = [], used: readonly StageId[] = []): StageId[] {
  if (!staged) return [];
  return STAGE_IDS.filter((id) => open.includes(id) && !seen.includes(id) && !taught.includes(id) && !(PLACE_STAGES.includes(id) && used.includes(id)));
}

/** What the New-card timing reads (plain data; the client fills it each frame). */
export interface StageCardMoment {
  /** Now (ms, any clock that also stamped `lastAt`). */
  now: number;
  /** When the last New card was closed (Got it), same clock; null = none yet. */
  lastAt: number | null;
  /** The first-steps guide is still running. */
  guideOn: boolean;
  /** Orders handed over so far (firstGuests.ts servedTotal). */
  served: number;
  /** A seated guest's order waits to be served. */
  orderWaiting: boolean;
  /** Tester 21 Dec: a guest sits at a table (settling, ordering, drinking until they pay); the client gives it for a NEW card only. */
  guestsSeated?: boolean;
  /** A panel or the menu is open, or a run is on. */
  busy: boolean;
  /** T13B-8: how long the guide's current step has been on the card (played ms); absent = unknown (no hold). */
  guideStepAgeMs?: number;
  /** Tester 22 Dec #5: the guide asks for something right now (a step is on its card); the client gives it for a NEW card only. */
  guideStepActive?: boolean;
}

/**
 * A3 NEW CARDS NEVER STARVE, NEVER FLOOD (docs/PLAN-FIRST-HOUR-13DEC.md): may a New card show now? Never while a panel / menu / run is on or
 * an order waits; the guide holds cards back until the first shift is done (STAGE_CARD_AFTER_SERVED served, nobody at a table) and, for a
 * new card, while one of its steps is active (tester 22 Dec); between steps (a brew wait) and after the guide they come; and
 * at most one card per STAGE_CARD_GAP_MS since the last one was closed. Also true for a card already showing (false = it hides and waits).
 */
export function stageCardNow(m: StageCardMoment, gapMs: number = STAGE_CARD_GAP_MS): boolean {
  if (m.busy || m.orderWaiting) return false;
  if (m.guideOn && (m.served < STAGE_CARD_AFTER_SERVED || m.guestsSeated)) return false;
  if (m.guideOn && m.guideStepActive) return false;
  if (m.guideOn && m.guideStepAgeMs !== undefined && m.guideStepAgeMs < STAGE_CARD_GUIDE_QUIET_MS) return false;
  if (m.lastAt !== null && m.now >= m.lastAt && m.now - m.lastAt < gapMs) return false;
  return true;
}

/** The next locked step (for a "next up" line): its id and the renown still to earn; null when all are open or the save is not staged. */
export function nextStage(f: StageFacts, enabled: boolean = STAGING_ENABLED): { id: StageId; renownLeft: number; level: number } | null {
  const open = unlockedFrom(f, enabled);
  // Sets are available as soon as Workshop opens. Only their introduction waits.
  const s = STAGE_LADDER.find((x) => x.id !== 'furnitureSets' && !open.includes(x.id));
  return s ? { id: s.id, renownLeft: Math.max(0, s.renown - f.renown), level: s.level } : null;
}

/** The staged thing a furniture type belongs to (the claw cabinet, a showcase piece), or null: hidden from the stalls while locked. */
export function furnitureStage(typeId: string): StageId | null {
  if (typeId === 'claw_cabinet') return 'claw';
  if (typeId === 'grain_mill') return 'mill';
  try {
    const { show } = getFurnitureType(typeId);
    return show && show !== 'tank' && show !== 'trophy' ? 'showcase' : null; // an aquarium and a trophy you caught are no stall goods
  } catch {
    return null;
  }
}

/** Is this stall good shown for these open things? Claw and showcase furniture wait, and the tailor's clothes (EI-R2) wait for 'tailor'. */
export function goodOpen(kind: string, id: string, open: readonly StageId[]): boolean {
  if (kind === 'clothes') return open.includes('tailor');
  if (id === WORLD_LOCK_ID) return open.includes('worlds'); // OWN WORLDS: nothing to lock before the first wild world
  const crop = CROP_TYPES.find((c) => c.seed === id);
  if (crop?.stage) return open.includes(crop.stage); // THE KITCHEN CHAIN: wheat comes with the mill
  if (kind !== 'furniture') return true;
  const st = furnitureStage(id);
  return st === null || open.includes(st);
}

/** EI-R2: may this good be BOUGHT at a stall now? The same gate as what the stalls show (goodOpen), so a hidden good can never be bought
 * by a stale panel or a crafted call: clothes wait for the tailor stage, claw / showcase furniture for theirs. */
export function stallGoodOpen(state: GameState, kind: string, id: string, enabled: boolean = STAGING_ENABLED): boolean {
  return goodOpen(kind, id, unlocked(state, enabled));
}

/** The same save as an older one (no Player.staged): everything open. For tests of other systems that need the whole game. */
export function allOpen(state: GameState): GameState {
  const { staged: _staged, ...player } = state.player;
  return { ...state, player };
}

/** What the client gets (GameAPI getStaging): staged or not, the open ids in ladder order, and the next locked step (null = none). */
export interface StageView {
  staged: boolean;
  open: StageId[];
  next: { id: StageId; renownLeft: number; level: number } | null;
  /** The things this staged save has already used (stageFacts); absent = not staged. */
  used?: StageId[];
}

/** The view of a save for the client. */
export function stageView(state: GameState, enabled: boolean = STAGING_ENABLED): StageView {
  const f = stageFacts(state);
  const staged = f.staged && enabled;
  return { staged, open: unlockedFrom(f, enabled), next: nextStage(f, enabled), ...(staged ? { used: f.used } : {}) };
}

/** The page switch: the config kill switch, or ?stage=0 (everything open) / ?stage=1 (staged) in the address. */
export function stagingOnOf(query: string | null, flag: boolean = STAGING_ENABLED): boolean {
  if (query === '0') return false;
  if (query === '1') return true;
  return flag;
}

/** The device list of cards already shown (comma text) back to ids; unknown ids dropped. */
export function parseStageSeen(text: string | null): StageId[] {
  const parts = (text ?? '').split(',');
  return STAGE_IDS.filter((id) => parts.includes(id));
}
