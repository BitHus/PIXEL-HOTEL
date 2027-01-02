// The state of one dungeon run (brief section 10), plain data. A run is advanced only by
// step.ts step(run, inputs, dtMs, rng). Positions are world px (x right, y down); the map is made
// of DUNGEON_BLOCK px blocks.
// Step 9c: a mine visit is a DungeonRun too (place 'mine'): the same blocks, step() and ticks, with
// rocks instead of chests, the lantern timer instead of an exit, and pickaxe swings.

import {
  BOSS_PHASES_ENABLED,
  FIGHT2_PACKS_ENABLED,
  CACHES_ENABLED,
  MINE_TALLY_ENABLED,
  TRAPS_ENABLED,
  type BossMoveId,
  DUNGEON_ROUND,
  DUNGEON_ROUNDS,
  DIG_DEPTH_MAX,
  MINE_HOLLOW_ENABLED,
  MINE_POCKET_ENABLED,
  MINE_SHAFTS_ENABLED,
  MINE_VARIETY_ENABLED,
  ORE_SIZES_ENABLED,
  VEIN_HEARTS_ENABLED,
  MINE_LANTERN_MS,
  PLAYER_ATTACK_COOLDOWN_MS,
  PLAYER_BASE_ATTACK_MAX,
  PLAYER_BASE_ATTACK_MIN,
  type DuoId,
  type EnemyKind,
  type RockKind,
} from '../config.ts';
import type { Drop } from '../drops.ts';
import { ownedArmor, ownedPickaxe, ownedWeapon } from '../gear.ts';
import { pickFitOf } from '../pickUpgrades.ts';
import { mineWearOf, type MineWear } from '../mineGear.ts';
import { attackBonusAt, levelForXp, maxHpAt } from '../levels.ts';
import { attackCooldownOf, maxHpScaled, runBagSlotsOf } from '../skillRules.ts';
import { effective, type Bonuses } from '../stats.ts';
import type { Rank, FoodId, GearId, MaterialId, Point } from '../types.ts';
import { generateFloor, generateMine, type FloorPlan } from './generate.ts';
import { generateCaveFloor, maskWater } from './caveGen.ts';
import { mineSpecialOf, withSpecial, type MineDay, type MineSpecial } from './mineVariety.ts';
import type { MineShape } from '../config/mine.ts';
import { withPocket } from './minePocket.ts';
import { withVeinHearts, type VeinHeart } from './veinHeart.ts';
import { withOreSizes } from './oreSize.ts';
import { withWallVeins, type WallVein } from './wallVein.ts';
import { withCaps, type CapKind } from './caveCaps.ts';
import { applyDodge } from './dodgeSpawn.ts';
import { applyElders } from './elders.ts';
import { applyLibraryFoes } from './libraryFoes.ts';
import { applyCryptMobs, applyMineMobs } from './moreMobs.ts';
import { applyNewMobs } from './newMobs.ts';
import { applySmash } from './cryptLife.ts';
import { packFight, spreadFight } from './cryptFight.ts';
import { pairUp } from './duos.ts';
import { startPacks, type PackState } from './fight2Packs.ts';
import type { FoeMove, FoeMoveKind } from './foeMoves.ts';
import { floorShrine, type BoonId, type ShrineState } from './shrine.ts';
import { watcherSeed, type BossState } from './bossPhases.ts';
import { floorTraps, type TrapKind, type TrapState } from './traps.ts';
import type { Loot } from './loot.ts';
import type { PlainChestId } from '../plainChests.ts';
import { startCacheFloor, type CacheState } from './caches.ts';
import type { MineShaft, ShaftId } from './mineShafts.ts';
import { runeFloorOf, type GatePick, type GateState } from './gateChoice.ts';
import { lockChest } from './floorFinds.ts';
import type { CryptFind, FloorShape } from '../config/cryptVariety.ts';
import { floorRunes, noRunes, type RuneState } from './runeGate.ts';
import { withTally, type MineTally } from './mineTally.ts';
import { withMetals } from './mineMetals.ts';
import type { MineHollow } from './mineHollow.ts';
import { startPouches, type PouchState } from './minePouch.ts';
import type { SurpriseTier } from '../config/surprise.ts';
import { applyTwist, getDailyTwist } from './dailyTwists.ts';
import { generateDigMine, type DigPlan } from './mineGen.ts';
import type { MineBlockId } from './mineBlocks.ts';
import type { BugId } from '../bugTypes.ts';
import { calmFloor, type MineBug } from './mineBugs.ts';

export type DungeonBlock = 'floor' | 'wall';
export type DungeonRoundId = 1 | 2;

/** A rectangle in blocks. */
export interface BlockRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A prop or landmark on a floor block (DG1). kind is a string the client draws; solid ones are also wall blocks. */
export interface DecorProp {
  id: number;
  kind: string;
  c: number;
  r: number;
  solid: boolean;
}

/** A corridor joining two main rooms (indexes into map.rooms); cells are the corridor blocks (DG1). */
export interface MapLink {
  a: number;
  b: number;
  cells: { c: number; r: number }[];
}

/** What a main room is (DG1): its template and theme id. */
export interface RoomInfo {
  template: string;
  theme: string;
}

/** One floor's layout. Never changed after it is generated. */
export interface DungeonMap {
  seed: number;
  /** 1-based floor number. */
  n: number;
  round: DungeonRoundId;
  /** Size in blocks. */
  cols: number;
  rows: number;
  /** Row-major, cols * rows. */
  blocks: DungeonBlock[];
  /** The rooms, in blocks; rooms[0] is the spawn room. */
  rooms: BlockRect[];
  /** Where the player starts, world px (the middle of a block in the spawn room). */
  spawn: Point;
  /** The exit block, in block coordinates. */
  exit: { c: number; r: number };
  // Optional (DG1): runs saved before it have none of these and still load and play.
  /** The corridors between rooms, with the loops (crypt only). */
  links?: MapLink[];
  /** Nooks, secrets and the vault outside the bounding rects (they are floor; the fog must show them). */
  extras?: BlockRect[];
  /** Props and landmarks (decor kinds are strings; the client draws them). */
  decor?: DecorProp[];
  /** OA-9: the blocks that hold a chest (a wall torch never burns above one). Set by generateFloor; old runs have none. */
  chestBlocks?: { c: number; r: number }[];
  /** Template and theme of every main room, same order as rooms. */
  roomInfo?: RoomInfo[];
  // EVERY RUN DIFFERENT (26 Dec, only in a run started varied): the floor's shape, its gap (cells that are wall to the rules and open to the eye), its find room.
  shape?: FloorShape;
  pits?: number[];
  find?: { kind: CryptFind; room: number };
  /** MG-3: the dig mine's cave (the blocks there are diggable: see DungeonRun.dig). */
  dig?: boolean;
  /** J5: the dig mine's cave type per room (mineCaves.json ids, same order as rooms; the client may light them). Old runs have none. */
  caveTypes?: string[];
  /** MINE CAVES: a cave floor (also dig: true). Old runs have none. */
  cave?: boolean;
}

/** A cave-in tile of the dig mine: armed (looks cracked-free), cracking (the tell, DIG_CAVEIN_TELL_MS), fallen (done). */
export interface DigHazard {
  c: number;
  r: number;
  /** D4 M2: 'gas' = a broken gas pocket (starts cracking = hissing; hurts within GAS_RADIUS_PX when it bursts). */
  kind: 'cavein' | 'gas';
  state: 'armed' | 'cracking' | 'fallen';
  /** ms of the tell left while cracking. */
  crackMs: number;
  /** M3: the loose roof of a wall vein's rich side (shown from the start; its tell lasts WALL_LOOSE_TELL_MS longer). */
  loose?: true;
}

