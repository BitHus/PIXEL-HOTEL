// ---------- Dungeon (section 10) ----------
/** 1 = small first round, 2 = the full dungeon. */
export const DUNGEON_ROUND: 1 | 2 = 2;

export interface DungeonRoundRules {
  /** How many floors a run has. */
  maxFloors: number;
  roomsMin: number;
  roomsMax: number;
  /** The normal enemy kinds that spawn in rooms. */
  enemies: readonly EnemyKind[];
  mimics: boolean;
  boss: boolean;
}

export const DUNGEON_ROUNDS: Record<1 | 2, DungeonRoundRules> = {
  1: { maxFloors: 1, roomsMin: 3, roomsMax: 4, enemies: ['slime'], mimics: false, boss: false },
  2: { maxFloors: 3, roomsMin: 5, roomsMax: 8, enemies: ['slime', 'skeleton', 'bat', 'twin_ooze'], mimics: true, boss: true },
};

export const DUNGEON_TICK_MS = 100;
export const DUNGEON_BLOCK = 32;
/** The dungeon keeps its own nav cells (2 per block side), whatever the rooms use. */
export const DUNGEON_NAV_CELL = 16;
export const DUNGEON_BLOCKS_W = 40;
export const DUNGEON_BLOCKS_H = 40;
export const DUNGEON_ROOM_BLOCKS_MIN = 4;
export const DUNGEON_ROOM_BLOCKS_MAX = 8;
export const DUNGEON_CORRIDOR_WIDTH = 1;
/** The floor that has the boss (round 2). */
export const BOSS_FLOOR = 3;

export const PLAYER_BASE_HP = 30;
export const PLAYER_BASE_ATTACK_MIN = 4;
export const PLAYER_BASE_ATTACK_MAX = 6;
export const PLAYER_BASE_DEFENSE = 0;
export const PLAYER_DUNGEON_SPEED = 80;
export const PLAYER_ATTACK_COOLDOWN_MS = 350;

export type EnemyKind = 'slime' | 'skeleton' | 'bat' | 'bone_king' | 'twin_ooze' | 'ooze_bit' | 'ash_bowman' | 'laser_sentinel' | 'wickling' | 'tomb_ram' | 'lid_warden' | 'bell_keeper' | 'pebble_mite' | 'rock_worm' | 'glint_beetle' | 'bite_book' | 'ink_spirit';

export interface EnemyStats {
  hp: number;
  hitMin: number;
  hitMax: number;
  attackEveryMs: number;
  speed: number;
  /** Fraction of moves made in a random direction. */
  randomMoveChance: number;
  xp: number;
  /** The attack wind-up, ms (PER-ENEMY WIND-UP, owner 30 Nov; Q9 tell tiers 1 Dec, OWNER OPEN: easy 900 / medium 650 / hard 450, was 700 / 550 / 450, king 650): the tell before the hit; step past ENEMY_MISS_RANGE or roll (DODGE_SAFE_MS) to dodge. A mimic uses skeleton's. */
  windupMs: number;
}

