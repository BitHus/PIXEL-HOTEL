// THE DIG MINE in 3D (MG-3 / J4 / J5 / J6 on the shared rules): its own scene and iso camera (core/cameraRig.ts, follows the avatar),
// the run from the GameAPI (mineStart, dungeonAdvance every frame with the elapsed time, dungeonInput for taps), the cave view
// (mineMap3d.ts), enemies and ground drops (mineMobs3d.ts), the HUD (mineHud3d.ts: hp, depth, run bag, portal arrow, Rope up).
// INPUT like the 2D dig mine: a press on a block digs at once and holding keeps digging on the pickaxe beat (sliding moves on to the
// next block), a press on the floor walks and a hold or drag steers. THE CALM MINE (29 Dec): no fighting; a tap on an
// insect walks up calmly and nets it. The one button (F) digs, or catches with the net. Two fingers zoom and turn. The exit choice and the result use the 2D run screens. No rule here: the run is only drawn and fed inputs.
import { firstHint } from '../core/hintOnce.ts';
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import * as THREE from 'three';
import { worldCovered, worldResting } from '../drawn/cover.ts';
import type { RunArrive } from '../core/unseenSwap3d.ts';
import {
  BUG_CATCH_PX, DIG_REACH_PX, toolProblem, bugOut, getBug, isBugId, nearBug, rustlingCells, greatStoneAt, DUNGEON_BLOCK, DUNGEON_NAV_CELL, DUNGEON_TICK_MS, RUN_BAG_SLOTS, getMineBlock, ROPE_UP_MS, digHoldReady, digLightPxOf, steerCellChange,
  dungeonNavGrid, type DungeonInput, type DungeonRun, type BugId, type GameAPI, type Rank, type MineBlockId, type Player, type RunResult, type RunUpdate,
  PICKAXE_COOLDOWN_MS, COPPER_STREAK_MAX, copperPace, silverPoints, type SilverSign, useTarget, deepBandAt, getBlockType, tallyCount, PALETTE, RANK_COLORS, cartBanksHere, DIG_DEPTH_MAX,
  MINE_SPECIAL_LINES, helmGlintCells, heartGuarded, hitNodes, nodeHits, oreSizeAt, bandOdds, getSurpriseSource, pouchInReach, type RunSurprise, type MineGearId, pickTripGoal, sweepTierOf, type SweepTier, type TripGoal, seamArrivalLine, seamTomorrowLine, shaftMaps, shaftName, shaftOffers, stopPoint, type ShaftId,
} from '@pixel-hotel/shared';
import { gearLine, gearMoment } from './mineGearWords.ts';
import { chipCount } from './digFeel.ts';
import { ActionAim, actionLabel } from '../crypt/actionAim.ts';
import { ActionRing3d } from '../crypt/actionRing3d.ts';
import { FogMemory } from '../../dungeon/fog.ts';
import { containerTitle } from '../../ui/surpriseCardText.ts';
import { askMineEntry } from './mineLift3d.ts';
import { runWaits } from '../core/contextLoss3d.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { flashScreen, showExitChoice, showResume, showRunResult } from '../../ui/runScreens.ts';
import type { Toast } from '../../ui/toast.ts';
import { ladderHintAfterGuardian } from './mineGuardian.ts';
import { createCameraRig } from '../core/cameraRig.ts';
import type { Screen } from '../core/input.ts';
import { NO_STICK, STICK_STEER_REACH, stickScreenPoint, type StickVec } from '../core/moveMode.ts';
import { createRunSteer } from '../core/runSteer.ts';
import { runTapRoute } from '../core/thumbs.ts';
import type { Stage } from '../core/stage.ts';
import { hex } from '../kit.ts';
import { itemName } from '../../ui/itemLinks.ts';
import { RIM_COOL, RIM_WARM, setPeopleRim } from '../people/blocky/rim.ts';
import { floatAbove } from '../people/blocky/heights.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { caveFloorCells, caveFocus, cellAtPx, diggableCell, isRock } from './mineLayout.ts';
import { RunGap } from '../core/runGap.ts';
import type { RunBarSource } from '../game/runSlots.ts';
import { aheadDig, buttonDoes, digOver, digTapComing, earlyTap, earlyTapNow, type EarlyTap, finishedDigCell, timedDigWaits } from './mineReach.ts';
import { type FeelKind, nextNudge, type Nudge, nudgeOffset, shakeAmp } from '../core/hitFeel.ts';
import { haptic } from '../core/haptics3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { waitImpact } from '../people/strike.ts';
import { ACTION_MS } from '../people/pose3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { createFightButtons3d } from '../crypt/fightButtons3d.ts';
import { RenderClock, TickTrail, TickTrails } from '../crypt/tickTrail.ts';
import { HitLabel } from '../blocks/hitLabel.ts';
import { createMineHud3d } from './mineHud3d.ts';
import { tripCard, type TripCard } from '../core/tripCard3d.ts';
import { mineBlockLook } from './mineLooks.ts';
import { viewHalf } from '../core/riseFall.ts';
import { MineMap3d } from './mineMap3d.ts';
import { mineBandAt } from './mineBand.ts';
import { MineMobs3d } from './mineMobs3d.ts';
import { createMoneyFly } from '../fx/moneyFly3d.ts';
import { digFate, digMark, stepToward } from './mineReach.ts';
import { MineFx3d } from './mineFx3d.ts';
import { CaveDress3d } from './caveDress3d.ts';
import { OreCart3d } from './oreCart3d.ts';
import { MineFinds3d } from './mineFinds3d.ts';
import { MinePouches3d } from './minePouches3d.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import { createMineDepth3d, MINE_LIGHT_KEEP } from './mineDepth3d.ts';
import { canProspect, prospectNote } from './prospect.ts';
import { cryptTripBag, showPaidLoot } from '../crypt/cryptLoot.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import { mineLockText } from '../game/lockText.ts';
import { fallenSince, fallShake, newRareSightings, oreSparkle, sightingLine } from './mineMoments.ts';
import { forkSigns, goalOre, wallNodes } from './wallVeins.ts';
import { crumbleOrder, heartWords } from './veinHearts.ts';
import { askShaft } from './shaftCard3d.ts';
import { floorLook } from './mineMood.ts';
import { calmLight } from '../crypt/moodCalm.ts';
import { createForkSigns3d } from './forkSigns3d.ts';
import { needsTool, swapTool, toolSwitch } from '../game/toolTake3d.ts';
import { MineBugs3d } from './mineBugs3d.ts';

const U = DUNGEON_BLOCK;
/** Finger slack for tapping an insect (CSS px): it is small and may move. */
const BUG_TAP_PX = 38;
/** Tighter slack when only the floor projection suggests a rock. Direct hits always dig. */
const BUG_ON_ROCK_PX = 18;
/** The button nets an insect this near (px): two steps, the last bit is walked calmly. */
const BUG_BUTTON_PX = BUG_CATCH_PX * 2.4;
/** How long the net's swing takes (ms), and how often a rock with an insect in it stirs (s). */
const NET_SWING_MS = 320;
const RUSTLE_EVERY_S = 1.5;
/** Finger slack for tapping a pouch (CSS px): small, so the rocks beside it stay easy to hit. */
const POUCH_TAP_PX = 26;
/** The mine's start zoom (a little closer than the rooms: the cave is dark, the blocks near). */
const MINE_ZOOM = 1.25;
/** MINE CAVES: the cave floors are wider and lit by pools, so the view sits at the default zoom (about 1.0). */
const CAVE_ZOOM = 1.2;
/** The longest real gap one frame feeds the run (ms): after a hidden tab the run does not jump ahead. */
const RUN_GAP_MAX_MS = 250;
/** The camera's follow slack in the mine (share of the view height; the rooms use FOLLOW_DEADZONE 0.16). */
const MINE_FOLLOW_SLACK = 0.08;
/** RUN 3D-3 #3: a held dig only re-aims when the finger moved this far (CSS px) since it last aimed (the camera moving under a still finger never re-aims). */
const HOLD_REAIM_PX = 8;
/** At most one 'cannot reach' toast per this many ms. */
const NO_REACH_TOAST_MS = 2500;
/** BIG-MINE-1 THE LANTERN HOLLOW: the miners' notes (shared mineHollow.ts HOLLOW_NOTES picks one per visit). Original words. */
const HOLLOW_LINES: readonly string[] = [
  'The Lantern Hollow: someone left a kettle warm down here.',
  "The Lantern Hollow. Scratched in the wall: 'Rest your boots, friend.'",
  'The Lantern Hollow: a little shrine of pebbles and a wooden mug.',
  'The Lantern Hollow. Old miners\' songs still hum in the stone.',
];

/** Chips fly into the run bar money pill (the top-bar gem pill is not the run counter). One per page. */
const runMoneyFly = createMoneyFly(() => document.querySelector<HTMLElement>('.run-gems'));
export interface Mine3dHooks {
  api: GameAPI;
  ui: HTMLElement;
  stage: Stage;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  /** Q8: the floating stick's vector (core/stick3d.ts); the run walks that way (By place keeps stick() below). */
  stick?(): StickVec;
  /** Q8: the stick and keys may steer now (no panel or menu open). */
  steerOk?(): boolean;
  /** THE HAND (game/inventory3d.ts): what you chose to hold in this run. */
  hand?(): 'pickaxe' | 'weapon' | 'net' | null;
  /** Something the bar shows changed (game/runSlots.ts). */
  barChanged?(): void;
  /** The result button reads "Back to the <this>" (e.g. 'tavern'). */
  backTo(): string;
  /** S27b-4: the way in under the dusk cover (absent = a plain cut). */
  arrive?: RunArrive;
  /** A sound (audio/audio3d.ts sfx). */
  sfx?(name: 'punch' | 'break' | 'coins'): void;
  /** MINE CAVES (B5 block voices): a node hit or broken, in the voice of its material (audio3d.block); progress 0..1 = hits done / hardness. */
  block?(kind: 'hit' | 'break', id: string, progress: number): void;
  /** TWO THUMBS (?controls=thumbs): the scheme is on for this press (a finger): floor = ping, far block / enemy = red ping + Too far, never a walk. */
  thumbs?(): boolean;
  /** TWO THUMBS: the cell ping (core/tapPing3d.ts); far = red with a shake. */
  ping?(at: Screen, far: boolean): void;
  /** SURPRISE LADDER V3: shows an opened pouch (the shared opening; its contents are paid already). */
  surprise?(r: OpenRequest): void;
  /** The visit started (the mine music). */
  entered?(): void;
  /** The visit ended (banked or carried out): the caller refreshes the bag and the room HUD. */
  done(result: RunResult): void | Promise<void>;
}

/** MINE 10 Dec: at most one "Something glints" toast per this many ms (the sparkle still shows for every rare node). */
const SIGHTING_TOAST_MS = 6000;
/** ORE NATURES, silver: the sparks' pace per cell (ms), the longest run in all (ms), how often they run again (s), how long the vein glitters (s) and its twinkles a second per node. */
const SILVER_STEP_MS = 55;
const SILVER_RUN_MS = 900;
const SILVER_AGAIN_S = 3;
const SILVER_SIGN_S = 12;
const SILVER_GLITTER_RATE = 2.5;
/** A cell and the eight round it, inside the map. */
const roundCell = (cell: number, cols: number, rows: number): number[] => {
  const [c, r] = [cell % cols, Math.floor(cell / cols)];
  return [-1, 0, 1].flatMap((dr) => [-1, 0, 1].flatMap((dc) => (c + dc >= 0 && c + dc < cols && r + dr >= 0 && r + dr < rows ? [(r + dr) * cols + c + dc] : [])));
};
/** Ore nodes checked for twinkles per frame (the nearest lit ones). */
const TWINKLE_NODES = 40;
/** Grit specks per second over a cracking cave-in tile. */
const DRIZZLE_RATE = 14;