/** The dig mine's changing state (MG-3), plain JSON data (a saved run keeps it). The map's blocks say floor or wall; kinds say what a wall block is. */
export interface DigState {
  /** 1-based depth (the run's floor). */
  depth: number;
  /** Row-major, cols * rows: the kind of a solid block, '' where it is open floor. */
  kinds: (MineBlockId | '')[];
  /** Hits taken so far by blocks being dug (cell index -> hits). */
  hits: Record<number, number>;
  hazards: DigHazard[];
  /** Cell indexes of the rare blocks of this floor (they glint). */
  rare: number[];
  /** Counts every change of kinds, hits or hazards (the view redraws when it moves). */
  rev: number;
  /** Blaster: the swings made this visit (every Nth also breaks the stone and dirt around). */
  swings?: number;
  /** J6: the run time (ms) this depth began (the portal pity timer counts from it). Missing = 0 (depth 1, or an older saved run). */
  enteredMs?: number;
  // MINE CAVES (docs/PLAN-MINE-CAVES.md): set only on a cave floor; a saved run without them stays an old dig run.
  /** A cave floor (caveGen.ts): nodes stand on open floor and the exit is the ladder under one rock. */
  cave?: boolean;
  /** The cell (row * cols + col) of the rock that hides the ladder down (= map.exit; 'wall' until it breaks). */
  ladder?: number;
  /** Nodes (rocks and ore) broken by swings on this depth (the ladder hint counts them). */
  broken?: number;
  /** MINE CAVES slice 3: plain rock nodes broken this visit not yet paid as xp (xp.json rocks: every 5 = 1 xp; the rest carries over). */
  rocksXp?: number;
  /** Enemies the floor started with (killing them all starts the ladder hint; 0 = never by kills). */
  mobs?: number;
  /** GP3-8: the connected ore veins of this floor (cell lists, 5 to 8 nodes of one kind each; the client may glow them). */
  lodes?: number[][];
  /** RT3 TODAY'S SEAM: the seam vein's cells on the seam depth (also one of `lodes` when long enough); missing = no seam here. */
  seam?: number[];
  /** GP3-8: the cave guardian (every 5th depth): its enemy id and phase 1..3 (guardianStep advances it); `done` once it fell. */
  guardian?: { id: number; phase: 1 | 2 | 3; done?: boolean };
  /** D4 M2 FINDS IN THE ROCK (rockFinds.ts): what a node hides (cell -> find); missing = none (older floors and runs). */
  finds?: Record<number, RockFind>;
  /** MINE FLOOR TALLY (mineTally.ts): this cave floor's ore veins to clear and whether its bonus was paid; missing = no tally. */
  tally?: MineTally;
  /** BIG-MINE-1 SEAM BONUS (mineSeam.ts): today's seam vein on this floor was fully broken and its bonus paid (never twice). */
  seamPaid?: true;
  /** BIG-MINE-1 THE LANTERN HOLLOW (mineHollow.ts): the floor past the last depth: its lantern ring (cells in ring order), the chest cell,
   *  a flavour line index, and `open` once every lantern burned (the chest then breaks like a node). Missing = an ordinary floor. */
  hollow?: MineHollow;
  /** M3 WALL VEINS (wallVein.ts): the veins that run into the rock; their cells ahead are 'bedrock' in kinds until they come free. Missing = none. */
  walls?: WallVein[];
  /** VEIN HEARTS (veinHeart.ts): the big veins whose heart still stands; missing = a visit without them (older saved runs too). */
  hearts?: VeinHeart[];
  /** ORE SIZES (oreSize.ts): the small and big ore nodes by cell (not listed = normal); missing = a visit without them (older saved runs too). */
  sizes?: Record<number, 'small' | 'big'>;
  /** EVERY RUN ANOTHER MINE (cavePlans.ts, mineVariety.ts): the floor's shape, how its ore lies, its special and its water ('bedrock' in kinds: a wall
   *  to every rule, drawn as water). Missing = a rolled floor as before. */
  shape?: MineShape;
  day?: MineDay;
  special?: MineSpecial;
  water?: number[];
  /** TWO SHAFTS (mineShafts.ts): the shaft the player took down to this floor; missing = a plain floor. */
  shaft?: MineShaft;
  /** THE CALM MINE (mineBugs.ts): the floor's insects (set = this floor has no foes, `mobs` then counts the insects it began with), and the
   *  great stone on the ladder of depth 5 and 10 (stage = how many times insects crawled out). Missing = a floor with foes, as before. */
  bugs?: MineBug[];
  great?: { cell: number; stage: 0 | 1 | 2 };
}

/** D4 M2: a geode (a rare node that takes GEODE_HITS swings; `taps` = the timed taps of a visit from before 30 Dec), a gas pocket, a fossil (bone), or a buried crate holding
 *  the ore of the nodes it took (`holds`: their kinds); D12 M4: a cracked wall hiding a vault (`cells`). */
export interface RockFind {
  kind: 'geode' | 'gas' | 'fossil' | 'crate' | 'vault' | 'cap';
  taps?: number;
  holds?: MineBlockId[];
  /** D12 M4 (kind 'vault', on the cracked wall): the bedrock cells of the hidden vault behind it (they turn to floor when it breaks). */
  cells?: number[];
  /** M4 (kind 'cap', on a dirt node; caveCaps.ts): the mushroom that grows there, picked by hand. */
  cap?: CapKind;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  /** A woken mimic: fights as a skeleton, gives MIMIC_XP and a golden chest's loot. */
  mimic: boolean;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  /** ms left in the attack wind-up (it flashes); 0 = not winding up. */
  windupMs: number;
  /** ms until it may start a new attack. */
  cooldownMs: number;
  /** Waypoints when chasing without line of sight. */
  path: Point[];
  /** ms until that path is found again. */
  repathMs: number;
  /** L7 (ranged.ts): the unit direction of the aim line (Ash Bowman) or of the charging beam (Laser Sentinel) while windupMs runs. */
  aim?: { dx: number; dy: number };
  /** L7: the bowman's aim line stopped following the player (the last BOWMAN_LOCK_MS of its wind-up). */
  aimLocked?: boolean;
  /** 3.2b TOMB RAM (newMobs.ts): a charge going on: px still to run along aim, whether it ends on a wall (then dazed), whether it hit already. */
  charge?: { leftPx: number; wall: boolean; hit: boolean };
  /** 3.2b TOMB RAM: ms it stays dazed after running into a wall (it does nothing). */
  dazedMs?: number;
  /** D2 CRYPT LIFE (cryptLife.ts, run.life only): a bat woke up (missing = asleep until the player comes near); a skeleton's lost head
   *  (it stumbles to it, ms = search time left, fumble = ms before it may put it back on); headDone = it already lost it once. */
  awake?: boolean;
  head?: { x: number; y: number; ms: number; fumble: number };
  headDone?: boolean;
  /** D17 CRYPT 3 (bossPhases.ts, run.bossPhases only): the Bone King's phase, the armour off, the move being wound up. Missing = phase 1. */
  boss?: BossState;
  /** C1 FIGHT 2 (fight2.ts, run.fight2 only): ms it still reels from a finisher: it neither walks nor attacks. Missing = not staggered. */
  staggerMs?: number;
  /** C6 (foeMoves.ts, run.foeMoves only): the blow it is making (foeMoves.ts). Missing = none. */
  move?: FoeMove;
  /** Blows of a row that already missed (twin ooze, mimic, bell keeper). Missing = not in a row. */
  hops?: number;
  /** LIBRARY FOES: which way round a Biting Book circles you. */
  turn?: 1 | -1;
  /** MORE MONSTERS (moreMobs.ts). hid: a mite that still is a rock, a worm under the floor. upMs: how long the worm stays up / the mite still runs.
   *  spot: where the worm comes up. vein: the node cell the beetle leads to. */
  hid?: true;
  upMs?: number;
  spot?: Point;
  vein?: number;
  /** Lid Warden: where the lid points (unit), and ms the lid is still knocked aside. */
  face?: { dx: number; dy: number };
  guardMs?: number;
  /** Bell Keeper: it rings (windupMs counts), it rang already, ms before it tries again. called: woken by a bell, it comes from any distance. */
  ringing?: true;
  rang?: true;
  bellWaitMs?: number;
  called?: true;
  /** C-C ELDER (elders.ts, a run started with elders): an old, bigger version of its kind (more hp, one harder hit, one changed move). */
  elder?: true;
  /** LIBRARY FOES: the kind this one replaced; it pays (xp, drop, gems) and counts in the Book as that. Missing (an older saved run) = as its own kind. */
  paysAs?: EnemyKind;
}

/** L7: an arrow in flight (ranged.ts). Plain data; it flies straight, a wall or solid prop ends it. */
export interface Shot {
  id: number;
  /** The enemy that shot it (it may be dead by now) and its kind (for the death screen). */
  ownerId: number;
  by: string;
  x: number;
  y: number;
  /** Unit direction and speed (px/s). */
  dx: number;
  dy: number;
  speed: number;
  /** The damage before armor (rolled when it was shot). */
  damage: number;
  /** px it may still fly. */
  leftPx: number;
  /** True once a roll's safe window let it pass through the player (it cannot hit any more). */
  spent?: boolean;
}