export const ENEMIES: Record<EnemyKind, EnemyStats> = {
  slime: { hp: 8, hitMin: 2, hitMax: 3, attackEveryMs: 1600, speed: 40, randomMoveChance: 0, xp: 3, windupMs: 900 },
  skeleton: { hp: 12, hitMin: 3, hitMax: 5, attackEveryMs: 1200, speed: 64, randomMoveChance: 0, xp: 5, windupMs: 650 },
  bat: { hp: 6, hitMin: 2, hitMax: 4, attackEveryMs: 900, speed: 92, randomMoveChance: 0.5, xp: 4, windupMs: 450 },
  /** 3.2 NEW MONSTERS (PROPOSAL numbers, PLAN-CONTROLS-MOBS B5; OWNER OPEN): the Twin Ooze splits into TWIN_OOZE_SPLIT_COUNT small ones (ooze_bit, never spawned by a layout). */
  twin_ooze: { hp: 12, hitMin: 3, hitMax: 3, attackEveryMs: 1600, speed: 36, randomMoveChance: 0, xp: 5, windupMs: 900 },
  ooze_bit: { hp: 5, hitMin: 3, hitMax: 3, attackEveryMs: 1400, speed: 50, randomMoveChance: 0, xp: 1, windupMs: 900 },
  /** L7 DODGE ENEMIES (config/dodge.ts; PROPOSAL numbers, OWNER OPEN; only in runs started with the flag). hit = the arrow / the beam;
   *  attackEveryMs = the rest after a shot; windupMs = the aim line / the warning line. The sentinel never moves. */
  ash_bowman: { hp: 8, hitMin: 3, hitMax: 4, attackEveryMs: 2200, speed: 56, randomMoveChance: 0, xp: 6, windupMs: 700 },
  laser_sentinel: { hp: 14, hitMin: 4, hitMax: 5, attackEveryMs: 2400, speed: 0, randomMoveChance: 0, xp: 7, windupMs: 800 },
  /** 3.2b NEW MONSTERS (config/newMobs.ts; PROPOSAL numbers, PLAN-CONTROLS-MOBS B5, OWNER OPEN; only in runs started with ?mobs=1). Wickling: hit = the burst, it is gone after it.
   *  Tomb Ram: windupMs = the paw before the charge, hit = the charge, attackEveryMs = the rest after a charge, speed = its walk (the charge has its own). */
  wickling: { hp: 3, hitMin: 6, hitMax: 8, attackEveryMs: 0, speed: 70, randomMoveChance: 0, xp: 4, windupMs: 1200 },
  tomb_ram: { hp: 18, hitMin: 5, hitMax: 7, attackEveryMs: 2000, speed: 40, randomMoveChance: 0, xp: 8, windupMs: 1000 },
  /** MORE MONSTERS (config/moreMobs.ts). The worm's windupMs = the bulge, attackEveryMs = how long it stays under. The mite and the beetle never hurt. */
  lid_warden: { hp: 12, hitMin: 3, hitMax: 5, attackEveryMs: 1500, speed: 48, randomMoveChance: 0, xp: 6, windupMs: 750 },
  bell_keeper: { hp: 9, hitMin: 2, hitMax: 3, attackEveryMs: 1800, speed: 40, randomMoveChance: 0, xp: 5, windupMs: 800 },
  pebble_mite: { hp: 6, hitMin: 0, hitMax: 0, attackEveryMs: 0, speed: 70, randomMoveChance: 0, xp: 3, windupMs: 0 },
  rock_worm: { hp: 12, hitMin: 3, hitMax: 4, attackEveryMs: 1400, speed: 60, randomMoveChance: 0, xp: 5, windupMs: 1000 },
  glint_beetle: { hp: 1, hitMin: 0, hitMax: 0, attackEveryMs: 0, speed: 60, randomMoveChance: 0, xp: 0, windupMs: 0 },
  /** LIBRARY FOES (config/libraryFoes.ts). */
  bite_book: { hp: 8, hitMin: 2, hitMax: 4, attackEveryMs: 1500, speed: 72, randomMoveChance: 0, xp: 4, windupMs: 800 },
  ink_spirit: { hp: 8, hitMin: 2, hitMax: 4, attackEveryMs: 2000, speed: 44, randomMoveChance: 0, xp: 6, windupMs: 1200 },
  bone_king: { hp: 60, hitMin: 5, hitMax: 8, attackEveryMs: 1500, speed: 54, randomMoveChance: 0, xp: 40, windupMs: 1100 },
};
export const TWIN_OOZE_SPLIT_COUNT = 2;
/** The small ones come out of a dying Twin Ooze this far apart (px) and wait this long before their first wind-up (ms). */
export const TWIN_OOZE_SPLIT_SPREAD_PX = 12;
export const TWIN_OOZE_SPLIT_WAIT_MS = 600;
/** A mimic opens like a chest, then waits this long before its first wind-up (step 9: fair). */
export const MIMIC_WAKE_MS = 700;
// ---------- The dungeon in the client (step 9) ----------
/**
 * The dungeon camera's zoom: at least DUNGEON_DEVICE_PX_PER_ART_PX device px per art px (closer
 * would hide enemies on a monitor), and on dense phone screens about DUNGEON_CSS_PX_PER_ART_PX
 * CSS px per art px, so enemies stay big enough to tap.
 */
