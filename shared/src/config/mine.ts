import { type EnemyKind } from './dungeon.ts';

// ---------- The mine (section 10c, step 9c) ----------
// The mine reuses the dungeon: the same 32 px blocks, the same step() in DUNGEON_TICK_MS ticks,
// a new small layout from a seed every visit.
/** The lantern burns this long (ms of run time); then the player walks out with everything. */
export const MINE_LANTERN_MS = 4 * 60 * 1000;
export const MINE_ROOMS_MIN = 2;
export const MINE_ROOMS_MAX = 3;
/** Weak enemies only: 0 to 1 per room (not the spawn room). */
export const MINE_ENEMIES: readonly EnemyKind[] = ['slime', 'bat'];
export const MINE_ENEMIES_PER_ROOM_MAX = 1;
/** Rocks per room (the spawn room too). */
export const MINE_ROCKS_PER_ROOM_MIN = 2;
export const MINE_ROCKS_PER_ROOM_MAX = 4;
export type RockKind = 'copper' | 'iron' | 'mithril';
/** Hits a rock needs (a steel pickaxe swing counts double). */
export const ROCK_HITS: Record<RockKind, number> = { copper: 3, iron: 5, mithril: 8 };
/** Rock kinds by weight; mithril only from mine visit MITHRIL_FROM_VISIT on. */
export const ROCK_WEIGHTS: Record<RockKind, number> = { copper: 55, iron: 35, mithril: 20 };
export const MITHRIL_FROM_VISIT = 5;
/** A broken rock drops this many ore (both ends included)... */
export const ROCK_ORE_MIN = 1;
export const ROCK_ORE_MAX = 2;
/** ...and with this chance a gem. */
export const GEM_CHANCE = 0.05;
/** The pickaxe: one swing per tap, at most every this many ms. */
export const PICKAXE_COOLDOWN_MS = 400;
/** The player can swing at a rock whose middle is this close (px). */
export const MINE_REACH = 40;
/** At 0 hp the player is carried out and loses this part of the visit's ore (rounded down, per ore). */
export const MINE_DEATH_ORE_LOSS = 0.5;

// ---------- XP and levels ----------
// The level thresholds (levels 1 to 30, SK-2) live in shared/data/levels.json (levels.ts); xp per event in shared/data/xp.json (xp.ts).
export const HP_PER_LEVEL = 3;
/** Every even level adds this to both ends of the attack range (up to LEVEL_STATS_FULL_UNTIL). */
export const ATTACK_PER_EVEN_LEVEL = 1;
/** SK-2 [OWNER] (docs/PLAN-SKILLTREE.md 0): after this level a level adds only HP_PER_LEVEL_LATE max hp and no attack (power past it comes from skills and gear). */
export const LEVEL_STATS_FULL_UNTIL = 12;
export const HP_PER_LEVEL_LATE = 1;
/** Level 100 (owner 27 Dec): past LEVEL_SLOW_FROM, +1 max hp and +1 skill point only every LEVELS_PER_SLOW_STEP levels, so the old top stays strong. */
export const LEVEL_SLOW_FROM = 30;
export const LEVELS_PER_SLOW_STEP = 5;

// ---------- The dig mine (MG-3, docs/PLAN-MINIGAMES.md section 1; owner 17 Nov: no lantern timer) ----------
// A cave of blocks you pickaxe your way through to the exit. Block kinds are data (shared/data/mineBlocks.json).
/** The cave's size in blocks (DUNGEON_BLOCK px each). */
export const DIG_COLS = 48;
export const DIG_ROWS = 64;
/** The top rows are a dirt / clay band. */
export const DIG_DIRT_BAND = 3;
/** Open pockets (the spawn pocket and the exit pocket included). */
export const DIG_POCKETS_MIN = 4;
export const DIG_POCKETS_MAX = 7;
/** The exit lies at least this many blocks (steps through open or breakable blocks) from the spawn. */
export const DIG_EXIT_MIN_DIST = 40;
/** The cheapest way to the exit costs at most this many hits (pickaxe hits of one: a steel pickaxe halves it). */
export const DIG_ROUTE_HITS_MAX = 160;
/** Nothing (enemy, hazard, rare block) lies within this many blocks of the spawn. */
export const DIG_SPAWN_CLEAR = 5;
/** Rare blocks (crystal, gold vein, diamond): 0 to this many per floor, from depth 2, at least DIG_RARE_ROUTE_GAP blocks off the main route. */
export const DIG_RARE_MAX = 2;
export const DIG_RARE_ROUTE_GAP = 6;
/** The deepest floor (owner 17 Nov: depth cap 10). */
export const DIG_DEPTH_MAX = 10;
/** Enemies (slime, bat) per pocket, not in the spawn pocket; their hp grows per depth like a crypt floor. */
export const DIG_ENEMIES_PER_POCKET_MAX = 2;
/** Cave-in tiles per pocket (floor tiles that crumble: a crack for DIG_CAVEIN_TELL_MS, then DIG_CAVEIN_DAMAGE if you still stand there). */
export const DIG_CAVEINS_PER_POCKET_MAX = 2;
export const DIG_CAVEIN_TELL_MS = 700;
export const DIG_CAVEIN_DAMAGE = 4;
/** Filler blocks (stone, dirt, clay) drop their block item only with this chance, and never when the bag is full (they must not push ore out). */
export const DIG_FILLER_DROP_CHANCE = 0.15;
/** Share of ordinary stone nodes with a visible salt crust. */
export const CAVE_SALT_CHANCE = 0.12;
/** The player digs a block whose middle is this close (px; one block + a bit, so a block next to the standing block counts). */
export const DIG_REACH_PX = 52;
/** J4 hold rhythm: a dig tap (or a held dig) this many ms or less before the pickaxe is ready is QUEUED and lands the first tick it is
 *  ready (an earlier tap is still ignored), so holding gives an even beat and sliding to the next block keeps it. */