/** L7: a beam along a straight line (ranged.ts): a warning line from warnAt, burning from fireAt until endAt (run time ms). It hurts at most once. */
export interface Beam {
  id: number;
  /** The Laser Sentinel's enemy id (the beam ends when it dies), or minus the laser room emitter's id. */
  ownerId: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  warnAt: number;
  fireAt: number;
  endAt: number;
  /** The damage before armor. */
  damage: number;
  /** True once it hit (or was rolled through) in this firing. */
  hit?: boolean;
}

/** L7: a wall eye of a laser room: it fires along its line every periodMs (first at offsetMs), warnMs of warning line, then fireMs of beam. */
export interface BeamEmitter {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  periodMs: number;
  offsetMs: number;
  warnMs: number;
  fireMs: number;
  damage: number;
}

/** L7 DODGE ENEMIES: the changing state of a run started with the flag (missing = a run without them; every saved run before L7). */
export interface DodgeState {
  shots: Shot[];
  beams: Beam[];
  /** The laser room's wall eyes of this floor. */
  emitters: BeamEmitter[];
  /** The next shot / beam id. */
  nextId: number;
  /** Accessibility: aim and warning lines last TELEGRAPH_SLOW_MULT times longer. */
  slow?: boolean;
}

export type ChestKind = 'wooden' | 'golden';

/** D2 C3: a crate, urn or skull pile on a floor block (not solid). One tap breaks it. */
export interface Breakable {
  id: number;
  kind: 'crate' | 'urn' | 'skulls';
  x: number;
  y: number;
}

/** D2 C3: this floor's breakables; stash = the one holding the carved wooden chest (its id keeps the spore roll), null = all empty. */
export interface SmashState {
  items: Breakable[];
  stash: { breakableId: number; chestId: number } | null;
}

/** D2 M10: the landmark's two gifts. */
export type LandmarkPick = 'rest' | 'ward';

export interface Chest {
  id: number;
  kind: ChestKind;
  /** Looks like a wooden chest; turns into a skeleton when walked onto. */
  mimic: boolean;
  opened: boolean;
  /** The locked chest of a find room (floorFinds.ts): shut while one of these foes stands. */
  guards?: number[];
  x: number;
  y: number;
}

/** A rock in the mine (step 9c): broken after hitsLeft more hits; drops ore (and maybe a gem). */
export interface Rock {
  id: number;
  kind: RockKind;
  hitsLeft: number;
  x: number;
  y: number;
}

/** The crypt (the dungeon) or the mine. */
export type RunPlace = 'crypt' | 'mine';

/** One slot of the run bag: a stack of one material (up to MATERIAL_STACK_MAX) or one furniture item. */
export type BagItem = { kind: 'material'; id: MaterialId; qty: number } | { kind: 'furniture'; typeId: string };

export interface RunBag {
  /** At most RUN_BAG_SLOTS (the banked bag has no limit). */
  slots: BagItem[];
  /** Gold takes no slot. */
  gold: number;
  /** Gems (step BG4) take no slot either: collected pickups, kept on Leave, half lost on death (the mine keeps them). */
  gems: number;
}

/**
 * Gems lying on the floor (step BG4), collected within GEM_PICKUP_REACH. Not in the bag until then. Since 2 Dec a drop lies as GEM STACKS
 * (gemStacks: one pile per denomination gem, qty = its value) and piles fly to the player inside DROP_MAGNET_PX after DROP_PICKUP_DELAY_MS
 * (the OB-8 magnet). The optional fields are absent on older piles (they count as old enough and lying still).
 */
export interface GemPickup {
  id: number;
  x: number;
  y: number;
  qty: number;
  /** r.timeMs when it fell (the pickup delay runs from here). */
  bornMs?: number;
  /** True once the magnet pulls it (it keeps flying); vx, vy = its flight velocity (px/s). */
  fly?: boolean;
  vx?: number;
  vy?: number;
}

export interface RunPlayer {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  level: number;
  /** Total xp (the player's xp plus what this run gave so far). */
  xp: number;
  attackMin: number;
  attackMax: number;
  /** Armor: each enemy hit does this much less damage, but at least minDamage. */
  damageReduction: number;
  minDamage: number;
  /** Walk waypoints (world px), the next one first. */
  path: Point[];
  /** The enemy the player walks to and hits, or null. */
  targetEnemyId: number | null;
  /** One accepted click on the target that lands when the player gets there. */
  pendingHit: boolean;
  /** Run time (ms) from which the next hit is allowed. */
  attackReadyAt: number;
  /** Run time (ms) from which the next potion is allowed. */
  potionReadyAt: number;
  potions: number;
  /** The lunch box (step 9b): food brought from the farm, eaten front to back. Lost on death. */
  food: FoodId[];
  /** Buff kinds eaten on this run (each works once per run). */
  buffs: FoodBuff[];
  /** ms between hits (350; glowcap broth makes it 300 for the run). */
  attackCooldownMs: number;
  /** The mine (step 9c): the rock the player walks to and swings at, one accepted tap waiting to
   *  land, and the run time from which the next swing is allowed. */
  targetRockId: number | null;
  pendingSwing: boolean;
  pickReadyAt: number;
  /** MG-3 dig mine: the cell index (row * cols + col) the player walks to and digs, and one accepted tap waiting to land. */
  targetDig?: number | null;
  pendingDig?: boolean;
  /** THE CALM MINE: the insect the player walks to and picks up on arrival (missing or null = none). */
  targetBug?: number | null;
  /** D4 M1 pick rhythm (pickRhythm.ts): the queued swing came from a timed fresh tap; a too-early fresh tap broke the rhythm (both cleared by the next swing). */
  pendingTimed?: boolean;
  rhythmBroken?: boolean;
  /** ORE NATURES (oreNature.ts): the copper streak and the run time (ms) it lasts until (missing = none). */
  copper?: { n: number; until: number };
  /** The pickaxe: hits per swing (basic 1, steel 2) and whether it breaks mithril. */
  hitsPerSwing: number;
  minesMithril: boolean;
  /** M-C pick fittings (pickUpgrades.ts, a snapshot from the start; absent = none): hits off crates / cracked walls, taps off geodes, ms on the late beat. */
  pickFit?: { findHitsLess: number; geodeTapsLess: number; rhythmLateMs: number };
  /** M-E mine gear WORN at the start (mineGear.ts, a snapshot; absent = none): glint blocks added, cave-in / gas damage off, crack tell ms added. */
  mineWear?: MineWear;
  /** MG-7: the skill bonuses of this run (a snapshot from the start; absent = none), the bag's slots, and whether Last stand was spent. */
  skill?: Bonuses;
  bagSlots?: number;
  lastStandUsed?: boolean;
  /** Bone breaker: the hits made this run (every Nth counts double). */
  hitCount?: number;
  /** False while still standing on the exit after choosing 'stay'. */
  exitArmed: boolean;
  /** J6 Rope up: the run time (ms) the rope channel ends and the visit is banked; missing or null = not roping up. */
  ropeUpAt?: number | null;
  /** Q9 DODGE: the roll going on (start run time ms + unit direction); missing or null = none. Safe from hits DODGE_SAFE_MS from `at`. */
  roll?: { at: number; dx: number; dy: number } | null;
  /** Q9: run time (ms) from which the next dodge is allowed (missing = now). */
  dodgeReadyAt?: number;
  /** Q10 ATTACK BUTTON: true while the button is held: the target is hit again at the weapon cooldown until release or its death. */
  attackHold?: boolean;
  /** D2 C3: the breakable the player walks to and breaks on arrival (missing or null = none). */
  targetSmash?: number | null;
  /** D2 M10: the landmark's ward: the next enemy hit on this floor does nothing. */
  ward?: boolean;
  /** D23 SHRINE 'swift_roll': this run's roll cooldown (ms); missing = DODGE_COOLDOWN_MS. */
  dodgeCooldownMs?: number;
  /** C4 (run.fight2 only): run time (ms) until which the next hit is a finisher at once (a roll through a blow opened the enemy). */
  openUntil?: number;
  /** C1 FIGHT 2 (run.fight2 only): the last hit's combo step and its run time (ms); missing = no hit yet. */
  combo?: { step: 1 | 2 | 3; at: number };
}

/** 'exit_choice' pauses the run until choose_exit; 'dead' and 'left' end it. */
export type RunStatus = 'active' | 'exit_choice' | 'dead' | 'left';