export const DUNGEON_DEVICE_PX_PER_ART_PX = 2;
export const DUNGEON_CSS_PX_PER_ART_PX = 1.25;
/** Blocks whose middle is this close to the player are lit (px); seen blocks stay dim. */
export const DUNGEON_LIGHT_PX = 224;
/** How dark a seen but unlit block is (0 = lit, 1 = black). */
export const DUNGEON_SEEN_DARK = 0.6;
/** Screen shake (screen px) when the player lands a hit, and when the player is hit. */
export const HIT_SHAKE_PX = 2;
export const HURT_SHAKE_PX = 5;
export const SCREEN_SHAKE_MS = 160;
/** A hit enemy flashes white this long; the player flashes red when hit. */
export const HIT_FLASH_MS = 120;
/** A chest's lid opens in this many ms. */
export const CHEST_OPEN_MS = 300;
/** Floating text (damage, drops, xp) rises and fades in this many ms; drops of one chest come this far apart. */
export const FLOAT_TEXT_MS = 1100;
export const FLOAT_STAGGER_MS = 180;
/** The level-up flash over the whole screen, ms. */
export const LEVEL_FLASH_MS = 600;
/** LocalGameAPI saves a going run at least this often (run time, ms), and whenever something happens. */
export const RUN_SAVE_EVERY_MS = 2000;
/** A mimic fights as a skeleton but gives this xp. */
export const MIMIC_XP = 8;

/**
 * Q9 DODGE ROLL (owner 1 Dec; numbers OWNER OPEN, PLAN-CONTROLS-MOBS A6): the roll moves DODGE_DIST_PX over DODGE_ROLL_MS (stops at
 * walls), no enemy hit lands while DODGE_SAFE_MS from its start runs, the next roll waits DODGE_COOLDOWN_MS from the start.
 */
export const DODGE_ROLL_MS = 250;
export const DODGE_SAFE_MS = 250;
export const DODGE_DIST_PX = 48;
export const DODGE_COOLDOWN_MS = 800;
/** Q10 ATTACK BUTTON (OWNER OPEN): it targets the nearest enemy within this many px (steps in to PLAYER_ATTACK_REACH to hit). */
export const ATTACK_AUTO_REACH = 56;
/**
 * TWO THUMBS ACTION (docs/PLAN-PHONE-CONTROLS-RUNS.md, owner OK 3 Dec): the ACTION button prefers an enemy inside the ACTION_CONE_DEG cone
 * the avatar faces, keeps its target ACTION_KEEP_MS after a hit, shows a ring on the enemy it would hit within ACTION_RING_PX, and is
 * 'Use' on an unopened chest or the open ladder / stairs within ACTION_USE_REACH (px, to the chest / to the exit cell's middle).
 */
export const ACTION_CONE_DEG = 120;
export const ACTION_KEEP_MS = 600;
export const ACTION_RING_PX = ATTACK_AUTO_REACH;
export const ACTION_USE_REACH = 40;

export const ENEMY_CHASE_RANGE = 192;
export const ATTACK_REACH = 40;
// The attack wind-up is per enemy: ENEMIES[kind].windupMs (windupMsOf / enemyWindupOf in skillRules.ts).
/** An attack misses if the player is farther than this at the end of the wind-up. */
export const ENEMY_MISS_RANGE = 48;
export const ENEMIES_PER_ROOM_MIN = 0;
export const ENEMIES_PER_ROOM_MAX = 2;
/** Enemy hp on floor n = ceil(hp * (1 + ENEMY_HP_PER_FLOOR * (n - 1))). */
export const ENEMY_HP_PER_FLOOR = 0.25;
/**
 * Whether the Bone King's hp is also multiplied by the floor. Owner's decision after step 8: no,
 * the Bone King always has 60 hp (the simulation's survival targets need it).
 */