export const DIG_QUEUE_MS = 150;
/** J4 dig feel (client look only, no rule reads these): the hit flash, chips per hit, and the screen shake by trauma (px = max * trauma^2). */
export const DIG_FLASH_MS = 80;
export const DIG_CHIPS_MIN = 3;
export const DIG_CHIPS_MAX = 5;
export const DIG_SHAKE_MAX_PX = 3;
/** Trauma 0..1 per event: a plain hit 0 (no shake on a repeated action), a filler break, an ore break, a rare block break, a cave-in. */
export const DIG_TRAUMA = { hit: 0, filler: 0.4, ore: 0.75, rare: 1, cavein: 0.85 } as const;
export const DIG_SHAKE_MS = { filler: 0, ore: 90, rare: 150, cavein: 150 } as const;
/** Hit stop only on a rare block break (ms). */
export const DIG_HITSTOP_RARE_MS = 40;
/** How far the lantern shows the cave around the player (blocks) before light skills, and how far a rare block glints before ore-sense skills. */
export const DIG_LIGHT_BLOCKS = 7;
export const DIG_GLINT_BLOCKS = 3;

// ---------- J5 caves and J6 portal exit (docs/PLAN-OB-REWORK.md 3.2, 3.4) ----------
/** Caves: inside each chamber's oval a cell starts open with this chance, then DIG_CAVE_SMOOTH passes of the 4-5 rule (seeded). */
export const DIG_CAVE_FILL = 0.62;
export const DIG_CAVE_SMOOTH = 2;
/** A cave smaller than this many cells is filled back with stone (the spawn cave always stays). */
export const DIG_CAVE_MIN_CELLS = 8;
/** Cave rolls per floor until the count is within DIG_POCKETS_MIN..MAX and a cave lies DIG_EXIT_MIN_DIST from the spawn (seeded); then a plain fallback cave is carved. */
export const DIG_CAVE_TRIES = 6;
/** Every cave joins the network by a tunnel to the nearest joined cave; a tunnel keeps a PLUG of this many solid blocks to dig. */
export const DIG_TUNNEL_PLUG_MIN = 1;
export const DIG_TUNNEL_PLUG_MAX = 4;
/** A tunnel step goes sideways with this chance (organic, not straight). */
export const DIG_TUNNEL_WIGGLE = 0.25;
/** Reachability gate (tests): every cave is at most this many solid blocks of digging from the spawn. */
export const DIG_CAVE_DIG_MAX = 32;
/** J6: the exit portal stands on a cave cell whose dig distance from the spawn is at least this share of the farthest cave cell. */
export const PORTAL_FAR_FRAC = 0.6;
/** J6 hint: the hum and the HUD edge arrow show within this many blocks of the portal (OWNER OPEN). */
export const PORTAL_HINT_BLOCKS = 20;
/** J6 pity: after this long on one depth the hint covers the whole cave and the arrow always shows (OWNER OPEN: 6 min). */
export const PORTAL_PITY_MS = 360_000;
/** J6 Rope up: a channel of this many ms anywhere in the mine; damage or a new walk/dig breaks it; it banks everything (no loss) and ends the visit (OWNER OPEN). */
export const ROPE_UP_MS = 3000;

// ---------- MINE CAVES (docs/PLAN-MINE-CAVES.md; slice 1 = rules only) ----------
// A depth is one CAVE FLOOR: open caves joined by open tunnels, a bedrock rim, breakable NODES (mineBlocks.json kinds) standing on
// the floor, and the ladder down hidden under one rock node. Same step() and dig rules as the dig mine, on a smaller map.
/** Kill switch: startMine starts a cave run only while this is true (on since slice 3; false = the old dig mine). Named _ENABLED because the cave TYPE
 *  list (mineCaves.ts) already exports MINE_CAVES from the package. */