export type RunEvent =
  /** C1 FIGHT 2 (run.fight2 only): step = the combo step; finisher = the third hit, ids = every enemy it hit (the target first);
   *  cleave = this enemy was hit by that finisher beside its target (it has its own event for its damage). */
  | { t: 'hit'; enemyId: number; damage: number; step?: 1 | 2 | 3; finisher?: true; ids?: number[]; cleave?: true }
  /** ms: the whole wind-up just started (per enemy kind + Parry; PER-ENEMY WIND-UP), for the client tell. */
  | { t: 'windup'; enemyId: number; ms: number }
  | { t: 'enemy_hit'; enemyId: number; damage: number }
  | { t: 'enemy_miss'; enemyId: number }
  /** Q9: a roll started (unit direction); 'dodged' = a hit that would have landed fell inside the roll's safe window. */
  | { t: 'dodge'; dx: number; dy: number }
  | { t: 'dodged'; enemyId: number }
  /** C4 (fight2): that roll opened the enemy: the next hit within ms is a finisher. C5 (fight2 packs): a pack woke (all at once);
   *  the last of a pack fell at (x, y): the room is clear and its held loot pops now. room = the index in map.rooms. */
  | { t: 'opened'; enemyId: number; ms: number; boss?: true } // boss: it is stuck for ms (openBoss)
  | { t: 'room_wake'; room: number; ids: number[]; duo?: DuoId } // duo: the set pair that woke (duos.ts); 'bell' = only its keeper is up
  | { t: 'room_clear'; room: number; x: number; y: number; clean?: true }
  /** C6 (foeMoves): an enemy's own blow came down (at its place, along dx dy); hit = it hurt the player. */
  | { t: 'foe_land'; enemyId: number; move: FoeMoveKind; x: number; y: number; dx: number; dy: number; hit: boolean }
  /** L7: the bowman's aim line stopped following (sound cue: the string creaks); an arrow left / ended (why 'hit' = it hit the player). */
  | { t: 'aim_lock'; enemyId: number }
  | { t: 'shot'; id: number; enemyId: number }
  | { t: 'shot_end'; id: number; why: 'hit' | 'wall' | 'range' }
  /** L7: a beam's warning line started (ms until it burns; ownerId as Beam.ownerId), it burns now, it is over (cut = its sentinel died). */
  | { t: 'beam_warn'; id: number; ownerId: number; ms: number }
  | { t: 'beam_fire'; id: number }
  | { t: 'beam_end'; id: number; cut: boolean }
  /** Q10: the attack button found no enemy within ATTACK_AUTO_REACH. */
  | { t: 'no_target' }
  /** 3.2b: a Wickling burst at its point (hit = it hurt the player) and is gone; a Tomb Ram started its charge / ran into a wall. */
  | { t: 'burst'; enemyId: number; x: number; y: number; hit: boolean }
  | { t: 'charge'; enemyId: number }
  | { t: 'dazed'; enemyId: number; ms: number }
  /** MORE MONSTERS: the lid took the blow; a bell sounded (called = how many it woke, 0 = none); a mite ran off; a mite or beetle left by
   *  itself; a worm came up at (x, y) / went under; the beetle sits by its vein. */
  | { t: 'blocked'; enemyId: number }
  | { t: 'bell'; enemyId: number; called: number }
  | { t: 'mite_run'; enemyId: number }
  | { t: 'critter_gone'; enemyId: number; x: number; y: number }
  | { t: 'worm_up'; enemyId: number; x: number; y: number; hit: boolean }
  | { t: 'worm_down'; enemyId: number }
  | { t: 'beetle_vein'; enemyId: number; cell: number }
  /** TWO THUMBS: the 'use' input found no chest or open exit within ACTION_USE_REACH. */
  | { t: 'no_use' }
  | { t: 'kill'; enemyId: number; kind: EnemyKind; xp: number; mimic: boolean; elder?: true }
  | { t: 'level_up'; level: number }
  /** rank: only above common. visualAt: direct reward, already in the bag, draw once in the live reply. */
  | { t: 'loot'; item: string; qty: number; rank?: Rank; visualAt?: Point }
  | { t: 'left_behind'; item: BagItem }
  /** Gems dropped on the floor at a point (step BG4), and collected into the bag. */
  | { t: 'gem_drop'; id: number; x: number; y: number; qty: number }
  | { t: 'gem_pickup'; id: number; qty: number; visualAt?: Point }
  /** OB-8: a ground drop popped out at a point (it reaches the bag later: then a 'loot' event); full = the bag refused it once. */
  | { t: 'drop'; id: number; item: string; qty: number; rank: Rank; x: number; y: number }
  | { t: 'drop_full'; id: number }
  | { t: 'chest'; chestId: number }
  /** SAVE 95: a plain chest was taken, closed, with what was rolled for it (closedFinds.ts bagRunFinds bags it in the same commit). */
  | { t: 'chest_found'; chest: PlainChestId; loot: Loot[]; x: number; y: number; extra?: true; spore?: true }
  /** The locked chest: a try while guards stand (left), and the lock falling off when the last one fell. */
  | { t: 'chest_shut'; chestId: number; left: number }
  | { t: 'chest_unlocked'; chestId: number }
  | { t: 'mimic'; enemyId: number; chestId: number }
  | { t: 'potion'; healed: number }
  | { t: 'eat'; food: FoodId; healed: number; buff: FoodBuff | null }
  | { t: 'exit' }
  | { t: 'stairs'; floor: number; healed: number }
  | { t: 'boss_banked' }
  | { t: 'swing'; rockId: number; hits: number }
  | { t: 'too_hard'; rockId: number }
  | { t: 'rock_broken'; rockId: number }
  /** timed (D4 M1): the swing came from a timed tap and counted PICK_RHYTHM_MULT times (spark + higher pitch). */
  | { t: 'dig'; cell: number; hits: number; timed?: true; streak?: number }
  /** streak (ORE NATURES, oreNature.ts): the copper streak this swing landed at (1 and up). */
  /** find (D4 M2): what the broken node hid (geode opened, fossil, crate, gas pocket). */
  | { t: 'dig_broken'; cell: number; kind: MineBlockId; timed?: true; find?: RockFind['kind']; streak?: number }
  /** D12 M3: a deep-band stone broke into a building block (item = the block id; the loot itself comes as the usual drop). */
  | { t: 'deep_block'; cell: number; item: string }
  /** D12 M4: the cracked wall at `cell` broke: the vault `cells` behind it are floor now and its blocks lie there. */
  | { t: 'vault_open'; cell: number; cells: number[] }
  /** D4 M2: a broken gas pocket hisses (bursts at run time `at`), then bursts (damage 0 = the player had stepped away). `ore` = out of cobalt. */
  | { t: 'gas_hiss'; cell: number; at: number; ore?: true }
  /** `saved` (M-E): hurt the worn Padded mine coat took off this burst (only when it took some). */
  | { t: 'gas_burst'; cell: number; damage: number; saved?: number }
  | { t: 'dig_too_hard'; cell: number }
  /** M3 WALL VEINS: the vein in the wall forks (the first cell of each side); the side not taken shut; the heart of the rich side broke
   *  (its extra ore lies there as the usual drop). */
  | { t: 'wall_fork'; firm: number; rich: number }
  | { t: 'wall_shut'; cell: number }
  | { t: 'wall_heart'; cell: number; item: string; qty: number }
  /** VEIN HEARTS: the heart of a big vein broke (its extra ore lies there as the usual drop). `crumbled` = the vein's other nodes, plain stone
   *  now (empty = the whole vein was dug first). */
  | { t: 'vein_heart'; cell: number; kind: MineBlockId; item: string; qty: number; crumbled: number[] }
  /** MINE CAVES: the rock over the ladder broke (by a swing or a Blaster burst); the exit is open now. */
  | { t: 'ladder_found'; cell: number }
  /** GP3-8: the ladder rock cannot be dug while the cave guardian lives. */
  | { t: 'guardian_blocks'; cell: number }
  /** GP3-8: the guardian entered phase 2 or 3 (adds were called). */
  | { t: 'guardian_phase'; phase: 2 | 3 }
  /** GP3-8: the guardian fell; its fixed reward went to the ground. */
  | { t: 'guardian_down' }
  /** THE CALM MINE (mineBugs.ts): an insect crawled out of its broken rock (or the great stone), dashed off, sits by its rich node, or was
   *  caught; the great stone cracked a stage further / broke (what the warden paid lies there). */
  | { t: 'bug_out'; bugId: number; kind: BugId; x: number; y: number }
  | { t: 'bug_run'; bugId: number }
  | { t: 'bug_vein'; bugId: number; cell: number }
  | { t: 'bug_caught'; bugId: number; kind: BugId; xp: number; x: number; y: number }
  | { t: 'great_crack'; cell: number; stage: 1 | 2 }
  | { t: 'great_down'; cell: number }
  /** `held` (M-E): ms the worn Surefoot boots added to this crack's tell. */
  | { t: 'cave_crack'; cell: number; held?: number; roof?: true }
  /** `saved` (M-E): hurt the worn Padded mine coat took off this cave-in. */
  | { t: 'cave_in'; cell: number; damage: number; saved?: number }
  | { t: 'lantern_out' }
  /** J6 Rope up: the channel started (ends at run time endsAt), or broke (hurt, or a new walk / dig / hit). Done = the usual 'left'. */
  | { t: 'rope_start'; endsAt: number }
  | { t: 'rope_broken'; why: 'hurt' | 'moved' }
  /** I AM STUCK (unstuck.ts): the player stands on the floor's start again / it was refused (a foe is after you). */
  | { t: 'unstuck' }
  | { t: 'unstuck_no' }
  /** D2 CRYPT LIFE: a bat woke; a skeleton lost its head (where it fell) / put it back on; a breakable broke (stash = it held the carved
   *  chest's loot); the landmark gift was taken (healed hp for 'rest'); the ward ate a hit. */
  | { t: 'bat_wake'; enemyId: number }
  | { t: 'head_off'; enemyId: number; x: number; y: number }
  | { t: 'head_on'; enemyId: number }
  | { t: 'smash'; id: number; kind: Breakable['kind']; x: number; y: number; stash: boolean }
  | { t: 'landmark_pick'; pick: LandmarkPick; healed: number }
  | { t: 'warded'; enemyId: number }
  /** D23 SHRINE: a boon was taken (healed hp for 'mend'); Iron Skin cut the floor's first enemy hit (saved hp). */
  | { t: 'shrine_pick'; boon: BoonId; healed: number }
  /** Counted caches: a cache opened (or a mimic sprung); n of total on this floor. Mine tally: every vein cleared, the bonus paid. */
  | { t: 'cache'; opened: number; total: number }
  | { t: 'caches_kept'; items: number }
  | { t: 'tally_bonus'; item: string; qty: number }
  /** BIG-MINE-1: every vein of the floor is now cleared (the bonus waits at the ladder); today's seam fully broken (bonus paid at once). */
  | { t: 'tally_full'; item: string; qty: number }
  | { t: 'seam_cleared'; item: string; qty: number }
  /** BIG-MINE-1 LANTERN HOLLOW: a lantern tap (lit of total now), every lantern burns (the chest opens), the chest is still shut, the chest broke. */
  | { t: 'hollow_lantern'; cell: number; lit: number; total: number; pocket?: true }
  | { t: 'hollow_open' }
  | { t: 'hollow_locked'; cell: number }
  | { t: 'hollow_chest'; pocket?: true }
  /** M5 ORE CART (oreCart.ts): going deeper from a cart depth sent the bag up safe (items = things moved, gems = gems moved). */
  | { t: 'cart_banked'; items: number; gems: number }
  | { t: 'iron_skin'; enemyId: number; saved: number }
  /** D17 CRYPT 3: the Bone King entered phase 2 / 3 (pieces = armour ids that fell off now); a phase move started (its wind-up ms, his
   *  spot, the rain's circles) / landed (the spot it struck: the slam's middle stays where it began, he may be pushed off it); a trap fired (hit = it hurt the player; a roll gives an extra 'dodged'). */
  | { t: 'boss_phase'; enemyId: number; phase: 2 | 3; pieces: string[] }
  | { t: 'boss_move'; enemyId: number; move: BossMoveId; ms: number; x: number; y: number; spots?: Point[] }
  | { t: 'boss_land'; enemyId: number; move: BossMoveId; x: number; y: number }
  | { t: 'trap_fire'; id: number; kind: TrapKind; hit: boolean }
  /** C5 RUNE GATE: a rune key was taken (got of need on this floor); the last one opened the stairs down. */
  | { t: 'rune'; id: number; x: number; y: number; got: number; need: number }
  | { t: 'runes_done' }
  /** BIG-CRYPT-1: the rune gate's gift was taken (healed hp for 'mend'); on death the ward kept these many finds. */
  | { t: 'gate_pick'; pick: GatePick; healed: number }
  | { t: 'ward_kept'; items: number }
  /** SURPRISE LADDER V3 (minePouch.ts): a closed pouch popped out of the node at `cell`; one opened (surpriseGrant.ts pays it; left = its
   *  floor was left with the pouch still lying there). `chest` = the mine chest of the floor's vault (R21-CHEST-1c; `cell` = where it stands). */
  | { t: 'pouch_drop'; id: number; tier: SurpriseTier; cell: number; chest?: true }
  | { t: 'pouch_open'; id: number; tier: SurpriseTier; x: number; y: number; first?: true; left?: true; chest?: true }
  | { t: 'died' }
  | { t: 'left' };

