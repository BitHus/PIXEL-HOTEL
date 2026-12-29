// ---------- Player, inventory and saving (step 5) ----------
/** The local player's id and name (one player per browser until accounts exist). */
export const LOCAL_PLAYER_ID = 1;
export const LOCAL_PLAYER_NAME = 'You';
/** The tavern's fallback name (ONBOARD-1: the player is no longer asked; a new game derives "<Name>'s Tavern", see defaultTavernName). Saves that hold the old default 'The Inn' show as this. */
export const DEFAULT_INN_NAME = 'Your Tavern';
export const LEGACY_INN_NAME = 'The Inn';
/** Room ids of a new local player's two rooms. */
export const START_HOTEL_ROOM_ID = 1;
export const START_SHOP_ROOM_ID = 2;
export const START_FARM_ROOM_ID = 3;
export const START_LAKESIDE_ROOM_ID = 4;
/** The starting avatar look (palette indices; styles are clothing.json ids). */
export const START_LOOK = { skin: 30, hair: 5, hairStyle: 'short', top: 'tunic', shirt: 7, bottoms: 'trousers', legs: 23, shoes: 6 } as const;
/** What the character maker opens with, so what most new players wear: the roadworn clothes in rust and walnut (oak and slate looked pale in the dark tavern). */
export const MAKER_LOOK = { ...START_LOOK, top: 'roadworn_jerkin', shirt: 0, bottoms: 'roadworn_trousers', legs: 5 } as const;
/** Colour choices per look slot (palette indices), for character creation and the Avatar panel. */
/** Colours a GUEST is drawn in. Never lengthen a list: a guest's look is picked by its place in it, so every regular would change. */
export const GUEST_LOOK_COLORS = {
  skin: [30, 31, 3, 4, 5],
  hair: [5, 6, 0, 1, 10, 2, 24, 20],
  top: [7, 13, 16, 27, 0, 14, 9, 22, 2],
  bottoms: [23, 5, 24, 15, 6, 14, 27, 7],
  shoes: [6, 5, 25, 4, 23],
} as const;
/** Colours the player may pick (SAVE 85: + oak, gold, sky, steel tops and cream, slate bottoms). */
export const LOOK_COLORS = {
  ...GUEST_LOOK_COLORS,
  top: [...GUEST_LOOK_COLORS.top, 4, 10, 17, 21],
  bottoms: [...GUEST_LOOK_COLORS.bottoms, 2, 22],
} as const;
/** Display names: at most this many letters, digits and spaces. */
export const DISPLAY_NAME_MAX = 16;
/** Slots in the hotbar at the bottom of the screen. */
export const HOTBAR_SLOTS = 6;
/** Slots in each bag tab (Furniture, Materials). Empty slots stay visible. If a new item type
 *  finds no free slot, the tab grows by one slot so nothing is ever lost. */
export const BAG_SLOTS = 36;
/** Bag grid columns: on a wide screen, and on a phone (bottom sheet). */
export const BAG_COLUMNS = 9;
export const BAG_COLUMNS_PHONE = 6;
/** Version of the save format. Bump it (and add a migration in save.ts) when GameState changes, AND when a new block, furniture, seed or
 *  tree id is added (an older build's save repair drops ids it does not know, then saves over the newer save: saveIds.test.ts). */
export const SAVE_VERSION = 90;
/** CODE HEALTH 5: tavern-event saves are coalesced into one write per this window (ms); hide, pagehide, import, export and confirmStarted write at once. */
export const SAVE_COALESCE_MS = 500;
/**
 * CEL-1 (docs/PLAN-CELLAR.md; all PROPOSALS, the owner said use them): the cellar is built with gold at player level CELLAR_UNLOCK_LEVEL,
 * includes two free cellar casks (25 Dec; before: one keg rack), upgrades cost CELLAR_UPGRADE_COST (level 2, 3), racks allowed per cellar level CELLAR_RACK_MAX_BY_LEVEL. Used from CEL-4.
 */
export const CELLAR_BUILD_COST = 300;
export const CELLAR_UNLOCK_LEVEL = 2;
export const CELLAR_UPGRADE_COST: readonly [number, number] = [400, 900];
export const CELLAR_RACK_MAX_BY_LEVEL: readonly [number, number, number] = [2, 3, 3];
/**
 * SK-1 skill points (docs/PLAN-SKILLTREE.md 2.3, all [OWNER] proposals). One point per experience level from SKILL_FIRST_LEVEL, plus one per Book reward taken (at most
 * SKILL_BOOK_MAX), plus one per SKILL_ACHIEVE_PER_POINT achievements claimed (at most SKILL_ACHIEVE_MAX). Earned by playing only, never bought; unspent points are derived
 * (earned minus spent), never stored. A node on ring r needs SKILL_RING_GATE[r - 1] points spent on the LOWER rings of its branch (bridges and the hub have no gate).
 * Respec: undo of a rank bought since the panel opened is free; unlearning a leaf costs SKILL_UNLEARN_GOLD_PER_RING x its ring; a full respec: the first SKILL_RESPEC_FREE
 * are free (and the one free reset of the SAVE 43 migration), then the milestone ones (levels 20, 40 ...), then SKILL_RESPEC_GOLD_PER_LEVEL x the player level, at most SKILL_RESPEC_MAX. All gold through the ledger ('respec').
 */