export const MINE_CAVES_ENABLED = true;
/** MINE LIFT (slice 4, SAVE 53): the free start depths a visit may begin at, once that depth was REACHED (Player.mineDeepest). */
export const MINE_LIFT_DEPTHS: readonly number[] = [1, 4, 7];
/** M5 ORE CART (docs/PLAN-DEPTH-14DEC.md Mine M5; shared/src/dungeon/oreCart.ts): every ORE_CART_EVERY-th cave depth (3, 6, 9: the depth
 *  just above a lift landing) has an ore cart by the ladder; going DEEPER there sends the whole run bag up SAFE (banked: a later carry-out
 *  loses none of it, and the bag is empty for the next depths). It only moves what you carry, it never adds anything. Kill switch.
 *  PROPOSAL (OWNER OPEN). */
export const ORE_CART_ENABLED = true;
export const ORE_CART_EVERY = 3;
/** RT3 TODAY'S SEAM (docs/RESEARCH-RETURN-D2D7-7DEC.md RT3; shared/src/dungeon/mineSeam.ts): each UTC day names ONE depth whose cave floor holds a
 *  rich seam (one extra connected vein of a rarer ore), the same for every player; it comes OUT OF the floor's ore budget (no extra ore,
 *  never gems or gold). Missing a day loses nothing. Kill switch. */
export const MINE_SEAM_ENABLED = true;
/** The depths a seam can be named at (OWNER OPEN). */
export const MINE_SEAM_DEPTHS: readonly number[] = [2, 3, 4, 5, 6, 7, 8];
/** The seam ore kinds and the first depth each can be the seam at (OWNER OPEN: mithril needs the steel pickaxe). */
export const MINE_SEAM_KINDS: readonly { kind: 'iron' | 'mithril'; fromDepth: number }[] = [
  { kind: 'iron', fromDepth: 2 },
  { kind: 'mithril', fromDepth: 5 },
];
/** Nodes in the seam vein, both ends included (OWNER OPEN). */
export const MINE_SEAM_NODES_MIN = 8;
export const MINE_SEAM_NODES_MAX = 10;
/** Start cells caveGen tries for the seam vein before it keeps a shorter one (generation only, not a balance number). */
export const MINE_SEAM_TRIES = 8;
/** The balance gate (docs/PLAN-MINE-CAVES.md R1): cave ore per focused hour stays within this share of the old dig mine's (caveSim). */
export const CAVE_ORE_BAND = 0.15;
/** A cave floor's size in blocks. */
export const CAVE_COLS = 40;
export const CAVE_ROWS = 40;
/** Caves per floor (the entry cave included), joined by open tunnels CAVE_TUNNEL_WIDTH blocks wide. */
export const CAVE_POCKETS_MIN = 3;
export const CAVE_POCKETS_MAX = 5;
export const CAVE_TUNNEL_WIDTH = 2;
/** Cave chambers are this much wider than the dig mine's (mineCaves.json size x this): open caves, not pockets in rock. */
export const CAVE_SIZE_SCALE = 1.5;
/** One non-entry cave reaches at least this many blocks (Manhattan) from the spawn (rolled again, else a fallback cave). */
export const CAVE_FAR_DIST = 20;
/** Nodes per floor cell: CAVE_NODE_FILL + CAVE_NODE_FILL_PER_DEPTH per depth past 1, at most CAVE_NODE_FILL_MAX. */
export const CAVE_NODE_FILL = 0.16;
export const CAVE_NODE_FILL_PER_DEPTH = 0.01;
export const CAVE_NODE_FILL_MAX = 0.26;
/** The ore share of the nodes: CAVE_ORE_SHARE + CAVE_ORE_SHARE_PER_DEPTH per depth past 1, at most CAVE_ORE_SHARE_MAX (balance knob R1). */
// MINE CAVES slice 3: raised from 0.15 / max 0.35 so a focused cave hour gives the old dig mine's ore (caveSim: was -17..-23%, now about +-3%).
// D4 M1 (14 Dec, owner): holding must never give less ore than before, so the share stays; the timed double counts on plain rock and
// geodes only, never on an ore node (minePlay.test guards the perfect-rhythm end inside +-CAVE_ORE_BAND of the held cave).
export const CAVE_ORE_SHARE = 0.27;
export const CAVE_ORE_SHARE_PER_DEPTH = 0.02;
export const CAVE_ORE_SHARE_MAX = 0.47;
/** A placed node grows a clump of 1 to 2 more of its kind next to it with this chance. */
export const CAVE_CLUMP_CHANCE = 0.3;
/** No node within this many blocks (Manhattan) of the spawn. */
export const CAVE_NODE_SPAWN_CLEAR = 2;
/** The ladder rock lies at a walking distance of at least this share of the farthest floor cell. */
export const CAVE_LADDER_FAR_FRAC = 0.5;
/** Depth 1: at least this many copper or coal nodes within CAVE_FIRST_ORE_RADIUS blocks of the spawn (first visit). */
export const CAVE_FIRST_ORE = 3;
export const CAVE_FIRST_ORE_RADIUS = 4;
/** Cave-in tiles only from this depth on. */
export const CAVE_CAVEIN_FROM_DEPTH = 2;
/** The ladder hint (glint + HUD arrow) starts after this many nodes broken on the depth (depth 1: LADDER_HINT_NODES_FIRST), after
 *  LADDER_PITY_MS on the depth, or when every enemy of the floor is dead. */