export interface DungeonRun {
  /** The crypt or (step 9c) the mine. */
  place: RunPlace;
  seed: number;
  round: DungeonRoundId;
  /** 1-based floor number. */
  floor: number;
  maxFloors: number;
  map: DungeonMap;
  player: RunPlayer;
  enemies: Enemy[];
  chests: Chest[];
  /** The mine's rocks (empty in the crypt and in the dig mine). */
  rocks: Rock[];
  /** MG-3: the dig mine's blocks and hazards (set only in a dig mine run; place is then 'mine', floor is the depth). */
  dig?: DigState;
  /** TWO THUMBS: true = the dig mine's ladder never pauses the run by itself; the ACTION 'use' input goes down (missing = the old automatic exit choice). */
  manualExit?: boolean;
  /** L7 DODGE ENEMIES (ranged.ts): arrows, beams and laser room eyes. Set only when the run was started with the flag; missing = none. */
  dodge?: DodgeState;
  /** 3.2b NEW MONSTERS (newMobs.ts): set only when the run was started with the flag: every floor gets Wicklings and Tomb Rams. */
  mobs?: true;
  /** MORE MONSTERS (moreMobs.ts): set only on a run started with them: Lid Wardens and Bell Keepers (crypt), mites, worms and beetles (mine). */
  mobs2?: true;
  /** LIBRARY FOES (libraryFoes.ts): set only on a crypt run started with them: Biting Books and Ink Spirits. */
  library?: true;
  critters?: true;
  /** THE CALM MINE (mineBugs.ts): a mine visit without foes: insects to catch instead. Missing = the old foes. */
  calm?: true;
  /** ORE NATURES (oreNature.ts): true = a mine visit where every ore digs the same (the 'before' column of the balance probe). */
  plainOre?: true;
  /** RT2 TODAY'S CRYPT (dailyRun.ts): set only on a daily run: its UTC day and twist id (every floor gets the twist; a clear pays shards once a day). */
  daily?: { day: number; twist: string };
  /** SAVE 95, for ONE step only (client dungeonApi.ts): the device could not write the last pickup, so closed pouches and chests stay where they lie. */
  bagShut?: true;
  /** D2 CRYPT LIFE (cryptLife.ts): set only on a crypt run started with CRYPT_LIFE_ENABLED: personality, breakables, landmark choice. */
  life?: true;
  /** C1 FIGHT 2 (fight2.ts): set only on a crypt run started with FIGHT2_ENABLED: combo, finisher, real knockback, stagger, the wider stop. */
  fight2?: true;
  /** C6 (foeMoves.ts): set only on a crypt run started with FOE_MOVES_ENABLED: every plain kind its own blow, and the clean room's ward. */
  foeMoves?: true;
  /** SET PAIRS (duos.ts): set only on a run started with DUOS_ENABLED: every floor's packs are pairs that cover each other. */
  duos?: true;
  /** C5 PACKS (fight2Packs.ts; fight2 life runs started with the switch): this floor's packs. Missing = none. */
  packs?: PackState[];
  /** D2 C3: this floor's breakables (life runs only). */
  smash?: SmashState;
  /** D2 M10: the floor whose landmark gift was taken, and which. */
  landmarkPick?: { floor: number; pick: LandmarkPick };
  /** D23 SHRINE (shrine.ts, life runs only): this floor's shrine (missing = none), the boons taken this run, the floor Iron Skin was spent. */
  shrine?: ShrineState;
  boons?: BoonId[];
  ironSkinFloor?: number;
  /** D17 CRYPT 3 (life runs started with the switches): the Bone King fights in phases (bossPhases.ts); this floor's traps (traps.ts). */
  bossPhases?: true;
  /** THE STONE WATCHER (bossPhases.ts; config WATCHER_ENABLED): set on a trip whose boss is him instead of the king. */
  watcher?: true;
  traps?: TrapState;
  /** CRYPT COUNTED CACHES (caches.ts, life runs started with CACHES_ENABLED): this floor's cache count and the items kept on death. */
  caches?: CacheState;
  /** C5 RUNE GATE (runeGate.ts, life runs started with runes): this floor's rune keys; the stairs down stay sealed until all are taken. */
  runes?: RuneState;
  /** BIG-CRYPT-1 (gateChoice.ts): the run's ONE rune gate floor (missing = every floor with a way deeper, the C5 rule) and the gate's gift. */
  runeFloor?: number;
  gate?: GateState;
  /** BIG-CRYPT-1 FLOOR MOOD RULES (floorMood.ts moodRuleOf): each floor's mood also sets a small rule (missing = look only, as before). */
  moodRules?: true;
  /** C-C ELDER VERSIONS (elders.ts): deep floors turn one plain enemy into an elder (missing = none, as before). */
  elders?: true;
  /** THE ELDER CRYPT (elders.ts elderTierOpen, a run started with elderTier and elders): every enemy with an elder type is an elder, on every floor. */
  elderTier?: true;
  /** CRYPT TIERS (cryptTiers.ts): the harder crypt chosen at the door, 1 to 5 (always with elderTier; missing = none, or an Elder crypt run saved before). */
  tier?: number;
  /** RT3 TODAY'S SEAM (mineSeam.ts): the seam of the day the mine visit began (its depth's cave floor gets the vein); missing = none. */
  seam?: { day: number; depth: number; kind: MineBlockId };
  /** RT5 PUZZLE POCKET (minePocket.ts): a cave visit started with pockets lays one on some depths (missing = none, as before). */
  pockets?: true;
  /** TWO SHAFTS (mineShafts.ts): a cave visit started with them offers two shafts at every ladder (missing = none, as before). */
  shafts?: true;
  /** EVERY RUN DIFFERENT, set only on a run started with it (missing = as before). A crypt run (config/cryptVariety.ts): shapes, finds, all moods.
   *  A cave visit (mineVariety.ts): a mood, drawn floors and specials. */
  varied?: true;
  /** SURPRISE LADDER V3 (minePouch.ts): the loot pouches of a mine visit started with them (missing = none, as before). */
  pouches?: PouchState;
  /** Gems on this floor (step BG4), swept into the bag on departure. */
  pickups: GemPickup[];
  /**
   * OB-8 ground drops of this floor (shared/src/drops.ts): dig-mine ore and crypt kill drops land here and the magnet
   * picks them up into the bag. Leaving or going deeper sweeps them into the bag, death loses them. Missing = none
   * (older saved runs).
   */
  drops?: Drop[];
  /** The mine: the run time when the lantern goes out (the visit ends). null in the crypt. */
  lanternEndsAt: number | null;
  /** At risk until banked. */
  bag: RunBag;
  /** Safe: banked by leaving or by killing the boss (no slot limit). */
  banked: RunBag;
  /** Gold and items lost (death) or left behind (full bag). Kept for the run summary. */
  lost: RunBag;
  xpGained: number;
  /** The Book (step 9e): kills per enemy type ('slime', 'mimic', ...) and the types met, kept after death like xp. */
  kills: Partial<Record<string, number>>;
  met: string[];
  /** THE CALM MINE: the insects netted this visit. They take no bag slot and are never lost: finishRun banks them, also when you were carried out. */
  bugs?: Partial<Record<BugId, number>>;
  /** BOOK ELDERS (19 Dec): the elder kinds that noticed the player and the elders felled per kind; finishRun writes them as Player.seen
   *  'elder:<kind>' keys (count = felled, 0 = met). Optional: missing = none (older saved runs). */
  elderMet?: string[];
  elderKills?: Partial<Record<string, number>>;
  bossDefeated: boolean;
  /** What dealt the last hit to the player: an enemy kind, or 'mimic' (for the death screen). */
  lastHitBy: string | null;
  /** The player gave the run up (Abandon): it ends like a defeat, but on floor 1 it pays no run chest (runChest.ts). */
  abandoned?: true;
  /** SAVE 95: the closed finds (Player.closedFinds ids) picked up in this crypt run. They are the player's once it ends, also by a fall; until then
   *  they stay shut, and an Abandon leaves them behind (bank.ts finishRun). Missing = none. */
  heldFinds?: number[];
  status: RunStatus;
  /** Run time in ms (whole ticks). */
  timeMs: number;
  /** ms of a tick not yet run (less than DUNGEON_TICK_MS). */
  carryMs: number;
  /** What happened during the last step (for drawing and sounds). */
  events: RunEvent[];
}