export const BOSS_HP_FLOOR_SCALING = false;

export const RUN_BAG_SLOTS = 12;
export const MATERIAL_STACK_MAX = 10;
/** Fraction of run gold lost on death. */
export const DEATH_GOLD_LOSS = 0.5;
export const DUNGEON_KEY_COST = 10;
/** Fraction of max hp healed when going down the stairs. */
export const STAIRS_HEAL = 0.3;

// Gear and potions (prices, effects, the carry limit) live in shared/data/gear.json (gear.ts).

/** The player can hit an enemy whose center is this close (px). */
export const PLAYER_ATTACK_REACH = 40;
/** A chest opens (or a mimic wakes) when the player's feet come this close to it (px). */
export const CHEST_OPEN_REACH = 20;
/** Enemies stop walking when this close to the player (px); they never stand on the player. */
export const ENEMY_STOP_PX = 24;
/** A chasing enemy without line of sight finds a new path this often (ms). */
export const ENEMY_REPATH_MS = 500;
/**
 * C1 'DE KLAP' (22 Dec, vault note 'Crypt vechten opnieuw'): the crypt's new hit rules, only in a run started with the switch
 * (run.fight2; the mine and every older saved run keep the old hit). A 3-HIT COMBO: a hit within COMBO_WINDOW_MS of the one before
 * is the next step, the third is the FINISHER: damage x FINISHER_MULT (rounded up), it hits every enemy within FINISHER_REACH inside
 * the ACTION_CONE_DEG cone around the target, pushes them FINISHER_PUSH_PX (a plain hit HIT_PUSH_PX; it stops at walls) and staggers
 * them STAGGER_MS (a running wind-up is broken; an elder half as long; the Bone King only with his armour off), then the weapon
 * rests FINISHER_RECOVER_MS longer. Enemies stop FIGHT2_STOP_PX from the player (was ENEMY_STOP_PX), so they stand beside the doll.
 * Numbers are the manager's to tune.
 */
export const FIGHT2_ENABLED = true;
export const COMBO_WINDOW_MS = 700;
export const FINISHER_MULT = 1.5;
export const FINISHER_REACH = 48;
export const FINISHER_RECOVER_MS = 150;
export const HIT_PUSH_PX = 6;
export const FINISHER_PUSH_PX = 24;
export const STAGGER_MS = 500;
export const FIGHT2_STOP_PX = 32;
/**
 * ROOM TO READ (25 Dec; dungeon/spacing.ts, fight2 runs): two foes keep FOE_SPACING_PX between their middles, FOE_STRIKER_SPACING_PX around
 * one that winds up; whoever stands too close slides away, at most FOE_SPREAD_MAX_PX a tick. Keep it at 32 or
 * less: beyond that two neighbours at FIGHT2_STOP_PX from the player no longer fit in the finisher's 120 degree cone.
 */
export const FOE_SPACING_PX = 32;
export const FOE_STRIKER_SPACING_PX = 40;
export const FOE_SPREAD_MAX_PX = 10;
/**
 * C5 PACKS (22 Dec, fight2 life runs; cryptFight.ts packFight, fight2Packs.ts): the floor's enemies are MOVED (never added) into packs
 * of PACK_MIN to PACK_MAX (floor 1: at most PACK_MAX_FLOOR1) in about half of the fight rooms of at least PACK_ROOM_MIN_BLOCKS a side;
 * the other rooms are calm. A pack sleeps until the player steps into its room (or one of it is hit), then all wake at once
 * ('room_wake'); when the last falls the room is clear ('room_clear') and the pack's held loot pops together. At most
 * PACK_WINDUPS_MAX enemies wind up at once; the next waits PACK_WINDUP_WAIT_MS. Manager's numbers.
 */