export const LADDER_HINT_NODES = 10;
export const LADDER_HINT_NODES_FIRST = 4;
export const LADDER_PITY_MS = 180_000;
/** GP3-8 LODE VEINS: from CAVE_LODE_FROM_DEPTH one connected vein of CAVE_LODE_MIN..CAVE_LODE_MAX ore nodes of ONE kind per floor (two from depth CAVE_LODE_TWO_FROM). They come OUT OF the floor's ore budget (same ore per hour, only laid out as a vein you can follow). */
export const CAVE_LODE_FROM_DEPTH = 2;
export const CAVE_LODE_TWO_FROM = 6;
export const CAVE_LODE_MIN = 5;
export const CAVE_LODE_MAX = 8;
/** A vein is cheaper to mine than the same ore spread out (no detours), so it uses this much more of the floor ore budget per node (keeps the caveSim ore/h gate where it was). */
export const CAVE_LODE_BUDGET_MULT = 1.2;
/** GP3-8 CAVE GUARDIAN: every CAVE_GUARDIAN_EVERY-th depth (5, 10) a skeleton with CAVE_GUARDIAN_HP_MULT x hp stands by the ladder rock; the rock cannot be dug while it lives. 3 fixed phases by hp left (CAVE_GUARDIAN_PHASE_AT); entering phase 2 and 3 calls CAVE_GUARDIAN_ADDS slimes. The reward is ONE roll of the existing skeleton loot table (no gems, no gold). */
export const CAVE_GUARDIAN_EVERY = 5;
export const CAVE_GUARDIAN_KIND: EnemyKind = 'skeleton';
export const CAVE_GUARDIAN_HP_MULT = 3;
export const CAVE_GUARDIAN_PHASE_AT: readonly [number, number] = [2 / 3, 1 / 3];
export const CAVE_GUARDIAN_ADDS = 2;
/** The warden winds up this much longer than a plain skeleton (ms): 1.1 s in all, a blow you can read and step out of. */
export const CAVE_GUARDIAN_WINDUP_PLUS_MS = 450;

// ---------- D4 MINE PLAY (owner 14 Dec, docs/PLAN-DEPTH-14DEC.md Mine M1 + M2; NOTES D4 MINE PLAY). Every number: PROPOSAL (OWNER OPEN). ----------
/** M1 PICK RHYTHM kill switch: false = every swing counts once again (holding is never changed by it). */
export const PICK_RHYTHM_ENABLED = true;
/** M1: a FRESH tap (not a held repeat) this many ms before the pickaxe is ready, up to PICK_RHYTHM_LATE_MS after, is a TIMED tap
 *  (shared/src/dungeon/pickRhythm.ts). PROPOSAL (OWNER OPEN). */
export const PICK_RHYTHM_EARLY_MS = 120;
export const PICK_RHYTHM_LATE_MS = 100;
/** M1: a timed swing on plain rock or a geode counts this many times (still ONE block per swing; never on an ore node). PROPOSAL (OWNER OPEN). */
export const PICK_RHYTHM_MULT = 2;
/** M2 FINDS IN THE ROCK kill switch (rockFinds.ts): false = cave floors are laid out without geodes, gas, fossils or crates. */
export const ROCK_FINDS_ENABLED = true;
/** M2 GEODE: a floor's rare node (crystal, gold vein, diamond) is a geode with this chance. It opens after this many
 *  swings, held or tapped, whatever the pickaxe (owner 30 Dec: 'why can a geode not break'; it was 3 timed taps only); a timed tap counts
 *  PICK_RHYTHM_MULT times. It gives the same rare item (out of the floor's own rare roll, nothing extra). */
export const GEODE_CHANCE = 0.6;
export const GEODE_HITS = 6;
/** M2 GAS POCKET: from this depth, 0 to GAS_MAX per floor, hidden in a plain stone node (a faint green fleck). Breaking it hisses for
 *  GAS_TELL_MS; whoever still stands within GAS_RADIUS_PX of it then takes GAS_DAMAGE. PROPOSAL (OWNER OPEN). */