export type ExitChoice = 'deeper' | 'leave' | 'stay';

export type DungeonInput =
  | { t: 'click_point'; x: number; y: number }
  | { t: 'click_enemy'; id: number }
  /** Q9 DODGE: roll in this direction (any length; none or zero = along the walk, else away from the nearest enemy, else down). */
  | { t: 'dodge'; dx?: number; dy?: number }
  /** Q10 ATTACK BUTTON: hit enemy `id` (or the nearest within ATTACK_AUTO_REACH); hold = repeat at the weapon cooldown until attack_release or its death. */
  | { t: 'attack'; id?: number; hold?: boolean }
  | { t: 'attack_release' }
  /** TWO THUMBS ACTION 'Use' (actionUse in combat.ts): open the unopened chest within ACTION_USE_REACH, else at the open exit within reach
   *  go down (dig mine, a deeper depth there) or ask the exit choice; nothing in reach = 'no_use'. */
  | { t: 'use'; pouchId?: number }
  /** TWO THUMBS: manual = the dig mine's ladder waits for 'use' instead of pausing the run when walked onto. */
  | { t: 'exit_mode'; manual: boolean }
  | { t: 'click_rock'; id: number }
  /** MG-3: dig the block at this cell (walks next to it first). tap (D4 M1) = a fresh press, not a held repeat (only it can be timed). */
  | { t: 'click_dig'; c: number; r: number; tap?: boolean }
  /** THE CALM MINE: walk up to insect `id` and net it (the caller asks first that the net is in the hand: toolNeed.ts). */
  | { t: 'catch'; id: number }
  /** The mine: walk out now with everything (always allowed). */
  | { t: 'leave' }
  /** J6: the dig mine's safe way out from anywhere: a ROPE_UP_MS channel (damage or a new walk breaks it), then it banks everything. */
  | { t: 'rope_up' }
  /** I AM STUCK (unstuck.ts): back to this floor's start; nothing else changes. Refused while a foe is after you. */
  | { t: 'unstuck' }
  /** The crypt (hook b): give up the run now. It counts like a defeat (the bag and half the run gold are lost; the wallet and xp are safe). */
  | { t: 'abandon' }
  | { t: 'drink_potion' }
  | { t: 'eat' }
  /** shaft (TWO SHAFTS): which of the two offered shafts 'deeper' takes; missing = a plain floor. */
  | { t: 'choose_exit'; choice: ExitChoice; shaft?: ShaftId }
  /** D2 C3: walk to breakable `id` and break it (at once when in reach). */
  | { t: 'smash'; id: number }
  /** D2 M10: take the landmark's gift (near it, once per floor). */
  | { t: 'landmark'; pick: LandmarkPick }
  /** D23: take one of the shrine's boons (near it, once per shrine). */
  | { t: 'shrine'; pick: BoonId }
  /** BIG-CRYPT-1: take the open rune gate's gift (near the stairs, once a run). */
  | { t: 'gate'; pick: GatePick };

/** Combat numbers from the level and the gear (section 10). */
export function combatStats(level: number, gear: readonly GearId[], skill?: Bonuses) {
  const weapon = ownedWeapon(gear);
  const armor = ownedArmor(gear);
  const bonus = attackBonusAt(level);
  return {
    maxHp: maxHpScaled(maxHpAt(level), skill), // flat (Tough) then percent (Guardian / Brawler)
    attackMin: (weapon?.attackMin ?? PLAYER_BASE_ATTACK_MIN) + bonus + (skill?.attackPlus ?? 0),
    attackMax: (weapon?.attackMax ?? PLAYER_BASE_ATTACK_MAX) + bonus + (skill?.attackPlus ?? 0),
    damageReduction: armor?.damageReduction ?? 0,
    minDamage: armor?.minDamage ?? 1,
  };
}