export const SKILL_FIRST_LEVEL = 2;
export const SKILL_BOOK_MAX = 4;
export const SKILL_ACHIEVE_PER_POINT = 5;
export const SKILL_ACHIEVE_MAX = 5;
export const SKILL_RING_GATE: readonly number[] = [0, 3, 7, 10, 14];
export const SKILL_RESPEC_FREE = 3;
export const SKILL_RESPEC_GOLD_PER_LEVEL = 25;
/** LEVEL GIFTS (27 Dec): a full respec never costs more than this (reached at level 20), and every SKILL_RESPEC_BONUS_EVERY levels give one more free one. */
export const SKILL_RESPEC_MAX = 500;
export const SKILL_RESPEC_BONUS_EVERY = 20;
export const SKILL_UNLEARN_GOLD_PER_RING = 10;
/** The ledger is folded into per-reason counters (GameState.quests.folded) when it passes LEDGER_TRIM_AT entries: the newest LEDGER_KEEP stay. */
export const LEDGER_KEEP = 2000;
export const LEDGER_TRIM_AT = 2500;
/** FIXLIST studies 1: folded entries are also counted per hour (GameState.quests.foldedHours) so dated quests (dailies, a two-week event)
 *  keep their progress; hours older than FOLD_HOURS_KEEP before the newest folded entry are dropped (the longest event is 22 days). */
export const FOLD_BUCKET_MS = 3_600_000;
export const FOLD_HOURS_KEEP = 40 * 24;
/** LF8 STARTER DAILIES: on the save's first this-many local days the dailies come from QUEST_DATA.starter (things the guide taught). */
export const STARTER_DAILY_DAYS = 3;
/** LF1: a save younger than this gets ONE welcome letter and no update letter (an update is news only to a returning player). */
export const NEW_SAVE_LETTER_QUIET_MS = 24 * 3_600_000;
/** localStorage key of the save: SAVE_KEY_PREFIX + version. */
export const SAVE_KEY_PREFIX = 'pixel-hotel.save.v';
/** One automatic backup: the save as it was when the game was opened (or before an import). */
export const SAVE_BACKUP_KEY = 'pixel-hotel.save.backup';
/** GREAT RESET (owner 15 Dec 2026): the world's fresh-start number. A device whose stored epoch is lower moves its save into an archive
 *  key and starts a new game (client/src/api/epoch.ts; device data, not in GameState, no SAVE bump). Raise it only for another reset. */
export const WORLD_EPOCH = 1;

// ---------- Chat (step 5) ----------
/** A chat bubble stays at least this long (ms; longer texts: readingMs), fading out during the
 *  last CHAT_BUBBLE_FADE_MS. */
export const CHAT_BUBBLE_MS = 6000;
export const CHAT_BUBBLE_FADE_MS = 900;
/** Gap between stacked bubbles and above the head, screen px. */
export const CHAT_BUBBLE_GAP_PX = 4;
/** One avatar shows at most this many bubbles at once (the oldest goes). RUN 5: 2 (was 3), so a table of guests does not pile up. */
export const CHAT_BUBBLES_PER_AVATAR = 2;
/** RUN 5: at most this many bubbles on screen at once (all avatars; the oldest goes). Bubbles of different avatars never overlap (ui/bubbleLayout.ts). */
export const CHAT_BUBBLES_MAX = 6;
/** The chat log keeps this many lines. */
export const CHAT_LOG_MAX = 100;
/** Reading pace (fix after 7b): every text on screen (toasts, chat bubbles) stays at least
 *  TEXT_MIN_MS plus TEXT_MS_PER_WORD per word (readingMs), then fades out over TEXT_FADE_MS. */
export const TEXT_MIN_MS = 4000;
export const TEXT_MS_PER_WORD = 350;
export const TEXT_FADE_MS = 900;
/** TEXT TRIM 15 DEC (owner: texts stay on screen too long): a plain toast stays TOAST_MIN_MS plus TEXT_MS_PER_WORD per word, never
 *  longer than TOAST_MAX_MS (shortTextMs); a card that holds no decision at most CARD_MAX_MS. NPC bubbles keep readingMs. */
export const TOAST_MIN_MS = 1800;
export const TOAST_MAX_MS = 3200;
export const CARD_MAX_MS = 4000;