export const GAS_FROM_DEPTH = 2;
export const GAS_MAX = 2;
export const GAS_TELL_MS = 1200;
export const GAS_RADIUS_PX = 56;
export const GAS_DAMAGE = 3;
/** M2 FOSSIL: 0 to FOSSIL_MAX stone nodes per floor show a bone print; broken they give FOSSIL_BONE bone (no ore, no gem). PROPOSAL (OWNER OPEN). */
export const FOSSIL_MAX = 1;
export const FOSSIL_CHANCE = 0.5;
export const FOSSIL_BONE = 1;
/** M2 BURIED CRATE: from this depth, with this chance one dirt node holds a crate (CRATE_HITS hits) packed with the ore of CRATE_NODES
 *  ordinary ore nodes of the floor, which turn to plain stone (the same ore per floor, only bundled; no gem roll). PROPOSAL (OWNER OPEN). */
export const CRATE_FROM_DEPTH = 2;
export const CRATE_CHANCE = 0.5;
export const CRATE_NODES = 3;
export const CRATE_HITS = 4;
/** Finds stay this many blocks (Manhattan) from the spawn (gas never greets a newcomer). */
export const FINDS_SPAWN_CLEAR = 4;

// ---------- D12 MINE 2 (docs/PLAN-DEPTH-14DEC.md Mine M3 + M4; NOTES D12 MINE 2). Rates: manager's pick 15 Dec, PROPOSAL (OWNER OPEN). ----------
/** M3 DEEP BANDS kill switch (mineBands.ts): false = plain stone drops only its stone, no vaults. */
export const MINE_BANDS_ENABLED = true;
/** M3: a band of depths whose plain STONE nodes drop a building block (the existing blocks.json ids) with `chance` per stone broken
 *  (a seeded roll per cell, instead of the stone's own filler drop). Never a gem. The last band runs on past depth 10. PROPOSAL (OWNER OPEN). */
export const MINE_DEEP_BANDS: readonly { from: number; to: number; name: string; block: 'marble' | 'quartz' | 'obsidian'; chance: number }[] = [
  { from: 4, to: 6, name: 'Marble band', block: 'marble', chance: 0.03 },
  { from: 7, to: 8, name: 'Quartz band', block: 'quartz', chance: 0.015 },
  { from: 9, to: 999, name: 'Obsidian band', block: 'obsidian', chance: 0.012 },
];
/** M4 CRACKED WALL + VAULT: from VAULT_FROM_DEPTH (a band depth), with VAULT_CHANCE a floor has one notch in its bedrock wall that is
 *  a cracked stone wall (VAULT_WALL_HITS hits); behind it a 2 x 2 vault opens holding VAULT_BLOCKS_MIN..MAX of the band's block. PROPOSAL (OWNER OPEN). */
export const VAULT_FROM_DEPTH = 4;
export const VAULT_CHANCE = 0.35;
export const VAULT_WALL_HITS = 5;
export const VAULT_BLOCKS_MIN = 2;
export const VAULT_BLOCKS_MAX = 3;

// ---------- BIG-MINE-1 (18 Dec; docs/ROADMAP.md BIG-MINE-1, NOTES BIG-MINE-1). Items only, never gems or gold. PROPOSAL (OWNER OPEN). ----------
/** RT3 SEAM BONUS: breaking the LAST node of today's seam vein pays this once per floor (by the seam's ore kind), as ground loot. */
export const MINE_SEAM_BONUS: Readonly<Record<'iron' | 'mithril', { readonly item: string; readonly qty: number }>> = {
  iron: { item: 'iron_bar', qty: 1 },
  mithril: { item: 'mithril_bar', qty: 1 },
};
/** THE LANTERN HOLLOW (mineHollow.ts): a cave visit started with this on has ONE more floor after DIG_DEPTH_MAX: a quiet round chamber,
 *  no mobs, no hazards, a ring of lanterns round an old miners' chest. Kill switch (a run started with it off ends at DIG_DEPTH_MAX). */
export const MINE_HOLLOW_ENABLED = true;
/** Lanterns in the ring (one is picked per visit, seeded). A tap flips a lantern and its two ring neighbours; never a multiple of 3, so
 *  every start can be solved. */