export interface NewRunOptions {
  seed: number;
  /** M-E: the clothing ids the player WEARS (wardrobe.ts wornClothing); mine visits read the mine gear from it. Missing = none. */
  worn?: readonly string[];
  round?: DungeonRoundId;
  xp: number;
  gear: readonly GearId[];
  potions: number;
  /** The lunch box (at most LUNCH_BOX_MAX food items). */
  food?: readonly FoodId[];
  /** MG-7: the bonuses of the bought skills (skillStats), a snapshot for the whole run. */
  skills?: Bonuses;
  /** L7 DODGE ENEMIES (crypt only): true or an object = the run gets bowmen, sentinels and a laser room; slow = the 'slower telegraphs' option. */
  dodge?: boolean | { slow?: boolean };
  /** 3.2b NEW MONSTERS (crypt only): true = every floor gets Wicklings and Tomb Rams (newMobs.ts applyNewMobs). */
  mobs?: boolean;
  /** MORE MONSTERS (moreMobs.ts): mobs2 = the crypt's two (only with fight2), critters = the mine's three. Missing = none (tests, the simulation's old columns). */
  mobs2?: boolean;
  /** LIBRARY FOES (libraryFoes.ts; only with fight2 and foeMoves). */
  library?: boolean;
  critters?: boolean;
  /** THE CALM MINE (cave visits): true = no foes, insects instead (bank.ts startMine passes MINE_CALM_ENABLED; missing = as before). */
  calm?: boolean;
  /** RT2 TODAY'S CRYPT: the daily run's day and twist (the seed is that day's dailyCryptSeed); missing = a random run. Crypt only. */
  daily?: { day: number; twist: string };
  /** D2 CRYPT LIFE (crypt only): true = personality, breakables and the landmark choice (cryptLife.ts). */
  life?: boolean;
  /** D17 CRYPT 3 (life runs only): false = no boss phases / no traps for this run (missing = the config switches). The simulation's old columns. */
  bossPhases?: boolean;
  /** THE STONE WATCHER (life runs with fight2): true = the seed may pick him as the boss (bank.ts startRun passes WATCHER_ENABLED; missing = always the king). */
  watcher?: boolean;
  traps?: boolean;
  /** Counted caches (life runs) / the mine floor tally (cave runs): false = off for this run (missing = the config switches). The simulation's 'before' columns. */
  caches?: boolean;
  tally?: boolean;
  /** C5 RUNE GATE (life runs only): true = every floor with a way deeper holds rune keys (bank.ts startRun passes RUNE_GATE_ENABLED;
   *  missing = none, so tests and the simulation's old columns play as before). */
  runes?: boolean;
  /** BIG-CRYPT-1 (with runes): true = only ONE seeded floor (runeFloorOf) holds keys, and its open gate asks a choice. */
  runeOneFloor?: boolean;
  /** BIG-CRYPT-1 (life runs): true = each floor's mood sets a small rule (moodRuleOf). Missing = look only (tests, old columns). */
  moodRules?: boolean;
  /** C-C (crypt runs): true = deep floors hold elders (applyElders). Missing = none (tests, the simulation's old columns). */
  elders?: boolean;
  /** THE ELDER CRYPT (with elders): every enemy with an elder type becomes one, on every floor. Missing = the normal elders. */
  elderTier?: boolean;
  /** CRYPT TIERS (with elderTier): 1 to 5. */
  tier?: number;
  /** C1 FIGHT 2 (crypt only): true = the new hit rules (bank.ts startRun passes FIGHT2_ENABLED; missing = the old hit, so tests and the simulation's old columns play as before). */
  fight2?: boolean;
  /** C6 (with fight2): true = every plain kind its own blow (bank.ts startRun passes FOE_MOVES_ENABLED; missing = the circle blow). */
  foeMoves?: boolean;
  /** C5 PACKS (fight2 life runs): false = no packs for this run (missing = config FIGHT2_PACKS_ENABLED). The simulation's 'C1 only' column. */
  packs?: boolean;
  /** SET PAIRS (runs with packs): true = the packs become pairs (duos.ts; bank.ts startRun passes DUOS_ENABLED; missing = packs of chance). */
  duos?: boolean;
  /** EVERY RUN DIFFERENT (crypt): true = shapes, finds and all moods (bank.ts startRun passes CRYPT_VARIETY_ENABLED; missing = as before). */
  varied?: boolean;
}

/** A food buff (step 9b): +attack, +max hp, or a shorter attack cooldown, once per run each. */
export type FoodBuff = 'attack' | 'max_hp' | 'attack_cooldown';

export function emptyRunBag(): RunBag {
  return { slots: [], gold: 0, gems: 0 };
}

/** A new run on floor 1 at full hp. (bank.ts startRun also pays the key.) */
export function newRun(o: NewRunOptions): DungeonRun {
  const round = o.round ?? DUNGEON_ROUND;
  // RT2: a daily run's floor gets its twist (no rng: the layout's rolls stay as they are).
  const twist = o.daily ? getDailyTwist(o.daily.twist) : null;
  const varied = o.varied === true;
  const made = generateFloor(o.seed, 1, round, undefined, varied);
  const twisted = twist ? applyTwist(made, twist, 1) : made;
  // D11 CRYPT 2: a life run's enemies keep clear of the spawn and spread over the fight rooms (moved, never added; no rng).
  const spread = o.life ? spreadFight(twisted, o.seed, 1) : twisted;
  // C5 PACKS: a fight2 life run gathers them into packs (moved again, never added; no rng).
  const pk = o.life && o.fight2 && FIGHT2_PACKS_ENABLED && o.packs !== false ? packFight(spread, o.seed, 1) : null;
  const plain = pk ? pk.plan : spread;
  // SET PAIRS: once every kind of the floor is known (after the last pass below) the packs become pairs.
  let packs = pk?.packs ?? null;
  const paired = (p: typeof plain): typeof plain => {
    if (!packs || !o.duos) return p;
    const d = pairUp(p, packs, o.seed, 1);
    packs = d.packs;
    return d.plan;
  };
  const packed = (run0: DungeonRun): DungeonRun => {
    const run = varied ? { ...run0, chests: lockChest(run0.map, run0.chests, run0.enemies), varied: true as const } : run0;
    return packs ? { ...run, packs: startPacks(packs), ...(o.duos ? { duos: true as const } : {}) } : run;
  };
  // 3.2b NEW MONSTERS (?mobs=1): some enemies become Wicklings / Tomb Rams (own rng; the layout's rolls stay as they are).
  const mobbed = o.mobs ? applyNewMobs(plain, o.seed, 1) : plain;
  // C-C: the floor's elders (own rng; floor 1 holds none by config, the call keeps the rule in one place).
  const tier = o.elders === true && o.elderTier === true;
  // 19 Dec D: the elders come AFTER the bowmen / sentinels (as on deeper floors in step.ts), so a tier run's floor 1 bowman or sentinel is an elder too.
  const more = o.mobs2 === true && o.fight2 === true;
  const library = o.library === true && o.fight2 === true && o.foeMoves === true;
  const elderOf1 = (p0: typeof mobbed): typeof mobbed => {
    const p = o.elders ? applyElders(p0, o.seed, 1, tier) : p0;
    const q = more ? applyCryptMobs(p, o.seed, 1) : p;
    return paired(library ? applyLibraryFoes(q, o.seed, 1) : q);
  };
  const mobs = { ...(o.mobs ? { mobs: true as const } : {}), ...(o.elders ? { elders: true as const } : {}), ...(tier ? { elderTier: true as const, ...(o.tier ? { tier: o.tier } : {}) } : {}), ...(more ? { mobs2: true as const } : {}), ...(library ? { library: true as const } : {}) };
  const daily = o.daily && twist ? { daily: { day: o.daily.day, twist: twist.id } } : {};
  if (!o.dodge) return packed(withLife({ ...runFrom(o, elderOf1(mobbed), round, 'crypt'), ...daily, ...mobs }, o));
  // L7: the same floor, then some enemies become bowmen / sentinels and one room gets wall eyes (its own rng: the layout's rolls stay as they are).
  const d = applyDodge(mobbed, o.seed, 1);
  const slow = typeof o.dodge === 'object' && o.dodge.slow === true;
  return packed(withLife({ ...runFrom(o, elderOf1(d.plan), round, 'crypt'), ...daily, ...mobs, dodge: { shots: [], beams: [], emitters: d.emitters, nextId: 1, ...(slow ? { slow: true } : {}) } }, o));
}

