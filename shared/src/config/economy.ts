import { BUILD_CELL } from './world.ts';

// ---------- Economy (section 9) ----------
export const START_PLAYER_LEVEL = 1;
export const START_XP = 0;
/** ECON-1 (owner 30 Nov): a new player starts with this many GEMS, the everyday money. */
export const START_GEMS = 100;
/** ECON-1: GOLD is the rare trade money (a separate wallet field, starts at 0): bought in the store for this many gems per 1 gold, one way, never back. */
export const GOLD_PRICE_GEMS = 50;
/** ECON-1: buying gold stays OFF until the server owns the wallet (client saves can be edited). */
export const GOLD_BUY_ENABLED = false;
/**
 * GOLD AS FURNITURE (owner 2 Dec, Habbo-like coin furni; shared/src/goldFurni.ts): wallet gold can be minted into display pieces and
 * melted back, lossless, no fee (ledger 'exchange'). OFF until the server owns the wallet (client saves can be edited); the pieces
 * cannot be had while it is off. GOLD_BUY_ENABLED is a separate switch.
 */
export const GOLD_FURNI_ENABLED = false;
/** The ladder: furniture type id -> the gold one piece holds (PROPOSAL, owner to confirm). baseValue of each = gold x GOLD_PRICE_GEMS. */
export const GOLD_FURNI_LADDER = {
  coin_bronze: 1,
  coin_silver: 5,
  coin_gold: 10,
  coin_bag: 20,
  gold_ingot: 50,
  gold_stack: 200,
  vault_chest: 1000,
} as const;
/** Most pieces minted or melted in one exchange. */
export const GOLD_FURNI_MAX_QTY = 99;
export const START_MATERIALS = { wood: 4, cloth: 2 } as const;
/** FARM START (4 Dec, FIXLIST tester day 2 #4): a real new game (configForChoice) also gets these seeds so the farm is not a dead end. OWNER OPEN: the count. */
export const START_FARM_SEEDS = { turnip_seed: 3 } as const;
/** First-steps goal 1 needs one root ale brew: the API gives these crops to a NEW GAME only (ledger reason start_crops), not to createNewPlayer. */
export const START_CROPS = { turnip: 2, potato: 1 } as const;

/** Prices are whole gems from 1 to this. */
export const SHOP_PRICE_MAX = 99_999;

export const SHOP_APPEAL_MAX = 100;
/** Appeal of a non-bare floor or wall style. Bare gives 0. */
export const STYLE_APPEAL = 4;

/** Customer spawn interval = CUSTOMER_BASE_INTERVAL_MS * 100 / (100 + shopAppeal). */
export const CUSTOMER_BASE_INTERVAL_MS = 60_000;
export const CUSTOMER_APPEAL_BASE = 100;
export const CUSTOMER_TOLERANCE_MIN = 0.8;
export const CUSTOMER_TOLERANCE_MAX = 1.4;
/** Bought at price <= this * baseValue * tolerance: big smile (too cheap). */
export const REACTION_BIG_SMILE_MAX = 0.7;
/** Refused at price <= this * baseValue * tolerance: shrug. Above: frown. */
export const REACTION_SHRUG_MAX = 1.15;
/** The catch-up after a break (step 9d: it only fills the queue) looks back at most this many hours. */
export const OFFLINE_MAX_HOURS = 8;
export const OFFLINE_MAX_MS = OFFLINE_MAX_HOURS * 60 * 60 * 1000;

// ---------- Shop customers (step 7) ----------
/** The live shop simulation runs in fixed steps of this many ms. */
export const SHOP_TICK_MS = 100;
/** A gap longer than this (closed game, tab in the background) is caught up with maths only. */
export const SHOP_CATCH_UP_GAP_MS = 10_000;
/** The shopkeeper's spot is this far behind the counter's back edge, px. */
export const CASHIER_BEHIND_PX = BUILD_CELL / 2;
/** Customers walk calmer than the player: this many px per second, each one up to
 *  CUSTOMER_SPEED_VARIATION faster or slower (fix after 7b). */
export const CUSTOMER_WALK_SPEED = 72;
export const CUSTOMER_SPEED_VARIATION = 0.1;
/** A customer stops just inside the door this long before walking on, ms. */
export const CUSTOMER_ENTER_PAUSE_MS = 900;
/** Customers appear this far below the floor and walk in through the door, px. */
export const CUSTOMER_OUTSIDE_PX = 24;
/** Customer ids count down from -1 (players have positive ids). */
export const CUSTOMER_FIRST_ID = -1;
/** A customer's reaction bubble shows this long, ms. */
export const REACTION_BUBBLE_MS = 1800;