export const MINE_HOLLOW_LANTERNS: readonly number[] = [5, 7];
/** The chamber's radius in blocks (a disc inside the bedrock). */
export const MINE_HOLLOW_RADIUS = 6;
/** Hits the chest takes once every lantern burns. */
export const MINE_HOLLOW_CHEST_HITS = 3;
/** What the chest holds: SURE, the same every time (items only, never gems or gold). */
export const MINE_HOLLOW_CHEST: readonly { readonly item: string; readonly qty: number }[] = [
  { item: 'mithril_bar', qty: 1 },
  { item: 'crystal', qty: 1 },
  { item: 'obsidian', qty: 1 },
];
/** RT5 PUZZLE POCKET (minePocket.ts, BIG-MINE-1): on a cave depth from MINE_POCKET_FROM_DEPTH to DIG_DEPTH_MAX, with this seeded chance
 *  a 5 x 5 open nook of the caves holds a small ring of MINE_POCKET_LANTERNS cold lanterns round a miners' chest (the hollow's rule:
 *  a tap flips a lantern and its two ring neighbours). Every lantern lit = the chest opens and pays MINE_POCKET_CHEST: SURE, items only,
 *  never gems or gold. Kill switch MINE_POCKET_ENABLED (a visit started with it off has no pockets). PROPOSAL (OWNER OPEN). */
export const MINE_POCKET_ENABLED = true;
export const MINE_POCKET_FROM_DEPTH = 2;
export const MINE_POCKET_CHANCE = 0.3;
/** Four lanterns (never a multiple of 3, so every start solves; one fewer than the hollow's smallest ring: the pocket teaches it). */
export const MINE_POCKET_LANTERNS = 4;
/** No closer to the spawn than this (blocks, Manhattan), so the nook is found, not handed over. */
export const MINE_POCKET_SPAWN_CLEAR = 6;
export const MINE_POCKET_CHEST: readonly { readonly item: string; readonly qty: number }[] = [
  { item: 'crystal', qty: 1 },
  { item: 'copper_ore', qty: 1 },
  { item: 'coal', qty: 1 },
];
/** M-G MINE CRITTERS (mineCritters.ts): a slime or bat killed in the mine drops, with this chance, ONE mine find (the forge's pick
 *  fittings use them). Items only, never gems or gold; no new item. Kill switch MINE_CRITTERS_ENABLED. PROPOSAL (OWNER OPEN). */
export const MINE_CRITTERS_ENABLED = true;
export const MINE_CRITTER_DROP_CHANCE = 0.3;
/** What each mine critter may carry (weights; an entry counts only from its depth on). On a deep band depth the band's block
 *  (marble, quartz, obsidian) joins with MINE_CRITTER_BAND_WEIGHT. Other kinds use 'slime'. */
export const MINE_CRITTER_FINDS: Readonly<Record<'slime' | 'bat', readonly { readonly item: string; readonly fromDepth: number; readonly weight: number }[]>> = {
  slime: [
    { item: 'bone', fromDepth: 1, weight: 3 },
    { item: 'crystal', fromDepth: 3, weight: 1 },
  ],
  bat: [
    { item: 'bone', fromDepth: 1, weight: 2 },
    { item: 'crystal', fromDepth: 2, weight: 2 },
  ],
};
export const MINE_CRITTER_BAND_WEIGHT = 1;

// ---------- M3 WALL VEINS (22 Dec, vault 'Mijn opnieuw' M3; shared/src/dungeon/wallVein.ts). Manager's numbers, held by the caveSim gate. ----------
/** Kill switch: false = floors without veins in the wall. */
export const WALL_VEINS_ENABLED = true;
/** Veins per floor from a depth on. */
export const WALL_VEINS_PER_FLOOR: readonly { readonly from: number; readonly n: number }[] = [
  { from: 1, n: 1 },
  { from: 4, n: 2 },
  { from: 9, n: 3 },
];
/** Cells before the fork, then the cells of the firm side and of the rich side (its last one is the heart). */
export const WALL_TRUNK = 2;
export const WALL_FIRM = 2;
export const WALL_RICH = 3;
/** The rich side's ore from a depth on (mithril needs the steel pickaxe; the firm side is always diggable). */
export const WALL_RICH_KINDS: readonly { readonly from: number; readonly kind: 'iron' | 'mithril' }[] = [
  { from: 1, kind: 'iron' },
  { from: 5, kind: 'mithril' },
];
/** Extra ore in the heart. */
export const WALL_HEART_ORE = 2;
/** Ordinary ore nodes of the floor that turn to stone per vein, so an hour of digging pays the same ore. */
export const WALL_BUDGET = 5;
/** Loose ore nodes a floor always keeps, however many veins it has. */
export const WALL_LOOSE_KEEP = 4;
/** ms the loose roof's tell lasts longer than a floor crack's (a narrow place needs a moment more to step back). */
export const WALL_LOOSE_TELL_MS = 300;
/** Placing: this far from the spawn and from each other (blocks, Manhattan); the floor's first vein is one of the nearest few. */
export const WALL_SPAWN_CLEAR = 3;
export const WALL_VEIN_GAP = 9;
export const WALL_NEAR_PICK = 4;