export const FIGHT2_PACKS_ENABLED = true;
export const PACK_MIN = 2;
export const PACK_MAX = 4;
export const PACK_MAX_FLOOR1 = 2;
export const PACK_ROOM_MIN_BLOCKS = 5;
export const PACK_WINDUPS_MAX = 2;
export const PACK_WINDUP_WAIT_MS = 400;
/**
 * C4 ROLL AND STRIKE BACK (fight2 runs): a roll THROUGH a melee blow ('dodged') opens the enemy: it reels DODGE_OPEN_STAGGER_MS and
 * the player's next hit within DODGE_OPEN_MS is a finisher at once.
 */
export const DODGE_OPEN_MS = 1200;
export const DODGE_OPEN_STAGGER_MS = 300;

/** Chests are spread: at least this many blocks from every other chest, and from the spawn room (diagonals count as 1). */
export const CHEST_SPACING = 3;
export const CHEST_SPAWN_ROOM_GAP = 3;
export const WOODEN_CHESTS_MIN = 3;
export const WOODEN_CHESTS_MAX = 5;
export const GOLDEN_CHEST_CHANCE = 0.4;
export const WOODEN_CHEST_ROLLS = 2;
export const GOLDEN_CHEST_ROLLS = 3;
/** 1 in MIMIC_ONE_IN wooden chests is a mimic. */
export const MIMIC_ONE_IN = 8;
export const BOSS_THRONE_PIECE_MIN = 1;
export const BOSS_THRONE_PIECE_MAX = 2;
/** Chance per kill of one drop from the enemy's own table (step 9e: the table decides the rank). */
export const RARE_DROP_CHANCE = 0.1;
// ---------- Effects (outdoors rework C11/C12): look and feel only, never rules ----------
/** All pooled particles together (dungeon and lakeside): a spawn over this cap is dropped. */
export const FX_MAX_PARTICLES = 160;
/** Hit-stop: the view freezes this long on a hit and on being hit (render only, the run keeps real time), ms. */
export const FX_HIT_STOP_MS = 50;
/** The screen shake is kicked again at most every FX_SHAKE_STEP_MS (the noise changes this often), ms. */
export const FX_SHAKE_STEP_MS = 40;
/** An enemy hit is pushed back this many px (decays), and squashes for FX_SQUASH_MS. */
export const FX_KNOCKBACK_PX = 3;
export const FX_KNOCKBACK_MS = 140;
export const FX_SQUASH_MS = 160;
/** Spark particles per hit, and bits per kill burst. */
export const FX_SPARK_COUNT = 5;
export const FX_BURST_COUNT = 9;
/** A killed enemy fades out over this long instead of vanishing, ms. */
export const FX_DEATH_FADE_MS = 200;
/** A damage number pops in (scale) over this long, ms; a "big hit" is damage at the top of the attack range. */
export const FX_DAMAGE_POP_MS = 140;
/** The wind-up telegraph ring grows to this radius (px) over the enemy's wind-up. */
export const FX_TELEGRAPH_RADIUS = 40;
/** The aggro "!" shows this long over an enemy that starts chasing, ms. */
export const FX_AGGRO_MS = 600;
/** The red edge pulse when the player is hit, ms; the heartbeat vignette shows under this fraction of max hp. */
export const FX_HURT_EDGE_MS = 320;
export const FX_LOW_HP_FRACTION = 0.3;
/** Footstep dust: one puff per this many px walked. */
export const FX_DUST_EVERY_PX = 24;
/** Loot popped out of a chest: how high it jumps (px), and how long the arc lasts, ms. */
export const FX_LOOT_POP_PX = 18;
export const FX_LOOT_POP_MS = 420;