/** D2 CRYPT LIFE: a run started with o.life gets the mark and floor 1's breakables (one wooden chest carved into them). */
function withLife(run0: DungeonRun, o: NewRunOptions): DungeonRun {
  const run: DungeonRun = o.fight2 ? { ...run0, fight2: true, ...(o.foeMoves ? { foeMoves: true as const } : {}) } : run0; // C1 FIGHT 2, C6
  if (!o.life) return run;
  const s = applySmash({ map: run.map, enemies: run.enemies, chests: run.chests, rocks: run.rocks }, o.seed, 1);
  // D23: floor 1's shrine (its own rng; not solid, so nothing else moves).
  const shrine = floorShrine(o.seed, 1, s.plan, s.smash, []);
  // D17 CRYPT 3: the king's phases and floor 1's traps (their own rng; not solid, so nothing else moves).
  const phases = BOSS_PHASES_ENABLED && o.bossPhases !== false ? { bossPhases: true as const, ...(o.watcher && o.fight2 && watcherSeed(o.seed) ? { watcher: true as const } : {}) } : {};
  const traps = TRAPS_ENABLED && o.traps !== false ? { traps: floorTraps(o.seed, 1, s.plan, s.smash, shrine ?? undefined, run.tier) } : {};
  // Counted caches: floor 1's chests + the carved stash (no rng).
  const caches = CACHES_ENABLED && o.caches !== false ? { caches: startCacheFloor(undefined, 1, s.plan.chests, s.smash.stash) } : {};
  // C5 RUNE GATE: floor 1's rune keys (their own rng; not solid, so nothing else moves).
  const runeFloor = o.runes && o.runeOneFloor ? runeFloorOf(o.seed, run.maxFloors) : undefined;
  const runes = o.runes ? { runes: runeFloor !== undefined && runeFloor !== 1 ? noRunes(1) : floorRunes(o.seed, 1, run.maxFloors, s.plan, { smash: s.smash, ...(shrine ? { shrine } : {}), ...('traps' in traps ? { traps: traps.traps } : {}) }) } : {};
  const gateFloor = runeFloor !== undefined ? { runeFloor } : {};
  const moods = o.moodRules ? { moodRules: true as const } : {};
  return { ...run, chests: s.plan.chests, life: true, smash: s.smash, ...(shrine ? { shrine } : {}), ...phases, ...traps, ...caches, ...runes, ...gateFloor, ...moods };
}

/** MG-3: a new dig mine visit at depth 1 (no lantern; the exit leads deeper up to DIG_DEPTH_MAX). The old rock mine (newMineRun) stays for its tests. */
export function newDigRun(o: NewRunOptions): DungeonRun {
  const plan = generateDigMine(o.seed, 1);
  const run = runFrom(o, plan, 1, 'mine');
  return { ...run, maxFloors: DIG_DEPTH_MAX, lanternEndsAt: null, dig: plan.dig };
}

/** A cave floor as it is played: the cave, the metals in its coal, its puzzle pocket, the veins in its walls (M3) and its caps (M4), each with its own rng. */
export function caveFloor(seed: number, depth: number, seam: DungeonRun['seam'] | null, pockets: boolean, varied = false, bold = false, calm = false) {
  const base = generateCaveFloor(seed, depth, seam, varied, bold, calm);
  const water = base.dig.water;
  const wet = water ? { ...base, dig: { ...base.dig, kinds: maskWater(base.dig.kinds, water) } } : base; // rooms and veins are cut into rock, never into water
  const plan = withCaps(withWallVeins(withPocket(withMetals(wet, seed, depth), seed, depth, pockets), seed, depth), seed, depth);
  if (water) for (const i of water) plan.dig.kinds[i] = 'bedrock';
  return varied ? withSpecial(plan, seed, depth, mineSpecialOf(seed, depth, bold)) : plan;
}

/** MINE CAVES: a new cave visit at `depth` (default 1; the lift of slice 4 starts deeper): cave floors down to DIG_DEPTH_MAX. */
export function newCaveRun(o: NewRunOptions & { depth?: number; seam?: DungeonRun['seam'] | null; hollow?: boolean; pocket?: boolean; shafts?: boolean; hearts?: boolean; sizes?: boolean; varied?: boolean; natures?: boolean; pouches?: { first: boolean } }): DungeonRun {
  const depth = Math.max(1, Math.min(DIG_DEPTH_MAX, Math.floor(o.depth ?? 1)));
  // RT5 PUZZLE POCKET (minePocket.ts): laid after the floor is made (own rng); the run remembers it for the floors below.
  const pockets = MINE_POCKET_ENABLED && o.pocket !== false;
  const varied = MINE_VARIETY_ENABLED && o.varied !== false;
  const hearted = withVeinHearts(caveFloor(o.seed, depth, o.seam ?? null, pockets, varied, false, o.calm === true), o.seed, depth, VEIN_HEARTS_ENABLED && o.hearts !== false);
  const cave = withOreSizes(hearted, o.seed, depth, ORE_SIZES_ENABLED && o.sizes !== false);
  const foes = o.critters ? applyMineMobs(cave, o.seed, depth, ownedPickaxe(o.gear)?.minesMithril ?? false) : cave;
  const plan = o.calm ? calmFloor(foes, o.seed, depth) : foes;
  const run = runFrom(o, plan, 1, 'mine');
  // MINE FLOOR TALLY: the floor's veins (no rng); the run remembers the choice for the floors below (dig.tally present or not).
  const dig = MINE_TALLY_ENABLED && o.tally !== false ? withTally(plan.dig, plan.map.cols, run.player.minesMithril) : plan.dig;
  // BIG-MINE-1 THE LANTERN HOLLOW (mineHollow.ts): a visit started with it has one floor past DIG_DEPTH_MAX (step.ts deeper builds it).
  const maxFloors = MINE_HOLLOW_ENABLED && o.hollow !== false ? DIG_DEPTH_MAX + 1 : DIG_DEPTH_MAX;
  return { ...run, floor: depth, maxFloors, lanternEndsAt: null, dig, ...(o.critters ? { critters: true as const } : {}), ...(o.calm ? { calm: true as const } : {}), ...(o.natures === false ? { plainOre: true as const } : {}), ...(o.seam ? { seam: o.seam } : {}), ...(pockets ? { pockets: true as const } : {}), ...(MINE_SHAFTS_ENABLED && o.shafts !== false ? { shafts: true as const } : {}), ...(varied ? { varied: true as const } : {}), ...(o.pouches ? { pouches: startPouches(o.seed, depth, dig, o.pouches.first) } : {}) };
}

/** A new mine visit (step 9c): a fresh small layout from the seed; `visit` is its number (1 = first). */
export function newMineRun(o: NewRunOptions & { visit: number }): DungeonRun {
  return runFrom(o, generateMine(o.seed, o.visit), 1, 'mine');
}

function runFrom(o: NewRunOptions, plan: FloorPlan, round: DungeonRoundId, place: RunPlace): DungeonRun {
  const level = levelForXp(o.xp);
  const s = combatStats(level, o.gear, o.skills);
  const pick = ownedPickaxe(o.gear);
  return {
    place,
    seed: o.seed,
    round,
    floor: 1,
    maxFloors: place === 'mine' ? 1 : DUNGEON_ROUNDS[round].maxFloors,
    map: plan.map,
    player: {
      x: plan.map.spawn.x,
      y: plan.map.spawn.y,
      hp: s.maxHp,
      level,
      xp: o.xp,
      ...s,
      path: [],
      targetEnemyId: null,
      pendingHit: false,
      attackReadyAt: 0,
      potionReadyAt: 0,
      potions: o.potions,
      food: [...(o.food ?? [])],
      buffs: [],
      attackCooldownMs: attackCooldownOf(o.skills), // Quick strike
      targetRockId: null,
      pendingSwing: false,
      pickReadyAt: 0,
      hitsPerSwing: pick?.hitsPerSwing ?? 1,
      minesMithril: pick?.minesMithril ?? false,
      ...(place === 'mine' && pickFitOf(o.gear) ? { pickFit: pickFitOf(o.gear) } : {}),
      ...(place === 'mine' && mineWearOf(o.worn ?? []) ? { mineWear: mineWearOf(o.worn ?? []) } : {}),
      exitArmed: true,
      ...(o.skills ? { skill: o.skills, bagSlots: runBagSlotsOf(place, o.skills) } : {}),
    },
    enemies: plan.enemies,
    chests: plan.chests,
    rocks: plan.rocks,
    pickups: [],
    lanternEndsAt: place === 'mine' ? MINE_LANTERN_MS : null,
    bag: emptyRunBag(),
    banked: emptyRunBag(),
    lost: emptyRunBag(),
    xpGained: 0,
    kills: {},
    met: [],
    bossDefeated: false,
    lastHitBy: null,
    status: 'active',
    timeMs: 0,
    carryMs: 0,
    events: [],
  };
}