// ---------- Shop life (step 9d) ----------
/** Customer kinds and how often each comes (weights). */
export const CUSTOMER_KIND_WEIGHTS = { hurried: 3, browser: 4, chatty: 3 } as const;
/** A hurried customer walks this much faster and looks at an item only this long, ms. */
export const HURRIED_SPEED_BONUS = 0.2;
/** Chance per moment that a customer says a line (shared/data/npcLines.json). Chatty customers
 *  multiply it by CHATTY_TALK, hurried ones by HURRIED_TALK (at most 1). */
export const TALK_CHANCE = {
  /** FG1: the first of a group, sitting down, remarks on the menu as a whole (menuTalk.ts); only when there is something to say. */
  menu: 0.12,
  /** A guest's face and line when a menu price is cheap, fair, high or too high. */
  reaction: 0.45,
  /** A guest's thanks on the way out. */
  leave: 0.3,
  /** Guests at a table (step 9t). */
  table: 0.55,
  /** 3g: a guest stepping in (alone, or the leader of a group), a bar guest settling at the bar. */
  arrive: 0.35,
  bar: 0.4,
  /** 3g: a bite or sip while eating. */
  eating: 0.12,
  /** 3g: a perfect pour or a tip, said by the guest who gets it. */
  perfect: 0.6,
  tip: 0.5,
  /** 3g: the waiter's line when an order is put down (said over the player's avatar). */
  staff: 0.2,
  /** 3g: at a table talk moment: busy / quiet / group chat, and a low-chance gag or joke. */
  ambient: 0.2,
  gag: 0.06,
} as const;
export const CHATTY_TALK = 2;
export const HURRIED_TALK = 0.5;
/** On the way in, a tavern with at least this much appeal gets "What a lovely tavern!" remarks. */
export const REMARK_APPEAL_MIN = 40;

/** Staff only: customers never enter the strip behind the counter, this deep and this much wider than the counter on each side, px. */
export const STAFF_ZONE_DEPTH_PX = BUILD_CELL;
export const STAFF_ZONE_SIDE_PX = 0;
/** Talk lines are at most this many characters (tested). */
export const NPC_LINE_MAX = 40;
/** Client only: the quest card pops in and out this long (like the panels), ms. */
export const QUEST_CARD_POP_MS = 120;
/** Client only: a reach, a nod and the shopkeeper's hand-over move last this long, ms. */
export const GESTURE_MS = 280;

// ---------- Ranks and the collection book (step 9e) ----------
/** The colour of each rank (palette indices: grey-brown, silver, gold, magenta fallback for the rainbow; B0 21 Dec: one set everywhere): slot borders and names. */
export const RANK_COLORS = { common: 5, rare: 20, ultra_rare: 10, legendary: 26 } as const;
/** The base odds when a loot table rolls a rank (a table's rankMultiplier shifts them). */
export const RANK_WEIGHTS = { common: 75, rare: 20, ultra_rare: 4.5, legendary: 0.5 } as const;
/** The sparkle on the drop text of an ultra_rare or legendary drop lasts this long, ms (client only). */
export const SPARKLE_MS = 900;
/** The Book's reward steps: this part of a tab found (percent). The gold is in shared/data/bookRewards.json. */
export const BOOK_REWARD_STEPS = [25, 50, 75, 100] as const;

// ---------- The trader is gone (owner 18 Nov): nothing is sold for gold; SELL_RATE(S), SELL_CONFIRM_QTY and the bag hint were removed. Gold comes from guests and the dungeon. ----------

// ---------- Emotes (step 9g-1) ----------
/** How long each emote plays before the avatar returns to normal, ms. Walking cancels it at once. */
export const EMOTE_MS = { wave: 2000, dance: 4000, laugh: 2500, cheer: 2000, sleep: 6000, dance2: 4000, dance3: 4000, dance4: 4000, kiss: 1600, jump: 2000, bow: 2000, toast: 1600, yawn: 2600, point: 2200, floorsit: 60000, shrug: 1800 } as const;
/** EMOTES 3D (4 Dec): a 3D dance loops this long at most (walking, sitting or another action ends it sooner). */
export const DANCE_LOOP_MS = 120_000;
