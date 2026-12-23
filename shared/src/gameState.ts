// The whole saved state of one player's game (step 5): the player, their rooms, all their
// furniture (roomId null = in the inventory), the hotbar and bag layout, and the ledger. Plain data only.

import type { AvatarLook } from './avatar.ts';
import type { BagLayout } from './bag.ts';
import type { Room } from './room.ts';
import type { FurnitureItem, LedgerEntry, Player } from './types.ts';
import type { DungeonRun } from './dungeon/run.ts';
import type { LakesideState } from './woodcut.ts';
import type { WoodsState } from './woods.ts';
import type { TavernState } from './tavern.ts';
import type { RealmState } from './realm/state.ts';
import type { WorldLens, WorldsState } from './realm/worldState.ts';
import type { EventsState } from './events/midwinter.ts';

export interface GameState {
  player: Player;
  look: AvatarLook;
  rooms: Room[];
  /** Every furniture item the player owns. roomId null = in the inventory. */
  items: FurnitureItem[];
  /** HOTBAR_SLOTS furniture type ids (null = empty slot). */
  hotbar: (string | null)[];
  /** Where each inventory stack sits in the bag (bag.ts). A type is in the hotbar or here, never both. */
  bag: BagLayout;
  /** The room the player is in. */
  currentRoomId: number;
  /** The next furniture uid to hand out. */
  nextUid: number;
  ledger: LedgerEntry[];
  /** False until the player made their character and picked the room shapes (step 7b). */
  playerCreated: boolean;
  /** How many first-run hints (config HINTS) are done; they show one at a time. */
  hintsDone: number;
  /** TUT-2 part 3 (save 33): daily, event and achievement rewards already taken (QuestRow.claimId). Progress is counted from the ledger. */
  quests: { claimed: string[]; /** Save 34: old ledger entries folded into counters per reason (reason, and reason:dead for a run that ended in death): n = entries, made = entries that put something in the bag. */ folded?: Record<string, { n: number; made: number }>; /** The same counters per hour (key = floor(at / FOLD_BUCKET_MS)), for dated quests; optional, only the last FOLD_HOURS_KEEP hours. */ foldedHours?: Record<string, Record<string, { n: number; made: number }>> };
  /** The dungeon run in progress (step 9), saved so a reload resumes it; null between runs. */
  run: DungeonRun | null;
  /** The lakeside's trees (step 9f, woodcut.ts); the lakeside room itself is in rooms. */
  lakeside: LakesideState;
  /** The tavern (step 9t, tavern.ts): the menu, guests, coins and dishes on the tables, brews. It is the shop room. */
  tavern: TavernState;
  /** REALM S2 (SAVE 52, docs/PLAN-REALM-B1.md): the player's block realm (terrain diff, plants, cracks, drops, spawn). */
  realm: RealmState;
  /** OWN WORLDS (SAVE 73): the wild world and the locked ones. The home land is always `realm` above. */
  worlds: WorldsState;
  /** In memory only (worldState.ts): set while `realm` is another world's, for the length of one rule call. Never kept, never saved. */
  lens?: WorldLens;
  /** EV3-1 (optional, no SAVE bump): progress in seasonal events (events/midwinter.ts). Missing = nothing done yet. */
  events?: EventsState;
  /** R22-PLACE THE WOODLAND (optional, SAVE 70): its used trees, rocks and patches (woods.ts). Missing = never been there. */
  woods?: WoodsState;
}

/** One chat message (not saved). */
export interface ChatLine {
  id: number;
  avatarId: number;
  name: string;
  text: string;
  at: number;
}