export function setupMine3d(h: Mine3dHooks) {
  const { api, me, toast } = h;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07060c');
  const hemi = new THREE.HemisphereLight('#5a5f8a', '#1a1018', 0.55);
  const lantern = new THREE.PointLight(hex('butter'), 7, 9, 1.3);
  scene.add(hemi, lantern);
  const map = new MineMap3d(scene);
  // MINE 10 Dec: the cave dressing (stalagmites, mushrooms, timber, lantern posts, the camp) and the effects layers (chips, dust, sparks).
  const dress = new CaveDress3d(scene);
  const fx = new MineFx3d(scene);
  // M5 ORE CART (art): the walnut cart beside the ladder on a cart depth; it rolls off and rides up when the bag is banked.
  const cart = new OreCart3d(scene);
  // D4 M2 + L1: the find markers and gas clouds, and each depth's own colours.
  const finds = new MineFinds3d(scene);
  const depthLook = createMineDepth3d(scene, hemi);
  // SURPRISE LADDER V3: the closed pouches lying on the floor.
  const pouches = new MinePouches3d(scene);
  /** M3: the two signs at a vein's fork; the first vein in a wall is named once per device. */
  const signs = createForkSigns3d(h.ui);
  let wallSaid = false;
  /** Cave-in tile states seen last frame (fallenSince), the rare nodes already sparkled on this depth, the last sighting toast. */
  const hazardSeen = new Map<number, string>();
  const announced = new Set<number>();
  let sightingToastAt = -Infinity;
  /** M-E: the worn mine gear pieces already named at work this visit (mineGearWords.ts; one calm line each). */
  const gearSaid = new Set<MineGearId>();
  const mobs = new MineMobs3d(scene);
  /** THE CALM MINE: the insects, and the great stone on the ladder. */
  const bugs = new MineBugs3d(scene);
  const rig = createCameraRig({ x: 0, z: 0 });
  // G4 GEM FLIGHT CLARIFIED (owner 21 Dec): a picked-up gem vanishes at the avatar; the RUN money pill (.run-gems) kicks at that moment
  // (runCorner3d oneRunMoney sets its number). Nothing flies to the HUD.
  mobs.gemField.onArrive = (v) => runMoneyFly.arrive(v);
  // DIG + FIGHT FEEL: rare loot hops out of the rock with a burst of sparks in its rank colour (common loot just hops).
  mobs.onPop = (x, z, rank) => {
    if (rank !== 'common') fx.sparkle(x, 0.45, z, PALETTE[RANK_COLORS[rank]] ?? '#ffffff', rank === 'rare' ? 8 : 16, rank === 'rare' ? 0.8 : 1.2);
  };
  // 19 DEC SOUND: a critter find (bone, crystal) flying into the bag has its own small cue (audio/dayCues3d.ts).
  mobs.onPickup = (item) => { if (item === 'bone' || item === 'crystal') audio3d.day('critter'); };
  h.stage.onResize((w, hh) => rig.setSize(w, hh));
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const fog = new FogMemory();
  /** TWO THUMBS: the ACTION aim (facing, kept target) and the ring under the enemy it would hit. */
  const aim = new ActionAim();
  const ring = new ActionRing3d(scene, true);
  /** TWO THUMBS: the manualExit mode last sent to the run (null = not sent on this visit). */
  let exitModeSent: boolean | null = null;
  let downSaid = false;
  const hud = createMineHud3d(h.ui, { potion: () => input({ t: 'drink_potion' }), ropeUp: climbOut, stuck: () => input({ t: 'unstuck' }), say: (text) => toast(text) });
  // The one button (F on a PC): what is in the hand decides. The pickaxe digs the rock ahead (holding goes on), the net takes the insect beside you.
  const fight = createFightButtons3d(h.ui, 'mine', {
    attack: () => {
      const r = run;
      if (!r) return;
      // TWO THUMBS ACTION: 'Use' (a chest, or Down on the open ladder) before the hand.
      if ((h.thumbs?.() ?? false) && useTarget(r)) return input({ t: 'use' });
      const b = nearBug(r, r.player, BUG_BUTTON_PX);
      const cell = nextDig(r);
      const does = buttonDoes(netted(), b !== null, () => cell !== null);
      if (b && does === 'catch') return goCatch(b.id);
      if (does === null && netted()) {
        me.c.strike(NET_SWING_MS, { tool: 'net', reduced: prefersReducedMotion() });
        if (clockS - noTargetAt > 1.5) toast('No insect near.');
        noTargetAt = clockS;
        return;
      }
      if (cell === null) {
        if (clockS - noTargetAt > 1.5) toast('No rock near.');
        noTargetAt = clockS;
        return;
      }
      press = { kind: 'dig', cell, at: { x: 0, y: 0 }, aimAt: { x: 0, y: 0 }, via: null };
      actionDig = true;
      finishedCell = null;
      if (moving()) digTapAt = performance.now();
      sendDig(cell, true);
    },
    release: () => {
      if (!actionDig) return;
      actionDig = false;
      press = null;
    },
    dodge: () => {},
    live: () => active && !halted && !runWaits() && run?.status === 'active',
  });
  /** Q8: the floating stick and WASD / arrows walk the run (the same click_point as the hold-steer). */
  const steerer = createRunSteer({
    stick: () => h.stick?.() ?? NO_STICK,
    camera: () => rig.camera,
    grid: () => (run ? dungeonNavGrid(run.map) : null),
    pos: () => (run ? { x: run.player.x, y: run.player.y } : { x: 0, y: 0 }),
    send: (p) => {
      digWant = null;
      input({ t: 'click_point', x: p.x, y: p.y });
    },
    enabled: () => active && !halted && run?.status === 'active' && (h.steerOk?.() ?? true),
    wait: () => digWaits(),
  });
  /** The stick or keys steer now. */
  const moving = (): boolean => steerer.steering || stickAim !== null;
  /** When Dig was tapped while steering (performance.now): the stick waits for that swing (mineReach.ts digTapComing). */
  let digTapAt = -Infinity;
  const digWaits = (): boolean => run !== null && (timedDigWaits(run) || digTapComing(run, performance.now() - digTapAt));
  /** The insect net was chosen on the bar (else the pickaxe you came in with). */
  const netted = (): boolean => h.hand?.() === 'net';
  /** MINE LADDER: the pickaxe you came in with, for its sound. */
  let pickTier: SweepTier = 'hand';
  function showHand(): void {
    const want = netted() ? 'net' : 'pickaxe';
    // 27 DEC (play test: no pickaxe in the hand): the bag may empty the hand during a visit; the mine puts its pickaxe back.
    if (me.c.held !== want) me.c.hold(want);
  }
  /** A tap that came too early for the pickaxe: it swings on the next beat (mineReach.ts earlyTap). */
  let early: EarlyTap | null = null;
  /** THE TOOLS SWITCH BY THEMSELVES (owner 30 Dec; in the mine this replaces 'the hand never changes by itself' of 27 Dec): the tap takes the
   *  tool it needs and goes on, without a question. */
  const withTool = toolSwitch((slot) => swapTool({ api, toast }, slot), (slot) => active && netted() === (slot === 'net'), () => {
    press = null;
  });
  /** A tap on an insect (or the button beside one): the net comes into the hand, you walk up calmly and net it. */
  function goCatch(id: number): void {
    const r = run;
    const b = r?.dig?.bugs?.find((x) => x.id === id);
    if (!r || !b) return;
    if (!netted() || withTool.busy) return withTool('net', () => goCatch(id));
    early = null;
    steerer.cancelStop();
    steerKey = null;
    digWant = null;
    input({ t: 'catch', id });
    if (!bugOut(b)) sayOnce(getBug(b.kind).move === 'fly' ? 'wait_fly' : 'wait_worm', getBug(b.kind).move === 'fly' ? 'It flies. Waiting for it to land.' : 'It is under the floor. Waiting for it to emerge.');
  }
  let noTargetAt = 0;

  let run: DungeonRun | null = null;
  let active = false;
  let halted = false;
  /** 3.1 TRIP LINE: the goal picked at entry (null until the player is read). */
  let trip: TripCard | null = null;
  let prospecting = false;
  let busy = false;
  let pendingMs = 0;
  /** Where the avatar was in its room before the visit (it comes back there). */
  let home: { x: number; y: number } | null = null;
  let disp = { x: 0, y: 0 };
  let shake = 0;
  /** The press: a held dig (cell) or a walk. */
  // RUN 3D-3 #3: imAt = the screen point where the held dig last picked its block; ia = a block dug on the way to an unreachable one (#8).
  let press: { kind: 'dig' | 'walk'; cell: number | null; at: Screen; aimAt: Screen; via: number | null } | null = null;
  /** The last dig sent, judged on later updates: the rule dropped it without a swing = out of reach (#8). */
  let digWant: { cell: number; at: number } | null = null;
  /** Run time of the last dig sent since the stick's goal: it cut that walk (digOver). */
  let walkCutAt: number | null = null;
  let noReachToastAt = -Infinity;
  /** RUN 3D-3 #5: tick positions, drawn interpolated one tick behind the run clock. */
  const trail = new TickTrail();
  const renderClock = new RenderClock();
  const mobTrails = new TickTrails();
  /** AF10: the camera nudge along the last blow (core/hitFeel.ts). */
  let nudge: Nudge | null = null;
  let clockS = 0;
  let steerKey: string | null = null;
  /** CONTROLS BY PLACE: the stick's steer point (null = let go), the way it points on the ground (the dig-ahead direction), the action button holds a dig. */
  let stickAim: Screen | null = null;
  let aimDir = { x: 0, y: 1 };
  let actionDig = false;
  let lastDigSent = -Infinity;
  /** The block that refused this press or flipped its lantern. */
  let finishedCell: number | null = null;
  /** The zoom the mine applied to the rig so far (1 = none); a visit of the other kind moves it by the ratio. */
  let appliedZoom = 1;
  /** The run clock's own real time. */
  const gap = new RunGap(RUN_GAP_MAX_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    pendingMs = 0;
    gap.back(performance.now()); // as in the crypt: the time away is no run time
  });
  /** The avatar's room walking speed (the mine drives it by the run's position). */
  let roomSpeed = me.c.speed;

  const rayAt = (s: Screen): THREE.Raycaster => {
    ray.setFromCamera(new THREE.Vector2((s.x / innerWidth) * 2 - 1, -(s.y / innerHeight) * 2 + 1), rig.camera);
    return ray;
  };
  const floorPx = (s: Screen): { x: number; y: number } | null => {
    const p = rayAt(s).ray.intersectPlane(ground, new THREE.Vector3());
    return p ? { x: p.x * U, y: p.z * U } : null;
  };
  /** The diggable block under a screen point: the drawn block hit, else the cell under the floor point (a wall cut low). */
  /** TWO THUMBS: a block (cell) is within the rule's dig reach of the avatar now (DIG_REACH_PX to its middle). */
  const blockInReach = (r: DungeonRun, cell: number): boolean => {
    const cx = ((cell % r.map.cols) + 0.5) * DUNGEON_BLOCK;
    const cy = (Math.floor(cell / r.map.cols) + 0.5) * DUNGEON_BLOCK;
    return Math.hypot(cx - r.player.x, cy - r.player.y) <= DIG_REACH_PX;
  };
  let tooFarAt = -Infinity;
  /** TWO THUMBS: a red ping, and 'Too far' at most every NO_REACH_TOAST_MS. */
  const tooFar = (at: Screen): void => {
    h.ping?.(at, true);
    const now = performance.now();
    if (now - tooFarAt > NO_REACH_TOAST_MS) {
      tooFarAt = now;
      toast('Too far');
    }
  };
  const blockUnder = (s: Screen, hit = map.pick(rayAt(s))): number | null => {
    if (!run) return null;
    // M1 22 DEC: ore shown further off than the light reaches can be tapped too (the avatar walks there).
    const shown = map.viewSeen(run, fog.seen, { x: disp.x / U, z: disp.y / U });
    if (hit !== null) return diggableCell(run, hit, shown);
    const p = floorPx(s);
    return p ? diggableCell(run, cellAtPx(run, p.x, p.y), shown) : null;
  };

  /** WHAT BREAKS AND WHAT DOES NOT (30 Dec): a tap on the solid cave wall beside you is answered, a dull knock and grey dust, with one line of why.
   *  Nothing is dug. False = the tap was not on a wall in reach (one low wall in front of open floor still lets you walk there). */
  function knockWall(r: DungeonRun, at: Screen): boolean {
    const ray = rayAt(at);
    const prop = dress.pick(ray) ?? map.pickWallPiece(ray); // 1 JAN: a crate, a lamp post or the crystals in the wall answer too
    const cell = prop ?? map.pickWall(ray);
    const p = floorPx(at);
    if (cell === null || !p || !blockInReach(r, cell)) return false;
    const behind = cellAtPx(r, p.x, p.y);
    if (prop === null && behind !== null && !isRock(r, behind)) return false;
    const now = performance.now();
    if (now - knockAt < PICKAXE_COOLDOWN_MS || r.player.pendingDig) return true;
    knockAt = now;
    faceCell(cell);
    const hitMs = netted() ? 0 : me.c.strike(PICKAXE_COOLDOWN_MS, { tool: 'pickaxe', reduced: prefersReducedMotion() });
    void waitImpact(hitMs).then(() => {
      if (!active || run?.map.n !== r.map.n) return;
      h.block?.('hit', 'stone', 0);
      haptic('hit');
      const mid = (a: number, b: number): number => (a + 0.5 + b / U) / 2; // where the pickaxe meets the wall
      fx.puff(mid(cell % r.map.cols, r.player.x), 0.7, mid(Math.floor(cell / r.map.cols), r.player.y), 4, 0.12);
      if (prop !== null) sayOnce('prop', 'That stands fast.');
      else sayOnce('wall', 'The cave wall is solid.');
    });
    return true;
  }
  let knockAt = -Infinity;

  /** TOO HARD (1 Jan): the pickaxe strikes and springs back: a dry knock, pale sparks and grey dust, and why, on the rock itself. */
  function bounceOff(r: DungeonRun, cell: number, why: string): void {
    const hitMs = me.c.strike(PICKAXE_COOLDOWN_MS, { tool: 'pickaxe', reduced: prefersReducedMotion() });
    faceCell(cell);
    haptic('hit');
    label.show(String(cell), why, 0, 1, performance.now() + 900); // words: longer than a hit bar
    labelCell = cell;
    void waitImpact(hitMs).then(() => {
      if (!active || run?.map.n !== r.map.n) return;
      const x = (cell % r.map.cols) + 0.5;
      const z = Math.floor(cell / r.map.cols) + 0.5;
      const mid = (a: number, b: number): number => a + (b / U - a) * 0.35; // the side you hit
      audio3d.fight('block');
      fx.sparkle(mid(x, r.player.x), map.nodeTop(cell) * 0.7, mid(z, r.player.y), hex('silver'), 9, 0.5);
      fx.puff(mid(x, r.player.x), map.nodeTop(cell) * 0.6, mid(z, r.player.y), 3, 0.1);
      nudgeToCell(cell, 'dig');
    });
  }

  function climbOut(): void {
    // The rope cancels the walk. Neither retry the tap nor look for a detour.
    early = null;
    digWant = null;
    press = null;
    actionDig = false;
    withTool.drop();
    input({ t: 'rope_up' });
  }

  function input(i: DungeonInput): void {
    if (!run || halted || runWaits()) return;
    void api.dungeonInput(i).then((u) => u && handle(u));
  }

  /** The rock the Dig button takes now: what is drawn, in a tap's reach. */
  const nextDig = (r: DungeonRun, held = false): number | null =>
    aheadDig(r, map.viewSeen(r, fog.seen, { x: disp.x / U, z: disp.y / U }), r.player, aim.facing, held);

  /** tap (D4 M1) = a fresh press: only it can be a timed tap (a held repeat never is). */
  function sendDig(cell: number, tap = false): void {
    if (!run) return;
    if (netted() || withTool.busy) return withTool('pickaxe', () => sendDig(cell, true)); // the press stays: holding goes on after the switch
    lastDigSent = run.timeMs + run.carryMs;
    early = tap ? earlyTap(cell, lastDigSent, run.player.pickReadyAt) : null;
    digWant = { cell, at: run.timeMs };
    walkCutAt = run.timeMs;
    input({ t: 'click_dig', c: cell % run.map.cols, r: Math.floor(cell / run.map.cols), ...(tap ? { tap: true } : {}) });
  }

  function newFloor(r: DungeonRun, deeper = false): void {
    early = null;
    withTool.drop(); // it meant a rock of the floor above
    label.hide();
    prospecting = canProspect(r);
    hud.prospect(prospecting);
    fog.reset();
    map.setFloor(r);
    dress.setFloor(r);
    cart.setFloor();
    fx.clear();
    finds.clear();
    pouches.clear();
    lantern.color.set(hex(mineBandAt(r.floor).lantern));
    // TWO SHAFTS: the shaft colours your light and the sky.
    const shaft = r.dig?.shaft;
    const look = floorLook(r); // or the run's mood
    if (look) lantern.color.lerp(new THREE.Color(hex(look.lamp)), look.pull);
    calmLight(lantern.color, MINE_LIGHT_KEEP);
    depthLook.set(r.floor, look);
    audio3d.depth(r.floor);
    hazardSeen.clear();
    announced.clear();
    sign = null;
    // MINE 10 Dec: going down the ladder: the screen comes up out of black with the new depth's name.
    if (deeper) hud.descend(r.floor, shaft);
    // BIG-MINE-1 THE LANTERN HOLLOW: a warm word at its door, and a hint on the last depth that something waits below.
    if (deeper && r.dig?.hollow && !r.dig.hollow.pocket) toast(HOLLOW_LINES[r.dig.hollow.note % HOLLOW_LINES.length]!);
    else if (deeper && r.dig?.cave && r.floor === DIG_DEPTH_MAX && r.maxFloors > r.floor) toast('The last dark. Below its ladder, something warm glows...');
    // D12 M3: going down into a deep band names what its stone may hold (once per band).
    // 19 DEC C: climbing down onto today's seam says so, in the same toast as a band's word (one calm line, not two).
    const seamWords = deeper ? seamArrivalLine(r) : null;
    const band = deepBandAt(r.floor);
    const special = r.dig?.special;
    // EVERY RUN ANOTHER MINE: a special floor says so in one line (the band's word then waits for the next floor).
    if (special && r.floor < DIG_DEPTH_MAX && (deeper || r.timeMs < 1500)) {
      sightingToastAt = performance.now(); // a glint nearby still sparkles, but does not talk over this line
      toast(`${MINE_SPECIAL_LINES[special.id]}${seamWords ? ` ${seamWords}` : ''}`);
    } else if (band && deeper && firstHint('mine.band.' + band.block)) {
      toast(`${band.name}: the stone here may break into ${getBlockType(band.block).name.toLowerCase()}.${seamWords ? ` ${seamWords}` : ''}`);
    } else if (seamWords) toast(seamWords);
    mobs.clear();
    bugs.clear();
    standAt(r);
    rig.setBounds(r.map.cols, r.map.rows);
    rig.jumpTo({ x: disp.x / U, z: disp.y / U });
  }

  /** The avatar stands where the run says, at once (a new depth, I am stuck): new trails, no glide. */
  function standAt(r: DungeonRun): void {
    trail.reset();
    renderClock.reset();
    mobTrails.clear();
    sample(r);
    digWant = null;
    disp = { x: r.player.x, y: r.player.y };
    aim.reset(disp);
    ring.show(null, 0, true);
    downSaid = false;
    me.c.pos = { ...disp };
    me.c.stop();
  }

  async function enter(r: DungeonRun, paused: boolean): Promise<void> {
    // As in the crypt (crypt3d.ts enter): a saved visit comes in at once, a new one under the dusk cover with its clock still.
    if (paused || !h.arrive) {
      build(r);
      show(r);
    } else {
      halted = true;
      try {
        await h.arrive(scene, () => rig.camera, () => build(r), () => show(r));
      } finally {
        halted = false;
        pendingMs = 0;
      }
    }
    if (paused) {
      halted = true;
      const resumed = showResume(h.ui, 'Your mine visit was saved. Tap Resume to go on.');
      skinPanels(h.ui);
      await resumed;
      await api.dungeonResume();
      halted = false;
      pendingMs = 0;
    }
    // The very first time on this device: what to do here, in one line.
    const store = prefixedStorage(browserStorage());
    if (!paused && store.get('pixel-hotel.mine-said') === null) {
      store.set('pixel-hotel.mine-said', '1');
      toast('Dig the rocks with ore. The ladder takes you down.');
    }
    checkStatus();
  }

  /** The mine with you in it; nothing of the HUD yet. */
  function build(r: DungeonRun): void {
    active = true;
    run = r;
    exitModeSent = null;
    home = { ...me.c.pos };
    roomSpeed = me.c.speed;
    pendingMs = 0;
    gap.reset();
    busy = false;
    scene.add(me.c.root);
    // RUN 3D-4 #16: no waiter's apron in a run (it read as a pale card at the hip).
    me.setApron(false);
    setPeopleRim(RIM_COOL);
    showHand();
    me.setRunMode(true);
    gearSaid.clear();
    said.clear();
    goal = null;
    goalHome = null;
    newFloor(r);
    rig.setSize(innerWidth, innerHeight);
    const wantZoom = r.dig?.cave ? CAVE_ZOOM : MINE_ZOOM;
    if (wantZoom !== appliedZoom) rig.zoomBy(wantZoom / appliedZoom);
    appliedZoom = wantZoom;
  }

  function show(r: DungeonRun): void {
    hud.show(true);
    trip = null;
    hud.trip(null);
    void api.getPlayer().then((p) => {
      hud.deepest(p.mineDeepest ?? 1);
      if (!active) return;
      for (const id of Object.keys(p.seen)) if (isBugId(id)) caughtBefore.add(id);
      pickTier = sweepTierOf(p.gear);
      goal = pickTripGoal(p, 'mine');
      goalHome = p.materials;
      trip = tripCard(p, 'mine');
      if (run) trip.hudUpdate(cryptTripBag(run), hud.trip); // M5: what the ore cart sent up counts too
    });
    fight.show(true);
    h.entered?.();
    hud.refresh(r);
    fight.refresh(r);
    h.barChanged?.();
  }

  function sample(r: DungeonRun): void {
    trail.push(r.timeMs, r.player.x, r.player.y);
    mobTrails.push(r.timeMs, r.enemies);
  }

  /** RUN 3D-3 #8: the rule dropped the last dig without a swing (no way to an open side): dig toward it, or say it cannot be reached. */
  function judgeDig(r: DungeonRun): void {
    const w = digWant;
    if (!w) return;
    const fate = digFate(r, w);
    if (fate === 'coming') return;
    digWant = null;
    if (fate === 'swung') return;
    if (!r.dig?.kinds[w.cell] || r.status !== 'active') return;
    const step = stepToward(r, map.viewSeen(r, fog.seen, { x: disp.x / U, z: disp.y / U }), r.player, w.cell);
    if (step !== null) {
      if (press?.kind === 'dig' && press.cell === w.cell) press.via = step;
      sendDig(step);
      return;
    }
    faceCell(w.cell);
    shake = Math.max(shake, 0.06);
    const now = performance.now();
    if (now - noReachToastAt > NO_REACH_TOAST_MS) {
      noReachToastAt = now;
      toast("Can't reach that block.");
    }
  }

  function handle(u: RunUpdate): void {
    const before = run;
    if (!before || !active) return;
    run = u.run;
    if (u.run.map.n !== before.map.n || u.run.map.seed !== before.map.seed) newFloor(u.run, u.run.floor > before.floor);
    else sample(u.run);
    h.popups.show(u.gains);
    effects(u.run);
    finishedCell = finishedDigCell(u.run.events) ?? finishedCell;
    for (const s of u.surprises ?? []) showPouch(s, u.run);
    judgeDig(u.run);
    hud.refresh(u.run);
    fight.refresh(u.run);
    h.barChanged?.();
    trip?.hudUpdate(cryptTripBag(u.run), hud.trip);
    if (u.result) void finish(u.result);
    else checkStatus();
  }

  /** SURPRISE LADDER V3: an opened pouch goes to the shared opening, on its spot or (its floor is gone) beside the avatar. */
  function showPouch(s: RunSurprise, r: DungeonRun): void {
    const src = getSurpriseSource(s.source);
    const { seed, n } = r.map;
    h.surprise?.({
      mode: src.mode, tier: s.tier, carrier: src.carrier, theme: src.theme, loot: s.loot, odds: bandOdds(src, s.depth), first: s.first,
      had: { seen: (id) => s.seenBefore.includes(id), owned: (id) => s.ownedBefore.includes(id) },
      owned: new Set(s.ownedBefore),
      ...(s.extraFloorRoll ? { extraFloorRoll: true } : {}), // the mine chest: its odds sheet counts the extra roll
      at: s.left ? null : { x: s.x / U, y: 0, z: s.y / U },
      ...(s.left ? { later: true } : {}), // left behind: one card once you are out, never over a run
      here: () => active && run?.map.n === n && run.map.seed === seed,
    });
  }

  // Only the shaft chooser needs the gear target.
  let goal: TripGoal | null = null;
  let goalHome: Player['materials'] | null = null;
  const label = new HitLabel(h.ui);
  let labelCell = -1;
  function showLabel(r: DungeonRun, cell: number): void {
    const kind = r.dig?.kinds[cell];
    if (!kind) return;
    const mb = getMineBlock(kind);
    const size = oreSizeAt(r.dig, cell);
    const name = r.dig && greatStoneAt(r.dig, cell) ? 'Great stone' : size === 'normal' ? mb.name : `${size === 'big' ? 'Big' : 'Small'} ${mb.name.toLowerCase()}`;
    label.show(String(cell), name, hitNodes(r.dig!)[cell] ?? 0, nodeHits(r.dig!, cell, r.player.pickFit), performance.now());
    labelCell = cell;
  }

  /** MINE FLOOR TALLY: the floor and veins cleared at the last frame (a toast once, when the last vein of a floor breaks). */
  let tallySeen = { floor: -1, cleared: 0 };
  /** M-E: names a worn mine gear piece at work once per visit (the coat's knock, the boots' crack); true when it spoke. */
  function gearToast(e: DungeonRun['events'][number]): boolean {
    const m = gearMoment(e, gearSaid);
    if (!m) return false;
    gearSaid.add(m.id);
    toast(m.line);
    return true;
  }
  /** When the pickaxe of the last break lands (its strike's impact, ms). */
  let brokeMs = 0;
  /** The same moment on the frame clock (s). */
  let brokeAt = 0;
  function effects(r: DungeonRun): void {
    const tally = tallyCount(r.dig);
    if (tally && tally.total > 0) {
      if (tallySeen.floor === r.floor && tallySeen.cleared < tally.total && tally.cleared === tally.total) toast('Every vein on this floor cleared! Take the ladder for a bonus.');
      tallySeen = { floor: r.floor, cleared: tally.cleared };
    }
    showPaidLoot(mobs.drops.spawn, r.events);
    for (const e of r.events) {
      if (e.t === 'dig') {
        // O20: the pickaxe strike (fits the dig cooldown); the knock, sound and chips land on its impact.
        const hitMs = me.c.strike(PICKAXE_COOLDOWN_MS * copperPace(e.streak), { tool: 'pickaxe', reduced: prefersReducedMotion() });
        const kind = r.dig?.kinds[e.cell] || 'stone';
        const cave = !!r.dig?.cave;
        const progress = blockProgress(r, e.cell);
        showLabel(r, e.cell);
        if (heartGuarded(r.dig, e.cell)) sayOnce('heart', 'The heart of the vein! Take it now and the rest crumbles to stone.');
        faceCell(e.cell);
        if (r.dig?.finds?.[e.cell]?.kind === 'geode') {
          if (e.timed) finds.geodeTap();
          teach('geode', 'A geode! Keep hitting it. A tap just as the pick comes back up counts double.');
        }
        const great = !!r.dig && greatStoneAt(r.dig, e.cell);
        if (great) bugs.hitStone(clockS + hitMs / 1000);
        // The tap itself is answered at once (29 Dec): a tick in the hand and dust off the rock; the crack, the chips and the ring wait for the pickaxe.
        haptic('hit');
        fx.puff((e.cell % r.map.cols) + 0.5, map.nodeTop(e.cell), Math.floor(e.cell / r.map.cols) + 0.5, 2, 0.1);
        map.pend(e.cell); // DIG + FIGHT FEEL: the new crack shows when the pickaxe lands, not at the tap
        void waitImpact(hitMs).then(() => {
          if (!active) return;
          const stageUp = map.punch(e.cell, progress);
          // D4 M1: a timed tap rings higher and throws a spark (it counted double).
          if (cave && h.block) h.block('hit', kind, e.timed ? Math.min(1, progress + 0.45) : progress);
          else h.sfx?.('punch');
          audio3d.pick(pickTier);
          // DIG + FIGHT FEEL: more chips as the rock gives; a new crack stage throws a burst and nudges a little harder.
          spawnChips(e.cell, kind, chipCount(progress, stageUp));
          if (e.timed) rhythmSpark(e.cell);
          if (e.streak) copperRing(e.cell, e.streak);
          if (kind === 'cobalt' && cave) cobaltHiss(e.cell, progress);
          nudgeToCell(e.cell, stageUp ? 'bump' : 'dig'); // AF10: a whisper toward the rock
        });
      } else if (e.t === 'dig_broken') {
        if (label.key === String(e.cell)) label.hide();
        if (e.find === 'cap') {
          pickCap(r, e.cell);
          continue;
        }
        // O20 + MINE 10 Dec: the rock stays standing until the pickaxe lands, THEN it bursts (sound, chunks, dust, the nudge).
        const hitMs = me.c.strike(PICKAXE_COOLDOWN_MS * copperPace(e.streak), { tool: 'pickaxe', reduced: prefersReducedMotion() });
        brokeMs = hitMs;
        brokeAt = clockS + hitMs / 1000;
        haptic('hit'); // the tap is answered at once; the burst waits for the pickaxe
        mobs.veinBroken(e.cell, clockS + hitMs / 1000);
        const cave = !!r.dig?.cave;
        if (cave) map.linger(e.cell, e.kind);
        faceCell(e.cell);
        // DIG + FIGHT FEEL: what the rock drops stays inside it until the pickaxe lands, then hops out of its top.
        {
          const cols = r.map.cols;
          mobs.holdDrops((e.cell % cols) + 0.5, Math.floor(e.cell / cols) + 0.5, clockS + hitMs / 1000, Math.max(0.3, map.nodeTop(e.cell)));
        }
        // R21-CHEST-1c: the vault's chest waits for the same impact, then just stands there (no hop).
        const pouch = r.events.find((x) => x.t === 'pouch_drop' && (x.cell === e.cell || (x.chest === true && e.find === 'vault')));
        if (pouch?.t === 'pouch_drop') pouches.hold(pouch.id, clockS + hitMs / 1000, pouch.chest ? -1 : Math.max(0.3, map.nodeTop(e.cell)));
        const floorN = r.map.n;
        const points = e.kind === 'silver' ? silverPoints(r, e.cell, fog.seen) : null;
        void waitImpact(hitMs).then(() => {
          map.unlinger(e.cell);
          if (!active || run?.map.n !== floorN) return;
          map.punch(e.cell, 1);
          breakBurst(e.cell, e.kind);
          if (cave && h.block) h.block('break', e.kind, 1);
          else h.sfx?.('break');
          audio3d.pick(pickTier);
          if (e.timed) rhythmSpark(e.cell);
          if (e.streak) copperRing(e.cell, e.streak);
          if (points) followSilver(r, e.cell, points);
          if (e.find) findOpened(e.cell, e.find, e.kind);
          // AF10: a break nudges toward the block (ore a little more; was a random shake for ore only) and buzzes.
          nudgeToCell(e.cell, e.kind !== 'stone' && e.kind !== 'dirt' && e.kind !== 'clay' ? 'kill' : 'break');
          haptic('break');
        });
      } else if (e.t === 'deep_block') {
        // D12 M3: a deep-band stone broke into a building block (the block itself comes as the usual drop).
        const cols = r.map.cols;
        fx.sparkle((e.cell % cols) + 0.5, 0.5, Math.floor(e.cell / cols) + 0.5, hex('white'), 14, 0.9);
        toast(`${getBlockType(e.item).name}! A building block out of the deep rock.`);
      } else if (e.t === 'vault_open') {
        // D12 M4: the cracked wall gave way: the hidden vault behind it is open (its blocks lie inside).
        const cols = r.map.cols;
        for (const c of e.cells) fx.sparkle((c % cols) + 0.5, 0.4, Math.floor(c / cols) + 0.5, hex('gold'), 10, 1.1);
        shake = Math.max(shake, 0.15);
        haptic('break');
        audio3d.mine('vault');
        // R21-CHEST-1c: the floor's ladder chest stands in it, closed, in its tier.
        const chest = r.events.find((x) => x.t === 'pouch_drop' && x.chest);
        toast(chest?.t === 'pouch_drop' ? `The cracked wall gives way: a hidden vault with a ${containerTitle(chest.tier, 'chest')}!` : 'The cracked wall gives way: a hidden vault!');
      } else if (e.t === 'gas_hiss') {
        finds.gas(e.cell, r.map.cols);
        audio3d.act('gas');
        shake = Math.max(shake, 0.08);
        haptic('hurt');
        toast('Gas! Step away!');
        if (e.ore) {
          // ORE NATURES: a held Dig button lets go here, or it would dig on with you standing in the gas.
          press = null;
          actionDig = false;
        }
      } else if (e.t === 'gas_burst') {
        audio3d.act('gasBurst');
        if (e.damage > 0) {
          audio3d.sfx('hurt');
          flashScreen(h.ui, 160, 'hurt');
          shake = Math.max(shake, 0.2);
        }
        gearToast(e);
      } else if (e.t === 'ladder_found') {
        map.revealLadder();
        audio3d.mine('ladder');
        shake = Math.max(shake, 0.1);
        // MINE 10 Dec: the ladder's welcome: warm sparks rise out of the hole.
        fx.sparkle(r.map.exit.c + 0.5, 0.3, r.map.exit.r + 0.5, hex('butter'), 18, 1.2);
        // M5 ORE CART: on a cart depth the ladder says the bag rides up from here.
        toast(r.floor >= r.maxFloors ? 'Last depth! The ladder leads home.' : cartBanksHere(r) ? 'You found the ladder down! The ore cart is waiting.' : shaftsLine(r) ?? 'You found the ladder down!');
      } else if (e.t === 'tally_bonus') {
        toast(`Floor cleared: +${e.qty} ${itemName(e.item)}`);
      } else if (e.t === 'tally_full') {
        // BIG-MINE-1: the last vein of the floor broke; the sure bonus waits at the ladder.
        toast(`Every vein cleared! Take the ladder for +${e.qty} ${itemName(e.item)}.`);
      } else if (e.t === 'seam_cleared') {
        // BIG-MINE-1 SEAM BONUS: today's seam fully broken; its bar pops out where the last node stood.
        haptic('break');
        toast(`Today's seam is yours: +${e.qty} ${itemName(e.item)}!`);
      } else if (e.t === 'hollow_lantern') {
        // BIG-MINE-1 LANTERN HOLLOW: a lantern flipped with its neighbours.
        me.c.strike(PICKAXE_COOLDOWN_MS, { tool: 'pickaxe', reduced: prefersReducedMotion() });
        faceCell(e.cell);
        const cols = r.map.cols;
        fx.sparkle((e.cell % cols) + 0.5, 0.6, Math.floor(e.cell / cols) + 0.5, hex('butter'), 8, 0.6);
        audio3d.mine(r.dig?.kinds[e.cell] === 'lantern_lit' ? 'lanternOn' : 'lanternOff', e.lit / Math.max(1, e.total));
        if (firstHint('mine.lanterns')) {
          // RT5 PUZZLE POCKET: a little ring on an ordinary depth names what it guards.
          toast(e.pocket ? `Lanterns guard a chest! A tap flips one and its two neighbours. ${e.lit} of ${e.total} burn.` : `Each tap flips a lantern and its two neighbours. ${e.lit} of ${e.total} burn.`);
        } else if (e.lit < e.total) toast(`Lanterns ${e.lit} of ${e.total}.`);
      } else if (e.t === 'hollow_open') {
        haptic('break');
        audio3d.mine('chestUnlock');
        const h = r.dig?.hollow;
        if (h) fx.sparkle((h.chest % r.map.cols) + 0.5, 0.6, Math.floor(h.chest / r.map.cols) + 0.5, hex('gold'), 24, 1.2);
        toast('Every lantern burns, the chest is open!');
      } else if (e.t === 'hollow_locked') {
        bounceOff(r, e.cell, 'Locked');
        audio3d.mine('chestLocked');
        toast("The miners' chest is locked. Light every lantern first.");
      } else if (e.t === 'hollow_chest') {
        haptic('break');
        audio3d.mine('chestLoot');
        toast(e.pocket ? `The miners' chest: ${e.items} things for your bag.` : `The miners' chest: ${e.items} things for your bag. Rest a while, then climb home.`);
      } else if (e.t === 'cart_banked') {
        // M5 ORE CART: the bag rode up safe from the depth above; a carry-out can no longer cost any of it.
        haptic('break');
        cart.depart(r, r.map.spawn.x / U, r.map.spawn.y / U, prefersReducedMotion());
        audio3d.mine('cart');
        toast(e.items > 0 ? `Ore cart: ${e.items} ${e.items === 1 ? 'thing rides' : 'things ride'} up safe. Your bag is empty again.` : 'Ore cart: your gems ride up safe.');
      } else if (e.t === 'dig_too_hard') {
        bounceOff(r, e.cell, 'Needs a steel pickaxe');
        if (!said.has('hard')) toast.clear?.(); // the answer to this tap goes before an older line
        sayOnce('hard', 'Too hard: mithril needs a steel pickaxe.');
      }
      else if (e.t === 'wall_shut') {
        // M3: the rock settles: the side not taken is gone.
        const cols = r.map.cols;
        fx.puff((e.cell % cols) + 0.5, 0.4, Math.floor(e.cell / cols) + 0.5, 8, 0.24);
        audio3d.mine('wall');
        shake = Math.max(shake, 0.12);
        toast('The rock settles: the other way is shut.');
      } else if (e.t === 'wall_heart') {
        const cols = r.map.cols;
        fx.sparkle((e.cell % cols) + 0.5, 0.6, Math.floor(e.cell / cols) + 0.5, hex('gold'), 24, 1.2);
        haptic('break');
        audio3d.mine('heart');
        toast(`The heart of the vein: +${e.qty} ${itemName(e.item)}!`);
      } else if (e.t === 'vein_heart') {
        // VEIN HEARTS: what still stood of the vein keeps its look until the pickaxe lands, then it crumbles away from the heart, node by node.
        const cols = r.map.cols;
        const floorN = r.map.n;
        map.hold(e.crumbled, e.kind);
        // A bar for the seam or a cleared floor has its own words.
        const words = r.events.some((x) => x.t === 'seam_cleared' || x.t === 'tally_full') ? null : heartWords(e);
        void waitImpact(brokeMs).then(() => {
          if (!active || run?.map.n !== floorN) return;
          audio3d.mine('heart');
          if (words) toast(words);
          fx.sparkle((e.cell % cols) + 0.5, 0.7, Math.floor(e.cell / cols) + 0.5, hex('gold'), 22, 1.2);
          for (const { cell, wait } of crumbleOrder(e.crumbled, e.cell, cols, prefersReducedMotion())) {
            window.setTimeout(() => {
              if (!active || run?.map.n !== floorN) return;
              breakBurst(cell, e.kind);
              fx.puff((cell % cols) + 0.5, 0.35, Math.floor(cell / cols) + 0.5, 5, 0.22);
              map.crumble(cell);
              if (h.block) h.block('break', 'stone', 0.5);
            }, wait);
          }
          if (e.crumbled.length > 0) shake = Math.max(shake, 0.12);
        });
      } else if (e.t === 'cave_crack') {
        audio3d.act('crack');
        if (!gearToast(e)) toast(e.roof ? 'The roof cracks! Step back.' : 'The floor cracks! Step away.');
        if (e.roof) shake = Math.max(shake, 0.08);
      } else if (e.t === 'cave_in') {
        audio3d.act('caveIn');
        shake = 0.25;
        flashScreen(h.ui, 160, 'hurt');
        gearToast(e);
      }
      // THE CALM MINE: what crawls out, what bolts, what you net, and the great stone.
      else if (e.t === 'bug_out') {
        const gone = brokeAt - clockS;
        void waitImpact(Math.max(0, gone * 1000)).then(() => {
          if (!active) return;
          fx.puff(e.x / U, 0.15, e.y / U, 6, 0.18);
          audio3d.day('critter');
          haptic('hit');
          if (rankOfBug(e.kind) !== 'common') fx.sparkle(e.x / U, 0.4, e.y / U, rankHex(e.kind), 14, 0.8);
          if (firstBug()) teach('bug', 'Something crawled out! Tap it to net it.');
        });
      } else if (e.t === 'bug_run') {
        const b = r.dig?.bugs?.find((x) => x.id === e.bugId);
        if (b) fx.puff(b.x / U, 0.1, b.y / U, 3, 0.12);
        sayOnce('shy', 'Too fast, it bolted!');
      } else if (e.t === 'bug_vein') {
        fx.sparkle((e.cell % r.map.cols) + 0.5, 0.7, Math.floor(e.cell / r.map.cols) + 0.5, hex('gold'), 14, 0.8);
        audio3d.day('critter');
        teach('beetle', 'The glow beetle sits by a rich vein.');
      } else if (e.t === 'bug_caught') {
        const hitMs = me.c.strike(NET_SWING_MS, { tool: 'net', reduced: prefersReducedMotion() });
        me.c.face(Math.atan2(e.x - disp.x, e.y - disp.y));
        bugs.take(e.bugId, clockS + hitMs / 1000);
        const bug = getBug(e.kind);
        void waitImpact(hitMs).then(() => {
          if (!active) return;
          fx.sparkle(e.x / U, 0.35, e.y / U, rankHex(e.kind), bug.rank === 'common' ? 8 : 20, bug.rank === 'common' ? 0.6 : 1.2);
          audio3d.pickup(bug.rank);
          haptic('break');
          const isNew = !caughtBefore.has(e.kind);
          caughtBefore.add(e.kind);
          toast([{ name: bug.name, rank: bug.rank, icon: materialIconUrl(e.kind) }, isNew ? ' netted! New in your Book.' : ' netted!']);
        });
      } else if (e.t === 'great_crack') {
        shake = Math.max(shake, 0.16);
        breakBurst(e.cell, 'stone');
        audio3d.act('crack');
        teach('great', 'The great stone cracks, and things crawl out of it.');
      } else if (e.t === 'great_down') {
        shake = Math.max(shake, 0.25);
        const x = (e.cell % r.map.cols) + 0.5;
        const z = Math.floor(e.cell / r.map.cols) + 0.5;
        fx.burst(x, z, 0.9, chipColors('stone'), 26);
        fx.puff(x, 0.4, z, 14, 0.34);
        fx.sparkle(x, 0.7, z, hex('gold'), 20, 1.3);
      }
      else if (e.t === 'no_use') {
        if (clockS - noTargetAt > 1.5) toast('Nothing to use here.');
        noTargetAt = clockS;
      }
      else if (e.t === 'level_up') {
        toast(`Level ${e.level}!`);
        haptic('levelUp');
      }
      else if (e.t === 'drop_full') toast('Bag full: that one stays on the ground.');
      else if (e.t === 'unstuck') toast('Back at the start of this floor.');
      else if (e.t === 'unstuck_no') toast('Not now: something is after you.');
      // rope_start: the bar under the beam says 'Climbing out... stand still' and fills; no second text (playtest 24 Dec).
      else if (e.t === 'rope_broken') toast(e.why === 'hurt' ? 'The rope slipped: you were hurt.' : 'You let go of the rope.');
      else if (e.t === 'potion') {
        audio3d.mine('drink');
        toast(`+${e.healed} hp`);
      }
      else if (e.t === 'gem_pickup') {
        // EC14: a gem stack fires one event per piece: one clink per GEM_SFX_GAP_MS.
        const now = performance.now();
        if (now - gemSfxAt >= GEM_SFX_GAP_MS) {
          h.sfx?.('coins');
          gemSfxAt = now;
        }
      }
    }
  }
  /** The last gem clink (performance.now ms); a stack's pieces clink at most once per GEM_SFX_GAP_MS. */
  const GEM_SFX_GAP_MS = 60;
  let gemSfxAt = -Infinity;
  const said = new Set<string>();
  function sayOnce(id: string, text: string): void {
    if (said.has(id)) return;
    said.add(id);
    toast(text);
  }
  function teach(id: string, text: string): void {
    if (firstHint('mine.' + id)) toast(text);
  }
  /** The insects this player netted before (their toast says when one is new); read at the start of the visit. */
  const caughtBefore = new Set<string>();
  const firstBug = (): boolean => caughtBefore.size === 0;
  const rankOfBug = (k: BugId): Rank => getBug(k).rank;
  const rankHex = (k: BugId): string => PALETTE[RANK_COLORS[rankOfBug(k)]] ?? '#ffffff';

  /** Hits done over the hardness of the node (0..1) for the block voice pitch. */
  function blockProgress(r: DungeonRun, cell: number): number {
    const kind = r.dig?.kinds[cell];
    return kind ? Math.min(1, (hitNodes(r.dig!)[cell] ?? 0) / Math.max(1, nodeHits(r.dig!, cell, r.player.pickFit))) : 0;
  }

  function faceCell(cell: number): void {
    if (!run) return;
    const cx = ((cell % run.map.cols) + 0.5) * U;
    const cy = (Math.floor(cell / run.map.cols) + 0.5) * U;
    me.c.face(Math.atan2(cx - disp.x, cy - disp.y));
    // The Dig button goes on with the rock you just hit or tapped.
    aimDir = { x: cx - disp.x, y: cy - disp.y };
    aim.facing = { ...aimDir };
  }

  /** AF10: a camera nudge from the avatar toward a cell (a dig, a break). */
  function nudgeToCell(cell: number, kind: FeelKind): void {
    if (!run) return;
    const cx = ((cell % run.map.cols) + 0.5) * U;
    const cy = (Math.floor(cell / run.map.cols) + 0.5) * U;
    nudge = nextNudge(nudge, kind, cx - disp.x, cy - disp.y, clockS, prefersReducedMotion());
  }

  /** The chip colours of a kind: mostly the rock, some of the detail (the ore's colour). */
  function chipColors(kind: MineBlockId): string[] {
    const look = mineBlockLook(kind);
    return [hex(look.base), hex(look.base), hex(look.detail)];
  }

  /** A hit: chips fly away from the avatar (J4) off the rock's face, with a little grit (MINE 10 Dec: pooled, no mesh per chip). */
  function spawnChips(cell: number, kind: MineBlockId | '', n: number): void {
    if (!run || !kind) return;
    const cx = (cell % run.map.cols) + 0.5;
    const cz = Math.floor(cell / run.map.cols) + 0.5;
    const away = Math.atan2(cx - disp.x / U, cz - disp.y / U);
    // From the side facing the avatar, a little above the middle of the rock.
    fx.chips(cx - Math.sin(away) * 0.3, Math.max(0.3, map.nodeTop(cell) * 0.7), cz - Math.cos(away) * 0.3, away, chipColors(kind), n);
  }

  /** MINE 10 Dec: a node breaks: chunks and dust; ore also throws sparks in its rank colour (rare ore more). */
  /** D4 M1: the spark of a timed tap (butter sparks off the node's top); the first one says what it was. */
  function rhythmSpark(cell: number): void {
    if (!run) return;
    fx.sparkle((cell % run.map.cols) + 0.5, map.nodeTop(cell), Math.floor(cell / run.map.cols) + 0.5, hex('butter'), 10, 0.6);
    haptic('hit');
    teach('rhythm', 'On the beat: that tap hit the rock twice!');
  }

  /** ORE NATURES, copper: every swing of a streak rings higher and throws more warm sparks. */
  function copperRing(cell: number, streak: number): void {
    if (!run) return;
    const share = streak / COPPER_STREAK_MAX;
    audio3d.mine('copper', share);
    fx.sparkle((cell % run.map.cols) + 0.5, Math.max(0.35, map.nodeTop(cell) * 0.9), Math.floor(cell / run.map.cols) + 0.5, hex('orange'), 4 + streak * 3, 0.4 + share * 0.4);
    if (streak >= 2) teach('copper', 'Copper likes a rhythm: keep hitting copper and you swing faster.');
  }

  /** ORE NATURES, cobalt: the rock spits gas at every hit, more the closer it is to breaking. */
  function cobaltHiss(cell: number, progress: number): void {
    if (!run) return;
    audio3d.mine('cobalt', progress);
    fx.sparkle((cell % run.map.cols) + 0.5, map.nodeTop(cell), Math.floor(cell / run.map.cols) + 0.5, hex('lime'), 4 + Math.round(progress * 8), 0.45 + progress * 0.4);
    teach('cobalt', 'Cobalt hisses with gas. Step back when it breaks!');
  }

  /** ORE NATURES, silver: the vein it points at, the way there, and until when it glitters (frame clock, s). */
  let sign: { cells: number[]; way: number[]; until: number; again: number } | null = null;
  /** One run of sparks along the way, cell by cell. */
  function runSparks(r: DungeonRun, way: readonly number[]): void {
    const { cols } = r.map;
    const floorN = r.map.n;
    const color = hex('white');
    const beat = prefersReducedMotion() ? 0 : Math.min(SILVER_STEP_MS, SILVER_RUN_MS / way.length);
    way.forEach((cell, i) => window.setTimeout(() => {
      if (!active || run?.map.n !== floorN) return;
      const x = (cell % cols) + 0.5;
      const z = Math.floor(cell / cols) + 0.5;
      const y = Math.max(0.3, map.nodeTop(cell));
      fx.twinkle(x, y, z, color, 0.2);
      fx.twinkle(x + 0.25, y + 0.12, z - 0.2, color, 0.12);
    }, i * beat));
  }

  /** Silver sparks run off along the floor to the vein, which shows itself out of the dark and glitters for a while. */
  function followSilver(r: DungeonRun, from: number, to: SilverSign): void {
    const { cols } = r.map;
    for (const cell of [...to.path, ...to.vein]) for (const c of roundCell(cell, cols, r.map.rows)) fog.seen.add(c);
    sign = { cells: to.vein, way: [...to.path, to.vein[0]!], until: clockS + SILVER_SIGN_S, again: clockS + SILVER_AGAIN_S };
    audio3d.mine('silver');
    const color = hex('white');
    fx.sparkle((from % cols) + 0.5, 0.6, Math.floor(from / cols) + 0.5, color, 12, 0.9);
    runSparks(r, sign.way);
    teach('silver', 'Silver shows the way: follow the sparks to the next vein.');
  }

  /** M4: a mushroom is picked by hand: a short reach, a puff of spores, no pickaxe. */
  function pickCap(r: DungeonRun, cell: number): void {
    const cols = r.map.cols;
    const glow = deepBandAt(r.floor)?.block === 'quartz';
    faceCell(cell);
    me.c.gesture('punch', ACTION_MS.punch);
    fx.puff((cell % cols) + 0.5, 0.35, Math.floor(cell / cols) + 0.5, 5, 0.16);
    fx.sparkle((cell % cols) + 0.5, 0.4, Math.floor(cell / cols) + 0.5, hex(glow ? 'cyan' : 'butter'), 10, 0.7);
    haptic('hit');
  }

  /** D4 M2: what a broken node hid (the loot itself comes as the usual drop). */
  function findOpened(cell: number, find: string, kind: MineBlockId): void {
    if (!run) return;
    const x = (cell % run.map.cols) + 0.5;
    const z = Math.floor(cell / run.map.cols) + 0.5;
    if (find === 'geode') {
      fx.sparkle(x, 0.6, z, hex('orchid'), 22, 1.2);
      toast(`The geode cracks open: ${getMineBlock(kind).drop ? getMineBlock(kind).name : 'treasure'}!`);
    } else if (find === 'fossil') {
      fx.sparkle(x, 0.4, z, hex('cream'), 8, 0.6);
      toast('A fossil! Old bone, out of the rock.');
    } else if (find === 'crate') {
      fx.sparkle(x, 0.4, z, hex('gold'), 14, 0.9);
      toast('A buried crate, packed with ore!');
    }
  }

  function breakBurst(cell: number, kind: MineBlockId): void {
    if (!run) return;
    const cx = (cell % run.map.cols) + 0.5;
    const cz = Math.floor(cell / run.map.cols) + 0.5;
    const h0 = map.nodeTop(cell);
    fx.burst(cx, cz, h0, chipColors(kind), 12);
    const sp = oreSparkle(kind);
    if (sp) fx.sparkle(cx, h0 * 0.8, cz, sp.color, sp.rate >= 1 ? 16 : 6, sp.rate >= 1 ? 1.1 : 0.7);
  }

  /**
   * MINE 10 Dec, per frame (look only): lit ore TWINKLES by rank (rare in its rank colour, more often); a RARE node seen for the first
   * time sparkles once (+ a "Something glints" toast at most every SIGHTING_TOAST_MS); grit DRIZZLES over a cracking cave-in tile; a
   * tile that just FELL drops its rocks (whether or not you stood on it) and shakes the camera by distance.
   */
  function caveMoments(r: DungeonRun, dt: number, ax: number, az: number): void {
    const d = r.dig;
    if (!d?.cave) return;
    const cols = r.map.cols;
    const lit: number[] = [];
    for (const cell of fog.lit) if (d.kinds[cell] && d.kinds[cell] !== 'bedrock') lit.push(cell);
    if (lit.length > TWINKLE_NODES) lit.sort((a, b) => Math.hypot((a % cols) + 0.5 - ax, Math.floor(a / cols) + 0.5 - az) - Math.hypot((b % cols) + 0.5 - ax, Math.floor(b / cols) + 0.5 - az));
    for (const cell of lit.slice(0, TWINKLE_NODES)) {
      const sp = oreSparkle(d.kinds[cell] as MineBlockId);
      if (!sp || Math.random() > sp.rate * dt) continue;
      const a = Math.random() * Math.PI * 2;
      const rr = 0.18 + Math.random() * 0.18;
      fx.twinkle((cell % cols) + 0.5 + Math.sin(a) * rr, map.nodeTop(cell) * (0.55 + Math.random() * 0.45), Math.floor(cell / cols) + 0.5 + Math.cos(a) * rr, sp.color, sp.size);
    }
    // ORE NATURES: the vein the silver pointed at glitters for a while, and the sparks run there again.
    if (sign && (clockS >= sign.until || sign.cells.every((c) => !d.kinds[c]))) sign = null;
    if (sign && clockS >= sign.again) {
      sign.again = clockS + SILVER_AGAIN_S;
      runSparks(r, sign.way);
    }
    for (const cell of sign?.cells ?? []) {
      if (!d.kinds[cell] || Math.random() > SILVER_GLITTER_RATE * dt) continue;
      fx.twinkle((cell % cols) + 0.3 + Math.random() * 0.4, map.nodeTop(cell) * (0.7 + Math.random() * 0.5), Math.floor(cell / cols) + 0.3 + Math.random() * 0.4, hex('white'), 0.18);
    }
    // M3: the first ore that shows in a wall says what it is, once per device (near enough to walk to).
    // Not on arrival (owner 24 Dec): only once you have dug here.
    if (!wallSaid && d.rev > 0 && performance.now() - sightingToastAt > SIGHTING_TOAST_MS && wallNodes(r, fog.lit).some((n) => Math.hypot((n.cell % cols) + 0.5 - ax, Math.floor(n.cell / cols) + 0.5 - az) < 6)) {
      wallSaid = true;
      if (firstHint('mine.vein')) {
        sightingToastAt = performance.now();
        toast('A vein runs into the wall. Dig in and follow it!');
      }
    }
    // A loose roof drips grit, so it is seen before you step under it.
    for (const hz of d.hazards) if (hz.loose && hz.state === 'armed' && fog.seen.has(hz.r * cols + hz.c)) fx.drizzle(hz.c + 0.5, hz.r + 0.5, dt, DRIZZLE_RATE * 0.3);
    const fresh = newRareSightings(r, fog.lit, announced);
    for (const cell of fresh) {
      announced.add(cell);
      const kind = d.kinds[cell] as MineBlockId;
      const sp = oreSparkle(kind);
      fx.sparkle((cell % cols) + 0.5, map.nodeTop(cell), Math.floor(cell / cols) + 0.5, sp?.color ?? hex('white'), 14, 0.8);
      const now = performance.now();
      if (now - sightingToastAt > SIGHTING_TOAST_MS) {
        sightingToastAt = now;
        toast(d.finds?.[cell]?.kind === 'geode' ? 'A geode glints!' : sightingLine(kind));
        haptic('hit');
      }
    }
    // M-E: the first rare glint only the worn Glowcap helm reaches is named once per device (never in the same breath as a sighting).
    if (!gearSaid.has('glowcap_helm') && performance.now() - sightingToastAt > SIGHTING_TOAST_MS && helmGlintCells(r).some((c) => fog.seen.has(c))) {
      gearSaid.add('glowcap_helm');
      teach('helm', gearLine('glowcap_helm'));
    }
    for (const hz of d.hazards) if (hz.kind !== 'gas' && hz.state === 'cracking' && fog.seen.has(hz.r * cols + hz.c)) fx.drizzle(hz.c + 0.5, hz.r + 0.5, dt, DRIZZLE_RATE);
    for (const cell of fallenSince(r, hazardSeen)) {
      if (!fog.seen.has(cell)) continue;
      const x = (cell % cols) + 0.5;
      const z = Math.floor(cell / cols) + 0.5;
      fx.rockfall(x, z, chipColors('stone'));
      shake = Math.max(shake, fallShake(Math.hypot(x - ax, z - az)));
      if (h.block && Math.hypot(x - ax, z - az) < 8) h.block('break', 'stone', 1);
    }
  }

  /** A rock with an insect in it stirs now and then while you are near: it jumps a little and lets grit fall. */
  let rustleAt = 0;
  function rustle(r: DungeonRun, t: number): void {
    if (t < rustleAt) return;
    rustleAt = t + RUSTLE_EVERY_S;
    for (const cell of rustlingCells(r)) {
      if (!fog.lit.has(cell)) continue;
      map.punch(cell, blockProgress(r, cell));
      fx.puff((cell % r.map.cols) + 0.5, map.nodeTop(cell), Math.floor(cell / r.map.cols) + 0.5, 3, 0.1);
    }
  }

  /** TWO SHAFTS: what lies below, said when the ladder is found, so you can clear the floor with that in mind. */
  function shaftsLine(r: DungeonRun): string | null {
    const o = shaftOffers(r);
    return o && `The ladder! Two ways down: ${shaftName(o[0])} or ${shaftName(o[1])}.`;
  }

  /** Answers the exit choice (with the shaft picked) and lets the run go on. */
  function chooseExit(choice: 'deeper' | 'leave' | 'stay', shaft?: ShaftId): void {
    halted = false;
    pendingMs = 0;
    input({ t: 'choose_exit', choice, ...(shaft ? { shaft } : {}) });
  }

  function checkStatus(): void {
    const r = run;
    if (!r || halted || r.status !== 'exit_choice') return;
    halted = true;
    press = null;
    toast.clear?.();
    // RUN 3D-3 #15: the same number as the run HUD's one money counter.
    const notes = trip?.exitNotes(cryptTripBag(r)) ?? [];
    const pair = prospecting ? prospectNote(r.bag) : null;
    if (pair) notes.push(pair);
    const offers = shaftOffers(r);
    if (offers) {
      // Keep the ore pair alongside the trip notes, just as on the ordinary exit card.
      void askShaft(h.ui, {
        offers, maps: shaftMaps(r), depth: r.floor + 1, hp: r.player.hp, maxHp: r.player.maxHp, stop: stopPoint(r), notes,
        goal: (s) => {
          const g = s.id === 'lode' && s.ore ? goalOre(s.ore, goal, goalHome, r.bag) : null;
          return g && g.have < g.need ? g : null;
        },
      }).then((a) => chooseExit(a.choice, a.choice === 'deeper' ? a.shaft : undefined));
      return;
    }
    const asked = showExitChoice(h.ui, { place: 'mine', floor: r.floor, maxFloors: r.maxFloors, slots: r.bag.slots.length, gold: r.bag.gold + r.bag.gems, notes, stop: { point: stopPoint(r), hp: r.player.hp, maxHp: r.player.maxHp } });
    skinPanels(h.ui);
    void asked.then((choice) => chooseExit(choice));
  }

  async function finish(result: RunResult): Promise<void> {
    halted = true;
    press = null;
    // RUN 3D-4 #12: carried out at 0 hp: the knock-down pose plays before the screen.
    if (result.status === 'dead') {
      audio3d.act('fallen');
      me.c.gesture('death');
      await new Promise((ok) => window.setTimeout(ok, 900));
    }
    // RUN 3D-3 #14: the Rope up toast must not stay over the result.
    toast.clear?.();
    const notes = trip?.resultNotes(result) ?? [];
    const pair = prospecting ? prospectNote(result.banked) : null;
    if (pair) notes.push(pair);
    // 19 DEC C: a cave visit's card ends with tomorrow's seam (same for everyone), a calm reason to come back.
    const tomorrow = run?.dig?.cave && run.seam ? seamTomorrowLine(Date.now()) : null;
    if (tomorrow) notes.push(tomorrow);
    const shown = showRunResult(h.ui, result, h.backTo(), false, notes);
    skinPanels(h.ui);
    await shown;
    trip = null;
    hud.trip(null);
    active = false;
    halted = false;
    run = null;
    hud.show(false);
    fight.show(false);
    fight.meaning(null);
    ring.show(null, 0, true);
    stickAim = null;
    walkCutAt = null;
    digTapAt = -Infinity;
    steerer.reset();
    me.c.root.scale.set(1, 1, 1);
    mobs.clear();
    bugs.clear();
    pouches.clear();
    label.hide();
    signs.show(null, () => ({ x: 0, y: 0 }));
    fx.clear();
    me.c.hold(null);
    me.c.gesture(null);
    me.setApron(true);
    setPeopleRim(RIM_WARM);
    me.setRunMode(false);
    h.stage.scene.add(me.c.root);
    if (home) me.c.pos = { ...home };
    me.c.stop();
    me.c.speed = roomSpeed;
    h.popups.clear();
    await h.done(result);
  }

  /** The held dig on the pickaxe beat: the rule's clock decides (J4 digHoldReady), one request per accepted swing. */
  function holdDig(): void {
    const r = run;
    if (!r || halted || r.status !== 'active') return;
    if (early) {
      const slid = press !== null && press.cell !== early.cell;
      const does = earlyTapNow(r, early, r.timeMs + r.carryMs, slid || (moving() && !blockInReach(r, early.cell)));
      if (does === 'swing') return sendDig(early.cell); // clears it
      if (does === 'drop') early = null;
    }
    if (!press || press.kind !== 'dig') return;
    // RUN 3D-3 #3: the target is the WORLD block picked at the press (or the last real finger move). When it breaks the hold waits:
    // it never re-picks under a still finger (the camera follows the avatar into the hole, so the finger points somewhere else).
    if (press.via !== null && !r.dig?.kinds[press.via]) press.via = null;
    // 27 DEC (play test: 6 s of holding Dig did nothing after the first rock): the BUTTON points at no spot, so its hold goes on with the
    // next rock at hand, as a fresh press would.
    if (actionDig && press.cell !== null && (!r.dig?.kinds[press.cell] || finishedCell === (press.via ?? press.cell))) {
      const next = nextDig(r, true);
      if (next === null) return;
      press.cell = next;
      press.via = null;
      finishedCell = null;
    }
    const aim = press.cell;
    if (aim === null || !r.dig?.kinds[aim]) return;
    const cell = press.via ?? aim;
    if (cell === finishedCell) return; // it said why once
    const now = r.timeMs + r.carryMs;
    const p = r.player;
    if (p.pendingDig && p.targetDig === cell) return; // that swing is on its way
    if (r.dig.kinds[cell] === 'lantern_dark' || r.dig.kinds[cell] === 'lantern_lit') return; // BIG-MINE-1: a held press never flips a lantern again
    if (!digHoldReady(now, p.pickReadyAt) || now - lastDigSent < DUNGEON_TICK_MS) return;
    sendDig(cell);
  }

  function steer(at: Screen): void {
    const p = floorPx(at);
    if (!p) return;
    const key = steerCellChange(steerKey, p, DUNGEON_NAV_CELL);
    if (key === null) return;
    steerer.cancelStop();
    steerKey = key;
    digWant = null;
    walkCutAt = null;
    input({ t: 'click_point', x: p.x, y: p.y });
  }

  let asking = false;
  return {
    get active(): boolean {
      return active;
    },
    camera: rig.camera,
    scene,
    /** e2e look scripts (RT5 pocket): one input sent as a tap sends it (its events reach the toasts). */
    e2eInput: (i: DungeonInput): void => input(i),
    /** The Worlds card: the level gate, a question, then in. `leave` = out of the land you stand on, only once the answer is yes. */
    askEnter: async function askEnter(leave?: () => Promise<void>): Promise<void> {
      if (active || asking) return;
      asking = true; // before the first wait: one start at a time, also on a double tap
      try {
        const p = await api.getPlayer();
        const shut = mineLockText(p.level);
        if (shut) return toast(`The mine: ${shut}`);
        // 30 DEC: the pickaxe in your bag comes into the hand by itself (you may have left the mine with the net).
        if (toolProblem(p, 'pickaxe') === 'not_held') await swapTool({ api, toast }, 'pickaxe');
        if (await needsTool({ api, toast, afterTake: () => void askEnter(leave) }, 'pickaxe')) return; // TOOLS 21 DEC: the free pickaxe first ('Take it'), then this question
        const depth = await askMineEntry(h.ui, p);
        if (depth === null) return;
        await leave?.();
        const r = await api.mineStart(depth);
        if (!r) return toast('The mine cannot be entered now.');
        await enter(r, false);
      } finally {
        asking = false;
      }
    },
    enter,
    /** The bar at the bottom reads this while the run is on. */
    get bar(): RunBarSource | null {
      const r = run;
      if (!active || !r) return null;
      const p = r.player;
      return {
        place: 'mine', potions: p.potions, food: p.food.length, healthy: p.hp >= p.maxHp,
        bag: r.bag.slots.filter(Boolean).length, bagMax: p.bagSlots ?? RUN_BAG_SLOTS,
        drink: () => input({ t: 'drink_potion' }), eat: () => input({ t: 'eat' }), openBag: () => hud.bag(),
      };
    },
    press(at: Screen): boolean {
      const r = run;
      if (!r || halted || r.status !== 'active') return true;
      steerKey = null;
      finishedCell = null;
      early = null;
      withTool.drop(); // the last tap wins, also one on the floor
      const thumbs = h.thumbs?.() ?? false;
      const hit = map.pick(rayAt(at));
      const cell = blockUnder(at, hit);
      const direct = hit !== null && cell !== null;
      const bug = !direct && bugs.bugAt(r, (v) => rig.toScreen(v), at, cell === null ? BUG_TAP_PX : BUG_ON_ROCK_PX);
      if (bug) {
        press = null;
        goCatch(bug.id);
        return true;
      }
      // SURPRISE LADDER V3: a tap on a closed pouch in the pickaxe's reach opens it; a farther one is walked to (walking onto it opens it).
      const pouch = !direct && pouches.at(r, (v) => rig.toScreen(v), at, POUCH_TAP_PX);
      if (pouch) {
        digWant = null;
        press = null;
        if (pouchInReach(r, pouch.id)) input({ t: 'use', pouchId: pouch.id });
        else if (thumbs) tooFar(at);
        else input({ t: 'click_point', x: pouch.x, y: pouch.y });
        return true;
      }
      if (cell !== null && thumbs && runTapRoute('block', blockInReach(r, cell), stickAim !== null) === 'far') {
        press = null;
        tooFar(at);
        return true;
      }
      if (cell !== null) {
        press = { kind: 'dig', cell, at, aimAt: at, via: null };
        sendDig(cell, true); // a press hits at once (a fresh tap: D4 M1 may time it)
        return true;
      }
      if (knockWall(r, at)) {
        press = null;
        return true;
      }
      digWant = null;
      // TWO THUMBS: empty floor never walks on a finger: a small ping only.
      if (thumbs) {
        press = null;
        h.ping?.(at, false);
        return true;
      }
      press = { kind: 'walk', cell: null, at, aimAt: at, via: null };
      steer(at);
      return true;
    },
    move(at: Screen): void {
      if (!press) return;
      press.at = at;
      if (press.kind === 'dig') {
        // Sliding moves on to the block under the finger (never pans), but only once the finger really moved (#3: no drift).
        if (Math.hypot(at.x - press.aimAt.x, at.y - press.aimAt.y) < HOLD_REAIM_PX) return;
        press.aimAt = at;
        const cell = blockUnder(at);
        // TWO THUMBS: sliding re-aims only at a block in reach (a far block never makes the avatar walk).
        if (cell !== null && run && h.thumbs?.() && !blockInReach(run, cell)) return;
        if (cell !== null && cell !== press.cell) {
          press.cell = cell;
          press.via = null;
        }
      } else if (press.kind === 'walk') steer(at);
    },
    release(_at: Screen, _tap: boolean): void {
      press = null;
      steerKey = null;
    },
    /** CONTROLS BY PLACE (main.ts, every frame): the stick steers toward the floor ahead of the avatar; letting go stops. */
    stick(v: StickVec): void {
      const r = run;
      if (!r || halted || r.status !== 'active') return;
      if (v.m === 0) {
        if (stickAim) {
          stickAim = null;
          steerKey = null;
          steerer.stop();
        }
        return;
      }
      stickAim = stickScreenPoint(rig.toScreen(new THREE.Vector3(disp.x / U, 0.3, disp.y / U)), v, STICK_STEER_REACH);
      const g = floorPx(stickAim);
      if (g) aimDir = { x: g.x - disp.x, y: g.y - disp.y };
      if (digWaits()) return;
      // The doll stood still for the dig, so the steer point is still in the same cell: forget it, or it stands until the thumb moves.
      if (walkCutAt !== null && digOver(r, walkCutAt)) steerKey = walkCutAt = null;
      steer(stickAim);
    },
    turn: (d: 1 | -1) => rig.turn(d),
    drag: (dx: number) => rig.drag(dx),
    dragEnd: () => rig.dragEnd(),
    spin: (dir: -1 | 0 | 1) => rig.spin(dir),
    rotate: (rad: number) => rig.rotate(rad),
    rotateEnd: () => rig.rotateEnd(),
    resetYaw: () => rig.resetYaw(),
    get yaw() {
      return rig.yaw;
    },
    zoom: (f: number) => rig.zoomBy(f),
    /** One frame: the run advances by the real time, then the cave is drawn. */
    frame(dt: number, t: number): void {
      const r = run;
      if (!active || !r) return;
      clockS = t;
      steerer.update(performance.now());
      // The run's clock takes the REAL elapsed time (the frame dt is capped for the looks by game/frameClock.ts frameDt, 0.1 s, which
      // would slow the run below 10 fps); a long gap (a hidden tab) is cut to RUN_GAP_MAX_MS.
      const realMs = gap.next(performance.now(), dt * 1000);
      // A question over the run ('Are you stuck?') stops its clock, as in the crypt: nothing hits you while you read.
      const asked = runWaits();
      if (!halted && !asked) {
        pendingMs += realMs;
        if (!busy) {
          const take = pendingMs;
          pendingMs = 0;
          busy = true;
          void api.dungeonAdvance(take).then((u) => {
            busy = false;
            if (u) handle(u);
          });
        }
      }
      holdDig();
      showHand();
      // RUN 3D-3 #5: draw one tick behind the run clock, interpolated between the tick positions around it (constant speed; a jump
      // such as a new depth starts a new trail, no glide).
      const rt = renderClock.step(asked ? 0 : realMs, r.timeMs, r.carryMs, DUNGEON_TICK_MS);
      const lp = trail.at(rt) ?? r.player;
      disp = { x: lp.x, y: lp.y };
      if (Math.hypot(disp.x - me.c.pos.x, disp.y - me.c.pos.y) > 0.05) {
        me.c.speed = 1e6;
        me.c.walk([me.c.pos, { ...disp }]);
      }
      me.update(dt, t);
      const ax = disp.x / U;
      const az = disp.y / U;
      const lightPx = digLightPxOf(r.player.skill);
      fog.update(r.map, disp, lightPx);
      const g = rig.ground();
      const shown = map.viewSeen(r, fog.seen, { x: ax, z: az });
      map.refresh(r, shown, shown.size, { x: ax, z: az }, g, viewHalf(rig.camera));
      const hint = ladderHintAfterGuardian(r); // a cave floor: the ladder hint; an old dig run: the portal hint
      map.setView(rig.camera.quaternion);
      map.update(dt, t, { x: ax, z: az }, hint?.near ?? 0);
      mobs.update(dt, t, r, fog.lit, { x: ax, z: az }, { pos: (id) => mobTrails.at(id, rt) });
      bugs.update(dt, t, r, fog.lit, { x: ax, z: az });
      rustle(r, t);
      // TWO THUMBS: the ladder waits for ACTION 'Down' (the rule's manualExit follows the scheme), the facing, the ACTION word, the ring.
      const thumbsOn = h.thumbs?.() ?? false;
      if (!halted && r.status === 'active' && r.dig && exitModeSent !== thumbsOn) {
        exitModeSent = thumbsOn;
        input({ t: 'exit_mode', manual: thumbsOn });
      }
      aim.track(disp, steerer.dir ?? (stickAim ? aimDir : null));
      const live = thumbsOn && r.status === 'active';
      const next = aheadDig(r, shown, r.player, aim.facing);
      const meaning = live ? actionLabel(r, !netted() && next !== null) : null;
      fight.meaning(meaning && meaning !== 'none' && meaning !== 'dig' ? meaning
        : buttonDoes(netted(), nearBug(r, r.player, BUG_BUTTON_PX) !== null, () => next !== null) ?? (netted() ? 'catch' : 'dig'));
      const atLadder = meaning === 'down' || meaning === 'exit';
      if (atLadder && !downSaid) {
        if (meaning === 'exit') teach('exit', 'Tap Exit to choose whether to leave with your bag.');
        else if (cartBanksHere(r)) teach('cart', 'The ladder: tap Down to climb deeper. Your bag rides up in the ore cart.');
        else if (shaftOffers(r)) teach('shaft', 'The ladder: tap Down to pick a shaft.');
        else teach('down', 'The ladder: tap Down to climb deeper.');
      }
      downSaid = atLadder;
      // 1 JAN: with the pickaxe the mark lies round the rock being dug, else the one Dig takes now.
      const dug = press?.kind === 'dig' ? (press.via ?? press.cell) : null;
      const rock = netted() ? null : dug !== null && r.dig?.kinds[dug] ? dug : next;
      ring.show(r.status === 'active' ? (rock !== null ? digMark(r, rock) : bugs.mark(r, BUG_BUTTON_PX)) : null, t, prefersReducedMotion());
      // The lantern hangs a little toward the camera, so the avatar's face and the blocks in front are lit (not only the top of its head).
      lantern.position.set(ax + g.x * 0.7, 2.3, az + g.z * 0.7);
      lantern.distance = (lightPx / U) * 1.35;
      lantern.intensity = 6.5 + Math.sin(t * 9) * 0.25 + Math.sin(t * 23) * 0.15;
      // MINE 10 Dec: dressing, ore twinkles, rare sightings, the cave-in drizzle and rockfall, then the effects move.
      const reduced = prefersReducedMotion();
      fx.setReduced(reduced);
      dress.refresh(shown);
      dress.update(t, reduced);
      const glow = dress.shaftUpdate(t, dt, ax, az, reduced);
      if (glow?.look.speck && !reduced) {
        // Steam off the pools, spores, glitter.
        const p = glow.near[Math.floor(Math.random() * glow.near.length)];
        if (p && Math.random() < dt * 5) fx.twinkle(p.x + (Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.9, p.z + (Math.random() - 0.5) * 0.7, hex(glow.look.speck), 0.12 + Math.random() * 0.08);
      }
      cart.refresh(r, shown, Math.floor(az) * r.map.cols + Math.floor(ax));
      const cartBeat = cart.update(dt, reduced);
      if (cartBeat === 'roll') fx.puff(cart.mesh.position.x, 0.1, cart.mesh.position.z, 6, 0.2);
      else if (cartBeat === 'gone') fx.sparkle(cart.mesh.position.x, 1.4, cart.mesh.position.z, hex('gold'), 14, 0.8);
      caveMoments(r, dt, ax, az);
      finds.refresh(r, fog.seen, (cell) => map.nodeTop(cell));
      finds.update(dt, t, reduced);
      pouches.update(r, t, shown, reduced);
      fx.setView(rig.camera.quaternion);
      fx.update(dt, t, { x: ax, z: az });
      // A tight follow (the cave is dark: the avatar stays near the middle; on a narrow phone the slack shrinks with the width).
      // 25 DEC: on a cave floor the view leans from the avatar into the cave (caveFocus), so the screen holds cave instead of rock.
      const look = r.dig?.cave ? caveFocus(caveFloorCells(r, shown), r.map.cols, ax, az, g) : { x: ax, z: az };
      rig.update(dt, look, MINE_FOLLOW_SLACK * Math.min(1, innerWidth / innerHeight));
      if (shake > 0) {
        shake = Math.max(0, shake - dt);
        const a = shakeAmp(shake, prefersReducedMotion()); // AF10: no shake with reduced motion
        rig.camera.position.x += Math.sin(t * 70) * a;
        rig.camera.position.z += Math.cos(t * 83) * a;
      }
      if (nudge) {
        const n = nudgeOffset(nudge, clockS);
        rig.camera.position.x += n.x;
        rig.camera.position.z += n.z;
      }
      const head = rig.toScreen(new THREE.Vector3(ax, floatAbove(me.c.headTopY()), az)); // DOLL HEIGHTS
      h.popups.update(head);
      if (label.key !== null) {
        const lp = rig.toScreen(new THREE.Vector3((labelCell % r.map.cols) + 0.5, 1.3, Math.floor(labelCell / r.map.cols) + 0.5));
        label.place(lp.x, lp.y, performance.now());
      }
      // M3: the choice at a fork, over its two ores, while you stand near.
      const fork = halted ? null : forkSigns(r, fog.lit);
      signs.show(fork, (cell) => rig.toScreen(new THREE.Vector3((cell % r.map.cols) + 0.5, 1.1, Math.floor(cell / r.map.cols) + 0.5)));
      const portal = rig.toScreen(new THREE.Vector3(r.map.exit.c + 0.5, 0.6, r.map.exit.r + 0.5));
      const from = rig.toScreen(new THREE.Vector3(ax, 0.8, az));
      hud.arrow(hint, from, portal, t);
      hud.prospectHint(r, fog.lit, fog.seen, rig, from, t);
      const ropeAt = r.player.ropeUpAt;
      hud.rope(ropeAt != null ? Math.max(0, Math.min(1, 1 - (ropeAt - r.timeMs) / ROPE_UP_MS)) : null);
      if (!worldCovered() && !worldResting()) h.stage.renderer.render(scene, rig.camera);
    },
    /** Draw calls of the last frame (perf check). */
    calls: () => h.stage.renderer.info.render.calls,
    /** For the end-to-end hook. */
    get run(): DungeonRun | null {
      return run;
    },
    seen: () => fog.seen,
  };
}

/** The 2D run screens still carry the retired .frame class: give them the Lantern Dark look (lantern.css .confirm-panel.ui-panel). */
export function skinPanels(ui: HTMLElement): void {
  for (const b of ui.querySelectorAll<HTMLElement>('.run-panel:not(.ui-panel)')) b.classList.add('ui-panel');
}

export type Mine3d = ReturnType<typeof setupMine3d>;