// ---------- Catalog, rooms and hints (step 7) ----------
/** The first catalog purchase pops into placing: the ghost grows in over this many ms. */
export const FIRST_BUY_POP_MS = 220;
/** First-run hints, shown one at a time (GameState.hintsDone counts the finished ones). */
export const HINTS = [
  'Open the Catalog and buy something with your 100 gems.',
  'Place it in your room.',
  'Earn gems in your tavern: tap a guest who waits with an order to serve them, then tap the gems they leave. Your 7 root ale are already on a tap, so guests can order at once. Brew more at the barrel and load the tap again (tap the tap stand on the bar), or cook a roasted turnip at the stove. Tap the register for the menu.',
  'Do a crypt run: chests and urnlings give gems and loot to cook, brew, craft and build with.',
  'Open the Map and go to your farm. Buy turnip seeds in the Catalog (Seeds), pick them in the hotbar, tap a soil cell to plant, and punch the plant when it is fully grown (about 2 minutes). Punching blocks, plants and chests, and catching fish, drop gems.',
  'Gems buy packs. With 240 gems open the Catalog, the Packs tab, and open a Common Seeds pack (block seeds only; food seeds are sold at the seed stall): its odds are on the card.',
  'Level 3: the mine is open! Open the Map and go mining. Smelt the ore into bars at the Workshop (Forge).',
  'Splice: plant one seed, then use a different seed on the same planted cell. Some pairs make a brand new seed (see the Book, Splice tab).',
] as const;
/** The one-time toast for an old save (TavernState.introSeen false): the shop became a tavern (step 9t). */
export const TAVERN_INTRO_OLD =
  'Your shop is a tavern now! Guests sit at a table, order from your menu, and wait for you: tap a guest to carry the order from the bar. Place the round table, the stools and the brewing barrel from your bag, tap the barrel to brew drinks from crops and tap the bar to set the menu. Cooking moved here too: dishes come from the stove.';
/** A new game gets this short line after the intro. */
export const TAVERN_INTRO_NEW = 'Welcome to your tavern! Guests sit and order: tap them to serve. Tap the register for the menu and the tap stand to load drinks; tap the barrel to brew.';
/** The one-time hint at the first Inn door (step MB-3). */
/** CEL-2: the notice an old save gets once (save 35 -> 36). */
export const KITCHEN_MOVED_NOTICE = 'Your tavern has a kitchen now: your stove, barrel and prep tables moved into the room behind the door in the back wall of the tavern.';
export const INN_DOOR_HINT = 'Doors lead to the tavern and the garden. Walk onto the doorway to step through.';
/**
 * The opening notice of an old save (step T1, version below 24): the bar got a register and taps, and the tavern a kitchen.
 * Drinks in the bag stay there until you load them on a tap (guests only order what is on a tap).
 */
export const TAVERN_BAR_NOTICE =
  'Your bar has a register and beer taps now: tap the tap stand and load a brewed drink onto a tap, because guests only order drinks that are on a tap. Tap the register for the menu. The tavern has a kitchen corner too, where guests never go: a prep table next to the stove makes bigger batches.';
/**
 * The opening notice of an old save (step MB-2, version below 27): the rooms have Inn doors now. `n` things that stood on a door spot went back to the bag.
 */
export function innDoorNotice(n: number): string {
  return `Your rooms have doors to each other now (suite, tavern, garden). ${n} ${n === 1 ? 'thing' : 'things'} that stood on a door spot went back to your bag.`;
}
/** The index of the dungeon hint in HINTS: it shows while no run is going. */
export const DUNGEON_HINT = 3;
/** The index of the farm hint (step 9b): done by planting anything. */
export const FARM_HINT = 4;
/** The index of the pack hint (step BG9): done by opening any pack. It sits before the mine hint so a level 1 player sees it. */
export const PACK_HINT = 5;
/** The index of the mine hint (step 9c): shows from MINE_UNLOCK_LEVEL on, done by going in. */
export const MINE_HINT = 6;
/** The index of the splice hint (step BG7): done by splicing two seeds. */
export const SPLICE_HINT = 7;

// ---------- New game intro (step 7b) ----------
/** The bar and the other start items pop in: scale 0 -> 1.2 -> 0.9 -> 1 over this many ms. */
export const POP_MS = 500;
/** The intro waits this long at the overview before the first pop, ms. */
export const INTRO_FIRST_POP_MS = 700;
/** Time between the intro's steps (pops, the walk in, the coins), ms. */
export const INTRO_STEP_MS = 650;
/** The start gold flies in as this many coins, one every INTRO_COIN_EVERY_MS, each flight INTRO_COIN_FLY_MS. */
export const INTRO_COINS = 10;
export const INTRO_COIN_EVERY_MS = 140;
export const INTRO_COIN_FLY_MS = 600;