// ---------- VEIN HEARTS (26 Dec, vault 'Diepte bos mijn crypte' step 3; shared/src/dungeon/veinHeart.ts). Held by the caveSim gate in veinHeart.test.ts. ----------
/** Kill switch: false = big veins without a heart (a visit started with it on keeps its hearts). */
export const VEIN_HEARTS_ENABLED = true;
/** From this depth, in every group of at least this many touching ore nodes of one kind (the lodes and today's seam are such groups). */
export const VEIN_HEART_FROM_DEPTH = 2;
export const VEIN_HEART_MIN = 5;
/** Extra ore in the heart, whether you take it first or last. */
export const VEIN_HEART_ORE = 2;
/** Loose ore nodes that turn to stone per heart, on average (a node holds about 1.5 ore), so the extra comes out of the floor's own ore. */
export const VEIN_HEART_BUDGET = 4 / 3;
/** Floor cells of the colour trail that leads to the heart. */
export const VEIN_HEART_TRAIL = 9;

// ---------- ORE SIZES (26 Dec, owner: ores in different sizes; shared/src/dungeon/oreSize.ts). Held by the caveSim gate in oreSize.test.ts. ----------
/** Kill switch: false = every ore node is normal (a visit started with sizes keeps them). */
export const ORE_SIZES_ENABLED = true;
/** share = the part of the ore nodes, hits = x the kind's own hits (rounded). A small one pays the least its kind can (1 ore) and its gem rolls
 *  count `gems` of the time; a big one rolls ore and gems twice. The small share stays 3 x the big one: then the hour pays the same. */
export const ORE_SIZE_SMALL = { share: 0.45, hits: 0.6, gems: 2 / 3 } as const;
export const ORE_SIZE_BIG = { share: 0.15, hits: 1.8, rolls: 2 } as const;

// ---------- ORE NATURES (2 Jan, vault 'Diepte bos mijn crypte' idea 2; shared/src/dungeon/oreNature.ts). Held by the caveSim gate in oreNature.test.ts. ----------
/** Kill switch: false = every ore digs the same. */
export const ORE_NATURES_ENABLED = true;
/** COPPER: every next copper swing within KEEP_MS of the last one comes this much sooner (a share of the pickaxe's cooldown: 50 ms, one game tick, so
 *  every step is felt), up to MAX steps: 400, 350, 300, 250 ms. */
export const COPPER_STREAK_STEP = 0.125;
export const COPPER_STREAK_MAX = 3;
export const COPPER_STREAK_KEEP_MS = 1600;

// ---------- SILVER, GOLD, COBALT (24 Dec, owner: tiers between iron and mithril; shared/src/dungeon/mineMetals.ts) ----------
/** This share of a cave floor's loose COAL veins is one of these metals instead. Only coal gives way: copper, iron and mithril stay as they were. */
export const METAL_SHARE = 0.4;
/** The metals: the first depth, the weight there and the change per depth below it (silver high up, cobalt deep down). */
export const METAL_WEIGHTS: readonly { readonly kind: 'silver' | 'gold_rock' | 'cobalt'; readonly from: number; readonly weight: number; readonly perDepth: number }[] = [
  { kind: 'silver', from: 2, weight: 6, perDepth: -0.5 },
  { kind: 'gold_rock', from: 3, weight: 3, perDepth: 0.5 },
  { kind: 'cobalt', from: 4, weight: 2, perDepth: 1 },
];

// ---------- M4 CAPS (22 Dec, vault 'Mijn opnieuw' M4; shared/src/dungeon/caveCaps.ts) ----------
/** Kill switch: false = no mushrooms to pick. */
export const CAPS_ENABLED = true;
/** Chance per floor of a brown cap at depth 1-3, of one more in a Mushroom Grotto (depth 1-6), and of a glowcap in the quartz band. */
export const CAP_CHANCE = 0.4;
export const CAP_GROTTO_CHANCE = 0.6;
export const CAP_GLOW_CHANCE = 0.3;
/** A picked cap also gives its spore with this chance. */
export const CAP_SPORE_CHANCE = 0.25;

// ---------- TWO SHAFTS (23 Dec; vault 'Mijn opnieuw' M6; shared/src/dungeon/mineShafts.ts). Manager's numbers, held by the caveSim gate in
// mineShafts.test.ts (every shaft inside +-CAVE_ORE_BAND of a plain floor, the mix too). ----------
/** Kill switch: false = the ladder leads to a plain floor, as before (a visit started with it on keeps its shafts). */
export const MINE_SHAFTS_ENABLED = true;
/** WARM SPRING (calm): this share of max hp back on arrival, no monsters but a warden, no loose floor; this share of the loose ore is stone. */
export const SHAFT_SPRING_HEAL = 0.4;
export const SHAFT_SPRING_ORE_LESS = 0.35;
/** MUSHROOM DRIFT (calm): caps to pick on top of the floor's own, only slimes (this many more); a share of the loose ore is stone. */
export const SHAFT_GROVE_CAPS = 2;
export const SHAFT_GROVE_SLIMES = 1;
export const SHAFT_GROVE_ORE_LESS = 0.3;
/** ORE LODE (bold): this share of the floor's other ore is the shaft's ore instead (copper and iron: always more than half of all the ore),
 *  this many stones are that ore too, and this many cave-in tiles more. */