// ---------- Crypt light layer (outdoors rework C14; look only) ----------
/** Light pools are drawn as LIGHT_RINGS stacked discs (additive), radii in whole steps of LIGHT_STEP_PX. */
export const LIGHT_RINGS = 5;
export const LIGHT_STEP_PX = 4;
/** The lantern pool around the player: radius (px), alpha of each ring. */
export const LIGHT_PLAYER_PX = 196;
export const LIGHT_PLAYER_ALPHA = 0.055;
/** Flicker: the radius shifts by up to LIGHT_FLICKER_PX (whole steps), re-rolled every LIGHT_FLICKER_MS. */
export const LIGHT_FLICKER_PX = 8;
export const LIGHT_FLICKER_MS = 120;
/** Pools of torches (and mine lanterns), the exit, a chest, a golden chest and the Bone King crown: radius px, ring alpha. */
export const LIGHT_TORCH_PX = 76;
export const LIGHT_TORCH_ALPHA = 0.05;
export const LIGHT_EXIT_PX = 68;
export const LIGHT_EXIT_ALPHA = 0.05;
export const LIGHT_CHEST_PX = 40;
export const LIGHT_GOLD_CHEST_PX = 60;
export const LIGHT_CHEST_ALPHA = 0.045;
export const LIGHT_CROWN_PX = 84;
export const LIGHT_CROWN_ALPHA = 0.05;
/** Screen vignette: darkest edge alpha, number of steps, and where it starts (fraction of the half-diagonal). */
export const LIGHT_VIGNETTE_ALPHA = 0.55;
export const LIGHT_VIGNETTE_STEPS = 5;
export const LIGHT_VIGNETTE_START = 0.55;
/** Below this frame rate (averaged over LIGHT_PERF_FRAMES frames) the light layer switches off for the old fog. */
export const LIGHT_MIN_FPS = 50;
export const LIGHT_PERF_FRAMES = 90;

// ---------- Dungeon layout (DG1, brief section 10 LAYOUT) ----------
/** Zones per side of the layout grid (3 x 3). */
export const DUNGEON_ZONES = 3;
/** A corridor between two rooms is at most this many blocks long. */
export const DUNGEON_CORRIDOR_MAX = 5;
/** The gap between two linked rooms (the corridor's length) is drawn from this range. */
export const DUNGEON_LINK_GAP_MIN = 1;
export const DUNGEON_LINK_GAP_MAX = 3;
/** Chance that a link is a 2 block wide hall. */
export const DUNGEON_WIDE_LINK_CHANCE = 0.2;
/** Extra links (loops) when a floor has 4 or more rooms: [min, max] per round. */
export const DUNGEON_LOOPS: Record<1 | 2, readonly [number, number]> = { 1: [1, 1], 2: [1, 2] };
/** Side nooks (1x2 or 2x2 pockets) and dead-end secrets per floor. */
export const DUNGEON_NOOKS_MAX = 3;
export const DUNGEON_SECRETS_MAX = 2;
/** A template is used at most this often per floor. */
export const DUNGEON_TEMPLATE_MAX_PER_FLOOR = 2;
/** Pacing: a beat (enemy, chest, prop, landmark) lies within PACE_GAP_BLOCKS of every point of the main route. */
export const PACE_GAP_BLOCKS = 7;
/** The fill pass adds a prop wherever a route point has no beat within this many blocks (stricter than the gap). */
export const PACE_NEAR_BLOCKS = 4;
/** No more than this many route blocks without an enemy nearby (enemies are moved, never added). */
export const PACE_ENEMY_GAP_BLOCKS = 16;
/** The main route (spawn to exit) is this many blocks long, at most and at least. */
export const ROUTE_LEN_MIN = 25;
export const ROUTE_LEN_MAX = 70;
/** How often the layout is drawn again when a floor breaks a rule (loop, route length). */
export const DUNGEON_LAYOUT_ATTEMPTS = 300;

/** CRYPT 10 DEC LANDMARK WAKE (look only, shared/src/dungeon/landmarkWake.ts): the floor's landmark wakes when the avatar comes within this many blocks of it (a whisper, a glow, the stairs arrow shows). */
export const LANDMARK_WAKE_BLOCKS = 1.8;
