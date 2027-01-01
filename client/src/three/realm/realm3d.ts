// THE BLOCK REALM in 3D (B1 S3 + S4, docs/PLAN-REALM-B1.md 3; the mine3d.ts pattern): its own scene (sky, sun, haze), its own camera
// (realmCamera.ts: follows the avatar up and down), the land as column chunk meshes (realmChunks.ts: atlas, AO, the cut-away tube),
// plants, ground drops that fly into the avatar, cracks from realm.cracks, and the game's own avatar walking on it (realmWalker.ts).
// The rules are the GameAPI realm methods (shared/src/realm): this file sends the stick body (realmStand), walks (realmWalk), punches
// (realmHit), places (realmPlace) and plants (realmPlant), then draws what the answer says. Input: realmInput3d.ts. The Worlds card
// "My realm" enters (askEnter); Worlds again leaves (leave). Nothing here decides what is allowed.
import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from '../room/mergeStatic.ts';
import {
  BLOCK_HEAL_MS,
  seedProduct,
  readingMs,
  rankOf,
  getCell,
  R_WATER,
  isSolid,
  REALM_H,
  hopPauseOn,
  isSaplingId,
  isSeedId,
  isPreciousBlock,
  type SeedId,
  kindOf,
  nearLava,
  parseRealmKey,
  protectedPlot,
  REALM_CHUNK,
  REALM_GEN_PLATE,
  type ProtectedPlotName,
  R_LAVA,
  realmBlockId,
  islandGen,
  standingWonder,
  world4,
  lockHereProblem,
  WORLD_LOCK_ID,
  type WorldCard,
  type WorldsView,
  realmPlantProblem,
  realmSoilHost,
  realmTreeAt,
  realmTreeTrunkAt,
  holdsWater,
  REALM_REACH,
  BUILD_CELL,
  hitsToBreak,
  HAND_KIT,
  toolKitOf,
  kitInHand,
  type ToolKit,
  realmSweepPreview,
  hoeRowLength,
  rowLine3,
  feetCell,
  sweepTierOf,
  type SweepTier,
  realmHitsNow,
  streamBridgeAt,
  queueHit,
  hitDueIn,
  breakable,
  HIT_QUEUE_MAX,
  realmKey,
  realmReachBonus,
  realmSongNote,
  realmToyAt,
  paletteColor,
  standable,
  steps,
  type BlockResult,
  type SeasonLook,
  type Face,
  type GameAPI,
  type CropId,
  type GainList,
  type RealmCell,
  type RealmGrid,
  type RealmResult,
  type RealmForageResult,
  type MaterialId,
  getMaterialType,
  midwinterLanternSpots,
  realmLandmarks,
  tavernPlot,
  type RealmState,
  type RealmTerrain,
  loopArrow,
  AXE_COOLDOWN_MS,
  BLOCK_HIT_COOLDOWN_MS,
  localDayKey,
  localHourOf,
  skyAt,
  type SkyState,
  type Weather,
  dailyQuestIdOf,
  rareCritterNow,
  type RareCritterKind,
} from '@pixel-hotel/shared';
import { createLandTodayCard3d, readLastVisit, writeLastVisit } from './landTodayCard3d.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import type { Screen } from '../core/input.ts';
import type { MoveMode, StickVec } from '../core/moveMode.ts';
import { withTimeout } from '../core/placeBeat.ts';
import type { Stage } from '../core/stage.ts';
import { worldResting } from '../drawn/cover.ts';
import { HAZE } from '../blocks/heightReads.ts';
import { RIM_WARM, setPeopleRim } from '../people/blocky/rim.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { guideBlockEvents } from '../game/guideEvents3d.ts';
import { fieldCard3dFor } from '../game/fieldCard3d.ts';
import { toolInHand } from '../game/toolInHand.ts';
import { waitImpact } from '../people/strike.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import { floatAbove } from '../people/blocky/heights.ts';
import { createRealmCamera } from './realmCamera.ts';
import { createGroundDecals, type GroundDecals } from './groundDecals3d.ts';
import { createChunks, CUT_RADIUS, type ChunkView } from './realmChunks.ts';
import { createPlate3d, type Plate3d } from './plate3d.ts';
import { harvestGems } from '../fx/harvestGems.ts';
import { moneyFly } from '../fx/moneyFly3d.ts';
import { setupRealmDrops3d } from './realmDrops3d.ts';
import { RealmFx } from './realmFx.ts';
import { createRealmHud3d } from './realmHud3d.ts';
import { spliceSuccess } from './spliceSuccess.ts';
import { askSplice } from '../../game/spliceDialog.ts';
import { PreciousBeam3d } from '../fx/preciousBeam3d.ts';
import { askPrecious, askWorldLock } from '../game/preciousAsk3d.ts';
import { approveRealmSplice } from './realmSplice.ts';
import { nearBed, replantBed, replantTargets, trackBed, type Replant } from './ripeBed.ts';
import { bedHighlights } from './cropBed3d.ts';
import { companionSavingText } from './seedHints.ts';
import { createRealmInput3d, pressTreeOrNear, toolKind } from './realmInput3d.ts';
import { kindColors, meshLookOf, rgb } from './realmLooks.ts';
import { RealmPlants3d } from './realmPlants3d.ts';
import { giantBurstColors, giantName } from './giantLook.ts';
import { createPlantMarks3d } from '../blocks/plantMarks3d.ts';
import { Forage3d } from './forage3d.ts';
import { createRealmArrival3d } from './realmArrival3d.ts';
import { arrivalSpot } from './realmArrivalPlan.ts';
import { guideLandStep } from '../game/guideLand.ts';
import { createLandMark3d } from './guideMark3d.ts';
import { groundY } from './gardenGatePlan.ts';
import { isPunchMarkStep, LAND_MARK, type LandMark, landMarkSeed, landMarkStep, pickLandMark } from './guideMarkPlan.ts';
import { createRealmFinds3d } from './realmFinds3d.ts';
import { createWildFinds3d } from './wildFinds3d.ts';
import { RealmToys3d } from './realmToys3d.ts';
import { createPierTrail } from './pierTrail3d.ts';
import { courseHand, createLandCourse3d } from './landCourse3d.ts';
import { RareBlocks3d, type RareSpot } from '../blocks/rareBlocks3d.ts';
import { realmRareSpots, realmRareSpotsChanged } from './realmRares.ts';
import { audio3d } from '../audio/audio3d.ts';
import { createRealmTrees3d, cropsNear } from './realmTrees3d.ts';
import { RealmLife3d } from './realmLife3d.ts';
import { RealmCritters3d } from './realmCritters3d.ts';
import { RealmRoadFolk3d, ROAD_TAVERN_POLL_MS } from './realmRoadFolk3d.ts';
import { ROAD_PARTS_MAX } from './roadFolkPlan.ts';
import { FieldCrows3d } from './fieldCrows3d.ts';
import { LandDucks3d } from './landDucks3d.ts';
import { RealmFishJumps3d } from './realmFishJumps3d.ts';
import { createRealmLandmarks3d } from './realmLandmarks3d.ts';
import { BOUNDS, createWonder3d } from '../wonders/wonder3d.ts';
import { ISO_VIEW_H } from '../core/isoCamera.ts';
import { RealmPieces3d, setLanternGlow } from './realmPieces3d.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { createRespawnGhost3d, GHOST_S } from './respawnGhost3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { portalStep, sameTerrain } from './realmPortal.ts';
import { gridOf, syncChunks } from './realmSync.ts';
import { RealmWalker } from './realmWalker.ts';
import { createGardenGate, type GardenGate } from './gardenGate3d.ts';
import { createMidwinterLanterns3d } from './midwinterLanterns3d.ts';
import { seasonWatch } from '../game/seasonWatch.ts';
import { createSnowfall3d } from './snowfall3d.ts';
import { readEffects } from '../core/particles3d.ts';
import { rankBreakFeel } from '../fx/feelMoments3d.ts';
import { createWater3d, type Water3d } from './water3d.ts';
import { streamDiversion } from './streamDiversion.ts';
import { createStoneHunt } from './stoneHunt3d.ts';
import { REALM_SUN_OFFSET, RealmView } from './realmCull.ts';
import { createPondFish3d, type PondFish3d } from './pondFish3d.ts';
import { createSwim3d } from './swim3d.ts';
import { BUCKET_TOOL, createRealmWater3d, WATER_REFUSALS } from './realmWater3d.ts';
import { gaugeCast } from './gaugeCast.ts';
import { CAN_TOOL, createRealmWatering3d } from './realmWatering3d.ts';
import { gatePlan, type GatePlan } from './gardenGatePlan.ts';
import { pickWay, type WayPick } from './landWays.ts';
import { personCue } from '../core/cueShapes.ts';
import type { Cue, CueAct } from '../core/nearCue.ts';
import type { CueStage } from '../core/nearCue3d.ts';
import { setupBlockUndo3d } from '../game/blockUndo3d.ts';
import { lifeFlags } from '../../api/lifeFlags.ts';
import { createRainfall3d } from './rainfall3d.ts';
import { setRealmSkyNow } from './realmSkyNow.ts';
import { TREE_SNOW } from '../models/trees.ts';
import { createOpenSea3d, type OpenSea3d } from './openSea3d.ts';
import { createSkyBackdrop } from '../fx/skyDome3d.ts';
import { createLandLamp3d } from './landLamp3d.ts';
import { setLandPaths } from './landPath.ts';
import { lampSpot, lampStands } from './landWelcome.ts';
import { hexRgb, hourOverrideFrom, precipOf, type SkyLook, skyLook, sunOffset, WET_DARKEN, weatherOverrideFrom } from './skyLook.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { duskGlow } from '../fx/duskGlow.ts';
import { RealmGlow3d } from './realmGlow3d.ts';
import { offerTool } from '../game/toolTake3d.ts';

/** LW7: the sun's distance from the avatar (the WG3 offset's length; the sky clock only turns it). */
const SUN_LEN = Math.hypot(REALM_SUN_OFFSET.x, REALM_SUN_OFFSET.y, REALM_SUN_OFFSET.z);

/** The stick body is reported to the API at most this often (ms) while it moves, and once when it stops. */
export const STAND_EVERY_MS = 150;
const HOT_EVERY_MS = 900;
/** OWN WORLDS: the wide view on arrival: the furthest it zooms out (x the normal zoom), and how long it takes to go (s). */
const WIDE_ZOOM_MIN = 0.32;
const WIDE_OUT_S = 1.4;
/** The lock's light before the name is asked. */
const LOCK_GLOW_MS = 1100;
/** WARM LAND 23 DEC: what the season's white leans to on the land's ground. */
const SNOW_SHADE = new THREE.Color('#8da8d6');

/** The long sentence for a refusal on a press (the ghost shows the short tag). '' = say nothing. */
export const REALM_REFUSALS: Partial<Record<string, string>> = {
  outside: 'That is the edge of your land.',
  too_high: 'That is as high as you can build.',
  taken: 'Something is already in that spot: pick the next one.',
  avatar: 'You are standing there.',
  empty: 'None left in the bag.',
  unknown: 'That cannot go on your land.',
  reach: 'Too far: walk closer.',
  stairs: 'Choose a block with a flat top.',
  palette_full: 'This land already holds as many kinds of block as it can: use a kind that is already here.', // S4 (grid.ts REALM_PALETTE_MAX)
  support: 'A block needs a block next to it.',
  no_block: 'That never breaks.',
  planted: 'Harvest the plant on it first.',
  no_soil: 'Nothing grows on that.',
  needs_soil: 'This seed needs dirt, grass or rich soil.',
  too_many_plants: 'Your land cannot hold more plants.',
  too_many_seed_trees: 'Your land cannot hold more seed trees.',
  nothing_happens: 'No mix. Your plant stays and you keep the second seed.',
  already_spliced: 'This plant already holds two seeds.',
  ripe: 'It is ripe: punch it to harvest.',
  protected: 'Keep this spot free - build around it',
  cooldown: '',
  // WG1/WG2 trees
  tree: 'A tree stands there.',
  no_tree: '',
  regrowing: 'That stump is still growing back.',
  growing: 'That tree is still growing.',
  tree_space: 'Too close to another tree.',
  too_many_trees: 'Your land cannot hold more planted trees.',
  // WG4 water (a punch on a block that holds water in; the bucket's own refusals are realmWater3d.ts WATER_REFUSALS)
  holds_water: WATER_REFUSALS.holds_water,
  // OWN WORLDS (shared worlds.ts)
  lock_home: 'Your land is already yours. A world lock goes in a wild world.',
  lock_there: 'This lock stays: it keeps the world yours.',
  kept_max: 'You already keep as many worlds as you can.',
  world_full: 'This world is full: break something before you build more.',
  off: 'Worlds cannot be locked now.',
};

/** The 'protected' refusal by the plot it hits (shared protectedPlot). */
export const PROTECTED_TEXT: Record<ProtectedPlotName, string> = {
  tavern: 'Keep the garden gate free - build around it',
  pond: 'The pond is yours to fish, not to build on',
  wilds: 'The wilds stay wild - build on your own land',
};

export interface Realm3dHooks {
  /** The land is set up late (game/lazyCode.ts): did the player switch the stage to night before that? */
  nightChosen?(): boolean;
  /** YOUR DOG (dog/dog3d.ts): a press with an empty hand on the sitting dog pets it. */
  petDog?(at: Screen, toScreen: (p: THREE.Vector3) => Screen): boolean;
  api: GameAPI;
  ui: HTMLElement;
  stage: Stage;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  /** The floating stick's vector (core/stick3d.ts). */
  stick(): StickVec;
  moveMode(): MoveMode;
  /** S4 QUICK BREAK (Settings): half the hits. */
  quickBreak(): boolean;
  /** GP3-5 Settings 'Sweep' (an iron / steel pickaxe also hits the line behind the block). */
  sweep(): boolean;
  /** B5 block voices (audio3d.block). */
  block(kind: BlockResult['kind'], info: { id: string; progress?: number }): void;
  /** R9: the bucket's own water voices (audio3d.sfx 'scoop' / 'pourWater'). */
  sfx(name: 'scoop' | 'pourWater'): void;
  /** The hotbar's block or seed now (null = the fist). */
  selected(): string | null;
  /** The visit started / ended (music, the room HUD). */
  entered(world: { id: number; title: string | null }): void;
  left(): void | Promise<void>;
  /** The bag changed (hotbar counts). */
  bagChanged(): void;
  pinHarvest(id: string): Promise<void>;
  /** ONE WORLD trial: a door back to the tavern stands near the spawn while this is true. */
  portal?(): boolean;
  /** The avatar walked into that door. */
  portalUsed?(crop?: CropId): void;
  /** OWN WORLDS: the lock went down in this wild world: it is kept now, ask for its name. */
  worldLocked?(id: number): void;
  /** OWN WORLDS: the Worlds panel, from the corner button of a wild or kept world (at home that button is 'Tavern'). */
  openWorlds?(): void;
  /** W6 POND: the lakeside module (rooms3d); its pond hook fishes the realm pond. */
  lake?: Lake3d;
  /** WG3 SEAMLESS DOOR: the room camera's zoom; entering by the tavern door keeps it (same framing both sides). */
  roomZoom?(): number;
}

/** W-B7: a quiet (repeat / slide) place this soon after the last one joins the same undo line (s). */
const UNDO_LINE_GAP_S = 1.5;

/** WG3: the land's sky and lights by day and by night (the room's night toggle: the door shows the same hour on both sides). PROPOSAL look. */
const REALM_SKY = {
  day: { sky: '#8fc9ee', hemi: '#fff4e0', ground: '#c8a888', hemiI: 2.3, sun: '#ffe9c2', sunI: 2.3 },
  night: { sky: '#1d2747', hemi: '#7f8fd0', ground: '#3a2a30', hemiI: 1.6, sun: '#9fb2ff', sunI: 1.1 },
} as const;

/** 25 DEC: is there a block above the player's head (a house, a cave)? Then what stands before them opens, whole blocks at a time. */
function roofed(g: Parameters<typeof isSolid>[0], c: { x: number; y: number; z: number }): boolean {
  for (let y = c.y + 2; y < REALM_H; y++) if (isSolid(g, c.x, y, c.z)) return true;
  return false;
}