export const SHAFT_LODE_SHARE: Readonly<Record<'copper' | 'iron' | 'mithril', number>> = { copper: 0.75, iron: 0.6, mithril: 0.35 };
export const SHAFT_LODE_MORE = 2;
export const SHAFT_LODE_CAVEINS = 7;
/** The ores a lode can be, from a depth on (mithril only for a pickaxe that breaks it). */
export const SHAFT_LODE_KINDS: readonly { readonly kind: 'copper' | 'iron' | 'mithril'; readonly from: number }[] = [
  { kind: 'copper', from: 2 },
  { kind: 'iron', from: 2 },
  { kind: 'mithril', from: 5 },
];
/** CRYSTAL RIFT (bold): crystals on top of the floor's rares, this many bats more; a share of the loose ore is stone. */
export const SHAFT_RIFT_CRYSTALS = 2;
export const SHAFT_RIFT_BATS = 3;
export const SHAFT_RIFT_ORE_LESS = 0.2;
/** OLD WORKS (bold): buried crates, each packed with the ore of up to this many of the floor's own nodes; this many skeletons more. */
export const SHAFT_WORKS_CRATES = 2;
export const SHAFT_WORKS_HOLDS = 4;
export const SHAFT_WORKS_SKELETONS = 2;

// ---------- EVERY RUN ANOTHER MINE (26 Dec, owner; shared/src/dungeon/mineVariety.ts and cavePlans.ts). Held by the caveSim gate in mineVariety.test.ts. ----------
/** Kill switch: false = the rolled caves on every floor, as before (a visit started with variety keeps it). */
export const MINE_VARIETY_ENABLED = true;
/** The shapes of a cave floor, their weight, and the run mood that sees them twice as often. */
export type MineShape = 'mixed' | 'cavern' | 'warren' | 'isles' | 'gallery' | 'ring';
export const MINE_SHAPE_WEIGHTS: Readonly<Record<MineShape, { weight: number; mood?: 'flooded' | 'mushroom' | 'crystal' | 'works' | 'dark' }>> = {
  mixed: { weight: 2, mood: 'crystal' },
  cavern: { weight: 2, mood: 'mushroom' },
  warren: { weight: 2, mood: 'dark' },
  isles: { weight: 2, mood: 'flooded' },
  gallery: { weight: 2, mood: 'works' },
  ring: { weight: 2 },
};
/** A drawn plan's rock pillars and middles are water with this chance (always in a flooded run). */
export const MINE_WET_CHANCE = 0.2;
/** How often a corner of a drawn cave is rounded off, and rock beside it opened (per open side). */
export const MINE_PLAN_ROUND_OFF = 0.55;
export const MINE_PLAN_WIDEN = 0.16;
/** The node budget of a drawn floor counts its cells as this many plus a share of its own size: a wide cavern is roomy, not richer. */
export const MINE_PLAN_CELLS = { base: 390, share: 0.35 } as const;
/** How a floor's ore lies: weights. 'vein' and 'scatter' weigh the same, so big and small ore level out. */
export const MINE_DAY_WEIGHTS = { even: 4, vein: 2, scatter: 2, one: 2 } as const;
/** 'vein': the one great vein (nodes); 'one': how much more its ore weighs. */
export const MINE_DAY_VEIN: readonly [number, number] = [10, 13];
export const MINE_DAY_ONE_MULT = 6;
/** The shares of small and big ore on those days (other days: ORE_SIZE_SMALL and ORE_SIZE_BIG). */
export const MINE_DAY_SIZES: Readonly<Partial<Record<'even' | 'vein' | 'scatter' | 'one', { small: number; big: number }>>> = { vein: { small: 0.2, big: 0.25 }, scatter: { small: 0.7, big: 0.05 } };
/** A special floor: from this depth, with this chance, by these weights. */
export const MINE_SPECIAL_FROM_DEPTH = 2;
export const MINE_SPECIAL_CHANCE = 0.22;
export const MINE_SPECIAL_WEIGHTS = { camp: 3, nook: 3, caps: 2, dark: 2 } as const;
/** The mushroom floor: caps to pick, and the ore nodes that give way to them. The nook: how many of the floor's ore nodes move into it. */
export const MINE_SPECIAL_CAPS = 4;
export const MINE_SPECIAL_CAPS_ORE_LESS = 2;
export const MINE_SPECIAL_NOOK_ORE = 4;