export function setupRealm3d(h: Realm3dHooks) {
  const { api, me, toast } = h;
  const scene = new THREE.Scene();
  const spirit = createRespawnGhost3d(scene);
  let respawning = false;
  let activeWatch: (on: boolean) => void = () => {};
  scene.background = new THREE.Color('#8fc9ee');
  scene.fog = new THREE.Fog('#8fc9ee', HAZE.near, HAZE.far);
  const hemi = new THREE.HemisphereLight('#fff4e0', '#c8a888', 2.3);
  const sun = new THREE.DirectionalLight('#ffe9c2', 2.3);
  sun.castShadow = true;
  sun.shadow.camera.layers.enable(SHADOW_ONLY_LAYER); // the dolls' light shadow twins (people/blocky/dollShadow.ts)
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 80 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);
  // The land follows the quality tier like the rooms (core/quality3d.ts): Low has no sun shadow, Medium redraws it every other frame.
  let shadowTurn = 0;
  const landShadows = (): void => {
    sun.castShadow = h.stage.quality.settings.shadows;
    shadowTurn = 0;
  };
  landShadows();
  h.stage.quality.onChange(landShadows);
  createSkyBackdrop(scene, -22); // LOOK 21 DEC point 3: sky gradient, mist sea and night stars behind the land (1 triangle, colour from scene.background)
  const lavaLights: THREE.PointLight[] = [];
  const checkSeason = seasonWatch();
  /** ST3-1: the outdoor look on entering, preloading and at a change of season. */
  let season: SeasonLook | null = null;
  const snow = createSnowfall3d(scene);
  // LW7 SKY CLOCK + WEATHER (lifeFlags().sky, ?life=1): the land's sky follows the real local hour and the seeded weather (skyLook.ts);
  // the two presets below stay the look with the flag off. The night toggle forces night only once the player (or the start flow)
  // switched it after the page started (the stage starts at night, which is not a choice). ?hour=18.5 = a debug hour.
  const skyClock = lifeFlags().sky;
  const rain = createRainfall3d(scene);
  let nightForced = h.nightChosen?.() ?? false;
  let nightWas = h.stage.night;
  let skyLive = false;
  let skyHour: number | null = hourOverrideFrom(pageSearch());
  /** Debug weather (?weather=rain, e2e skyWeather): replaces the clock's weather; null = the seeded weather. */
  let skyWeather: { weather: Weather; amount: number } | null = weatherOverrideFrom(pageSearch());
  /** Minutes east of UTC (= -getTimezoneOffset), read again on every enter (a daylight-saving change). */
  let skyTz = -new Date().getTimezoneOffset();
  let skyPrefsAt = -Infinity;
  let skyPrefs = { low: false, reduced: false, light: false };
  let skyNow: { state: SkyState; look: SkyLook } | null = null;
  /** The season's ground tint (applySeason) before the wet darkening. */
  const baseTint: [number, number, number] = [1, 1, 1];
  const sunOff: { x: number; y: number; z: number } = { ...REALM_SUN_OFFSET };
  h.stage.onNight((on) => {
    // The stage re-sends the same night on every change of place (core/stage.ts setLamplit / setOpenAir): only a switched value is a choice.
    if (on !== nightWas) nightForced = on;
    nightWas = on;
  });
  const applyNight = (on: boolean): void => {
    if (skyClock) {
      if (skyLive) updateSky();
      return;
    }
    const s = on ? REALM_SKY.night : REALM_SKY.day;
    const sky = !on && season ? paletteColor(season.sky) : s.sky;
    (scene.background as THREE.Color).set(sky);
    (scene.fog as THREE.Fog).color.set(sky);
    hemi.color.set(s.hemi);
    hemi.groundColor.set(s.ground);
    hemi.intensity = s.hemiI;
    sun.color.set(s.sun);
    sun.intensity = s.sunI;
  };
  h.stage.onNight(applyNight);

  const cam = createRealmCamera(new THREE.Vector3());
  h.stage.onResize((w, hh) => cam.setSize(w, hh));
  const plants = new RealmPlants3d(scene);
  plants.camera = cam.camera; // LAND PLATE S4: the ripe tags face it
  // FARM 17 DEC A LIVING FIELD: a plant that grows a stage in view puffs leaves, one that turns ripe sparkles gold (blocks/fieldLife.ts).
  plants.onTurn = (c, kind) => fx?.burst(c.x, c.y + 1, c.z, kind === 'ripe' ? rgb('butter') : rgb('green'), kind === 'ripe' ? 4 : 3);
  // FV9 GIANT CROPS: a 3 x 3 that merges while you watch gets a gold and rainbow burst, a rare chime and a line.
  plants.onGiant = (c, live, seed) => {
    if (!live) return;
    for (const col of ['butter', 'gold', 'orchid', 'sky'] as const) fx?.burst(c.x, c.y + 1.6, c.z, rgb(col), 5);
    audio3d.find('ultra_rare');
    toast(`A giant ${giantName(seed)} grew!`);
  };
  // FV1 GROW RING on the land: the same station-timer ring over plants near the avatar (blocks/growRing.ts).
  const plantMarks = createPlantMarks3d(h.ui, (p) => cam.toScreen(p), () => ({ w: innerWidth, h: innerHeight }));
  // C3 TOY BLOCKS: song keys, cushion, bell, lantern panes + lights on the toy blocks of the land.
  const toys = new RealmToys3d(scene);
  // D27 on the land: a soft glow shell on every glowing block (realmGlow3d.ts), by the land's dusk share like the rooms' blocks.
  const glows = new RealmGlow3d(scene);
  const pierTrail = createPierTrail(scene);
  const refreshPier = () => {
    if (!active || !grid) return;
    pierTrail.sync(grid, toys.list(), water?.flowsAt);
    toys.syncGauges(grid, water?.flowsAt);
  };
  // RARE BLOCKS (owner 7 Dec): emblems, pulse, night aura, motes and break sparks on the rare+ blocks of the land (blocks/rareBlockFx.ts).
  const rares = new RareBlocks3d(scene);
  /** The rare spots drawn now (a full scan on entry, then only the changed chunks: realmRareSpotsChanged). */
  let rareSpots: RareSpot[] = [];
  // G6 WILD PATCHES: the forage spots of the island (instanced markers; a punch on one picks it via api.realmForage).
  const forage = new Forage3d(scene);
  const loadForage = async (): Promise<void> => {
    forage.set(await api.getRealmForage());
  };
  const pieces = new RealmPieces3d(scene); // GEN 2: the island's seeded decor (lantern posts, woodpile, reeds, flowers)
  // WARM LAND 23 DEC: the way lantern at the arrival point; it hides as soon as anything is built, dug or planted on its spot.
  const wayLamp = createLandLamp3d(scene, () => h.stage.quality.tier !== 'low');
  let lampAt: { x: number; y: number; z: number } | null = null;
  const setPieces = (g: RealmGrid, r: RealmState): void => {
    lampAt = lampSpot(g, [...midwinterLanternSpots(g), ...realmLandmarks(g.gen, g.seed).flatMap((l) => [{ x: l.plot.x0 + (l.plot.w >> 1), z: l.plot.z0 + (l.plot.d >> 1) }])]);
    const at = lampAt;
    pieces.set(g, r, at ? [{ x: at.x - 1, z: at.z - 1 }, { x: at.x, z: at.z - 1 }, { x: at.x - 1, z: at.z }, { x: at.x, z: at.z }] : []);
    const door = tavernPlot(g).door;
    wayLamp.place(at && lampStands(g, r, at) ? at : null, { x: door.x + 0.5, z: door.z + 0.5 }, (season?.snow ?? 0) > 0);
  };
  const critters = new RealmCritters3d(scene, undefined, ROAD_PARTS_MAX); // LW6 CRITTERS (?life=1); its box mesh also carries LW9's boxes, its herd FV10's crows and D25's ducks
  // FV10 CROWS ON THE FIELD (look only): crows peck on a field of food crops and burst up cawing when you walk up (fieldCrows.ts).
  const crows = new FieldCrows3d();
  crows.onScare = () => audio3d.crows();
  // D25 DUCKS IN YOUR POND (look only): ducks hop into a pond you built and paddle about on it (landDucks.ts).
  const ducks = new LandDucks3d();
  // LW9 GUESTS ON THE PATH + ROAD FOLK (?life=1, look only): reads the tavern's sign and guest timer every ROAD_TAVERN_POLL_MS.
  // A6 LAND CALM (owner 13 Dec): no people on your land unless REALM_FOLK_ENABLED or ?life=1 (lifeFlags().folk); the animals stay.
  const roadFolk = new RealmRoadFolk3d(scene, { toScreen: (p) => cam.toScreen(p) }, lifeFlags().life && lifeFlags().folk);
  critters.extra = (b, herd) => {
    roadFolk.fill(b);
    crows.fill(herd, prefersReducedMotion());
    ducks.fill(herd, prefersReducedMotion());
  };
  let roadTavernAt = -Infinity;
  const jumps = new RealmFishJumps3d(scene, undefined, () => realm); // LW10 FISH JUMPS (?life=1)
  /** WA3: the rare critter of the weather out now (null = none or no sky clock): set by updateSky, read by the critters and the WA2 card. */
  let rareNow: RareCritterKind | null = null;
  // WA2 TODAY ON THE LAND card (?life=1): on entering the land after the first visit (never during the arrival shot).
  const todayCard = lifeFlags().life ? createLandTodayCard3d(h.ui) : null;
  const life = new RealmLife3d(scene); // LW1 MEADOW LIFE: butterflies, dragonflies, fireflies near the avatar (REALM_LIFE_ENABLED / ?life=1)
  /** C3: the stand cell last frame (a song block plays when a step or a landing arrives on it). */
  let stepKey = '';
  /** C3: the last toy sounds (e2e: what played, newest last). */
  const toyLog: { kind: string; v: number }[] = [];
  const logToy = (kind: string, v: number): void => {
    toyLog.push({ kind, v });
    if (toyLog.length > 30) toyLog.shift();
  };
  let hasFirstStone = false;
  const stoneHunt = createStoneHunt({
    ui: h.ui, toast,
    site: () => active && grid && realm && walker && water && !input.tool
      ? { g: grid, realm, feet: walker.cell, now: apiNow(), flows: water.flowsAt } : null,
    walk(at) {
      const intent = ++actionIntent;
      void api.realmWalk(at).then(r => {
        if (active && intent === actionIntent && walker && r?.reached) walker.follow(r.path);
      });
    },
    async hit(at) {
      if (!busy && !me.c.walking && !input.airborne && !input.steering) await act('punch',at,null,true,false);
    },
  });
  let harvestTrip = 0;
  let foundPairs: readonly string[] = [];
  const drops = setupRealmDrops3d({
    api,
    parent: scene,
    toast,
    popups: h.popups,
    avatar: () => walker?.feet ?? { x: 0, y: 0, z: 0 },
    bagChanged() {
      h.bagChanged();
      if (offer) void countSeeds(offer); // Returned seeds count only once picked up.
    },
    pinHarvest: h.pinHarvest,
    buildSite: () => active && grid && realm && walker ? { grid, realm, body: walker.body, tool: input.tool } : null,
    harvestTrip(crop, line) {
      if (!active || respawning || homeButton.hidden || !h.portalUsed) return;
      const trip = ++harvestTrip;
      toast(line, {
        label: 'To stove', keepDuringDoubleTap: true,
        run() {
          if (!active || respawning || trip !== harvestTrip || homeButton.hidden) return;
          harvestTrip++;
          h.portalUsed?.(crop.id);
        },
      });
    },
    wildDirt: () => { if (!hasFirstStone) stoneHunt.offer(); },
    stoneFound: () => { hasFirstStone = true; stoneHunt.seedFound(); },
    onLand: () => active,
    gemHead: () => {
      const me = walker!.feet;
      return cam.toScreen(new THREE.Vector3(me.x, me.y + 0.9, me.z));
    },
    ring: (v) => wild.ring(v ?? null), // BIG-LAND-4 THE MUSHROOM RING (wildFinds3d.ts)
  });
  // LW3 DAILY WILD FINDS: today's glint / crate / nest on the land (DAILY_FINDS_ENABLED / ?life=1); a tap digs one up (realmFinds3d.ts).
  const finds = createRealmFinds3d({
    api,
    parent: scene,
    toast,
    toScreen: (p) => cam.toScreen(p),
    now: () => apiNow(),
    follow: (path, arrived) => {
      input.stopSteer();
      walker?.follow(path, arrived);
    },
    faceTo: (x, z) => walker?.faceTo(x, z),
    dug: (g) => {
      h.block('broken', { id: 'dirt', progress: 1 });
      gains(g);
      drops.poke();
      h.bagChanged();
    },
    active: () => active,
  });
  // BIG-LAND-4 WILD FINDS: bushes, flowers, reeds, pebbles, pines ... by biome, and the mushroom ring; a punch or a tap takes one (wildFinds3d.ts).
  const wild = createWildFinds3d({
    api,
    parent: scene,
    toast,
    toScreen: (p) => cam.toScreen(p),
    avatar: () => walker?.feet ?? { x: 0, y: 0, z: 0 },
    follow: (path, arrived) => {
      input.stopSteer();
      walker?.follow(path, arrived);
    },
    faceTo: (x, z) => walker?.faceTo(x, z),
    taken: (g, rank, at) => {
      h.block('broken', { id: 'hedge_block', progress: 1 });
      if (rank !== 'common') {
        audio3d.find('rare');
        for (const col of ['butter', 'white'] as const) fx?.burst(at.x, at.y + 0.3, at.z, rgb(col), 4);
      }
      gains(g);
      drops.poke();
      h.bagChanged();
    },
    ringEvent: (kind, at) => {
      if (kind === 'in') {
        audio3d.tune([[659, 90], [784, 90], [988, 180]]);
        fx?.burst(at.x, at.y + 0.2, at.z, rgb('rose'), 4);
        return;
      }
      audio3d.find('rare');
      for (const col of ['orchid', 'butter', 'sky'] as const) fx?.burst(at.x, at.y + 0.4, at.z, rgb(col), 5);
      toast('A Fairy cap appeared! Walk over it to pick it up.');
    },
    active: () => active,
    grid: () => (active ? grid : null), // BIG-LAND-4 (19 Dec): placed finds draw as their models
  });
  // LW5 ARRIVAL: once-only glide to the doorstep, birds off the fence, the signpost, the first-day guide glint (?life=1; realmArrival3d.ts).
  const arrival = createRealmArrival3d({ parent: scene, ui: h.ui, toast, toScreen: (p) => cam.toScreen(p), now: () => apiNow() });
  // LW8 LANDMARKS: dressing over the stamps, found markers, the tap card (?life=1; realmLandmarks3d.ts follows the land by itself).
  const landmarks = createRealmLandmarks3d({
    api, realm: () => realm, parent: scene, ui: h.ui, toScreen: (p) => cam.toScreen(p), grid: () => (active ? grid : null),
    approach: (x, y, z) => {
      input.stopSteer();
      reportHere();
      void api.realmWalk({ x, y, z }).then((route) => {
        if (!active || !walker) return;
        if (!route) return toast('No path. Walk up to the flower marker.');
        walker.follow(route.path, () => {
          drops.poke();
          if (!route.reached) toast('Path blocked. Stand within two steps of the site.');
        });
      });
    },
  });
  // WONDERS (24 Dec): the giant by the landmark of a wild world (gen 4 only; wonders/wonder3d.ts follows the grid by itself).
  const wonder = createWonder3d(scene, { grid: () => (active ? grid : null), cut: () => chunks?.cut ?? null });
  // LAND MARKS: the guide's mark on the land while a "Your land" step is open (game/guideLand.ts says which; guideMarkPlan.ts picks the
  // block, drop or plant; guideMark3d.ts draws the I2a glow on it). Searched every LAND_MARK.everyMs, not every frame.
  const landMark = createLandMark3d(scene);
  let landMarkAt = -Infinity;
  const pickGuideMark = (prev: LandMark | null): LandMark | null => {
    const want = guideLandStep();
    const step = landMarkStep(want.step);
    const g = grid;
    const r = realm;
    if (!step || !g || !r || !walker || arrival.gliding) return null;
    const now = apiNow();
    return pickLandMark(
      step,
      {
        feet: walker.feet,
        kindAt: (x, y, z) => { const k = kindOf(g, x, y, z); return k === 'air' ? '' : k; },
        groundAt: (x, z) => groundY(g, x, z),
        blocked: (x, y, z) => protectedPlot(g, x, z) !== null || !breakable(g, x, y, z) || r.plants[realmKey({ x, y, z })] !== undefined || holdsWater(g, { x, y, z }) || realmTreeAt(r, g, { x, y, z }, now) !== null,
        // FH-B: the turnip step's mark stands only on a soil host (landMarkSeed); other plant steps on any free block top.
        plantable: (x, y, z) => protectedPlot(g, x, z) === null && realmPlantProblem(r, g, { x, y, z }, landMarkSeed(want.step), null, 0, otherCrops, cropPlus) === null && realmTreeAt(r, g, { x, y, z }, now) === null,
        reach: { side: REALM_REACH.side + bonus, up: REALM_REACH.up, down: REALM_REACH.down },
        drops: drops.drops.map((d) => ({ x: d.x / BUILD_CELL, z: d.y / BUILD_CELL, lvl: d.lvl })),
        plants: Object.entries(r.plants).flatMap(([k, p]) => { const c = parseRealmKey(k); return c ? [{ ...c, ...p }] : []; }),
        now,
        hasSeed: want.hasSeed,
      },
      prev,
    );
  };
  /** LW5: the normal zoom while the arrival shot runs (null = no shot). */
  let arrivalZoom: number | null = null;
  /** LW5: a press on the first-day guide glint walks to the nearest open find and digs it (as a tap on the find). */
  const glintPress = (at: Screen): boolean => {
    const id = arrival.pressGlint(at);
    return id !== null && finds.goTo(id);
  };
  // G2-1 CHUNK CULLING: one view test a frame (frustum + fog distance + sun shadow sweep) for terrain, water, pieces, trees, plants, drops.
  const view = new RealmView();
  view.enabled = !/[?&]cull=off/.test(pageSearch());
  plants.setCull(view.needs);
  drops.setCull(view.needs);

  let active = false;
  let streamBridgeShown = false;
  const diversion = streamDiversion();
  // W-B7 DC16 UNDO LINE: the last placed line (a slide-line, a held Action, a tower), 6 s, one chip above the hotbar.
  const undo = setupBlockUndo3d({
    ui: h.ui,
    toast,
    take: async (line) => {
      if (!active) return null;
      const res = await api.realmUndoLine(line.cells, line.blockId);
      if (!res) return null;
      await refresh(res.changed);
      if (active && grid && water) diversion.check(grid, water.flowsAt);
      h.bagChanged();
      return res.returned;
    },
  });
  let grid: RealmGrid | null = null;
  /** OWN WORLDS: the land shown (or prepared) now: 0 = the home land. */
  let worldId = 0;
  /** OWN WORLDS: your worlds as they were on arrival (and after a lock went down): the lock's ghost asks them. */
  let worldsSeen: WorldsView | null = null;
  let otherCrops = 0;
  let cropPlus = 0;
  /** OWN WORLDS: the wide view on arrival in a world, so its landmark is seen whole; it eases away with the first steps. */
  let wide: { zoom: number; far: number; aim: THREE.Vector3; k: number; leaving: boolean; see: THREE.Vector3[]; turned: THREE.Quaternion } | null = null;
  const beam = new PreciousBeam3d(scene);
  let realm: RealmState | null = null;
  let chunks: ChunkView | null = null;
  /** LAND PLATE S2: the studded plate + its sky under a gen 3 land (null on every other generator). */
  let plate: Plate3d | null = null;
  /** ST3-4: tufts, flowers and pebbles on the ground (one merged mesh per chunk). */
  let decals: GroundDecals | null = null;
  let decalHosts = '';
  /** The water's own cut-away radius (0 while the doll wades). */
  const waterCutR = { value: CUT_RADIUS };
  /** REALM WATER 3D: every water cell (natural + poured), water3d.ts. */
  let openSea: OpenSea3d | null = null;
  let water: Water3d | null = null;
  /** WG8: stocked pond fish shadows (pondFish3d.ts). */
  let pondFish: PondFish3d | null = null;
  /** WG3 PRELOAD: the terrain the grid and the chunk meshes were built from (null = rebuild on the next entry). */
  let gridFrom: RealmTerrain | null = null;
  let preloading: Promise<void> | null = null;
  let fx: RealmFx | null = null;
  let walker: RealmWalker | null = null;
  /** The API clock minus performance.now() (plants and cracks read the API's time). */
  let clockOffset = 0;
  let bonus = 0;
  /** GP3-5: the forged pickaxe's tier (read on entering; the forge is not in the realm). */
  let tier: SweepTier = 'hand';
  /** WG10: the owned tools (pickaxe, axe, shovel tiers): the crack bar's hits and the tool shown in the hand. */
  let kit: ToolKit = HAND_KIT;
  /** 26 DEC: only the tool in the hand helps a hit (the API reads the same hand). `kit` = everything owned (the crop bed's shovel). */
  const kitNow = (): ToolKit => kitInHand(kit, me.c.heldBagTool);
  /** GP3-5 hoe ghost: cells one seed tap plants (1 = no wide hoe or Sweep off). */
  let hoeLen = 1;
  let home: { x: number; y: number } | null = null;
  let roomSpeed = me.c.speed;
  let lastHot = -Infinity;
  /** The clock (s) of the last place: the auto-hop pauses REALM_HOP_PAUSE_MS after it, only when it was made standing still (G3). */
  let lastPlaceAt = -Infinity;
  let placedStill = false;
  let clock = 0;
  /** The feet last frame: the realm is 'walking' (footsteps) while they move. */
  const lastFeet = { x: 0, y: 0, z: 0 };
  let walkingNow = false;
  let portal: { cell: RealmCell; gate: GardenGate; plan: GatePlan; armed: boolean } | null = null;
  /** T15D-2: the way (the garden gate) the last tap's ray met. */
  let wayHit: RealmCell | null = null;
  function clearPortal(): void {
    if (portal) {
      scene.remove(portal.gate.group);
      portal.gate.dispose();
    }
    portal = null;
  }
  /** One request at a time (a held punch skips a beat while one is out). */
  let busy = false;
  let actionIntent = 0; // A reset, manual movement or a different selection cancels a pending seed or block tap.
  const statsOn = new URLSearchParams(pageSearch()).has('stats');

  const apiNow = (): number => performance.now() + clockOffset;
  skyLive = skyClock; // LW7: everything updateSky reads exists from here on
  const looks = meshLookOf(() => grid?.palette ?? []);

  const homeButton = document.createElement('button');
  homeButton.className = 'btn rl3d-home';
  homeButton.type = 'button';
  homeButton.hidden = true;
  homeButton.textContent = 'Tavern';
  homeButton.title = 'Back to your tavern';
  homeButton.addEventListener('click', () => {
    if (!active || respawning) return;
    if (worldId !== 0) h.openWorlds?.();
    else h.portalUsed?.();
  });
  h.ui.append(homeButton);
  // PK1: a course from a Banner block to a Call bell (lanterns = checkpoints); a miss puts you back on the last checkpoint.
  const course = createLandCourse3d(scene, {
    ui: h.ui,
    world: () => worldId,
    toast,
    respawnAt(at) {
      if (!walker) return;
      input.reset();
      walker.stop();
      walker.place(at);
      const body = { x: at.x + 0.5, y: at.y, z: at.z + 0.5 };
      void api.realmStand(body);
      cam.jumpTo(new THREE.Vector3(body.x, body.y + 0.8, body.z));
    },
    sound(kind) {
      if (kind === 'finish') audio3d.toy('bell');
      else if (kind === 'start' || kind === 'restart') audio3d.joy('clock', 1);
      else if (kind === 'check') audio3d.toy('song', 4);
      else if (kind === 'miss') audio3d.toy('spring', 0.3);
    },
    poke: (b) => toys.poke(b.x, b.y, b.z, clock),
    cheer: () => me.c.gesture('cheer', 1200),
    hold(on) {
      const want = courseHand(on, me.c.held); // PK1 MUG IN HAND: the pretend delivery's mug while a run goes
      if (want !== undefined) me.c.hold(want);
    },
  });
  // BW1: a route tap means one step, even with glass between the camera and the deck.
  const nextPlank = document.createElement('button');
  nextPlank.type = 'button';
  nextPlank.className = 'btn pier-next';
  nextPlank.textContent = 'Next plank';
  nextPlank.hidden = true;
  h.ui.append(nextPlank);
  let plankPending = false;
  let plankReadyAt = 0;

  // Share the next-step space with the pier. The stove suggestion keeps its own toast.
  const replant = document.createElement('button');
  replant.type = 'button';
  replant.className = 'btn replant-bed';
  replant.hidden = true;
  replant.dataset.toastAvoid = '';
  h.ui.append(replant);
  let harvested = trackBed();
  const markReplant = bedHighlights(scene);
  type BedOffer = Replant & { until: number; targets: RealmCell[] };
  let offer: BedOffer | null = null;
  function freeHost(cell: RealmCell, seed: Replant['seed']) {
    const now = apiNow();
    return !!realm && !!grid && realmPlantProblem(realm, grid, cell, seed, null, bonus, otherCrops, cropPlus) === null
      && !realmTreeAt(realm, grid, cell, now) && !realmTreeTrunkAt(realm, grid, { ...cell, y: cell.y + 1 }, now);
  }
  async function countSeeds(plan: BedOffer) {
    const stock = (await api.getInventory()).materials[plan.seed] ?? 0;
    if (offer !== plan) return;
    plan.targets = replantTargets(plan, stock, cell => freeHost(cell, plan.seed));
    replant.textContent = `Replant ${getMaterialType(seedProduct(plan.seed)).name.toLowerCase()} ×${plan.targets.length}`;
  }
  function showBed() {
    if (offer && (!walker || !nearBed(offer, walker.body, bonus) || offer.until <= performance.now())) offer = null;
    const hidden = !offer?.targets.length || !nextPlank.hidden || busy || !!walker?.walking || input.airborne || input.steering;
    markReplant(!hidden && offer ? offer.targets : []);
    if (hidden !== replant.hidden) replant.hidden = hidden;
  }
  replant.addEventListener('click', () => {
    showBed();
    if (!offer || replant.hidden || !walker || !grid || !replant.getClientRects().length) return;
    const plan = { seed: offer.seed, cells: offer.cells, count: offer.targets.length }, w = walker;
    offer = null;
    replant.hidden = true;
    markReplant([]);
    const intent = ++actionIntent;
    const current = () => active && !respawning && walker === w && intent === actionIntent && !busy && !input.airborne && !input.steering;
    void replantBed(plan, {
      api, current,
      empty: cell => freeHost(cell, plan.seed),
      async walk(to) {
        reportHere();
        const path = await api.realmWalk(to);
        if (!current()) return false;
        if (!path?.reached) {
          reportStand(true);
          return false;
        }
        return new Promise<boolean>(done => w.follow(path.path, () => done(true)));
      },
      async planted(cell) {
        if (!active || walker !== w) return;
        h.block('placed', { id: 'dirt' });
        await refresh();
        h.bagChanged();
        guideBlockEvents('planted', undefined, { c: cell.x, r: cell.z }, plan.seed, null);
      },
      refused: problem => refused(problem, false),
      partial: done => toast(`Replanted ${done} of ${plan.count}. Some spots were blocked.`),
    });
  });

  function plankGoal() {
    if (!active || !walker || respawning || input.tool || input.airborne || input.steering || h.lake?.pond.fishing) return null;
    const route = pierTrail.inspect();
    if (!route || route.next < 1) return null;
    const from = route.path[route.next - 1]!;
    if (realmKey(walker.cell) !== realmKey(from)) return null;
    return route.path[route.done ? route.next - 2 : route.next] ?? null;
  }

  function updatePlankButton() {
    const noGoal = !plankGoal();
    // Keep the tap target inert for the tail of a double tap, including on the last plank.
    const holding = active && !input.tool && !nextPlank.hidden && performance.now() < plankReadyAt;
    const hidden = noGoal && !holding;
    if (nextPlank.hidden !== hidden) nextPlank.hidden = hidden;
    if (hidden) return;
    const label = pierTrail.inspect()?.done ? 'Back to shore' : 'Next plank';
    if (nextPlank.textContent !== label) nextPlank.textContent = label;
    const disabled = noGoal || plankPending || busy || !!walker?.walking || me.c.walking || performance.now() < plankReadyAt;
    if (nextPlank.disabled !== disabled) nextPlank.disabled = disabled;
  }

  nextPlank.addEventListener('click', async () => {
    updatePlankButton();
    const goal = plankGoal();
    if (!goal || nextPlank.disabled || !nextPlank.getClientRects().length || !walker || !grid) return;
    const w = walker;
    const from = w.cell;
    if (!steps(grid, from).some(s => realmKey(s.cell) === realmKey(goal))) return;
    const intent = ++actionIntent;
    plankPending = true;
    nextPlank.disabled = true;
    plankReadyAt = performance.now() + 320;
    try {
      const result = await api.realmWalk(goal);
      if (intent !== actionIntent || w !== walker || goal !== plankGoal() || w.walking || busy) return;
      if (!result?.reached || result.path.length !== 2 || realmKey(result.path[0]!) !== realmKey(from)
        || realmKey(result.path[1]!) !== realmKey(goal)) {
        reportStand(true);
        return;
      }
      if (pierTrail.inspect()?.done && !pierTrail.backToShore(from)) {
        reportStand(true);
        return;
      }
      w.follow(result.path);
    } finally {
      plankPending = false;
      updatePlankButton();
    }
  });
  const hud = createRealmHud3d(h.ui, {
    holdingRod: () => h.lake?.pond.inHand ?? false,
    action: (down) => input.action(down),
    rotateRoof: () => input.rotateRoof(),
    jump: () => input.jump(),
  });

  /** Re-reads the saved realm; `changed` chunks are decoded again into the client grid and meshed on the next flush. */
  async function refresh(changed?: readonly { cx: number; cz: number }[]): Promise<void> {
    const v = await api.getRealm();
    realm = v.realm;
    otherCrops = v.otherCrops;
    cropPlus = v.cropPlus;
    clockOffset = v.at - performance.now();
    if (gridFrom && !sameTerrain(gridFrom, v.realm)) gridFrom = null; // changed while here: the next entry builds afresh
    if (grid && changed)
      for (const c of syncChunks(grid, v.realm, changed)) {
        chunks?.dirtyChunk(c.cx, c.cz);
        decals?.dirtyChunk(c.cx, c.cz);
        water?.dirtyChunk(c.cx, c.cz); // a block beside water hides or opens a side face
      }
    if (grid && changed) {
      // LAND HOLD PERF (17 Dec): toys and rare blocks rescan only the changed chunks (they were whole-grid scans on every hit). Critters
      // and fish jumps read the live grid (the same object, synced in place), so a hit no longer resets their pick.
      toys.setChunks(grid, changed);
      glows.setChunks(grid, changed);
      rareSpots = realmRareSpotsChanged(rareSpots, grid, changed);
      rares.set(rareSpots, walker?.feet);
      setPieces(grid, v.realm);
      life.set(grid);
      if (!islandGen(grid.gen)) roadFolk.set(grid);
    }
    plants.set(v.realm.plants, v.at);
    crows.setPlants(v.realm.plants, grid?.seed ?? 0);
    ducks.setWater(v.realm.water, grid ?? null, prefersReducedMotion());
    // A plant on a cell clears its decal (a harvest brings it back): rebuilt only when the set of plant hosts changed.
    const hostKey = Object.keys(v.realm.plants).sort().join('|');
    const flowChanged = changed?.length || hostKey !== decalHosts;
    if (flowChanged) water?.syncFlow(v.realm, prefersReducedMotion());
    if (decals && hostKey !== decalHosts) {
      if (grid && !changed) setPieces(grid, v.realm);
      decalHosts = hostKey;
      decals.rebuildAll(new Set(Object.keys(v.realm.plants)));
    }
    await trees.sync(); // WG2: a block change may free or cover a wild tree's column
    if (flowChanged) refreshPier();
    await lanterns.sync(); // EV3-1: a lantern stands on the top of its column
    if (changed?.length) wild.poke(); // BIG-LAND-4: a find dug or built over vanishes
  }

  function lavaPools(g: RealmGrid): RealmCell[] {
    const out: RealmCell[] = [];
    for (let z = g.z0; z < g.z0 + g.size; z++)
      for (let x = g.x0; x < g.x0 + g.size; x++)
        for (let y = g.h - 1; y >= 0; y--) {
          const id = getCell(g, x, y, z);
          if (id === 0) continue;
          if (id === R_LAVA && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) out.push({ x, y, z });
          break;
        }
    return out;
  }

  /** ST3-2: the season cover on the land, its roofs and entrances (they share the chunk uniforms); plain = 0 snow, tint 1. */
  function applySeason(): void {
    // Falling snow: only with a season look, Effects Full and motion not reduced (one Points object).
    snow.setOn(!!season && readEffects() === 'full' && !prefersReducedMotion());
    if (!chunks) return;
    const c = chunks.cut;
    c.uSnow.value = season?.snow ?? 0;
    // WARM LAND 23 DEC: blue-grey snow (pure white went to a blank sheet at noon and to mauve in the evening)
    c.uSnowCol.value.set(season ? paletteColor(season.snowColor) : '#ffffff');
    if (season) c.uSnowCol.value.lerp(SNOW_SHADE, 0.55);
    const home = grid && grid.gen === 2 ? tavernPlot(grid).door : null;
    c.uThaw.value.set((home?.x ?? 0) + 0.5, (home?.z ?? 0) + 0.5, 6, home ? 17 : 0);
    const t = season?.groundTint ?? [1, 1, 1];
    baseTint[0] = t[0];
    baseTint[1] = t[1];
    baseTint[2] = t[2];
    c.uTint.value.set(t[0], t[1], t[2]);
    TREE_SNOW.amount.value = (season?.snow ?? 0) > 0 ? 1 : 0; // R22-PLACE: caps on the crowns
    if (skyLive) updateSky();
  }

  /**
   * LW7: the sky clock's look now (colours, lights, the sun / moon direction and the shadow sweep, wet ground, window and lantern glow,
   * rain / snow particles). Cheap: a few hashes and colour writes; the device prefs (quality, Effects, reduced motion) are re-read once a second.
   */
  function updateSky(): void {
    if (!skyClock || !grid) return;
    const nowMs = apiNow();
    const hour = skyHour ?? localHourOf(nowMs, skyTz);
    const clockState = skyAt(hour, localDayKey(nowMs, skyTz), grid.seed, { season: season ? 'midwinter' : null, override: nightForced ? 'night' : null });
    const state: SkyState = skyWeather ? { ...clockState, weather: skyWeather.weather, weatherAmount: skyWeather.amount } : clockState;
    rareNow = rareCritterNow(grid.seed, localDayKey(nowMs, skyTz), hour, state, season ? 'midwinter' : null); // WA3
    const look = skyLook(state, season ? hexRgb(paletteColor(season.sky)) : null, (season?.snow ?? 0) > 0); // MW6: snow light
    skyNow = { state, look };
    const srgb = THREE.SRGBColorSpace;
    (scene.background as THREE.Color).setRGB(look.sky[0], look.sky[1], look.sky[2], srgb);
    (scene.fog as THREE.Fog).color.setRGB(look.sky[0], look.sky[1], look.sky[2], srgb);
    hemi.color.setRGB(look.hemi[0], look.hemi[1], look.hemi[2], srgb);
    hemi.groundColor.setRGB(look.ground[0], look.ground[1], look.ground[2], srgb);
    hemi.intensity = look.hemiI;
    sun.color.setRGB(look.sun[0], look.sun[1], look.sun[2], srgb);
    sun.intensity = look.sunI;
    const so = sunOffset(state.sunElevationDeg, state.sunAzimuthDeg, SUN_LEN);
    sunOff.x = so.x;
    sunOff.y = so.y;
    sunOff.z = so.z;
    view.light.set(-so.x, -so.y, -so.z).normalize();
    if (chunks) {
      const k = 1 - WET_DARKEN * look.wet;
      chunks.cut.uTint.value.set(baseTint[0] * k, baseTint[1] * k, baseTint[2] * k);
    }
    portal?.gate.setGlow(look.glow);
    setLanternGlow(look.dark);
    wayLamp.setDark(look.dark);
    if (chunks) chunks.cut.uWarm.value = 0.26 * look.dark;
    // D27: glowing blocks and lantern toys burn low by day, full from dusk to dawn (the land's own hour: ?hour or the local clock).
    const dusk = duskGlow(hour);
    glows.setDusk(dusk);
    toys.setDusk(dusk);
    const now = performance.now();
    if (now - skyPrefsAt > 1000) {
      skyPrefsAt = now;
      skyPrefs = { low: h.stage.quality.tier === 'low', reduced: prefersReducedMotion(), light: readEffects() === 'light' };
    }
    const p = precipOf(state.weather, state.weatherAmount, skyPrefs);
    snow.setOn(p.kind === 'snow');
    if (p.kind === 'snow') snow.setCount(p.count);
    rain.setCount(p.kind === 'rain' ? p.count : 0);
    setRealmSkyNow(active ? { phase: state.phase, light: state.light, weather: state.weather, weatherAmount: state.weatherAmount } : null);
  }

  function show(r: RealmState): void {
    chunks?.dispose();
    if (chunks) scene.remove(chunks.group);
    if (decals) {
      scene.remove(decals.group);
      decals.dispose();
      decals = null;
    }
    grid = gridOf(r);
    gridFrom = r;
    chunks = createChunks(grid, looks);
    setLandPaths(chunks.cut, grid); // LOOK 21 DEC point 2: the trampled path from the door
    if (plate) {
      scene.remove(plate.group);
      plate.dispose();
      plate = null;
    }
    if (grid.gen === REALM_GEN_PLATE) {
      plate = createPlate3d({ x0: grid.x0, z0: grid.z0, size: grid.size }, { studs: h.stage.quality.tier !== 'low' });
      scene.add(plate.group);
    }
    applySeason();
    scene.add(chunks.group);
    decals = createGroundDecals(grid, chunks.cut, REALM_CHUNK);
    decalHosts = Object.keys(r.plants).sort().join('|');
    decals.rebuildAll(new Set(Object.keys(r.plants)));
    scene.add(decals.group);
    toys.set(grid);
    glows.set(grid);
    rareSpots = realmRareSpots(grid);
    rares.set(rareSpots, walker?.feet);
    setPieces(grid, r);
    life.set(grid);
    critters.set(grid);
    if (!islandGen(grid.gen)) roadFolk.set(grid);
    roadTavernAt = -Infinity;
    jumps.set(grid);
    void loadForage();
    // REALM WATER 3D: all water is drawn by water3d.ts now; the W6 pond's own surface (realmChunks) would draw the pond twice.
    const oldPond = chunks.group.getObjectByName('pondWater');
    if (oldPond) oldPond.visible = false;
    if (water) {
      scene.remove(water.group);
      water.dispose();
    }
    water = createWater3d(grid, { calm: prefersReducedMotion(), now: apiNow, cut: { ...chunks.cut, uR: waterCutR }, openSea: grid.gen !== REALM_GEN_PLATE, onRecede: () => audio3d.day('recede') }); // T19B-6: water in front of the avatar fades
    water.syncFlow(r, true);
    water.flush();
    scene.add(water.group);
    // R22-PLACE: the sea runs on to the haze with islets in it (a plate floats in its own sky).
    if (openSea) {
      scene.remove(openSea.group);
      openSea.dispose();
      openSea = null;
    }
    if (grid.gen !== REALM_GEN_PLATE) {
      openSea = createOpenSea3d(grid, water.material, chunks.cut);
      scene.add(openSea.group);
    }
    // WG8: shadows of the stocked pond fish.
    if (pondFish) {
      scene.remove(pondFish.group);
      pondFish.dispose();
    }
    pondFish = createPondFish3d(api, { calm: prefersReducedMotion() });
    scene.add(pondFish.group);
    if (!fx) fx = new RealmFx(scene, grid);
    else fx.setRealm(grid);
    for (const l of lavaLights) scene.remove(l);
    lavaLights.length = 0;
    // A warm light over each lava pool on the surface (a few at most: lights cost on a phone).
    for (const p of lavaPools(grid).slice(0, 3)) {
      const l = new THREE.PointLight('#f77622', 6, 7, 1.4);
      l.position.set(p.x + 0.5, p.y + 1.4, p.z + 0.5);
      lavaLights.push(l);
      scene.add(l);
    }
  }

  async function enter(id = 0): Promise<boolean> {
    if (active) return worldId === id;
    if (preloading) await preloading;
    const v = await api.enterRealm(id);
    if (!v) {
      toast(id === 0 ? 'Your land cannot be entered now.' : 'That world cannot be entered now.');
      return false;
    }
    worldId = v.worldId;
    otherCrops = v.otherCrops;
    cropPlus = v.cropPlus;
    worldsSeen = id === 0 ? null : await api.getWorlds();
    const card = worldsSeen && worldNow(worldsSeen);
    realm = v.realm;
    clockOffset = v.at - performance.now();
    skyTz = -new Date(v.at).getTimezoneOffset();
    season = await api.getSeason();
    applySeason();
    // WG3 PRELOAD: the land prepared while walking up to the door (or left from the last visit) is reused when its terrain is unchanged.
    if (!grid || !chunks || !gridFrom || !sameTerrain(gridFrom, v.realm)) show(v.realm);
    else {
      // SO1-1: leave() cleared the moving life; a reused land gets it back.
      critters.set(grid);
      if (!islandGen(grid.gen)) roadFolk.set(grid);
      roadTavernAt = -Infinity;
      jumps.set(grid);
    }
    applyNight(h.stage.night);
    if (h.portal?.() && h.roomZoom) cam.zoomBy(h.roomZoom() / cam.camera.zoom);
    plants.set(v.realm.plants, v.at);
    crows.setPlants(v.realm.plants, grid?.seed ?? 0);
    ducks.setWater(v.realm.water, grid ?? null, prefersReducedMotion());
    await trees.sync();
    await lanterns.sync(); // EV3-1: the Midwinter lanterns (nothing while the event is closed)
    const player = await api.getPlayer();
    hasFirstStone = !!player.seen.stone_seed || !!player.materials.stone_seed;
    foundPairs = player.splicesFound ?? [];
    bonus = realmReachBonus(player);
    tier = sweepTierOf(player.gear);
    kit = toolKitOf(player.gear);
    hoeLen = hoeRowLength(player.gear);
    await waterPlay.sync();
    await watering.sync(); // FV7: the watering can (watering on + forged)
    water?.setCalm(prefersReducedMotion());
    home = { ...me.c.pos };
    roomSpeed = me.c.speed;
    active = true;
    streamBridgeShown = false;
    refreshPier();
    diversion.reset();
    scene.add(me.c.root);
    me.setApron(false);
    setPeopleRim(RIM_WARM);
    me.setRunMode(true);
    me.c.hold(null);
    bucketHand(); // BUCKET 18 DEC: a bucket still picked from the last visit is back in the hand
    clearPortal();
    let body = v.body;
    let stand = { x: Math.floor(v.body.x), y: v.body.y, z: Math.floor(v.body.z) };
    // ONE WORLD (W2): the garden gate on the tavern plot leads back; coming out you stand on the doorstep, looking away from it.
    let faceYaw: number | null = null;
    const plan = h.portal?.() && grid ? gatePlan(grid) : null;
    if (plan && grid && chunks) {
      const gate = createGardenGate(plan, chunks.cut);
      scene.add(gate.group);
      portal = { cell: plan.door, gate, plan, armed: true };
      const ds = plan.doorstep;
      if (standable(grid, ds.x, ds.y, ds.z)) {
        stand = { ...ds };
        body = { x: ds.x + 0.5, y: ds.y, z: ds.z + 0.5 };
        faceYaw = plan.awayYaw;
        cam.snapNow();
      }
    }
    walker = new RealmWalker(me.c, stand);
    walker.standFree(body, stand);
    if (faceYaw !== null) {
      me.c.face(faceYaw);
      void api.realmStand(body);
    }
    cam.setSize(innerWidth, innerHeight);
    cam.jumpTo(new THREE.Vector3(body.x, body.y + 0.8, body.z));
    if (id !== 0 && grid) lookWide(grid, stand);
    // LW5: first visit = the arrival shot. F7a: without a garden gate (Worlds mode, ?life=1 alone) it plays at the arrival cell.
    if (grid && !islandGen(grid.gen)) arrival.enter(grid, arrivalSpot(portal?.plan ?? null, stand), prefersReducedMotion());
    arrivalZoom = arrival.gliding ? cam.camera.zoom : null;
    if (grid && lifeFlags().life) {
      // WA2: the 'Today on the land' card (not during the first visit's arrival shot).
      const g = grid;
      if (skyClock) updateSky(); // WA3: the rare critter of the sky now, for the card's line
      const since = readLastVisit(g.seed);
      writeLastVisit(g.seed, v.at);
      if (todayCard && !islandGen(g.gen) && !arrival.gliding) {
        void api.getQuestBoard(new Date(v.at).getTimezoneOffset()).then(
          (board) => {
            if (!active) return;
            const jobs = board.daily
              .filter((r) => r.where && dailyQuestIdOf(r.claimId)?.startsWith('d_land_'))
              .map((r) => ({ title: r.text, where: r.where ?? null, done: r.ready || r.claimed }));
            todayCard.show({ realm: v.realm, at: v.at, since, flags: { finds: lifeFlags().finds }, jobs, rare: rareNow });
          },
          () => {},
        );
      }
    }
    drops.clear();
    drops.poke();
    input.reset();
    input.select(h.selected());
    hud.show(true);
    // The one corner button: at home the way back to the tavern, in another world the Worlds panel (home is on it).
    homeButton.textContent = id === 0 ? 'Tavern' : 'Worlds';
    homeButton.title = id === 0 ? 'Back to your tavern' : 'Your worlds: go home or to another one';
    homeButton.hidden = id === 0 ? v.realm.gen !== 2 || !h.portalUsed : !h.openWorlds;
    activeWatch(true);
    h.entered({ id, title: card?.title ?? null });
    return true;
  }

  const worldNow = (v: WorldsView): WorldCard | null => [v.wild, ...v.kept].find((w) => w?.id === worldId) ?? null;

  /** OWN WORLDS: from the arrival cell the camera takes in the world's landmark too. */
  function lookWide(g: RealmGrid, from: RealmCell): void {
    const feet = new THREE.Vector3(from.x + 0.5, from.y + 0.8, from.z + 0.5);
    const see = [feet, ...world4(g.seed).landmark.cells.map((c) => new THREE.Vector3(c.x + 0.5, c.y + 0.5, c.z + 0.5))];
    // The wonder by the landmark (island, heights, valley) is the first thing to see: all of it, high carp and long tail too.
    const giant = standingWonder(g);
    if (giant) {
      const b = BOUNDS[giant.id];
      for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) see.push(new THREE.Vector3(giant.at.x + x, giant.at.y + y, giant.at.z + z));
    }
    wide = { zoom: cam.camera.zoom, far: 1, aim: feet.clone(), k: 1, leaving: false, see, turned: new THREE.Quaternion() };
    frameWide(0, feet, true);
    fitWide(feet);
    frameWide(0, feet, true);
  }
  /** Aims at the middle of all there is to see, as far out as it takes to have it between the HUD edges (never past WIDE_ZOOM_MIN); again after each turn. */
  function fitWide(feet: THREE.Vector3): void {
    if (!wide || wide.turned.equals(cam.camera.quaternion)) return;
    wide.turned.copy(cam.camera.quaternion);
    const [w, h2] = [h.ui.clientWidth || innerWidth, h.ui.clientHeight || innerHeight];
    const now = cam.camera.zoom / wide.zoom;
    const px = wide.see.map((p) => cam.toScreen(p));
    const [x0, x1] = [Math.min(...px.map((p) => p.x)), Math.max(...px.map((p) => p.x))];
    const [y0, y1] = [Math.min(...px.map((p) => p.y)), Math.max(...px.map((p) => p.y))];
    const [top, foot] = [70, h2 - 150]; // under the top row, above the hotbar
    wide.far = Math.max(WIDE_ZOOM_MIN, Math.min(1, ((w - 48) * now) / Math.max(1, x1 - x0), ((foot - top) * now) / Math.max(1, y1 - y0)));
    const at = (x: number, y: number): THREE.Vector3 => new THREE.Vector3((x / w) * 2 - 1, 1 - (y / h2) * 2, 0).unproject(cam.camera);
    const me = cam.toScreen(feet);
    wide.aim.copy(feet).add(at((x0 + x1) / 2, (y0 + y1) / 2 + (((h2 - top - foot) / 2) * now) / wide.far).sub(at(me.x, me.y)));
  }
  /** One frame of the wide view; true while it holds the camera. */
  function frameWide(dt: number, feet: THREE.Vector3, jump = false): boolean {
    if (!wide) return false;
    if (walkingNow) wide.leaving = true;
    if (!jump) fitWide(feet);
    if (wide.leaving) wide.k = prefersReducedMotion() ? 0 : Math.max(0, wide.k - dt / WIDE_OUT_S);
    const e = wide.k * wide.k * (3 - 2 * wide.k);
    cam.zoomBy((wide.zoom * (1 - (1 - wide.far) * e)) / cam.camera.zoom);
    const at = feet.clone().lerp(wide.aim, e);
    if (jump) cam.jumpTo(at);
    else cam.update(dt, at);
    if (wide.k <= 0) wide = null;
    return true;
  }
  function endWide(): void {
    if (wide) cam.zoomBy(wide.zoom / cam.camera.zoom);
    wide = null;
  }

  /** OWN WORLDS: to this land from wherever the player is (another world is left first). Under the caller's dusk cover. */
  async function goTo(id: number, maxMs: number): Promise<boolean> {
    if (active && worldId === id) return true;
    const from = active;
    if (active) await leave(true);
    await ready(maxMs, id);
    const ok = await enter(id);
    if (!ok && from) await h.left();
    return ok;
  }

  /** Owner 7 Dec: stuck? A see-through you floats up, then you stand on the doorstep again. */
  async function respawn(): Promise<void> {
    if (!active || respawning || !grid || !walker) return;
    respawning = true;
    offer = null;
    replant.hidden = true;
    markReplant([]);
    pierTrail.cancelReturn();
    course.reset();
    actionIntent++;
    try {
      input.reset();
      walker.stop();
      h.lake?.pond.stop();
      if (!prefersReducedMotion()) {
        spirit.rise(me.c.root);
        me.c.root.visible = false;
        await new Promise((r) => setTimeout(r, GHOST_S * 1000));
      }
      const v = await api.enterRealm(worldId);
      if (!v || !active || !grid || !walker) return;
      let body = v.body;
      let stand = { x: Math.floor(body.x), y: body.y, z: Math.floor(body.z) };
      const ds = portal?.plan.doorstep;
      if (ds && standable(grid, ds.x, ds.y, ds.z)) {
        stand = { ...ds };
        body = { x: ds.x + 0.5, y: ds.y, z: ds.z + 0.5 };
      }
      walker.place(stand);
      await api.realmStand(body);
      // input.reset keeps the current tool. The room selection predates this trip.
      cam.jumpTo(new THREE.Vector3(body.x, body.y + 0.8, body.z));
    } finally {
      me.c.root.visible = true;
      respawning = false;
    }
  }

  /** `quiet` = straight on to another world: the room behind never comes back in between. */
  async function leave(quiet = false): Promise<void> {
    if (!active) return;
    active = false;
    endWide();
    bucketHand(); // BUCKET 18 DEC: the bucket stays on the land
    actionIntent++;
    setRealmSkyNow(null); // LW7: the rain bed stops indoors
    todayCard?.hide();
    if (grid && lifeFlags().life) writeLastVisit(grid.seed, apiNow()); // WA2: 'while you were away' counts from leaving
    rain.setCount(0);
    undo.clear();
    h.lake?.pond.stop();
    walkingNow = false;
    clearPortal();
    input.reset();
    course.reset();
    trees.reset();
    lanterns.reset();
    finds.clear();
    wild.clear();
    critters.clear();
    crows.setPlants(null, 0);
    ducks.setWater(null, null, false);
    roadFolk.clear();
    jumps.clear();
    arrival.clear();
    harvestTrip++;
    harvested = trackBed();
    offer = null;
    replant.hidden = true;
    markReplant([]);
    stoneHunt.reset();
    landMark.set(null);
    pierTrail.clear();
    nextPlank.hidden = true;
    plankReadyAt = 0;
    landMarkAt = -Infinity;
    landmarks.clear();
    if (arrivalZoom !== null) cam.zoomBy(arrivalZoom / cam.camera.zoom);
    arrivalZoom = null;
    homeButton.hidden = true;
    hud.show(false);
    await api.leaveRealm();
    fx?.hideCrack();
    fx?.target(null);
    me.setRunMode(false);
    me.setApron(true);
    me.c.groundY = 0;
    h.stage.scene.add(me.c.root);
    me.c.stop();
    if (home) me.c.pos = { ...home };
    me.c.speed = roomSpeed;
    drops.clear();
    activeWatch(false);
    spirit.clear();
    if (quiet) return;
    await h.left();
    // GP3-12: one line where the haul goes (ore: the forge, crops: the stove), only while the bag still holds it
    const arrow = loopArrow('dungeon', ((await api.getInventory()).materials as Record<string, number>));
    if (arrow) toast(arrow.line);
  }

  /**
   * WG3 PRELOAD (the avatar walks up to the tavern's land door): read the saved land and build its grid, chunk meshes and shaders now,
   * so stepping through needs no meshing and no shader compile. Nothing is entered and nothing is drawn; a land already built from the
   * same terrain is kept. One at a time.
   */
  function preload(id = 0): Promise<void> {
    if (active || preloading) return preloading ?? Promise.resolve();
    preloading = (async () => {
      const v = await api.getRealm(id);
      if (active) return;
      worldId = v.worldId;
      season = await api.getSeason();
      applySeason();
      if (!grid || !chunks || !gridFrom || !sameTerrain(gridFrom, v.realm)) show(v.realm);
      applyNight(h.stage.night);
      chunks?.flush();
      water?.flush();
      cam.setSize(innerWidth, innerHeight);
      if (v.body) cam.jumpTo(new THREE.Vector3(v.body.x, v.body.y + 0.8, v.body.z));
      await trees.sync(); // WG2: the tree shader compiles with the rest
      h.stage.renderer.compile(scene, cam.camera);
    })().finally(() => {
      preloading = null;
    });
    return preloading;
  }

  /**
   * POLISH 7 DEC P3 READINESS HOOK: resolves once the land is ready to show (preload: grid, chunk jobs, shaders; then the first chunk
   * batch back from the mesh worker and its shader compiled), or after `maxMs` whatever happens (withTimeout: the dusk cover of the
   * Worlds card waits on this, so it can never hang). Nothing is entered.
   */
  function ready(maxMs: number, id = 0): Promise<void> {
    const t0 = performance.now();
    return withTimeout(
      (async () => {
        if (preloading) await preloading; // the home land, on its way for the tavern's door
        await preload(id);
        await chunks?.whenReady(Math.max(0, maxMs - (performance.now() - t0)));
        if (!active) h.stage.renderer.compile(scene, cam.camera); // the chunk meshes that came back from the worker
      })(),
      maxMs,
      undefined,
    );
  }

  // ---------- Actions: one GameAPI call each, then draw the answer ----------
  type Kind = 'punch' | 'place' | 'plant' | 'chop';
  /** What a refusal says (not while repeating: a held press must not nag). */
  function refused(problem: string, quiet: boolean, cell?: RealmCell): void {
    if (problem === 'no_axe') return offerTool({ api, toast, afterTake: () => h.bagChanged() }, 'axe'); // TOOLS 21 DEC: also while holding
    if (quiet) return;
    // FIRST HARVEST 23 DEC: a seed on its own growing plant asks 'how is it doing', it is no failed splice.
    const own = problem === 'nothing_happens' && cell ? realm?.plants[realmKey(cell)] : undefined;
    if (cell && own && !own.with && own.seed === input.tool && showFieldCard(cell)) return;
    const plot = problem === 'protected' && grid && cell ? protectedPlot(grid, cell.x, cell.z) : null;
    const text = plot ? PROTECTED_TEXT[plot] : REALM_REFUSALS[problem];
    if (text) toast(text);
  }

  function gains(g: GainList | undefined): void {
    if (g && g.length > 0) h.popups.show(g);
  }

  /** GP3-5 TOOL SWEEPS: a dust burst on every block the swing's line also hit. */
  function sweptFx(swept: readonly RealmCell[] | undefined, was: string): void {
    for (const c of swept ?? []) fx?.burst(c.x, c.y, c.z, kindColors(was).side, 8);
  }

  /** The block id a kind sounds like (its material voice). */
  const voiceId = (kind: string): string => realmBlockId(kind) ?? 'stone';

  /** G6: what a forage pick says: a toast with the haul, a wait line, or a walk closer (then one more try on arrival). */
  async function forageResult(fr: RealmForageResult, cell: RealmCell, quiet: boolean, retry: boolean): Promise<void> {
    if (!active) return;
    switch (fr.kind) {
      case 'picked':
        toast(`${fr.name}: +${fr.qty} ${getMaterialType(fr.item as MaterialId).name}.`);
        h.block('broken', { id: 'thatch', progress: 1 });
        gains(fr.gains);
        h.bagChanged();
        await loadForage();
        break;
      case 'wait':
        if (!quiet) {
          const m = Math.ceil(fr.leftMs / 60_000);
          toast(m > 90 ? `Grows back in about ${Math.ceil(m / 60)} h.` : `Grows back in about ${m} min.`);
        }
        break;
      case 'walk':
        if (quiet || !retry) break;
        input.stopSteer();
        walker?.follow(fr.path, () => void act('punch', cell, null, false, false));
        break;
      case 'refused':
        refused(fr.problem, quiet, cell);
        break;
    }
  }

  /**
   * One action at `cell` (punch: the block; place: the face; plant: the host). `quiet` = a repeat. 'walk' answers walk the avatar
   * closer, then the action is tried once more on arrival (not for a repeat: the hold tries again by itself).
   */
  // W-B5 DC12 INSTANT FEEL: a tap during the swing or cooldown waits (at most HIT_QUEUE_MAX) and fires when the cooldown is over.
  const waiting: RealmCell[] = [];
  let lastPunchAt: number | null = null;
  let drainTimer: ReturnType<typeof setTimeout> | null = null;
  function drainSoon(): void {
    if (drainTimer !== null || waiting.length === 0) return;
    const wait = busy ? 30 : hitDueIn(lastPunchAt, performance.now(), BLOCK_HIT_COOLDOWN_MS);
    drainTimer = setTimeout(() => {
      drainTimer = null;
      if (!active) {
        waiting.length = 0;
        return;
      }
      if (busy || hitDueIn(lastPunchAt, performance.now(), BLOCK_HIT_COOLDOWN_MS) > 0) return drainSoon();
      const next = waiting.shift();
      if (next) void act('punch', next, null, true, false);
    }, wait);
  }
  /** FV6 FIELD CARD for the plant on this host cell (game/fieldCard3d.ts); false = no plant there. */
  const cardAt = new THREE.Vector3();
  function showFieldCard(cell: RealmCell): boolean {
    const plant = realm?.plants[realmKey(cell)];
    if (!plant) return false;
    fieldCard3dFor(h.ui, api).show({
      plant,
      now: apiNow,
      at: () => (active ? cam.toScreen(cardAt.set(cell.x + 0.5, cell.y + 1.7, cell.z + 0.5)) : null),
    });
    return true;
  }
  async function act(kind: Kind, cell: RealmCell, face: Face | null, quiet: boolean, retry = true, follow = false): Promise<RealmResult | null> {
    if (kind === 'punch' && !quiet && grid && walker && (busy || hitDueIn(lastPunchAt, performance.now(), BLOCK_HIT_COOLDOWN_MS) > 0)) {
      const q = queueHit(waiting.length, HIT_QUEUE_MAX);
      if (q.queued) waiting.push(cell);
      drainSoon();
      return null;
    }
    const res = await actNow(kind, cell, face, quiet, retry, follow);
    drainSoon();
    return res;
  }
  async function actNow(kind: Kind, cell: RealmCell, face: Face | null, quiet: boolean, retry: boolean, follow = false): Promise<RealmResult | null> {
    if (!grid || !walker || busy) return null;
    if (kind === 'punch' && finds.punch(cell, quiet)) return null; // LW3: the Action button / E on a find digs it up (a tap, no repeat)
    if (kind === 'punch' && wild.punch(cell, quiet)) return null; // BIG-LAND-4: a punch on a wild find's cell takes it
    if (!quiet && retry) {
      actionIntent++;
      offer = null;
    }
    if (!quiet) reportHere();
    busy = true;
    let res: RealmResult;
    const g = grid;
    const was = kindOf(g, cell.x, cell.y, cell.z);
    // Capture before the request. A concurrent realm refresh may already have removed it by the time the reply lands.
    let alreadyShown = false;
    const hitPlant = kind === 'punch' ? realm?.plants[realmKey(cell)] : undefined;
    const toy = kind === 'punch' ? realmToyAt(g, cell.x, cell.y, cell.z) : null;
    const note = toy === 'song' ? realmSongNote(g, cell.x, cell.y, cell.z) : null;
    const selected = input.tool;
    let stillCurrent: (() => boolean) | undefined;
    try {
      if (kind === 'punch' && forage.list().some((f) => f.id === `${cell.x},${cell.z}`)) {
        // G6: the punch landed on a forage column: a spot there is picked (a refusal 'no_plant' = no spot at this height: punch as usual).
        const fr = await api.realmForage(cell);
        if (fr.kind !== 'refused' || fr.problem !== 'no_plant') {
          busy = false;
          await forageResult(fr, cell, quiet, retry);
          return null;
        }
      }
      if (kind === 'punch') {
        lastPunchAt = performance.now();
        const finish = hitPlant && !prefersReducedMotion() && !document.hidden && moneyFly().canFly()
          ? harvestGems.beforeHit(hitPlant, moneyFly().pending()) : undefined;
        try {
          res = await api.realmHit(cell, h.quickBreak(), h.sweep());
        } finally {
          alreadyShown = finish?.() === false;
        }
      }
      else if (kind === 'chop') res = await api.realmChop(cell); // WG2: a tap / hold on a tree (realmTrees3d)
      else if (kind === 'plant' && isSaplingId(input.tool ?? '')) res = await api.realmPlantTree(cell, input.tool as never);
      else if (kind === 'plant') {
        const seed = input.tool;
        if (!seed || !isSeedId(seed) || !active || respawning) return null;
        const key = realmKey(cell);
        const plant = realm?.plants[key];
        const intent = actionIntent;
        const samePlant = () => active && intent === actionIntent && input.tool === seed && realm?.plants[key] === plant;
        stillCurrent = samePlant;
        // A held action never mixes seeds. A walk retry already has approval for this exact plant and seed.
        if (plant && quiet) return null;
        if (plant && retry) {
          const start = walker.body;
          const current = () => {
            const body = walker?.body;
            return samePlant() && !!body && start.x === body.x && start.y === body.y && start.z === body.z;
          };
          const ok = await approveRealmSplice(plant, seed, api, apiNow, current, (preview) => askSplice(h.ui, preview));
          if (!ok || !current()) return null;
        }
        res = await api.realmPlant(cell, seed, h.sweep());
      }
      else {
        // W-B3: an airborne place reports the body first (its level is above the cell under the feet, so the API's 'avatar' rule passes).
        if (!selected) return null;
        const intent = actionIntent;
        stillCurrent = () => active && intent === actionIntent && input.tool === selected;
        // TESTER 19 DEC R3 M8: a precious block (ultra rare, legendary) asks ONCE before it goes down, the same as in a room
        // (CLAUDE.md 5); a held repeat or slide never places one, and a walk retry (retry false) already has the answer.
        if (!isSeedId(selected) && isPreciousBlock(selected)) {
          if (quiet) return null; // (silent: a held press repeats every beat, a toast each beat would spam)
          if (selected === WORLD_LOCK_ID) {
            // OWN WORLDS: say at once when a lock has no use here; else its own question.
            const v = await api.getWorlds();
            const here = worldNow(v);
            const no = lockHereProblem(v, worldId);
            if (no) return refused(no, false), null;
            if (retry && !(await askWorldLock(h.ui, here!.title))) return null;
            if (!stillCurrent()) return null;
          } else if (retry && (!(await askPrecious(h.ui, selected)) || !stillCurrent())) return null;
        }
        if (input.airborne) await api.realmStand(walker.body);
        if (!stillCurrent()) return null;
        res = await api.realmPlace(face!, selected, input.facingFor(cell));
      }
    } finally {
      busy = false;
    }
    if (!active) return res;
    if (kind === 'punch' && res.kind === 'refused' && res.problem !== 'cooldown') lastPunchAt = null;
    const t = clock;
    switch (res.kind) {
      case 'placed': {
        input.clearMatch();
        // W-B7: a repeat or slide place within UNDO_LINE_GAP_S of the last one joins its line; a tap or a new press starts a new one.
        // R3 L1: a precious block never joins an undo line (its question says it cannot be picked up again).
        if (!selected || !isPreciousBlock(selected)) undo.note('realm', 0, selected ?? 'stone', res.cell, quiet && t - lastPlaceAt < UNDO_LINE_GAP_S);
        lastPlaceAt = t;
        placedStill = !input.steering && !input.airborne;
        const wasFlowing = water?.flowsAt(res.cell.x, res.cell.y, res.cell.z);
        h.block('placed', { id: voiceId(selected ?? 'stone') });
        await refresh(res.changed);
        if (active && water && wasFlowing) {
          const message = diversion.dammed(g, water.flowsAt, res.cell);
          if (message) toast(message);
        } else if (active && !streamBridgeShown && water && streamBridgeAt(g, res.cell, water.flowsAt)) {
          streamBridgeShown = true;
          toast('Bridge complete! Water flows underneath.');
        }
        fx?.burst(res.cell.x, res.cell.y, res.cell.z, kindColors(kindOf(g, res.cell.x, res.cell.y, res.cell.z)).top, 4);
        walker.faceTo(res.cell.x + 0.5, res.cell.z + 0.5);
        h.bagChanged();
        if (selected === WORLD_LOCK_ID) lockedNow(res.cell);
        break;
      }
      case 'cracked': {
        arrival.punched(); // I2a: the first punch ends the punch glow
        // O20: the strike (tool or fist) starts now; the sound, crack and chips land on its impact.
        const hitMs = me.c.strike(BLOCK_HIT_COOLDOWN_MS, { tool: toolInHand(was, kitNow(), me.c.heldBagTool), reduced: prefersReducedMotion() });
        walker.faceTo(cell.x + 0.5, cell.z + 0.5);
        await waitImpact(hitMs);
        if (!active) return res;
        playToy(toy, note, cell);
        h.block('cracked', { id: voiceId(was), progress: res.hits / Math.max(1, res.hardness) });
        fx?.hit(cell.x, cell.y, cell.z, res.hits / Math.max(1, res.hardness), clock);
        fx?.burst(cell.x, cell.y, cell.z, kindColors(was).side, 3);
        sweptFx(res.swept, was);
        await refresh(res.swept ? res.changed : undefined);
        if (res.swept) {
          gains(res.gains);
          drops.poke();
          h.bagChanged();
        }
        break;
      }
      case 'broken': {
        const hitMs = me.c.strike(BLOCK_HIT_COOLDOWN_MS, { tool: toolInHand(was, kitNow(), me.c.heldBagTool), reduced: prefersReducedMotion() });
        walker.faceTo(cell.x + 0.5, cell.z + 0.5);
        await waitImpact(hitMs); // O20: the block breaks on the impact
        if (!active) return res;
        playToy(toy, note, cell);
        h.block('broken', { id: voiceId(was), progress: 1 });
        fx?.hideCrack();
        fx?.burst(cell.x, cell.y, cell.z, kindColors(was).side, 12);
        rares.burst(cell.x + 0.5, cell.y, cell.z + 0.5, realmBlockId(was) ?? '');
        rankBreakFeel(rankOf(realmBlockId(was) ?? ''), (n, tint) => fx?.burst(cell.x, cell.y, cell.z, tint, n)); // D18 I4: a rare block's own pop per rank
        haptic('break'); // HF1
        sweptFx(res.swept, was);
        await refresh(res.changed);
        gains(res.gains);
        drops.poke();
        h.bagChanged();
        if (active && water) {
          const message = diversion.check(g, water.flowsAt, res.cell);
          if (message) toast(message);
        }
        break;
      }
      case 'planted':
      case 'spliced':
        if (res.kind === 'spliced') {
          // SPLICE AT ONCE (owner 17 Dec): the old plant shrinks away, the new one pops in with a sparkle burst and the splice chime
          const host = realmKey(res.cell);
          const old = realm?.plants[host];
          plants.spliceFx(host, old && input.tool && isSeedId(input.tool) ? { ...old, with: input.tool } : old);
          h.block('spliced', { id: 'dirt' });
        } else h.block('placed', { id: 'dirt' });
        await refresh();
        gains(res.gains);
        if (res.kind === 'spliced') toast(spliceSuccess(realm?.plants[realmKey(res.cell)], (await api.getPlayer()).splicesFound ?? []));
        else {
          const saving = companionSavingText(realm?.plants[realmKey(res.cell)]);
          if (saving) toast(saving);
        }
        h.bagChanged();
        break;
      case 'harvested': {
        if (res.recipe) foundPairs = [...foundPairs, res.recipe];
        const plan = realm && harvested(realm.plants, cell, walker.body, apiNow(), bonus);
        const intent = actionIntent;
        offer = null;
        const rewards = alreadyShown ? harvestGems.withoutGems(res.gains) : !document.hidden && !prefersReducedMotion() && moneyFly().canFly()
          ? harvestGems.start(cell, hitPlant, res.gains, performance.now())
          : res.gains;
        plants.harvestFx(realmKey(cell));
        if (active && res.recipe) h.ui.dispatchEvent(new CustomEvent('new-mix', { detail: { key: res.recipe, mix: res.mix } }));
        haptic('harvest'); // HF1
        fx?.burst(cell.x, cell.y, cell.z, kindColors(was).side, 6); // FV3 dirt puff at the root (the host block's colour)
        h.block('harvested', { id: realm?.plants[realmKey(cell)]?.seed ?? '' }); // FV18: the pluck, pitched by the crop's size
        await refresh(res.changed);
        gains(rewards);
        drops.poke();
        h.bagChanged();
        if (plan && active && !respawning && actionIntent === intent) {
          offer = { ...plan, targets: [], until: performance.now() + readingMs('Replant this bed', 6000) };
          void countSeeds(offer);
        }
        break;
      }
      case 'giant_hit': {
        // FV9: a giant takes GIANT_HITS punches: each one squashes it and knocks out a few leaves
        const hitMs = me.c.strike(BLOCK_HIT_COOLDOWN_MS, { tool: toolInHand(was, kitNow(), me.c.heldBagTool), reduced: prefersReducedMotion() });
        walker.faceTo(res.centre.x + 0.5, res.centre.z + 0.5);
        await waitImpact(hitMs);
        if (!active) return res;
        plants.giantHit(realmKey(res.centre), res.hits, res.need);
        h.block('cracked', { id: 'thatch', progress: res.hits / Math.max(1, res.need) });
        fx?.burst(res.centre.x, res.centre.y + 1.2, res.centre.z, rgb('green'), 3 + res.hits);
        haptic('hit');
        break;
      }
      case 'giant_harvested': {
        const hitMs = me.c.strike(BLOCK_HIT_COOLDOWN_MS, { tool: toolInHand(was, kitNow(), me.c.heldBagTool), reduced: prefersReducedMotion() });
        walker.faceTo(res.centre.x + 0.5, res.centre.z + 0.5);
        await waitImpact(hitMs);
        if (!active) return res;
        plants.giantBurstFx(realmKey(res.centre));
        const c = res.centre;
        for (const [dx, dz] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) fx?.burst(c.x + dx, c.y + 1.4, c.z + dz, kindColors(was).side, 6);
        for (const col of giantBurstColors(res.seed)) fx?.burst(c.x, c.y + 1.8, c.z, rgb(col), 4);
        haptic('break');
        audio3d.pluck('giant'); // FV18: one deep pluck for the whole giant
        audio3d.find('legendary');
        toast(`Giant ${giantName(res.seed)}! ${res.crops} crops.`);
        await refresh(res.changed);
        gains(res.gains);
        drops.poke();
        h.bagChanged();
        break;
      }
      case 'unripe':
        plants.shake(realmKey(cell));
        // FV6 FIELD CARD: the name, stage, time left in words and the plant's lines replace the "Not ripe yet" toast.
        if (!quiet && !showFieldCard(cell)) {
          const s = Math.ceil(res.leftMs / 1000);
          toast(s > 90 ? `Not ripe yet: about ${Math.ceil(s / 60)} min.` : `Not ripe yet: ${s} s.`);
        }
        break;
      case 'walk': {
        // HOLD AND SWEEP (sweepQueue.ts): the swept block is out of reach: walk closer, the hold's beat hits it on arrival.
        if (follow && quiet) {
          walker.follow(res.path);
          break;
        }
        h.block('walk', { id: voiceId(was) });
        if (quiet || !retry) break;
        input.stopSteer();
        if (stillCurrent && !stillCurrent()) break;
        walker.follow(res.path, () => {
          if (!stillCurrent || stillCurrent()) void act(kind, cell, face, false, false);
        });
        break;
      }
      case 'refused':
        refused(res.problem, quiet, cell);
        break;
      // WG2 trees (a chop, also a punch on a tree's host via realmHit; a sapling planted): realmTrees3d draws and says it.
      case 'chopped':
      case 'felled':
      case 'tree_wait':
      case 'tree_planted':
        await trees.result(res, quiet, walker.feet);
        if (res.kind === 'felled' || res.kind === 'tree_planted') {
          await refresh();
          gains(res.gains);
          drops.poke();
          h.bagChanged();
        }
        break;
    }
    // GUIDE V2: the realm punches, places, plants, splices and harvests tick the same steps as the rooms (cell = x, z).
    guideBlockEvents(res.kind === 'giant_harvested' ? 'harvested' : res.kind, 'gains' in res ? res.gains : undefined, { c: cell.x, r: cell.z }, kind === 'punch' ? null : (input.tool ?? null), res.kind === 'broken' ? realmBlockId(was) : null);
    return res;
  }

  /** OWN WORLDS: the lock went down: a short column of gold light, sparks, a cheer, then the name. */
  function lockedNow(c: RealmCell): void {
    beam.start(c.x + 0.5, c.y + 0.55, c.z + 0.5, paletteColor('gold'));
    if (!prefersReducedMotion()) for (const col of ['gold', 'butter', 'white'] as const) fx?.burst(c.x, c.y + 0.4, c.z, rgb(col), 7);
    audio3d.feel('ceremony', 'legendary');
    haptic('break');
    me.c.gesture('cheer', 1200);
    const id = worldId;
    void api.getWorlds().then((v) => void (worldsSeen = v));
    setTimeout(() => {
      if (active && worldId === id) h.worldLocked?.(id);
    }, LOCK_GLOW_MS);
  }

  /** C3: a punched toy speaks: a song block its note, a bell its ding, a cushion a small boing (and its model moves). */
  function playToy(toy: string | null, note: number | null, cell: RealmCell): void {
    if (toy === 'song' && note !== null) audio3d.toy('song', note);
    else if (toy === 'bell') audio3d.toy('bell');
    else if (toy === 'spring') audio3d.toy('spring', 0.6);
    else return;
    logToy(toy, note ?? 0);
    toys.poke(cell.x, cell.y, cell.z, clock, 0.5);
  }

  /** The body is sent to the API at most every STAND_EVERY_MS, and once more when it stops. */
  let standSent = -Infinity;
  let standDirty = false;
  function reportStand(force: boolean): void {
    if (!walker || !active) return;
    const now = performance.now();
    if (!force && now - standSent < STAND_EVERY_MS) {
      standDirty = true;
      return;
    }
    standSent = now;
    standDirty = false;
    void api.realmStand(walker.body);
  }

  /** Before a new tap acts: where the doll really is (on the way = the cell it steps onto, where a new path starts). Without it a tap during
   *  a walk or a swim first went on to the old goal, which looked like a dead tap (26 Dec). */
  function reportHere(): void {
    if (!walker || !active || walker.airborne) return;
    const n = walker.next;
    void api.realmStand(walker.walking ? { x: n.x + 0.5, y: n.y, z: n.z + 0.5 } : walker.body);
  }

  const input = createRealmInput3d({
    foundPairs: () => foundPairs,
    stairStock: async (id) => ((await api.getInventory()).materials[id] ?? 0) > 0,
    plantAt: (ray) => plants.pickPlant(ray),
    canvas: h.stage.canvas,
    toast,
    grid: () => grid,
    realm: () => realm,
    walker: () => walker,
    camera: cam,
    fx: () => fx,
    stick: h.stick,
    moveMode: h.moveMode,
    bonus: () => bonus,
    otherCrops: () => otherCrops,
    cropPlus: () => cropPlus,
    lockProblem: () => (worldsSeen ? lockHereProblem(worldsSeen, worldId) : worldId === 0 ? 'lock_home' : null),
    clock: () => clock,
    hopPaused: (now) => hopPauseOn((now - lastPlaceAt) * 1000, placedStill),
    act: (kind, cell, face, quiet) => act(kind, cell, face, quiet),
    sweepHit: (cell) => act('punch', cell, null, true, false, true),
    reachFor: (kind, cell, face) => act(kind, cell, face, true, false, true), // LAND HOLD: a place / plant drag out of reach walks closer
    landMark: () => landMark.mark,
    // FIRST HOUR 18 DEC: the guide's marked block is the fist's target when nothing (or a growing plant) is in front (realmInput3d guideFist).
    guideBlock: () => (landMark.mark?.shape === 'block' ? landMark.mark.cell : null),
    guidePunch: () => (landMark.mark?.shape === 'block' && isPunchMarkStep(guideLandStep().step) ? landMark.mark.cell : null),
    // GP3-5: the cells behind a punch target the swing's line would also hit (the dotted ghost; the API decides for real).
    sweepCells: (hit, body) => (realm && grid ? realmSweepPreview(realm, grid, hit, body, tier, h.sweep(), bonus, apiNow()) : []),
    // The side hosts a wide-hoe seed tap would try (the API checks soil, reach and the bag for real).
    // Crop picks must never enter the delayed mining queue or walk-retry onto an empty host.
    harvest: {
      now: () => apiNow(),
      pick: cell => actNow('punch', cell, null, false, false),
    },
    shovel: () => kit.shovel,
    flowsAt: (x, y, z) => water?.flowsAt(x, y, z) ?? false,
    rowCells: (host, body) => { const n = h.sweep() ? hoeLen : 1; return n > 1 ? rowLine3(feetCell(body), host, n) : []; },
    busy: () => busy,
    moved: () => {
      pierTrail.cancelReturn();
      actionIntent++;
      reportStand(false);
    },
    stopped: () => reportStand(true),
    walkTo: (goal) => {
      pierTrail.cancelReturn();
      actionIntent++;
      reportHere();
      void api.realmWalk(goal).then((r) => {
        if (r && walker) walker.follow(r.path);
      });
    },
    lampHit: (ray) => wayLamp.tapped(ray),
    // T15D-2: a tap on the garden gate walks onto its stand cell, where it fires (portalStep).
    wayHit: (ray) => {
      const hit = pickWay(ray, portal?.gate.picks ?? []);
      wayHit = hit?.cell ?? null;
      return hit?.dist ?? null;
    },
    wayTap: () => {
      const door = wayHit;
      if (!door) return;
      if (portal && door === portal.cell) portal.armed = true;
      pierTrail.cancelReturn();
      actionIntent++;
      reportHere();
      void api.realmWalk(door).then((r) => {
        if (r && walker) walker.follow(r.path);
      });
    },
    ...(h.lake ? { pond: h.lake.pond } : {}),
    // FV7: the watering can in hand goes to realmWatering3d (a tap on a plant waters it), everything else to the water play.
    water: {
      tap: (hit, tool, stickTap) => (reportHere(), tool === CAN_TOOL ? watering.tap(hit) : waterPlay.tap(hit, tool, stickTap)),
      action: () => (input.tool === CAN_TOOL ? watering.action() : waterPlay.action()),
      label: () => (input.tool === CAN_TOOL ? watering.label() : waterPlay.label()),
    },
    // W6 POND: the realm walk, resolved on arrival (a walk cut short by the stick or a new walk never resolves; the cast checks its own generation).
    walkArrive: (goal) => (reportHere(), api.realmWalk(goal)).then((r) => {
        const w = walker;
        if (!r || !w || !active) return false;
        return new Promise<boolean>((done) => w.follow(r.path, () => done(true)));
      }),
    scene,
    ui: h.ui,
    rod: () => me.c.heldBagTool === 'rod',
    label: (text, has, facing, fist) => hud.label(text, has, facing, fist),
    // C3 SPRING CUSHION: the boing, the squash, a puff of dust.
    bounced: (b) => {
      audio3d.toy('spring', b.apex);
      logToy('bounce', b.apex);
      toys.poke(b.x, b.y, b.z, clock, b.apex / 3);
      if (grid) fx?.burst(b.x, b.y, b.z, kindColors(kindOf(grid, b.x, b.y, b.z)).top, 4);
    },
  });

  // REALM WATER 3D: the bucket (scoop / pour) and fishing any water (realmWater3d.ts).
  const waterPlay = createRealmWater3d({
    rodHeld: () => me.c.heldBagTool === 'rod',
    // 26 DEC: only with the rod in the hand; to any other hand a gauge is an ordinary block.
    gaugeCast: post => {
      const rodHeld = me.c.heldBagTool === 'rod';
      if (!active || !grid || !realm || !rodHeld) return null;
      return gaugeCast(grid, realm, post, water?.flowsAt);
    },
    api,
    toast,
    scene,
    grid: () => grid,
    walker: () => walker,
    water: () => water,
    fx: () => fx,
    ...(h.lake ? { pond: h.lake.pond } : {}),
    bagChanged: () => { refreshPier(); bucketHand(); h.bagChanged(); },
    refresh: (changed) => refresh(changed),
    sound: (kind) => h.sfx(kind === 'pour' ? 'pourWater' : 'scoop'),
    active: () => active,
  });

  // SWIM 26 DEC: the splash, the rings and the doll's stroke (swim3d.ts); the rules are shared/src/realm/walk.ts.
  const swim = createSwim3d({
    scene,
    doll: me.c,
    grid: () => (active ? grid : null),
    walker: () => walker,
    airborne: () => input.airborne,
    splash: (at, n) => { fx?.burst(at.x, at.y, at.z, [0.45, 0.72, 0.95], n); h.sfx('scoop'); },
  });

  /** BUCKET 18 DEC: the bucket in the hand while it is the picked tool, full or empty as it is (people/held3d.ts 'bucket' / 'bucket_full');
   *  picking anything else puts it away (only a bucket is taken from the hand). */
  function bucketHand(): void {
    const inHand = active && input.tool === BUCKET_TOOL;
    const want = inHand ? (waterPlay.bucket.water >= 1 ? 'bucket_full' : 'bucket') : null;
    const held = me.c.held;
    if (want && held !== want && (held === null || held === 'bucket' || held === 'bucket_full')) me.c.hold(want);
    else if (!want && (held === 'bucket' || held === 'bucket_full')) me.c.hold(null);
  }

  // FV7 WATERING CAN: one young plant per tap, the rain (realmWatering3d.ts).
  const watering = createRealmWatering3d({
    api,
    toast,
    walker: () => walker,
    fx: () => fx,
    plants: () => realm?.plants ?? {},
    now: apiNow,
    bonus: () => bonus,
    sound: () => h.sfx('pourWater'),
    refresh: (changed) => refresh(changed),
    hold: (on) => {
      if (on) me.c.hold('can');
      else if (me.c.held === 'can') me.c.hold(null);
    },
    active: () => active,
  });

  // WG2 TREES: instanced per look, chunks in view, chop / fall / sway; the trunks go onto the client grid for the walk.
  const trees = createRealmTrees3d({
    api,
    scene,
    camera: () => cam.camera,
    grid: () => grid,
    fx: () => fx,
    tool: () => input.tool,
    fishing: () => h.lake?.pond.fishing ?? false,
    chop: (host, quiet) => act('chop', host, null, quiet, !quiet, quiet), // a held chop out of reach walks there too
    walking: () => walker?.walking ?? false,
    busy: () => busy,
    toast,
    block: h.block,
    swing: (x, z) => {
      walker?.faceTo(x, z);
      me.c.strike(AXE_COOLDOWN_MS, { tool: 'axe', reduced: prefersReducedMotion() }); // O20 (the tree shake does not wait for the impact yet)
    },
    holdAxe: (on) => me.c.hold(on ? 'axe' : null),
    reducedMotion: prefersReducedMotion,
    view: () => view.needs,
    // TESTER 20 DEC B #5: the crops near the avatar stay seen (a tree in front of one turns see-through; look only).
    keepSeen: () => cropsNear(realm?.plants ?? {}, walker?.cell ?? null),
  });

  // EV3-1 MIDWINTER LIGHTS: three lanterns near the doorstep while the event runs (walk up, tap).
  const lanterns = createMidwinterLanterns3d({
    api,
    scene,
    camera: () => cam.camera,
    grid: () => grid,
    toast,
    walkArrive: (goal) => (reportHere(), api.realmWalk(goal)).then((r) => {
        const w = walker;
        if (!r || !w || !active) return false;
        return new Promise<boolean>((done) => w.follow(r.path, () => done(true)));
      }),
    faceTo: (x, z) => walker?.faceTo(x, z),
    fancy: () => readEffects() === 'full' && !prefersReducedMotion(),
    lightColor: () => season?.lanternLight ?? 'gold',
  });

  /** The cracks of the saved realm as share of their hardness (the nearest MAX first). */
  function crackList(): { x: number; y: number; z: number; share: number }[] {
    if (!realm || !grid || !walker) return [];
    const at = apiNow();
    const f = walker.feet;
    const out: { x: number; y: number; z: number; share: number; d: number }[] = [];
    for (const [k, c] of Object.entries(realm.cracks)) {
      if (at - c.hitAt > BLOCK_HEAL_MS) continue;
      const cell = parseRealmKey(k);
      if (!cell) continue;
      const hard = hitsToBreak(kindOf(grid, cell.x, cell.y, cell.z), { tier: kitNow(), quick: h.quickBreak() }); // WG10: the tool in the hand
      const hits = realmHitsNow(realm, cell, at);
      if (!hard || hits <= 0) continue;
      out.push({ ...cell, share: Math.min(1, hits / hard), d: Math.hypot(cell.x - f.x, cell.y - f.y, cell.z - f.z) });
    }
    return out.sort((a, b) => a.d - b.d);
  }

  // HOLD ON AND SLIDE (owner 1 Jan): one held finger goes from tree to block to tree, one target at a time, each at its own beat.
  /** The held finger is on the trees (where it is; walked = the stick or keys moved meanwhile). */
  let treeHold: { at: Screen; walked: boolean } | null = null;
  const pressTree = (at: Screen, hit: Parameters<typeof trees.press>[1]): boolean => {
    if (!trees.press(at, hit)) return false;
    treeHold = { at, walked: false };
    return true;
  };
  function slideHold(at: Screen): void {
    if (treeHold || input.punchHeld) {
      if (trees.slide(at, input.pick(at))) {
        input.dropHold();
        treeHold = { at, walked: false };
        return;
      }
      if (treeHold) {
        treeHold.at = at;
        if (input.slideIn(at)) {
          trees.release();
          treeHold = null;
        }
        return;
      }
    }
    input.move(at);
  }
  /** Walking with the stick or keys lets the tree go; once they rest, what is under the finger is next. */
  function walkHold(): void {
    if (!treeHold) return;
    if (input.steering) {
      treeHold.walked = true;
      trees.release();
    } else if (treeHold.walked) {
      treeHold.walked = false;
      slideHold(treeHold.at);
    }
  }

  return {
    get active(): boolean {
      return active;
    },
    /** NEAR CUE (core/nearCue3d.ts): the ways off the land and the people by the road: a tap on one flashes. Blocks and plants have the yellow aim box. */
    cueStage(): CueStage | null {
      if (!active || !walker) return null;
      const feet = walker.feet;
      return {
        key: 'realm', scene, toScreen: (p) => cam.toScreen(p), me: { x: feet.x, z: feet.z }, walking: walker.walking,
        cues: () => {
          const out: Cue[] = [];
          const way = (p: WayPick, id: string, act: CueAct): void => {
            const mid = p.box.getCenter(new THREE.Vector3());
            const half = p.box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
            out.push({ id, x: p.cell.x + 0.5, z: p.cell.z + 0.5, y: p.cell.y, hw: 0.4, hd: 0.4, top: Math.max(1.2, p.box.max.y - p.cell.y), over: { x: mid.x, z: mid.z }, act, quiet: true,
              body: { x: mid.x, z: mid.z, hw: half.x, hd: half.z, h: Math.max(0.3, p.box.max.y - p.cell.y) } });
          };
          const gate = portal?.gate.picks[0];
          if (gate) way(gate, 'gate', 'home');
          for (const f of roadFolk.talkers()) out.push({ ...personCue(`road:${f.id}`, { x: f.x * 32, y: f.z * 32 }), y: f.y, quiet: true });
          return out;
        },
      };
    },
    /** COMING HOME (game/homeGo3d.ts): walks up beside the nearest of these plants (realm keys of their soil); a step of the player cancels it. */
    walkToPlants(keys: readonly string[]): void {
      if (!active || !walker) return;
      const from = walker.cell;
      const near = keys.map(parseRealmKey).filter((c) => c !== null)
        .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y, a.z - from.z) - Math.hypot(b.x - from.x, b.y - from.y, b.z - from.z))[0];
      if (!near) return;
      const beside = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dz]) => ({ x: near.x + dx!, y: near.y + 1, z: near.z + dz! }))
        .sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z));
      const intent = ++actionIntent;
      void (async () => {
        for (const at of beside) {
          const r = await api.realmWalk(at);
          if (!active || intent !== actionIntent || !walker) return;
          if (r?.reached) return void walker.follow(r.path);
        }
      })();
    },
    /** The avatar moved last frame (footsteps, audio3d.frame). */
    get walking(): boolean {
      return active && walkingNow && !me.c.swim; // no footsteps in the water
    },
    /** LW4 AREA SOUND: the land's generator, seed and the avatar's column while in the realm, else null (soundWire3d areaProbe). */
    areaProbe(): { gen: number; seed: number; x: number; z: number } | null {
      if (!active || !grid || !walker) return null;
      const c = walker.cell;
      return { gen: grid.gen, seed: grid.seed, x: c.x, z: c.z };
    },
    /** How dark the land's sky is now, 0..1 (soundWire3d: birds or crickets), null when not here or without the sky clock. */
    skyDark(): number | null {
      return active && skyNow ? skyNow.look.dark : null;
    },
    /** RB6 DOWSING: the live land grid and the avatar's cell while on the land (game/dowsing3d.ts reads it, never writes), else null. */
    dowseProbe(): { grid: RealmGrid; cell: { x: number; y: number; z: number } } | null {
      if (!active || !grid || !walker) return null;
      return { grid, cell: walker.cell };
    },
    /** The block id under the avatar's feet (footsteps by surface), or null. */
    blockUnderFeet(): string | null {
      if (!active || !grid || !walker) return null;
      const c = walker.cell;
      const k = kindOf(grid, c.x, c.y - 1, c.z);
      return k === 'grass' ? 'grass' : realmBlockId(k); // the realm's grass top sounds like grass (realmBlockId maps it to dirt)
    },
    /** FV5 SEED POUCH: the avatar stands on a field (a dirt / grass / rich soil top: food crops grow there). */
    onField(): boolean {
      if (!active || !grid || !walker) return false;
      const c = walker.cell;
      return realmSoilHost(kindOf(grid, c.x, c.y - 1, c.z));
    },
    scene,
    camera: cam.camera,
    /** The Worlds card: in at once (no price, no gate). */
    async askEnter(): Promise<void> {
      await enter();
    },
    enter,
    goTo,
    /** OWN WORLDS: the land the avatar stands on (0 = home), null while elsewhere. */
    get world(): number | null {
      return active ? worldId : null;
    },
    leave,
    preload,
    respawn,
    /** Told when the land is entered or left (the Menu shows Respawn there only). */
    onActive(fn: (on: boolean) => void): void {
      activeWatch = fn;
      fn(active);
    },
    ready,
    /** WG3: a built land is waiting (preloaded or kept from the last visit, terrain unchanged since). */
    get prepared(): boolean {
      return gridFrom !== null && chunks !== null && worldId === 0; // a world left behind is no home land
    },
    /** The hotbar picked a block or seed (null = the fist; BUCKET_TOOL = the bucket in hand). */
    select(id: string | null): void {
      if (id !== input.tool) actionIntent++;
      const wasCan = input.tool === CAN_TOOL;
      input.select(id);
      if (wasCan !== (id === CAN_TOOL)) watering.held(id === CAN_TOOL); // FV7: the can in the hand while picked
      bucketHand();
    },
    /** FV7: the hotbar's watering can slot while in the realm (true = watering on and the can forged). */
    canSlot(): boolean {
      return active && watering.slot();
    },
    /** REALM WATER 3D: the hotbar's bucket slot while in the realm (null = outside or no bucket forged); full = water in it. */
    bucketSlot(): { full: boolean } | null {
      return active ? waterPlay.slot() : null;
    },
    /** The bucket is the tool in hand. */
    get bucketInHand(): boolean {
      return input.tool === BUCKET_TOOL;
    },
    press: (at: Screen) => {
      if (!active) return input.press(at);
      if (arrival.skip() || glintPress(at)) return true;
      // NB2: a press on a plant (its crown or trunk, input.pick) means that plant: a landmark or piece card nearby never takes it.
      const hit = input.pick(at);
      if (lanterns.press(at, hit) || finds.press(at) || wild.press(at)) return true;
      const onPlant = hit !== null && realm?.plants[realmKey(hit)] !== undefined;
      const bareHand = !onPlant && !input.tool;
      if (bareHand && pressTreeOrNear(hit, () => pressTree(at, hit), () => lanterns.press(at, null, true), () => wild.pressRing(at))) return true;
      if (bareHand && hit && wild.pressRing(at, { block: hit, camera: cam.camera })) return true;
      const feet = walker?.feet ?? { x: 0, z: 0 };
      // SWIM 26 DEC: the home pond's card still opens on a tap on its water, but the tap swims (or casts) as well.
      const onWater = hit !== null && !!grid && getCell(grid, hit.x, hit.y, hit.z) === R_WATER;
      if (bareHand && (h.petDog?.(at, (p) => cam.toScreen(p)) || (landmarks.press(at, feet) && !onWater) || roadFolk.press(at, feet))) return true;
      return (!bareHand && pressTree(at, hit)) || input.press(at);
    },
    move: (at: Screen) => slideHold(at),
    release: (at: Screen, tap: boolean, cancelled?: boolean) => {
      treeHold = null;
      trees.release();
      input.release(at, tap, cancelled);
    },
    /** 'Move with: Both': a short tap by the stick thumb walks there. */
    tapWalk: (at: Screen) => input.tapWalk(at),
    turn: (d: 1 | -1) => cam.turn(d),
    /** LOOK AROUND (24 Dec): two fingers or the middle mouse button; one finger that starts out of reach (realmInput3d.ts). */
    pan: (dx: number, dy: number) => cam.pan(dx, dy),
    panEnd: () => cam.panEnd(),
    drag: (dx: number) => cam.drag(dx),
    dragEnd: () => cam.dragEnd(),
    spin: (dir: -1 | 0 | 1) => cam.spin(dir),
    rotate: (rad: number) => cam.rotate(rad),
    rotateEnd: () => cam.rotateEnd(),
    resetYaw: () => cam.resetYaw(),
    get yaw() {
      return cam.yaw;
    },
    zoom: (f: number) => {
      wide = null; // the player's own zoom wins from here
      cam.zoomBy(f);
    },
    frame(dt: number, t: number): void {
      if (!active || !grid || !walker || !chunks || !fx) return;
      const nextSeason = checkSeason(Date.now());
      if (nextSeason !== undefined) {
        season = nextSeason;
        applySeason();
        if (realm) setPieces(grid, realm);
        void lanterns.sync();
      }
      clock = t;
      walkHold();
      const aimed = respawning ? null : input.frame(dt);
      spirit.update(dt);
      watering.rain(skyNow?.state.weather ?? null, apiNow()); // FV7 + LW7: rain waters the open plants (the API checks the weather)
      if (standDirty) reportStand(false);
      // The walker sets the height (hops); the character then walks and places itself (not me.update: that eases to the room floor).
      walker.update(t, grid);
      swim.update(dt, t);
      const onWay = walker.walking;
      me.c.update(dt, t);
      if (onWay && !walker.walking) reportStand(true); // arrived: a tap on the way may have told an earlier spot
      const feet = walker.feet;
      // LW5 ARRIVAL: the once-only shot holds the camera (a step skips it, like a tap); then the normal follow eases back to the avatar.
      if (arrival.gliding && walkingNow) arrival.skip();
      const shot = arrival.camera(performance.now());
      if (shot && arrival.gliding && arrivalZoom !== null) {
        cam.jumpTo(new THREE.Vector3(shot.at.x, shot.at.y, shot.at.z));
        cam.zoomBy((arrivalZoom * shot.zoom) / cam.camera.zoom);
      } else {
        if (arrivalZoom !== null) cam.zoomBy(arrivalZoom / cam.camera.zoom);
        arrivalZoom = null;
        const at = new THREE.Vector3(feet.x, feet.y + 0.8, feet.z);
        if (!frameWide(dt, at)) cam.update(dt, at, toolKind(input.tool) === 'block');
      }
      beam.update(dt);
      view.update(cam.camera, HAZE.far);
      chunks.cut.uCut.value.set(feet.x, feet.y + 0.9, feet.z);
      chunks.cut.uCam.value.copy(cam.toCamera());
      chunks.cut.uFeet.value = feet.y + (me.c.swim ? 1 : 0); // a swimmer: the bank before it stays whole
      // LAND BANK 25 DEC: only water that stands ABOVE the ground opens for the doll; wading, the water stays whole and covers the legs
      waterCutR.value = grid && getCell(grid, Math.floor(feet.x), Math.floor(feet.y + 0.01), Math.floor(feet.z)) === R_WATER ? 0 : CUT_RADIUS;
      chunks.cut.uOpen.value = grid && walker && roofed(grid, walker.cell) ? 1 : 0;
      chunks.flush();
      chunks.cull(view.needs);
      chunks.update(t);
      water?.tickFlow(); // BIG-LAND-1b: a poured stream's edge dries on screen
      water?.advanceFlow(dt * 1000);
      water?.flush();
      water?.cull(view.needs);
      openSea?.cull(view.needs);
      pieces.cull(view.needs);
      if (skyClock) updateSky(); // LW7 (the shadow sweep uses the new sun direction from the next frame on: the sun moves 0.25 deg a minute)
      life.update(t, feet, skyNow ? skyNow.look.night : h.stage.night, view.needs, prefersReducedMotion());
      if (roadFolk.wantsTavern && performance.now() - roadTavernAt >= ROAD_TAVERN_POLL_MS) {
        roadTavernAt = performance.now();
        void api.getTavern().then((tv) => roadFolk.setTavern(tv), () => roadFolk.setTavern(null));
      }
      roadFolk.update(dt, t, apiNow(), feet, view.needs, prefersReducedMotion()); // before the critters: their mesh draws its boxes
      // WA3: the rare critter of the weather and who is out in rain / at night.
      const skyState = skyNow?.state ?? null;
      const critterMood = {
        wet: !!skyState && (skyState.weather === 'rain' || skyState.weather === 'drizzle') && skyState.weatherAmount >= 0.5,
        night: !!skyNow && skyNow.look.night,
      };
      critters.setSky({ rare: rareNow, ...critterMood });
      crows.update(apiNow(), feet, critterMood, prefersReducedMotion()); // FV10: before the critters draw them
      ducks.update(feet, prefersReducedMotion()); // D25: before the critters draw them
      critters.update(apiNow(), feet, view.needs, prefersReducedMotion());
      jumps.update(performance.now(), feet, skyNow ? skyNow.look.night : h.stage.night, view.needs, prefersReducedMotion());
      finds.update(t, view.needs, prefersReducedMotion());
      wild.update(t, prefersReducedMotion());
      landmarks.update(feet, view.needs, prefersReducedMotion());
      wonder.update({ t, feet, needs: view.needs, dark: skyNow ? skyNow.look.dark : h.stage.night ? 1 : 0, px: (cam.camera.zoom * innerHeight) / ISO_VIEW_H, still: prefersReducedMotion() });
      // LAND MARKS: the guide's mark (the first-visit punch glow keeps quiet while the guide marks a block itself).
      const markNow = performance.now();
      if (markNow - landMarkAt >= LAND_MARK.everyMs) {
        landMarkAt = markNow;
        landMark.set(stoneHunt.update() ?? pickGuideMark(landMark.mark));
        arrival.hush(landMark.mark?.shape === 'block');
      }
      landMark.yield(input.aimShows);
      landMark.update(t, prefersReducedMotion());
      arrival.update(t, feet, () => finds.stats().spots, view.needs, prefersReducedMotion());
      water?.update(t);
      // WT1: the shared water look follows the sky clock's darkness (dusk shades in), else the room's night toggle.
      water?.setNight(skyNow ? skyNow.look.dark : h.stage.night);
      pondFish?.update(t);
      fx.update(dt, t);
      fx.cracks(crackList());
      plants.still = prefersReducedMotion();
      plants.brush(feet, aimed); // FARM 17 DEC: crops lean as you walk through them; the aimed ripe one shows its label
      plants.update(dt, t, apiNow());
      plantMarks.frame(plants.growSpots(), feet, apiNow());
      trees.update();
      lanterns.update(t);
      snow.update(dt, t, feet);
      rain.update(dt, feet);
      drops.update(dt, t);
      // The sun and its shadow box follow the avatar (whole units: no shadow shimmer). LW7: sunOff follows the sky clock's sun / moon.
      const sx = Math.round(feet.x);
      const sz = Math.round(feet.z);
      sun.position.set(sx + sunOff.x, feet.y + sunOff.y, sz + sunOff.z);
      sun.target.position.set(sx, Math.round(feet.y), sz);
      if (portal) {
        const st = portalStep(portal.armed, feet, portal.cell, !walker.walking); // DOOR INTENT: a tap-walk passing the door never goes
        portal.armed = st.armed;
        if (st.fire) h.portalUsed?.();
      }
      const fc = walker.cell;
      // C3 SONG BLOCK: a step (or a landing) onto a song block plays its note.
      const sk = `${fc.x},${fc.y},${fc.z}`;
      if (sk !== stepKey) {
        stepKey = sk;
        const note = input.airborne ? null : realmSongNote(grid, fc.x, fc.y - 1, fc.z);
        if (note !== null) {
          audio3d.toy('song', note);
          logToy('step', note);
          toys.poke(fc.x, fc.y - 1, fc.z, t);
        } else if (walker.walking && realmToyAt(grid, fc.x, fc.y - 1, fc.z) === 'spring') {
          // A tap-walk path crosses a cushion: it squashes and boings (the throw needs the stick or a jump: the rule's motion).
          audio3d.toy('spring', 0.4);
          toys.poke(fc.x, fc.y - 1, fc.z, t, 0.4);
        }
      }
      // BW1. Check the stand cell even on landing. A jump must not skip the shore or the stair.
      if (!input.airborne) {
        const finish = pierTrail.step(fc, !!landMark.mark || stoneHunt.active() || arrival.gliding || !!guideLandStep().step);
        if (finish === 'shore') {
          audio3d.joy('clock', 1);
        } else if (finish) {
          toys.poke(finish.x, finish.y, finish.z, t);
          audio3d.toy('bell');
          toast('Pier complete!');
        }
      }
      updatePlankButton();
      showBed();
      if (!respawning) course.frame(grid, fc, !input.airborne, feet, me.c.root, performance.now());
      toys.update(t, feet);
      rares.update(dt, t, feet, skyNow ? skyNow.look.night : h.stage.night, prefersReducedMotion());
      if (forage.due(performance.now())) void loadForage();
      const now = performance.now();
      if (standable(grid, fc.x, fc.y, fc.z) && nearLava(grid, fc.x, fc.y, fc.z) && now - lastHot > HOT_EVERY_MS * 4) {
        lastHot = now;
        toast('Hot! Lava next to you.');
      }
      h.popups.update(cam.toScreen(new THREE.Vector3(feet.x, floatAbove(me.c.headTopY()), feet.z))); // DOLL HEIGHTS
      h.lake?.pond.update(dt, t);
      const mv = Math.hypot(feet.x - lastFeet.x, feet.y - lastFeet.y, feet.z - lastFeet.z);
      walkingNow = mv > 0.002 && mv < 1;
      lastFeet.x = feet.x;
      lastFeet.y = feet.y;
      lastFeet.z = feet.z;
      const r = h.stage.renderer;
      plate?.frame(cam.camera, scene.background as THREE.Color);
      if (!worldResting()) {
        r.shadowMap.autoUpdate = shadowTurn++ % h.stage.quality.settings.shadowEvery === 0;
        r.render(scene, cam.camera);
        r.shadowMap.autoUpdate = true; // the renderer is shared with the other places
      }
      if (statsOn) hud.stats(`realm\ndraw calls ${r.info.render.calls}\ntriangles ${r.info.render.triangles}\nchunk meshes ${chunks.shown} / ${chunks.meshCount}\nwater meshes ${water?.stats().shown ?? 0} / ${water?.stats().meshes ?? 0}\nculled ${view.asked - view.kept} of ${view.asked}\nrebuild last ${chunks.buildMs.last.toFixed(2)} ms\nrebuild max ${chunks.buildMs.max.toFixed(2)} ms`);
    },
    /** Draw calls of the last frame and the chunk rebuild times (perf check, e2e). */
    stats: () => ({ calls: h.stage.renderer.info.render.calls, triangles: h.stage.renderer.info.render.triangles, meshes: chunks?.meshCount ?? 0, shown: chunks?.shown ?? 0, buildMs: chunks ? { ...chunks.buildMs } : null, chunk: chunks ? { mode: chunks.mode, queued: chunks.queued, workerMs: { ...chunks.workerMs } } : null }),
    /** For the end-to-end hook. */
    e2e: {
      get grid(): RealmGrid | null {
        return grid;
      },
      get realm(): RealmState | null {
        return realm;
      },
      get feet() {
        return walker?.feet ?? null;
      },
      get cell() {
        return walker?.cell ?? null;
      },
      /** The garden gate's group: the draw-call check hides it. */
      get gate(): THREE.Group | null {
        return portal?.gate.group ?? null;
      },
      get portal(): RealmCell | null {
        return portal?.cell ?? null;
      },
      /** WG8: stocked pond fish shadows drawn. */
      pondFish: (): number => pondFish?.group.children.length ?? 0,
      kindAt: (x: number, y: number, z: number): string => (grid ? kindOf(grid, x, y, z) : 'air'),
      /** The screen point of a block face's middle (a hair in front of it, so the pick never lands on the edge). */
      screenOf: (x: number, y: number, z: number, n: readonly [number, number, number], up = 0.5) =>
        cam.toScreen(new THREE.Vector3(x + 0.5 + n[0] * 0.52, y + (n[1] === 0 ? up : 0.5) + n[1] * 0.52, z + 0.5 + n[2] * 0.52)),
      get tool() {
        return input.tool;
      },
      pick: (x: number, y: number) => input.pick({ x, y }),
      drops: () => drops.drops,
      picked: () => drops.picked,
      /** C3: the toy blocks drawn (use, cell, note). */
      toys: () => toys.list(),
      /** D27: the glowing blocks drawn with a glow shell and its strength now. */
      glows: () => ({ list: glows.list(), opacity: (glows.mesh.material as { opacity: number }).opacity }),
      pierTrail: pierTrail.inspect,
      /** PK1: the land course run (phase, checkpoints, misses, best ms on this device, ghost shown). */
      course: () => course.state(),
      gauges: () => toys.gauges(),
      /** RARE BLOCKS (7 Dec): rare+ blocks decorated, emblem bars, motes alive, draw calls. */
      rares: () => rares.stats(),
      /** LAND PLATE S4: plants drawn, baked into the batch, merged meshes and their triangles. */
      plants: () => plants.counts,
      /** FV9: ripe giants drawn now, and one punch at a host through the tap path (act). */
      giants: () => plants.giantCount,
      punch: (x: number, y: number, z: number) => act('punch', { x, y, z }, null, false),
      /** Re-reads the saved realm into the drawn land and toys. A test that calls api.realmPlace DIRECTLY (not a tap) must call this first:
       *  only the tap path refreshes the client grid (tester 3 Dec B 4: that was why far toys were missing from toys()). */
      resync: async (): Promise<void> => {
        if (!grid) return;
        const C = REALM_CHUNK;
        const all: { cx: number; cz: number }[] = [];
        for (let cz = 0; cz * C < grid.d; cz++) for (let cx = 0; cx * C < grid.w; cx++) all.push({ cx, cz });
        await refresh(all);
      },
      /** GEN 2: the island pieces drawn (count, instanced meshes = draw calls). */
      pieces: () => pieces.stats(),
      /** LW1 MEADOW LIFE: flag, butterflies / dragonflies / fireflies picked near the avatar, instances drawn now, draw calls. */
      life: () => life.stats(),
      /** LW6 CRITTERS + LW10 FISH JUMPS: flag, counts, instances, draw calls; fishJump = start one now at the nearest open water. */
      critters: () => critters.stats(),
      /** FV10 CROWS ON THE FIELD: crows picked, phases, take-offs. */
      crows: () => crows.stats(),
      /** D25 DUCKS IN YOUR POND: the built pond and the ducks (phase, place). */
      landDucks: () => ducks.stats(),
      /** LW9 ROAD FOLK: flag, road length, walkers, folk, full figures, boxes, lines said, cost, spots; roadFolkTap = the press path. */
      roadFolk: () => roadFolk.stats(),
      roadFolkTap: (x: number, y: number) => roadFolk.press({ x, y }, walker?.feet ?? { x: 0, z: 0 }),
      fishJumps: () => jumps.stats(),
      /** WA2: the 'Today on the land' card (null = flag off). */
      todayCard: () => todayCard?.stats() ?? null,
      fishJump: () => jumps.force(walker?.feet ?? { x: 0, z: 0 }, performance.now()),
      /** LW5 ARRIVAL: flag, seen, shot running, birds, sign arms + spot, guide glint, instances, draw calls; forget = glide again next enter. */
      arrival: () => arrival.stats(),
      /** LAND MARKS: what the guide marks on the land now (null = nothing). */
      landMark: () => landMark.mark,
      landMarkShown: () => landMark.group.visible,
      arrivalForget: () => arrival.forget(),
      arrivalSkip: () => arrival.skip(),
      /** LW3 DAILY WILD FINDS: flag, today's open finds, drawn, instances, draw calls, the spots; findTap = the press path on a find. */
      finds: () => finds.stats(),
      /** BIG-LAND-4 WILD FINDS: standing, drawn, instances, draw calls, the mushroom ring, the drawn spots; wildTap = the press path. */
      wild: () => wild.stats(),
      wildTap: (x: number, y: number) => wild.press({ x, y }),
      /** LW8 LANDMARKS: flag, landmarks, in view, instances, triangles, draw calls, the open card, each one's state; landmarkTap = the press path. */
      landmarks: () => landmarks.stats(),
      wonder: () => wonder.stats(),
      landmarkTap: (x: number, y: number) => landmarks.press({ x, y }, walker?.feet ?? { x: 0, z: 0 }),
      findTap: (x: number, y: number) => finds.press({ x, y }),
      toyLog: () => toyLog.slice(),
      /** REALM WATER 3D: water meshes / quads, the bucket, and one water use or cast at a cell (the same path a tap takes). */
      water: () => ({ flowing: water?.flowCount() ?? 0, ...(water?.stats() ?? { meshes: 0, quads: 0, buildMs: { last: 0, max: 0 } }), bucket: waterPlay.bucket, held: me.c.held }),
      waterTap: (x: number, y: number, z: number, n: [number, number, number] = [0, 1, 0]) => waterPlay.tap({ x, y, z, n }, input.tool, false),
      /** SPLICE AT ONCE: splices the plant on host (x, y, z) with seed by the API and shows it the way a tap does (old out, new in, sparkles). */
      spliceAt: async (x: number, y: number, z: number, seed: string): Promise<string> => {
        const host = realmKey({ x, y, z });
        const old = realm?.plants[host];
        const res = await api.realmPlant({ x, y, z }, seed as SeedId);
        if (res.kind === 'spliced') {
          plants.spliceFx(host, old ? { ...old, with: seed as SeedId } : old);
          h.block('spliced', { id: 'dirt' });
          await refresh();
        }
        return res.kind;
      },
      /** Walks the avatar to the stand cell nearest (x, y, z) (the realm's tap-walk); resolves on arrival. */
      walkNear: (x: number, y: number, z: number): Promise<boolean> =>
        api.realmWalk({ x, y, z }).then((r) => {
          const w = walker;
          if (!r || !w) return false;
          return new Promise<boolean>((done) => w.follow(r.path, () => done(true)));
        }),
      /** WG2: the trees drawn (count, looks in view = draw calls, instances) and the list. */
      trees: () => ({ ...trees.stats(), list: trees.trees }),
      /** EV3-1: the Midwinter lanterns drawn and the season cover now. */
      lanterns: () => lanterns.list,
      season: () => ({ snow: chunks?.cut.uSnow.value ?? 0, look: season, flakes: snow.points.visible }),
      /** LW7 SKY CLOCK: flag, forced night, debug hour, the sky state and look now, the particles (rain streaks, flakes drawn). */
      sky: () => ({
        flag: skyClock,
        nightForced,
        hour: skyHour,
        state: skyNow?.state ?? null,
        look: skyNow?.look ?? null,
        rain: rain.count,
        flakes: snow.points.visible ? snow.points.geometry.drawRange.count : 0,
        sun: { ...sunOff },
      }),
      /** LW7: a debug hour 0..24 (null = the real local hour); the tester's colour-per-hour check. */
      skyHour: (hr: number | null): void => {
        skyHour = hr === null || !Number.isFinite(hr) ? null : ((hr % 24) + 24) % 24;
        if (skyLive) updateSky();
      },
      /** LW7: a debug weather (null = the seeded weather of the hour block). */
      skyWeather: (w: Weather | null, amount = 1): void => {
        skyWeather = w ? { weather: w, amount: Math.max(0, Math.min(1, amount)) } : null;
        if (skyLive) updateSky();
      },
      /** Times every live chunk's rebuild now (ms each). */
      /** OW1: the MAIN-THREAD ms of each (the worker only leaves the upload here; ?mesh=main = the old cost). */
      async rebuildAll(): Promise<number[]> {
        return chunks && grid ? (await chunks.rebuildAll()).main : [];
      },
      /** OW1: main-thread and worker ms per chunk, and the mode ('worker' | 'main'). */
      async rebuildTimes(): Promise<{ main: number[]; worker: number[]; mode: string } | null> {
        return chunks ? { ...(await chunks.rebuildAll()), mode: chunks.mode } : null;
      },
    },
  };
}

export type Realm3d = ReturnType<typeof setupRealm3d>;
