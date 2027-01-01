// THE CRYPT in 3D (step 9 dungeon on the shared rules, DUNGEON_ROUND from config): its own scene and iso camera (core/cameraRig.ts,
// follows the avatar), the run from the GameAPI (dungeonStart with the 10 gold key and the lunch box, dungeonAdvance every frame with
// the elapsed time, dungeonInput for taps), the floor view (cryptMap3d.ts), enemies and ground drops (cryptMobs3d.ts), the HUD
// (cryptHud3d.ts: floor, hp, run bag, potion Q, food E, Abandon, damage text). Cool dark stone in a blue fog, the warm light only from
// the avatar's torch and the fires. INPUT: a tap on an enemy walks next to it and hits ONCE (the rule's 350 ms cooldown), a press on
// the floor walks and a hold or drag steers it, a tap near a chest walks onto it (it opens or wakes as a mimic). Q9 + Q10
// (fightButtons3d.ts): the Attack button / F hits the nearest enemy in reach and HOLDING repeats at the weapon pace; Dodge / Space
// rolls (toward the steering finger, else the rule's choice) with a squash; 'dodged!' floats when the roll's safe window saved you. The exit choice, Resume and the result (death) use the 2D run screens. No rule here.
import { browserStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from '../core/storage3d.ts';
import * as THREE from 'three';
import { worldCovered, worldResting } from '../drawn/cover.ts';
import type { RunArrive } from '../core/unseenSwap3d.ts';
import {
  ATTACK_AUTO_REACH, CHEST_OPEN_REACH, DUNGEON_BLOCK, DUNGEON_NAV_CELL, DUNGEON_TICK_MS, RUN_BAG_SLOTS, FINISHER_REACH, PLAYER_ATTACK_REACH, SWEEP_REACH_PX, steerCellChange,
  dungeonNavGrid, wieldedWeapon, stopPoint, firstSurprisePending, getSurpriseSource, runChestLine, runChestOdds, type RunSurprise, slashLookOf, type SlashLook, floorLandmark, landmarkNear, landmarkWhisper, attackTarget, isRangedKind, runesSealed, smashInReach, torchMult, useTarget, type DecorProp, type DungeonInput, type DungeonRun, type DuoId, type GameAPI, type Player, type RunResult, type RunUpdate, PALETTE, RANK_COLORS,
} from '@pixel-hotel/shared';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { ActionAim, actionLabel } from './actionAim.ts';
import { ActionRing3d } from './actionRing3d.ts';
import { BellWing3d } from './bellWing3d.ts';
import { WispTrail3d } from './wispTrail3d.ts';
import { wispFloorNote } from './wispScore.ts';
import { bossBankedText, cryptLootLines, cryptTripBag, roomClearText, showPaidLoot } from './cryptLoot.ts';
import { newCryptWearables, skullTrophyHint } from './cryptRewards.ts';
import { FogMemory } from '../../dungeon/fog.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import { runWaits } from '../core/contextLoss3d.ts';
import { flashScreen, showExitChoice, showResume, showRunResult } from '../../ui/runScreens.ts';
import type { Toast } from '../../ui/toast.ts';
import { createCameraRig } from '../core/cameraRig.ts';
import type { Screen } from '../core/input.ts';
import { NO_STICK, STICK_STEER_REACH, stickScreenPoint, type StickVec } from '../core/moveMode.ts';
import { runTapRoute } from '../core/thumbs.ts';
import { createRunSteer } from '../core/runSteer.ts';
import type { Stage } from '../core/stage.ts';
import { RIM_COOL, RIM_WARM, setPeopleRim } from '../people/blocky/rim.ts';
import { floatAbove } from '../people/blocky/heights.ts';
import { weaponKindOf } from '../people/held3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { createCryptHud3d } from './cryptHud3d.ts';
import { createEnemyHold } from './enemyHold.ts';
import { blowComing, blowDue, pauseFight } from './holdBlow.ts';
import { RunGap } from '../core/runGap.ts';
import type { RunBarSource } from '../game/runSlots.ts';
import { askCryptRun } from './dailyCryptCard.ts';
import { CRYPT_LOOK, cryptLook, twistChip } from './cryptLook.ts';
import { moodFog, moodOf } from './cryptMood.ts';
import { calmLight, MOOD_LIGHT_KEEP } from './moodCalm.ts';
import { CryptMotes3d } from './cryptMotes3d.ts';
import { createFightButtons3d } from './fightButtons3d.ts';
import { createSlashFx3d, FOE_BANDS, SLASH_LOOKS } from './slashFx3d.ts';
import { canSee, nearestOnScreen } from './cryptLayout.ts';
import { directCryptHit, solidUnder } from './cryptTap.ts';
import { buildCoin } from './cryptModels.ts';
import { cryptPropsIn, loadCryptProps } from './cryptProps3d.ts';
import { cryptWallsIn, loadCryptWalls } from './cryptWalls3d.ts';
import { CryptMap3d } from './cryptMap3d.ts';
import { CryptMobs3d } from './cryptMobs3d.ts';
import { CryptFx3d, HURT_SPARKS, rareHoldS } from './cryptFx3d.ts';
import { GroundShade3d } from './groundShade3d.ts';
import { bossLookOf } from './bossLook.ts';
import { loadWatcher, WATCHER_THUD_S } from './watcherSkin.ts';
import { bossBar, windPitch } from './cryptBeats.ts';
import { TIER_WORD } from '../../ui/surpriseCardText.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import { DodgeFx3d } from './dodgeFx3d.ts';
import { CryptLife3d, SMASH_BURST, SMASH_TONES, smashOnRelease } from './cryptLife3d.ts';
import { cryptSightPx } from './darkEyes.ts';
import { Shrine3d } from './shrine3d.ts';
import { Boss3d } from './boss3d.ts';
import { Traps3d } from './traps3d.ts';
import { Runes3d } from './runes3d.ts';
import { GateCard3d } from './gateCard3d.ts';
import { DUO_TEXT, elderFelledText, elderFloorText, floorCardText, gatePickText, moodHudWord, runesDoneText, runesIntro, wardKeptText } from './cryptDepthText.ts';
import { boonToast } from './shrineCards.ts';
import { FoeTells3d } from './foeTells3d.ts';
import { CrackFx3d } from './crackFx3d.ts';
import { InkBlots3d } from './inkBlot3d.ts';
import { WardFx3d } from './wardFx3d.ts';
import { KNOCK, knockOffset, playSlash, playSwing, recoilLean, rollSquash, ROLL_ANIM_S } from './runFeel3d.ts';
import { CAM_FOE_BLOCKS, CAM_ZOOM, CAM_ZOOM_PHONE, camK, FIGHT_CAM_OFF, fightOn, foeAsleep, foesNear, type Focus, easeFocus, framePair, pairNear, stepFightCam } from './fightCam.ts';
import { PopupGate } from './popupGate.ts';
import { viewHalf } from '../core/riseFall.ts';
import { setPropFade } from './propFade3d.ts';
import { hitStopS, nextNudge, type Nudge, nudgeOffset, shakeAmp } from '../core/hitFeel.ts';
import { haptic } from '../core/haptics3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { chestApproach, RenderClock, TickTrail, TickTrails } from './tickTrail.ts';
import { tripCard, type TripCard } from '../core/tripCard3d.ts';
import { createMoneyFly } from '../fx/moneyFly3d.ts';

const U = DUNGEON_BLOCK;
/** Finger slack for tapping an enemy or a chest (CSS px). */
const ENEMY_TAP_PX = 44;
const CHEST_TAP_PX = 40;
/** The start zoom: wide screens 1.25; a portrait phone shows about 7 blocks across (RUN 3D-3 #7: the view is 14 units tall, so width = 14 * w / h / zoom). */
const CRYPT_ZOOM = 1.25;
const CRYPT_PHONE_BLOCKS_WIDE = 7;
const cryptZoom = (w: number, h: number): number => (w < h ? Math.min(CRYPT_ZOOM, (14 * (w / h)) / CRYPT_PHONE_BLOCKS_WIDE) : CRYPT_ZOOM);
/** The camera's follow slack in the crypt (share of the view height, as the mine's MINE_FOLLOW_SLACK; the rooms use FOLLOW_DEADZONE 0.16). */
const CRYPT_FOLLOW_SLACK = 0.08;
/** C2: the avatar's torch burns this much higher and reaches this much further while a fight is on (the same one light). */
const FIGHT_TORCH = 0.45;
const FIGHT_TORCH_REACH = 0.2;
/** At most this much real time goes into the run per frame (a stalled tab is paused by visibilitychange anyway). */
const RUN_CATCHUP_MS = 500;

/** Chips fly into the run bar money pill (the top-bar gem pill is not the run counter). One per page. */
const runMoneyFly = createMoneyFly(() => document.querySelector<HTMLElement>('.run-gems'));
export type CryptSfx = 'punch' | 'break' | 'squish' | 'squishSplit' | 'collect' | 'coins' | 'door' | 'stairs';

export interface Crypt3dHooks {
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
  /** TWO THUMBS (?controls=thumbs): the scheme is on for this press (a finger): floor = ping, far enemy = red ping, never a walk. */
  thumbs?(): boolean;
  /** TWO THUMBS: the cell ping (core/tapPing3d.ts); far = red with a shake. */
  ping?(at: Screen, far: boolean): void;
  /** THE HAND (game/inventory3d.ts): what you chose to hold in this run. */
  hand?(): 'pickaxe' | 'weapon' | 'net' | null;
  /** Something the bar shows changed (game/runSlots.ts). */
  barChanged?(): void;
  /** The result screen's button text ("Back to the tavern"). */
  backTo(): string;
  /** pitch 0..1 overrides the sound's own ('break': heavy to light). */
  sfx?(name: CryptSfx, pitch?: number): void;
  /** True while another run (the mine) is going: the crypt does not start. */
  busy?(): boolean;
  entered?(): void;
  /** S27b-4: the way in under the dusk cover (absent = a plain cut). */
  arrive?: RunArrive;
  /** SURPRISE LADDER V4: shows the run chest (the shared opening; its contents are paid already). */
  surprise?(r: OpenRequest): void;
  /** The run ended (banked or dead): the caller refreshes the bag and the room HUD. */
  done(result: RunResult): void | Promise<void>;
}

interface Coin {
  mesh: THREE.Object3D;
  v: THREE.Vector3;
  age: number;
}

export function setupCrypt3d(h: Crypt3dHooks) {
  const { api, me, toast } = h;
  const scene = new THREE.Scene();
  // RT1 CRYPT NOT A VOID: a cool blue-grey fog, never black (the colours and light powers are in cryptLook.ts; the dark twist lowers them).
  scene.background = new THREE.Color(CRYPT_LOOK.fog);
  const fogged = new THREE.Fog(CRYPT_LOOK.fog, 11, 32);
  scene.fog = fogged;
  const hemi = new THREE.HemisphereLight('#a39db2', '#3f3638', CRYPT_LOOK.hemi);
  const moon = new THREE.DirectionalLight('#b9b8d0', CRYPT_LOOK.moon);
  moon.position.set(-4, 10, -2);
  // The avatar's torch: the one warm light that always goes with you (soft, a slow gentle flicker).
  // 24 Dec: warm white, not orange: the floor stays stone and every foe keeps its own colour.
  const torch = new THREE.PointLight('#ffdcb4', CRYPT_LOOK.torch, CRYPT_LOOK.torchReach, 1.7);
  let torchPower = CRYPT_LOOK.torch;
  let torchReach = CRYPT_LOOK.torchReach;
  /** D11 LF18: the fog's light radius (px) of this run's torch (darkEyes.ts cryptSightPx). */
  let sightPx = cryptSightPx(CRYPT_LOOK.torchReach);
  /** RT2: the light and the HUD chip of this run's twist (a plain run = the values above). RT4: the floor's mood colours the fog,
   *  the sky light and the particles (cryptMood.ts; the Old Crypt mood = RT1's values exactly). */
  function applyLook(r: DungeonRun): void {
    const look = cryptLook(r);
    const mood = moodOf(r);
    const fogHex = moodFog(mood, look.dark);
    (scene.background as THREE.Color).set(fogHex);
    fogged.color.set(fogHex);
    calmLight(hemi.color.set(mood.sky), MOOD_LIGHT_KEEP);
    calmLight(hemi.groundColor.set(mood.ground), MOOD_LIGHT_KEEP);
    hemi.intensity = look.hemi * mood.hemi;
    moon.intensity = look.moon;
    motes.setKind(mood.motes, { x: r.player.x / U, z: r.player.y / U });
    // D23 SHRINE 'long_torch' (look only): the torch and the fog's light reach further.
    torchReach = look.torchReach * torchMult(r);
    sightPx = Math.round(cryptSightPx(look.torchReach) * torchMult(r));
    torchPower = look.torch;
    hud.twist(twistChip(r));
  }
  scene.add(hemi, moon, moon.target, torch);
  const map = new CryptMap3d(scene);
  const shade = new GroundShade3d(scene);
  const mobs = new CryptMobs3d(scene, shade);
  /** RT4: the mood's floating motes (one Points draw call). */
  const motes = new CryptMotes3d(scene);
  // L7 DODGE ENEMIES (?dodge=1): aim lines, warning lines, beams, arrows (nothing to draw in a run without the flag).
  const dodgeFx = new DodgeFx3d(scene);
  /** CRYPT 10 DEC: kill shards + dust, chest / landmark light pillars (cryptFx3d.ts). */
  const fx = new CryptFx3d(scene);
  // C1 FIGHT 2: the visible slash arc of your hit (one mesh; its sizes are the rule's reaches).
  let slash = createSlashFx3d(scene, PLAYER_ATTACK_REACH / U, FINISHER_REACH / U);
  let slashLook: SlashLook = 'plain';
  /** The line about elders on this floor; in a tier you chose them yourself, so nothing is said. */
  const elderNews = (r: DungeonRun): string => (r.tier ? '' : elderFloorText(r.enemies));
  /** CRYPT TIERS: the slash this player earned (built again only when it changed). */
  function wearSlash(look: SlashLook): void {
    if (look === slashLook) return;
    slashLook = look;
    slash.dispose();
    const { bands, echo } = SLASH_LOOKS[look];
    slash = createSlashFx3d(scene, PLAYER_ATTACK_REACH / U, FINISHER_REACH / U, bands, echo);
  }
  // C6: the danger shapes of the enemies' own blows, the skeleton's sweep, the ward you carry.
  const tells = new FoeTells3d(scene);
  const cracks = new CrackFx3d(scene);
  const blots = new InkBlots3d(scene);
  const foeSlash = createSlashFx3d(scene, SWEEP_REACH_PX / U, SWEEP_REACH_PX / U, FOE_BANDS);
  let foeSlashAt = { x: 0, z: 0 };
  const wardFx = new WardFx3d(scene);
  // DIG + FIGHT FEEL: every drop hops out of the fallen enemy (cryptMobs3d + fx/lootPop.ts); rare loot adds a puff in its rank colour.
  // C7: with its own chime and a short hold of the enemies (never of your doll).
  mobs.onPop = (x, z, rank) => {
    if (rank === 'common') return;
    fx.puff({ x, z }, PALETTE[RANK_COLORS[rank]] ?? '#ffffff', prefersReducedMotion());
    audio3d.rareDrop(rank);
    hitStopUntil = Math.max(hitStopUntil, clockS + rareHoldS(rank, prefersReducedMotion()));
  };
  /** D2 CRYPT LIFE (cryptLife3d.ts): breakables, the lost skull, the slime blobs, the landmark's gift card. */
  const life = new CryptLife3d(scene, h.ui, { pick: (pick) => input({ t: 'landmark', pick }) });
  /** D23 CRYPT SHRINE (shrine3d.ts): the floor's shrine and its two-card boon picker. */
  const shrine = new Shrine3d(scene, h.ui, { pick: (pick) => input({ t: 'shrine', pick }) });
  /** D17 CRYPT 3: the Bone King's phase rings + falling armour (boss3d.ts), the floor's spike plates and dart walls (traps3d.ts). */
  const bossFx = new Boss3d(scene);
  const traps = new Traps3d(scene);
  /** C5 RUNE GATE (runes3d.ts): the floor's rune keys (the stairs down stay sealed until all are walked over). */
  const runes = new Runes3d(scene);
  /** BIG-CRYPT-1: the open rune gate's Ward / Mend card (gateCard3d.ts). */
  const gateCard = new GateCard3d(h.ui, (pick) => input({ t: 'gate', pick }));
  const rig = createCameraRig({ x: 0, z: 0 });
  // G4 GEM FLIGHT CLARIFIED (owner 21 Dec): a picked-up gem vanishes at the avatar; the RUN money pill (.run-gems) kicks at that moment
  // (runCorner3d oneRunMoney sets its number). Nothing flies to the HUD.
  mobs.gemField.onArrive = (v) => runMoneyFly.arrive(v);
  h.stage.onResize((w, hh) => rig.setSize(w, hh));
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const fog = new FogMemory();
  const hud = createCryptHud3d(h.ui, {
    potion: () => input({ t: 'drink_potion' }),
    eat: () => input({ t: 'eat' }),
    abandon: () => {
      if (run?.status !== 'active') return;
      abandoned = true;
      input({ t: 'abandon' });
    },
    stuck: () => input({ t: 'unstuck' }),
  });
  /** C3 CALM SCREEN: what the crypt has to say waits until the fight is over (popupGate.ts). */
  const gate = new PopupGate();
  const say = (text: string): void => gate.say(() => toast(text), performance.now());
  /** C2: the lean-in of the camera (fightCam.ts). */
  let cam = { ...FIGHT_CAM_OFF };
  /** SET PAIRS: the eased extra of the pair's framing on top of the lean-in (zoom as a factor). */
  let pairCam: Focus = { zoom: 1, x: 0, z: 0 };
  /** The zoom last given to the rig's setFocus. */
  let focusZoom = 1;
  let focusAt = { x: 0, z: 0 };
  const wisps = new WispTrail3d(scene, hud.wisps);
  const wing = new BellWing3d(scene, hud.wing, () => active && !halted && !document.hidden && (h.steerOk?.() ?? true) ? run : null, wisps, toast);
  // Q9 + Q10: the Attack (hold repeats) and Dodge buttons, F / Space on a PC.
  // TWO THUMBS ACTION (crypt/actionAim.ts): the facing cone + 600 ms keep picks the enemy, else 'Use' on a chest / the stairs within
  // ACTION_USE_REACH; a ring marks the enemy ACTION would hit within ACTION_RING_PX. Only for a finger with the thumbs scheme (h.thumbs).
  const aim = new ActionAim();
  const ring = new ActionRing3d(scene);
  const actionDown = (): void => {
    const r = run;
    pressBlow();
    walkOn();
    if (r && h.thumbs?.()) {
      const e = aim.pick(r, r.timeMs + r.carryMs);
      if (e) return input({ t: 'attack', id: e.id, hold: true });
      if (useTarget(r) || smashInReach(r)) return input({ t: 'use' });
    }
    // 1 JAN: no foe near, but a pot or crate beside you: Hit breaks it (it said 'nothing to hit').
    const pot = r && !h.thumbs?.() && !attackTarget(r) ? smashInReach(r) : null;
    if (pot) return input({ t: 'smash', id: pot.id });
    input({ t: 'attack', hold: true });
  };
  const bagOpen = () => h.ui.classList.contains('run-bag-open');
  let readingBag = false;
  const fight = createFightButtons3d(h.ui, 'crypt', {
    attack: actionDown,
    release: () => input({ t: 'attack_release' }),
    dodge: () => input({ t: 'dodge', ...dodgeAim() }),
    live: () => active && !halted && !bagOpen() && !runWaits() && run?.status === 'active',
  });
  const foeHold = createEnemyHold((i) => {
    input(i);
    if (i.t === 'attack') walkOn();
  }, () => moving());
  /** Q8: the floating stick and WASD / arrows walk the run (the same click_point as the hold-steer). */
  const steerer = createRunSteer({
    stick: () => h.stick?.() ?? NO_STICK,
    camera: () => rig.camera,
    grid: () => (run ? dungeonNavGrid(run.map) : null),
    pos: () => (run ? { x: run.player.x, y: run.player.y } : { x: 0, y: 0 }),
    send: (p) => input({ t: 'click_point', x: p.x, y: p.y }),
    enabled: () => active && !halted && run?.status === 'active' && (h.steerOk?.() ?? true),
    wait: () => blowWaits(),
  });
  /** The stick or keys steer now. */
  const moving = (): boolean => steerer.steering || stickAim !== null;
  /** When a blow was pressed while steering (performance.now): the stick waits for it (holdBlow.ts). */
  let blowAt = -Infinity;
  const pressBlow = (): void => {
    if (moving()) blowAt = performance.now();
  };
  const blowWaits = (): boolean => run !== null && blowComing(run, performance.now() - blowAt);
  /** A blow ends the walk: the stick's goal goes out again at once. */
  const walkOn = (): void => {
    steerer.again();
    steerKey = null;
  };
  /** The button is kept down: again when the weapon is ready (the stick's goals end the rule's own hold). */
  function holdAttack(r: DungeonRun): void {
    if (!fight.held) return;
    const near = blowDue(r, moving());
    if (!near) return;
    const e = h.thumbs?.() ? blowDue(r, moving(), aim.pick(r, r.timeMs + r.carryMs)?.id) : near;
    if (!e) return;
    input({ t: 'attack', id: e.id, hold: true });
    walkOn();
  }
  /** The roll's start on the frame clock (s), for the squash; -1 = none. */
  let rollAt = -1;
  /** The player chose Abandon (the result screen says so, RUN 3D-2 #8). */
  let abandoned = false;
  /** 3.1 TRIP LINE: the goal picked at entry (null until the player is read). */
  let trip: TripCard | null = null;
  let entryPlayer: Pick<Player, 'wardrobe' | 'seen'> | null = null;
  /** CRYPT 10 DEC LANDMARK WAKE (shared landmarkWake.ts): this floor's landmark and whether it woke (memory only, per floor). */
  let landmark: DecorProp | null = null;
  let woken = false;
  /** D2 M2: the clock (s) of the last sleeping-bat 'z'. */
  let zzzAt = 0;
  /** CRYPT 10 DEC: the boss was seen on this floor (the intro played; the bar shows while it lives). */
  let bossSeen = false;
  /** THE STONE WATCHER: his sweep was explained this trip; and when and where his body hits the floor. */
  let sweepSaid = false;
  let thud: { at: number; x: number; z: number } | null = null;
  /** CRYPT 10 DEC: the avatar's draw-only knock when hurt (clock s, unit direction away from the foe). */
  let hurtAt = -9;
  let hurtDir = { x: 0, z: 0 };
  /** C2: the doll steps into its own blow (draw only; clock s). */
  let lungeAt = -9;
  let veilTimer = 0;
  /** CRYPT 10 DEC STAIRS VEIL: dark with a title, cleared after `ms` (a later call replaces the timer). */
  const veilFor = (title: string, line: string, ms: number): void => {
    hud.veil({ title, line });
    window.clearTimeout(veilTimer);
    veilTimer = window.setTimeout(() => hud.veil(null), ms);
  };

  let run: DungeonRun | null = null;
  let active = false;
  let halted = false;
  let busy = false;
  let pendingMs = 0;
  /** The run clock's own real time. */
  const gap = new RunGap(RUN_CATCHUP_MS);
  let home: { x: number; y: number } | null = null;
  let disp = { x: 0, y: 0 };
  let shake = 0;
  /** RUN 3D-3 #5: the run's positions per tick, drawn interpolated one tick behind the run clock. */
  const trail = new TickTrail();
  const renderClock = new RenderClock();
  const mobTrails = new TickTrails();
  /** Run time sent to dungeonAdvance and not answered yet (ms). */
  /** RUN 3D-3 #1: the enemies freeze until this clock time (s) after a hit. */
  let hitStopUntil = 0;
  /** 1 JAN: what bursts when the hit-stop ends (a killed body, its xp). */
  const afterStop: (() => void)[] = [];
  /** AF10: the camera nudge along the last blow (core/hitFeel.ts) and the direction of your last hit (x, z ground units). */
  let nudge: Nudge | null = null;
  let hitDir = { x: 0, z: 0 };
  /** MOBS + WORLD 22 DEC: a blow that landed this frame, for the breakable scenery beside its target (unit direction). */
  let swung: { x: number; z: number } | null = null;
  let clockS = 0;
  const coins: Coin[] = [];
  let press: { kind: 'walk' | 'enemy' | 'chest' | 'smash'; id: number | null; at: Screen } | null = null;
  let steerKey: string | null = null;
  /** CONTROLS BY PLACE: the screen point the stick steers toward (null = stick let go); the roll follows it. */
  let stickAim: Screen | null = null;
  let zoomed = false;
  let roomSpeed = me.c.speed;

  const rayAt = (s: Screen): THREE.Raycaster => {
    ray.setFromCamera(new THREE.Vector2((s.x / innerWidth) * 2 - 1, -(s.y / innerHeight) * 2 + 1), rig.camera);
    return ray;
  };
  const floorPx = (s: Screen): { x: number; y: number } | null => {
    const p = rayAt(s).ray.intersectPlane(ground, new THREE.Vector3());
    return p ? { x: p.x * U, y: p.z * U } : null;
  };
  const screenOf = (v: THREE.Vector3): { x: number; y: number } => rig.toScreen(v);
  /** The roll goes toward the finger / mouse while a walk press steers; else the rule picks (along the walk, away from the foe). */
  const dodgeAim = (): { dx?: number; dy?: number } => {
    const sd = steerer.dir;
    if (sd) return { dx: sd.x, dy: sd.y };
    const p = press?.kind === 'walk' ? floorPx(press.at) : stickAim ? floorPx(stickAim) : null;
    return p ? { dx: p.x - disp.x, dy: p.y - disp.y } : {};
  };
  const avatarAt = (y: number) => () => screenOf(new THREE.Vector3(disp.x / U, y, disp.y / U));

  /** TWO THUMBS: an enemy within ATTACK_AUTO_REACH is hit AT THE PRESS (the rule steps in); farther = a red ping, never a walk. */
  function thumbEnemy(r: DungeonRun, enemy: { id: number; x: number; y: number }, at: Screen): true {
    press = null;
    const route = runTapRoute('enemy', Math.hypot(enemy.x - r.player.x, enemy.y - r.player.y) <= ATTACK_AUTO_REACH, stickAim !== null);
    if (route === 'act') input({ t: 'click_enemy', id: enemy.id });
    else h.ping?.(at, true);
    return true;
  }

  /** WHAT CAN I HIT (1 Jan): a tap on a solid thing beside you is answered: a dry knock, dust and 'solid'. Nothing breaks, nobody walks. */
  function knockSolid(r: DungeonRun, at: Screen): boolean {
    const d = solidUnder(r, landmark, (p) => screenOf(new THREE.Vector3(p.c + 0.5, 0.4, p.r + 0.5)), at);
    if (!d) return false;
    if (clockS - knockAt < 0.35) return true;
    knockAt = clockS;
    const to = { x: d.c + 0.5 - disp.x / U, z: d.r + 0.5 - disp.y / U };
    me.c.face(Math.atan2(to.x, to.z));
    playSlash(me.c, 1);
    audio3d.fight('block');
    haptic('hit');
    fx.puff({ x: disp.x / U + to.x * 0.6, z: disp.y / U + to.z * 0.6 }, '#8b9bb4', prefersReducedMotion());
    hud.float('solid', 'miss', () => screenOf(new THREE.Vector3(d.c + 0.5, 1, d.r + 0.5)));
    if (!solidSaid) say('That one is solid. What glows through its cracks breaks.');
    solidSaid = true;
    return true;
  }
  let knockAt = -Infinity;
  let solidSaid = false;

  function input(i: DungeonInput): void {
    // Letting go always counts, also under a question: the attack would go on after it.
    if (!run || ((halted || runWaits()) && i.t !== 'attack_release')) return;
    void api.dungeonInput(i).then((u) => u && handle(u));
  }

  function newFloor(r: DungeonRun): void {
    fog.reset();
    wisps.reset(r);
    wing.floor(r);
    applyLook(r);
    map.setFloor(r);
    mobs.clear();
    dodgeFx.clear();
    fx.clear();
    slash.clear();
    tells.clear();
    cracks.clear();
    blots.clear();
    foeSlash.clear();
    wardFx.clear();
    life.setFloor(r);
    shrine.setFloor(r);
    runes.setFloor(r);
    bossFx.clear();
    traps.setFloor(r);
    landmark = floorLandmark(r.map);
    woken = false;
    bossSeen = false;
    thud = null;
    afterStop.length = 0;
    hud.boss(null);
    standAt(r);
    rig.setBounds(r.map.cols, r.map.rows);
    rig.jumpTo({ x: disp.x / U, z: disp.y / U });
  }

  /** The avatar stands where the run says, at once (a new floor, I am stuck): new trails, no glide. */
  function standAt(r: DungeonRun): void {
    trail.reset();
    renderClock.reset();
    mobTrails.clear();
    sample(r);
    disp = { x: r.player.x, y: r.player.y };
    aim.reset(disp);
    ring.show(null, 0, true);
    me.c.pos = { ...disp };
    me.c.stop();
  }

  async function enter(r: DungeonRun, paused: boolean): Promise<void> {
    // THE STONE WATCHER: his file is fetched while you walk the first floors, or behind the Resume card of a trip saved on his own floor. Nothing
    // waits for it: until it is here the Bone King stands in, and he is drawn anew when it comes (cryptMobs3d.ts standIn).
    sweepSaid = false;
    if (r.watcher) void loadWatcher();
    // The made props and wall pieces (cryptProps3d.ts, cryptWalls3d.ts): plain shapes stand in; when a file comes later than you, the floor is drawn again.
    for (const [load, isIn] of [[loadCryptProps, cryptPropsIn], [loadCryptWalls, cryptWallsIn]] as const) {
      const late = !isIn();
      void load().then(() => { if (late && isIn() && active && run) map.setFloor(run); });
    }
    // A saved run comes in at once, behind the title. A new one under the dusk cover: before, its hearts and buttons stood over the square
    // for 1 to 2.5 s while the graphics driver made the crypt's shaders (S27b-4). The run's clock waits until you see it.
    if (paused || !h.arrive) {
      build(r);
      show(r, paused);
    } else {
      halted = true;
      try {
        await h.arrive(scene, () => rig.camera, () => build(r), () => show(r, false));
      } finally {
        halted = false;
        pendingMs = 0;
      }
    }
    if (paused) {
      halted = true;
      await showResume(h.ui, 'Your crypt run was saved. Tap Resume to go on.');
      await api.dungeonResume();
      halted = false;
      pendingMs = 0;
    }
    checkStatus();
  }

  /** The crypt with you in it; nothing of the HUD yet. */
  function build(r: DungeonRun): void {
    active = true;
    run = r;
    home = { ...me.c.pos };
    roomSpeed = me.c.speed;
    pendingMs = 0;
    gap.reset();
    busy = false;
    scene.add(me.c.root);
    me.c.root.rotation.order = 'YXZ'; // it can lean back from a blow
    // RUN 3D-4 #16: no waiter's apron in a run (it read as a pale card at the hip).
    me.setApron(false);
    setPeopleRim(RIM_COOL);
    me.c.hold('sword');
    me.setRunMode(true);
    gate.clear();
    cam = { ...FIGHT_CAM_OFF };
    pairCam = { zoom: 1, x: 0, z: 0 };
    wing.clear();
    newFloor(r);
    rig.setSize(innerWidth, innerHeight);
    if (!zoomed) rig.zoomBy(cryptZoom(innerWidth, innerHeight));
    zoomed = true;
  }

  /** Its HUD and its first words. */
  function show(r: DungeonRun, paused: boolean): void {
    // No floor card on arrival (owner 24 Dec), but one short line that names the place (manager 26 Dec: every run must feel different).
    const first = (text: string): void => gate.later(() => toast(text), performance.now());
    if (!paused && r.varied) first(floorCardText(r));
    if (!paused && elderNews(r) !== '') first(elderNews(r));
    if (!paused && elderNews(r) !== '') audio3d.day('elderRise'); // 19 DEC SOUND
    // C5 RUNE GATE: a floor with keys says once what the glowing stones are for (BIG-CRYPT-1: the one gate floor says so).
    const intro = runesIntro(r);
    if (!paused && intro) first(intro);
    // The very first time on this device: how to fight, in one line.
    const store = prefixedStorage(browserStorage());
    if (!paused && store.get('pixel-hotel.crypt-said') === null)
      gate.later(() => {
        store.set('pixel-hotel.crypt-said', '1'); // only once it really showed
        toast('Tap Hit to strike. Roll away when a foe winds up.');
      }, performance.now());
    hud.show(true);
    fight.show(true);
    hud.refresh(r);
    fight.refresh(r);
    h.barChanged?.();
    trip = null;
    entryPlayer = null;
    hud.trip(null);
    void api.getPlayer().catch(() => null).then((p) => {
      if (!active || !p) return;
      const w = wieldedWeapon(p); // the weapon you chose, else the sword you forged (its shape: Character.setToolShapes)
      if (r.fight2) me.c.hold(w ? `fight_${w.id}` : 'sword');
      entryPlayer = { wardrobe: p.wardrobe, seen: p.seen };
      wearSlash(slashLookOf(p.seen));
      trip = tripCard(p, 'crypt');
      if (run) trip.hudUpdate(cryptTripBag(run), hud.trip);
    });
    h.entered?.();
  }

  /** Keeps the tick positions of the avatar and the enemies (for the interpolated drawing). */
  function sample(r: DungeonRun): void {
    trail.push(r.timeMs, r.player.x, r.player.y);
    mobTrails.push(r.timeMs, r.enemies);
  }

  function handle(u: RunUpdate): void {
    const before = run;
    if (!before || !active) return;
    run = u.run;
    if (u.run.map.n !== before.map.n || u.run.map.seed !== before.map.seed) {
      newFloor(u.run);
      // CRYPT 10 DEC STAIRS VEIL: the new floor fades in under its number and mood name (the veil went dark at 'Go deeper').
      if (!prefersReducedMotion()) veilFor(`Floor ${u.run.floor}`, moodHudWord(u.run) ? `${moodOf(u.run).name} · ${moodHudWord(u.run)}` : moodOf(u.run).name, 650); // BIG-CRYPT-1: + the mood's rule word
    } else if (u.run.events.some((e) => e.t === 'unstuck')) {
      standAt(u.run);
      rig.jumpTo({ x: disp.x / U, z: disp.y / U });
    } else sample(u.run);
    h.popups.show(u.gains);
    effects(u.run);
    hud.refresh(u.run);
    fight.refresh(u.run);
    h.barChanged?.();
    trip?.hudUpdate(cryptTripBag(u.run), hud.trip);
    if (u.result) void finish(u.result, u.surprises?.find((s) => s.source === 'run_chest') ?? null);
    else checkStatus();
  }

  function enemyPoint(id: number): () => { x: number; y: number } | null {
    const w = mobs.where(id);
    if (!w) return () => null;
    const p = w.clone();
    return () => screenOf(p);
  }

  /** The last gem clink (performance.now ms); a stack's pieces clink at most once per GEM_SFX_GAP_MS. */
  const GEM_SFX_GAP_MS = 60;
  let gemSfxAt = -Infinity;
  function effects(r: DungeonRun): void {
    showPaidLoot(mobs.drops.spawn, r.events);
    for (const e of r.events) {
      switch (e.t) {
        case 'hit': {
          // C1 FIGHT 2 (run.fight2): the combo step and the finisher change the weight of everything below; red is danger only.
          const f2 = r.fight2 === true;
          const fin = e.finisher === true;
          const feel = fin ? 'finisher' : 'hit';
          mobs.hit(e.enemyId, { x: disp.x / U, z: disp.y / U }, fin);
          const struck = f2 ? mobs.where(e.enemyId) : null;
          if (e.cleave) {
            // An enemy beside the finisher's target: its own flash, number and sparks; the swing, sound and freeze came with the target.
            hud.float(String(e.damage), 'fin', enemyPoint(e.enemyId));
            if (struck) fx.sparks(struck, struck.x - disp.x / U, struck.z - disp.y / U, 6, prefersReducedMotion());
            break;
          }
          if (f2) {
            playSlash(me.c, e.step ?? 1);
            if (!prefersReducedMotion()) lungeAt = clockS;
          } else playSwing(me.c, 'swing');
          // AF10: a short freeze of the enemies, a nudge toward the blow (was a random shake), a faint buzz.
          hitStopUntil = Math.max(hitStopUntil, clockS + hitStopS(feel, prefersReducedMotion()));
          aim.hit(e.enemyId, r.timeMs);
          hud.float(String(e.damage), f2 ? (fin ? 'fin' : 'hit') : 'dmg', enemyPoint(e.enemyId));
          if (f2) {
            audio3d.fight('swing', e.step ?? 1);
            audio3d.fight(fin ? 'finisher' : 'hit', e.step ?? 1);
          } else h.sfx?.('punch');
          // D2 M2: a slime squeaks when hit.
          if (isSlimy(r, e.enemyId)) h.sfx?.('squish');
          // A killing hit buzzes once, as the kill (the gap would swallow the second). The finisher buzzes longer.
          if (!r.events.some((k) => k.t === 'kill' && k.enemyId === e.enemyId)) haptic(fin ? 'break' : 'hit');
          const en = r.enemies.find((x) => x.id === e.enemyId);
          // The struck enemy's place (px): its run position, else (it just died) where its body was drawn.
          const to = en ? { x: en.x, y: en.y } : struck ? { x: struck.x * U, y: struck.z * U } : null;
          if (to) {
            me.c.face(Math.atan2(to.x - disp.x, to.y - disp.y));
            hitDir = { x: to.x - disp.x, z: to.y - disp.y };
            const len = Math.hypot(hitDir.x, hitDir.z) || 1;
            swung = { x: hitDir.x / len, z: hitDir.z / len };
            nudge = nextNudge(nudge, feel, hitDir.x, hitDir.z, clockS, prefersReducedMotion());
            if (f2) {
              slash.play(e.step ?? 1, disp.x / U, disp.y / U, hitDir.x, hitDir.z, clockS, weaponKindOf(me.c.held));
              if (struck) fx.sparks(struck, hitDir.x, hitDir.z, fin ? 12 : 5, prefersReducedMotion());
              if (struck && fin) fx.slam(struck, hitDir.x, hitDir.z, prefersReducedMotion());
            }
          }
          break;
        }
        case 'enemy_hit': {
          audio3d.sfx('hurt');
          hud.hurt();
          hud.float(`-${e.damage}`, 'hurt', avatarAt(1.9));
          flashScreen(h.ui, 120, 'hurt');
          haptic('hurt');
          // AF10: pushed away from the enemy that hit (no direction known = the old shake).
          const foe = r.enemies.find((x) => x.id === e.enemyId);
          if (foe) {
            nudge = nextNudge(nudge, 'hurt', disp.x - foe.x, disp.y - foe.y, clockS, prefersReducedMotion());
            // CRYPT 10 DEC: the avatar is knocked back a little (draw only; the rule's position is untouched).
            const d = Math.hypot(disp.x - foe.x, disp.y - foe.y) || 1;
            if (!prefersReducedMotion()) {
              hurtAt = clockS;
              hurtDir = { x: (disp.x - foe.x) / d, z: (disp.y - foe.y) / d };
            }
            fx.sparks({ x: disp.x / U, y: 1.1, z: disp.y / U }, disp.x - foe.x, disp.y - foe.y, 7, prefersReducedMotion(), HURT_SPARKS);
          } else shake = Math.max(shake, 0.14);
          break;
        }
        case 'enemy_miss':
          hud.float('miss', 'miss', avatarAt(1.9));
          break;
        // Bouwlijst 68: the lid took it (a dry tok, sparks, no number); how to answer is said once a visit.
        case 'blocked': {
          playSlash(me.c, 1);
          audio3d.fight('swing', 1);
          audio3d.fight('block');
          haptic('hit');
          hud.float('blocked', 'miss', enemyPoint(e.enemyId));
          aim.hit(e.enemyId, r.timeMs);
          const foe = r.enemies.find((x) => x.id === e.enemyId);
          const at = mobs.where(e.enemyId);
          if (foe) me.c.face(Math.atan2(foe.x - disp.x, foe.y - disp.y));
          if (at) fx.sparks(at, disp.x / U - at.x, disp.y / U - at.z, 6, prefersReducedMotion());
          if (!lidSaid) say('Its lid stops blows from the front. Roll past it, or keep hitting until the third blow.');
          lidSaid = true;
          break;
        }
        case 'windup':
          {
            // 1 JAN: a blow being drawn back is heard too (archers, eyes and throwers of fire have a tune of their own).
            const foe = r.enemies.find((x) => x.id === e.enemyId);
            if (!foe?.ringing) {
              if (foe && mobs.shown(foe.id) && !isRangedKind(foe.kind)) audio3d.fight('wind', windPitch(foe.kind));
              break;
            }
          }
          hud.float('the bell!', 'hurt', enemyPoint(e.enemyId));
          audio3d.fight('open');
          break;
        case 'bell':
          audio3d.fight('bell');
          if (e.called > 0 && !bellSaid) say('The bell woke another room. They are coming!');
          bellSaid ||= e.called > 0;
          break;
        case 'dodge':
          audio3d.act('roll');
          rollAt = clockS;
          me.c.face(Math.atan2(e.dx, e.dy));
          break;
        case 'dodged':
          hud.float('dodged!', 'miss', avatarAt(1.9));
          break;
        // C4 (fight2): that roll opened the enemy: the next hit is a finisher (the Attack disc glows gold meanwhile, fightButtons3d).
        case 'opened':
          hud.float(e.boss ? 'stuck! strike!' : 'open!', 'clear', enemyPoint(e.enemyId));
          audio3d.fight('open');
          hitStopUntil = Math.max(hitStopUntil, clockS + hitStopS('finisher', prefersReducedMotion()));
          haptic('hit');
          break;
        // C5 (fight2 packs): a pack wakes together; the last of it fell: the room is clear and its held loot pops now.
        case 'room_wake':
          for (const id of e.ids) hud.float('!', 'hurt', enemyPoint(id));
          audio3d.fight('wake');
          haptic('hit');
          break;
        case 'room_clear': {
          const at = { x: e.x / U, z: e.y / U };
          fx.pillar(at, '#be4a2f', 0.7); // C2: a warm glow; the pale one was a white wall over the last blow
          // C6 THE ROOM'S GOAL: not one blow landed on you = the ward (its plates circle you from now on).
          hud.float(roomClearText(e.clean), 'clear', () => screenOf(new THREE.Vector3(at.x, 1.6, at.z)));
          if (e.clean) {
            fx.puff({ x: disp.x / U, z: disp.y / U }, '#2ce8f5', prefersReducedMotion());
            say('Not one blow landed. A ward will take the next one on this floor.');
          }
          audio3d.fight('clear');
          haptic('break');
          break;
        }
        // C6: an enemy's own blow comes down: its shape blinks, and each lands in its own way.
        case 'foe_land': {
          const shape = tells.land(e.enemyId, clockS);
          const at = { x: e.x / U, z: e.y / U };
          if (e.move === 'leap') {
            fx.puff(at, '#8b9bb4', prefersReducedMotion());
            h.sfx?.('punch', 0.1);
            shake = Math.max(shake, 0.07);
          } else if (e.move === 'lob') {
            // The ink comes down: a flat splash and drops in its own colours.
            if (shape) {
              blots.play(shape.x, shape.z, clockS);
              fx.kill('ink_spirit', new THREE.Vector3(shape.x, 0.25, shape.z), 0, 0, prefersReducedMotion());
            }
            h.sfx?.('squish');
          } else if (e.move === 'dive' && r.enemies.find((x) => x.id === e.enemyId)?.kind === 'bite_book') {
            h.sfx?.('punch', 0.25); // the covers clap shut
          } else if (e.move === 'sweep') {
            foeSlashAt = at;
            foeSlash.play(3, at.x, at.z, e.dx, e.dy, clockS);
            audio3d.fight('swing', 1);
          } else if (e.move === 'quake') {
            // The crack runs away from the maul: the floor splits up to where the line stops, with dust along it.
            if (shape) cracks.play(shape.x, shape.z, e.dx, e.dy, shape.len, clockS);
            for (const k of [0.25, 0.6, 0.95]) fx.puff({ x: at.x + e.dx * (shape?.len ?? 1) * k, z: at.z + e.dy * (shape?.len ?? 1) * k }, '#8b9bb4', prefersReducedMotion());
            h.sfx?.('punch', 0.1);
            shake = Math.max(shake, 0.12);
          } else if (e.move === 'toll' || e.move === 'ring') {
            audio3d.fight(e.move); // the hand bell (fight 'bell') only calls a room
            shake = Math.max(shake, 0.05);
          }
          break;
        }
        // L7: every tell has a sound of its own (shape + sound, never colour only).
        case 'aim_lock':
        case 'shot':
        case 'beam_warn':
        case 'beam_fire':
          dodgeFx.cue(e.t, clockS);
          break;
        // 3.2b NEW MONSTERS (?mobs=1): the ram's charge drums off, it runs into a wall (dazed: hit it now), a Wickling pops.
        case 'charge':
          if (['bat', 'bite_book'].includes(r.enemies.find((x) => x.id === e.enemyId)?.kind ?? '')) audio3d.fight('swing', 3);
          else dodgeFx.cue('charge', clockS);
          break;
        case 'dazed':
          hud.float('dazed!', 'xp', enemyPoint(e.enemyId));
          shake = Math.max(shake, 0.1);
          break;
        case 'burst':
          mobs.kill(e.enemyId);
          dodgeFx.cue('burst', clockS);
          hud.float('pop!', e.hit ? 'hurt' : 'miss', () => screenOf(new THREE.Vector3(e.x / U, 0.8, e.y / U)));
          shake = Math.max(shake, e.hit ? 0.16 : 0.08);
          break;
        case 'no_target':
          audio3d.fight('swing', 1); // GELUID34: a blow into the air is heard too
          playSlash(me.c, 1); // 1 JAN: and seen: you swing the way you face, through what small scenery stands there
          {
            const l = Math.hypot(aim.facing.x, aim.facing.y) || 1;
            swung = { x: aim.facing.x / l, z: aim.facing.y / l };
          }
          fight.miss(); // C3: the disc shakes; no words over the fight
          break;
        case 'unstuck':
          toast('Back at the start of this floor.');
          break;
        case 'unstuck_no':
          toast('Not now: a foe is after you.');
          break;
        case 'no_use':
          fight.miss();
          break;
        case 'kill': {
          // CRYPT 10 DEC: the body bursts into shards in its own colours, flung along the blow.
          const body = mobs.where(e.enemyId);
          // 1 JAN: the killing blow holds first, then the body bursts, flies and drops what it had.
          const stop = hitStopS('kill', prefersReducedMotion());
          hitStopUntil = Math.max(hitStopUntil, clockS + stop);
          const along = { ...hitDir };
          const then = (f: (at: THREE.Vector3) => void): void => void (body && afterStop.push(() => f(body)));
          // The Last Pour breaks into oak and brew, not into bones.
          if (body && e.kind === 'bone_king' && bossLookOf(r).kind === 'last_pour') then((at) => fx.kill(['#733e39', '#feae34'], at, along.x, along.z, prefersReducedMotion(), { splinters: true, count: 18, dust: '#b86f50' }));
          else if (body && e.kind === 'bone_king' && r.watcher) {
            fx.kill(['#8b9bb4', '#5a6988'], body, hitDir.x, hitDir.z, prefersReducedMotion(), { splinters: false, count: 8, dust: '#8b9bb4' });
            thud = { at: clockS + WATCHER_THUD_S, x: body.x, z: body.z };
          } else if (body && e.kind === 'slime') then((at) => fx.kill(['#e8b796', '#8b9bb4'], at, along.x, along.z, prefersReducedMotion())); // clay and its blue lid
          else then((at) => fx.kill(e.kind, at, along.x, along.z, prefersReducedMotion()));
          // D2 M2: an ooze splits into two little blobs that hop apart and melt (look only); a loose skull goes with its skeleton.
          if (body && e.kind === 'slime') h.sfx?.('break'); // 28 Dec: the crypt's slime is an Urnling, it breaks like a pot
          if (body && e.kind === 'twin_ooze') {
            then((at) => life.slimeSplit(at, prefersReducedMotion()));
            h.sfx?.('squishSplit');
          }
          life.headOn(e.enemyId);
          if (r.packs?.some((p) => p.bell === e.enemyId && !p.woke)) hud.float('they sleep on', 'clear', enemyPoint(e.enemyId)); // SET PAIRS: felled before its bell
          mobs.kill(e.enemyId, stop);
          hud.xp(e.xp);
          then((at) => fx.xp(at, e.xp, prefersReducedMotion()));
          if (e.elder) { say(elderFelledText(e.kind)); audio3d.day('elderFelled'); } // C-C + 19 DEC SOUND
          if (r.fight2) audio3d.fight('kill');
          else h.sfx?.('break');
          nudge = nextNudge(nudge, 'kill', hitDir.x, hitDir.z, clockS, prefersReducedMotion());
          haptic('break');
          break;
        }
        case 'chest': {
          map.openChest(e.chestId);
          audio3d.sfx('chestOpen');
          const c = map.chestAt(e.chestId);
          if (c) {
            burst(c, 8);
            // CRYPT 10 DEC: a gold light pillar rises out of it (the gold chest: brighter and taller).
            const banded = r.chests.find((x) => x.id === e.chestId)?.kind === 'golden';
            fx.pillar(c, banded ? '#fee761' : '#feae34', banded ? 1.6 : 1);
          }
          break;
        }
        case 'chest_shut':
          hud.float(e.left === 1 ? 'Locked: one guard left' : `Locked: ${e.left} guards left`, 'hurt', avatarAt(2.2));
          break;
        case 'chest_unlocked': {
          h.sfx?.('door');
          const c = map.chestAt(e.chestId);
          if (c) fx.pillar(c, '#fee761', 1.6);
          say('The lock falls off the golden chest.');
          break;
        }
        case 'mimic':
          audio3d.act('mimic');
          map.removeChest(e.chestId);
          hud.float('a mimic!', 'hurt', avatarAt(2.2));
          shake = Math.max(shake, 0.18);
          haptic('hurt');
          break;
        case 'potion':
          audio3d.mine('drink');
          hud.float(`+${e.healed}`, 'heal', avatarAt(1.9));
          break;
        case 'eat':
          audio3d.act('eat');
          hud.float(e.healed > 0 ? `+${e.healed}` : 'yum', 'heal', avatarAt(1.9));
          break;
        case 'stairs':
          // RT4: the new floor's mood line, then the heal.
          {
            // C-C: a floor with an elder says so after the mood line.
            const card = [floorCardText(r, e.floor), elderNews(r)].filter((s) => s !== '').join(' ');
            say(e.healed > 0 ? `${card} The stairs healed ${e.healed} hp.` : card);
            if (elderNews(r) !== '') audio3d.day('elderRise'); // 19 DEC SOUND
          }
          {
            const intro = runesIntro(r); // BIG-CRYPT-1: arriving on the rune gate floor
            if (intro) say(intro);
          }
          h.sfx?.('stairs');
          break;
        // C5 RUNE GATE: a key taken (its count over the head, a cool pillar), the last one unseals the stairs.
        case 'rune': {
          const at = runes.where(e.id) ?? { x: e.x / U, z: e.y / U };
          fx.pillar(at, '#2ce8f5', 0.9);
          hud.float(`rune ${e.got}/${e.need}`, 'xp', avatarAt(1.9));
          h.sfx?.('collect');
          haptic('hit');
          break;
        }
        case 'runes_done':
          say(runesDoneText(r));
          h.sfx?.('door');
          break;
        case 'level_up':
          gate.say(() => {
            toast(`Level ${e.level}!`);
            flashScreen(h.ui, 200);
            haptic('levelUp');
          }, performance.now());
          break;
        case 'drop_full':
          say('Bag full: that one stays on the ground.');
          break;
        case 'boss_banked':
          say(bossBankedText(bossLookOf(r).name, r.events));
          break;
        case 'gem_pickup': {
          // EC14: a gem stack fires one event per piece: one clink per GEM_SFX_GAP_MS.
          const now = performance.now();
          if (now - gemSfxAt >= GEM_SFX_GAP_MS) {
            h.sfx?.('coins');
            gemSfxAt = now;
          }
          break;
        }
        // D2 CRYPT LIFE: a bat wakes, a skeleton loses its head and finds it, a breakable breaks, the landmark's gift, the ward.
        case 'bat_wake':
          hud.float('!', 'hurt', enemyPoint(e.enemyId));
          break;
        case 'head_off':
          life.headOff(e.enemyId, mobs.where(e.enemyId), e.x, e.y);
          hud.float('my head!', 'xp', enemyPoint(e.enemyId));
          h.sfx?.('break', 0.15);
          break;
        case 'head_on':
          life.headOn(e.enemyId);
          break;
        case 'smash': {
          const at = life.smash(e.id);
          // 1 JAN: your own blow breaks it (it burst by itself while you stood still).
          hitDir = { x: e.x - disp.x, z: e.y - disp.y };
          aim.facing = { x: hitDir.x, y: hitDir.z };
          me.c.face(Math.atan2(hitDir.x, hitDir.z));
          playSlash(me.c, 1);
          audio3d.fight('swing', 1);
          nudge = nextNudge(nudge, 'hit', hitDir.x, hitDir.z, clockS, prefersReducedMotion());
          h.sfx?.('break');
          haptic('break');
          if (at) {
            fx.kill(SMASH_TONES[e.kind], at, at.x - disp.x / U, at.z - disp.y / U, prefersReducedMotion(), SMASH_BURST[e.kind]); // D11: splinters + dust
            if (e.stash) {
              fx.pillar(at, '#feae34', 1);
              burst(at, 6);
              h.sfx?.('collect');
            }
          }
          break;
        }
        case 'landmark_pick':
          hud.float(e.pick === 'rest' ? (e.healed > 0 ? `+${e.healed}` : 'rested') : 'warded', 'heal', avatarAt(1.9));
          say(e.pick === 'rest' ? 'You rest by the stone. It hums softly.' : 'A cool ward settles on you. The next blow on this floor will miss.');
          if (landmark) fx.pillar({ x: landmark.c + 0.5, z: landmark.r + 0.5 }, '#2ce8f5', 0.8);
          break;
        case 'cache':
          // COUNTED CACHES: the count is on the floor line; the first one of a run says why it matters, the last one of a floor cheers.
          if (e.opened === e.total) say('Every cache on this floor found!');
          else if (e.opened === 1 && r.floor === 1) say('A cache! What caches give stays yours, even if you fall.');
          break;
        // BIG-CRYPT-1: the gate's gift taken (a warm pillar on the stairs), the ward's keep on death.
        case 'gate_pick':
          hud.float(e.pick === 'mend' && e.healed > 0 ? `+${e.healed}` : e.pick, 'heal', avatarAt(1.9));
          say(gatePickText(e.pick, e.healed));
          fx.pillar({ x: r.map.exit.c + 0.5, z: r.map.exit.r + 0.5 }, '#2ce8f5', 0.9);
          h.sfx?.('collect');
          haptic('hit');
          break;
        case 'ward_kept':
          say(wardKeptText(e.items));
          break;
        case 'caches_kept':
          say(`The caches kept ${e.items} ${e.items === 1 ? 'thing' : 'things'} safe for you.`);
          break;
        case 'shrine_pick': {
          // D23: the boon's name over the head, its line as a toast, a warm light pillar on the shrine, the gem cools.
          hud.float(e.healed > 0 ? `+${e.healed}` : 'blessed', 'heal', avatarAt(1.9));
          say(boonToast(e.boon));
          const at = shrine.where();
          if (at) fx.pillar(at, '#feae34', 0.9);
          shrine.dim(true);
          if (e.boon === 'long_torch') {
            torchReach = cryptLook(r).torchReach * torchMult(r);
            sightPx = Math.round(cryptSightPx(cryptLook(r).torchReach) * torchMult(r));
          }
          h.sfx?.('collect');
          haptic('hit');
          break;
        }
        case 'iron_skin':
          hud.float('iron skin', 'miss', avatarAt(1.9));
          break;
        // D17 CRYPT 3: his armour clatters off (a stagger: hit him now), his phase moves are named, a trap fires.
        case 'boss_phase':
          bossFx.drop(mobs.modelOf(e.enemyId), e.pieces, prefersReducedMotion(), r.map.rooms.at(-1));
          hud.float(e.phase === 2 ? bossLookOf(r).crack : bossLookOf(r).fallen, 'xp', enemyPoint(e.enemyId));
          hud.bossHint(bossLookOf(r).hints[e.phase - 2]!);
          h.sfx?.('break', 0.2);
          haptic('break');
          shake = Math.max(shake, 0.2);
          break;
        case 'boss_move':
          if (e.move !== 'melee') hud.float(e.move === 'rain' ? bossLookOf(r).rain : `${e.move}!`, 'hurt', enemyPoint(e.enemyId));
          if (e.move === 'sweep' && !sweepSaid) {
            sweepSaid = true;
            hud.bossHint('Get behind his arm!');
          }
          break;
        case 'boss_land':
          if (e.move === 'sweep') break; // 'foe_land' has its swish
          if (r.watcher && e.move === 'slam') {
            // His fists: the dust jumps up along the edge the red circle had.
            for (let i = 0; i < 6; i++) fx.puff({ x: e.x / U + Math.cos(i * 1.047) * 1.7, z: e.y / U + Math.sin(i * 1.047) * 1.7 }, '#8b9bb4', prefersReducedMotion());
          }
          if (e.move !== 'melee') audio3d.act('slam', e.move === 'slam' ? 1 : 1.4);
          if (e.move !== 'melee') shake = Math.max(shake, e.move === 'slam' ? 0.16 : 0.08);
          break;
        case 'trap_fire':
          if (e.hit) hud.float(e.kind === 'spikes' ? 'spikes!' : 'dart!', 'hurt', avatarAt(1.9));
          if (e.hit || traps.near(e.id, disp.x, disp.y, 6)) h.sfx?.(e.kind === 'spikes' ? 'break' : 'punch', e.kind === 'spikes' ? 0.35 : 0.8);
          break;
        case 'warded':
          wardFx.spend(clockS);
          hud.float('warded!', 'miss', avatarAt(1.9));
          h.sfx?.('door');
          break;
        case 'died':
          audio3d.act('fallen');
          flashScreen(h.ui, 400, 'hurt');
          shake = 0.3;
          break;
        default:
          break;
      }
    }
  }

  let lidSaid = false;
  let bellSaid = false;
  /** SET PAIRS: the kinds of pair whose answer was said this session. */
  const duoSaid = new Set<DuoId>();
  const DUO_SAY_BLOCKS = 9;
  /** From here and one step to each side: a door post right beside you hides nothing. */
  const PEEK = [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]] as const;
  let duoAt = 0;

  /** This foe is shown, near and with no wall between. */
  function inView(r: DungeonRun, id: number): boolean {
    const e = r.enemies.find((x) => x.id === id);
    return !!e && mobs.shown(id) && Math.hypot(e.x - disp.x, e.y - disp.y) < DUO_SAY_BLOCKS * U && PEEK.some(([dx, dz]) => {
      const x = disp.x / U + dx;
      const z = disp.y / U + dz;
      return r.map.blocks[Math.floor(z) * r.map.cols + Math.floor(x)] === 'floor' && canSee(r.map, x, z, e.x / U, e.y / U);
    });
  }

  /** SET PAIRS: a pair is explained from the door, while it still sleeps and the screen is calm; once per kind, one line at a time. */
  function sayDuo(r: DungeonRun): void {
    if (gate.busy(performance.now()) || gate.waiting > 0) return;
    const p = r.packs?.find((x) => x.duo && !x.woke && !x.seen && !duoSaid.has(x.duo) && x.ids.slice(0, 2).every((id) => inView(r, id)));
    if (!p?.duo) return;
    duoSaid.add(p.duo);
    if (p.duo === 'shield') lidSaid = true;
    toast(DUO_TEXT[p.duo]);
  }

  /** D2 M2: the enemy is an ooze (it squeaks). */
  function isSlimy(r: DungeonRun, id: number): boolean {
    const k = r.enemies.find((x) => x.id === id)?.kind;
    return k === 'twin_ooze' || k === 'ooze_bit'; // the crypt's 'slime' is an Urnling: clay does not squeak
  }

  /** The loot pop: coins jump out of an opened chest. */
  function burst(at: THREE.Vector3, n: number): void {
    for (let i = 0; i < n; i++) {
      const mesh = buildCoin();
      mesh.position.set(at.x, 0.5, at.z);
      const a = (i / n) * Math.PI * 2;
      coins.push({ mesh, v: new THREE.Vector3(Math.cos(a) * 1.1, 3 + (i % 3) * 0.6, Math.sin(a) * 1.1), age: 0 });
      scene.add(mesh);
    }
  }

  function checkStatus(): void {
    const r = run;
    if (!r || halted || r.status !== 'exit_choice') return;
    halted = true;
    press = null;
    gate.clear();
    toast.clear?.();
    // RUN 3D-3 #15: the same number as the run HUD's one money counter (coins + gems found).
    const bagLines = cryptLootLines(r);
    const notes = trip?.exitNotes(cryptTripBag(r), !!bagLines, true) ?? [];
    const best = wispFloorNote(r.floor, wisps.bestMs);
    if (best) notes.push(best);
    // SURPRISE LADDER V4: the chest that waits at the end, with its odds now and after a fall further down.
    const chest = runChestLine(r, entryPlayer !== null && firstSurprisePending(entryPlayer.seen, 'crypt'), r.floor < r.maxFloors && !runesSealed(r));
    if (chest) notes.push(chest);
    void showExitChoice(h.ui, { floor: r.floor, maxFloors: r.maxFloors, slots: r.bag.slots.length, gold: r.bag.gold + r.bag.gems, notes, card: { bag: r.bag, safe: !!bagLines, goal: trip?.goal(cryptTripBag(r)) ?? null }, stop: { point: stopPoint(r, runesSealed(r), bossLookOf(r).name), hp: r.player.hp, maxHp: r.player.maxHp }, ...(runesSealed(r) && r.runes ? { sealed: { got: r.runes.got, need: r.runes.need } } : {}) }).then((choice) => {
      // CRYPT 10 DEC STAIRS VEIL: going deeper fades to dark first; the new floor fades in under its name (newFloor).
      const go = (): void => {
        halted = false;
        pendingMs = 0;
        input({ t: 'choose_exit', choice });
      };
      if (choice !== 'deeper' || prefersReducedMotion()) return go();
      veilFor(`Floor ${r.floor + 1}`, 'Down the stairs...', 1600);
      window.setTimeout(go, 240);
    });
  }

  /** SURPRISE LADDER V4: the run chest opens beside the avatar once you are back in the room. */
  function openRunChest(s: RunSurprise): void {
    const src = getSurpriseSource(s.source);
    h.surprise?.({
      mode: src.mode, tier: s.tier, carrier: src.carrier, theme: src.theme, loot: s.loot, odds: s.end ? runChestOdds(s.end) : null, first: s.first,
      had: { seen: (id) => s.seenBefore.includes(id), owned: (id) => s.ownedBefore.includes(id) },
      owned: new Set(s.ownedBefore),
      ...(s.extraFloorRoll ? { extraFloorRoll: true } : {}),
      at: null,
    });
  }

  async function finish(result: RunResult, chest: RunSurprise | null): Promise<void> {
    halted = true;
    press = null;
    // A short beat on death before the screen (the flash and shake play).
    // RUN 3D-4 #12: the avatar is knocked down (pose3d 'death') before the screen.
    if (result.status === 'dead') {
      me.c.gesture('death');
      await new Promise((ok) => window.setTimeout(ok, 900));
    }
    gate.clear();
    toast.clear?.();
    const notes = trip?.resultNotes(result, true) ?? [];
    const best = wispFloorNote(result.floor, wisps.bestMs);
    if (best) notes.push(best);
    const player = await api.getPlayer().catch(() => null);
    const wearables = player ? newCryptWearables(entryPlayer, player) : [];
    const trophy = player && skullTrophyHint(result.banked, player.materials);
    if (trophy) notes.push(trophy);
    if (chest) notes.push(`Run chest: ${TIER_WORD[chest.tier]}${chest.extraFloorRoll ? ', with extra for opening every cache' : ''}. It opens when you are back.`);
    // TESTER 19 DEC LIVE L5: an Abandon ends the run as a death (shared step die), so the HUD behind the card read 'hp 0 / 36' as if
    // you died; the run HUD goes before the card on an Abandon.
    if (abandoned) hud.show(false);
    await showRunResult(h.ui, result, h.backTo(), abandoned && result.status === 'dead', notes, wearables, { goal: trip?.goal(result.banked) ?? null, ...(run ? { boss: bossLookOf(run).name } : {}) });
    entryPlayer = null;
    abandoned = false;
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
    blowAt = -Infinity;
    steerer.reset();
    rollAt = -1;
    hurtAt = -9;
    afterStop.length = 0;
    me.c.root.scale.set(1, 1, 1);
    me.c.root.rotation.set(0, me.c.root.rotation.y, 0, 'XYZ');
    mobs.clear();
    dodgeFx.clear();
    fx.clear();
    slash.clear();
    tells.clear();
    cracks.clear();
    blots.clear();
    foeSlash.clear();
    wardFx.clear();
    life.clear();
    shrine.clear();
    runes.clear();
    gateCard.clear();
    wing.clear();
    bossFx.clear();
    traps.clear();
    window.clearTimeout(veilTimer);
    setPropFade(0, { x: 0, z: 0 }, null, { x: 0, z: 1 });
    hud.boss(null);
    for (const c of coins) scene.remove(c.mesh);
    coins.length = 0;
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
    if (chest) openRunChest(chest);
  }

  function steer(at: Screen): void {
    const p = floorPx(at);
    if (!p) return;
    const key = steerCellChange(steerKey, p, DUNGEON_NAV_CELL);
    if (key === null) return;
    steerer.cancelStop();
    steerKey = key;
    input({ t: 'click_point', x: p.x, y: p.y });
  }

  function chestUnder(r: DungeonRun, at: Screen): number | null {
    const list = r.chests
      .filter((c) => !c.opened && fog.seen.has(Math.floor(c.y / U) * r.map.cols + Math.floor(c.x / U)))
      .map((c) => ({ item: c.id, ...screenOf(new THREE.Vector3(c.x / U, 0.3, c.y / U)) }));
    return nearestOnScreen(at, list, CHEST_TAP_PX);
  }

  // A hidden tab pauses the run (the 2D rule); coming back goes on.
  document.addEventListener('visibilitychange', () => {
    if (!active || !run) return;
    if (document.hidden) {
      press = null;
      pauseFight(fight.clearHold, input, () => void api.dungeonPause());
    } else {
      pendingMs = 0;
      gap.back(performance.now()); // the time away is no run time: no blow lands before you see the picture
      void api.dungeonResume();
    }
  });

  let asking = false;
  return {
    get active(): boolean {
      return active;
    },
    camera: rig.camera,
    scene,
    /** The crypt door: straight in, or only the choice of run and food (dailyCryptCard.ts); the key costs 10 gems, free under 10.
     *  `leave` = out of the land you stand on, only once you chose to go in. */
    async askEnter(leave?: () => Promise<void>): Promise<void> {
      if (active || asking) return;
      if (h.busy?.()) return toast('Finish this run first.');
      asking = true; // no card may show: one start at a time
      try {
        const asked = await askCryptRun(api, h.ui, toast, leave);
        if (!asked) return;
        if (!asked.run) return toast('The crypt cannot be entered now.');
        await enter(asked.run, false);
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
        place: 'crypt', potions: p.potions, food: p.food.length, healthy: p.hp >= p.maxHp,
        bag: r.bag.slots.filter(Boolean).length, bagMax: p.bagSlots ?? RUN_BAG_SLOTS,
        drink: () => input({ t: 'drink_potion' }), eat: () => input({ t: 'eat' }), openBag: () => hud.bag(),
      };
    },
    press(at: Screen): boolean {
      const r = run;
      if (!r || halted || r.status !== 'active') return true;
      steerKey = null;
      const thumbs = h.thumbs?.() ?? false;
      const hit = directCryptHit(rayAt(at), [
        ...r.enemies.map(({ id }) => ({ kind: 'enemy' as const, id, root: mobs.modelOf(id) })),
        ...r.chests.filter(c => !c.opened).map(({ id }) => ({ kind: 'chest' as const, id, root: map.chestModel(id) })),
        ...(r.smash?.items ?? []).map(({ id }) => ({ kind: 'smash' as const, id, root: life.modelOf(id) })),
      ]);
      const enemy = hit ? hit.kind === 'enemy' && r.enemies.find(e => e.id === hit.id) : mobs.enemyAt(r, screenOf, at, ENEMY_TAP_PX);
      if (enemy) {
        if (thumbs) return thumbEnemy(r, enemy, at);
        press = { kind: 'enemy', id: enemy.id, at };
        pressBlow();
        foeHold.down(r, enemy.id, performance.now());
        return true;
      }
      // D2 C3: a breakable walks there and breaks it (thumbs with a pushed stick: a red ping, as a chest).
      const box = hit ? (hit.kind === 'smash' ? hit.id : null) : life.under(r, fog.seen, screenOf, at);
      if (box !== null) {
        if (thumbs && stickAim !== null) {
          press = null;
          h.ping?.(at, true);
          return true;
        }
        press = { kind: 'smash', id: box, at };
        return true;
      }
      const chest = hit?.kind === 'chest' ? hit.id : chestUnder(r, at);
      if (chest !== null) {
        // TWO THUMBS: a chest walks there and opens (walk-and-use) only while the stick is idle; a stick push cancels it (stick()).
        if (thumbs && stickAim !== null) {
          press = null;
          h.ping?.(at, true);
          return true;
        }
        press = { kind: 'chest', id: chest, at };
        return true;
      }
      // TWO THUMBS: empty floor never walks on a finger: a small ping only.
      if (thumbs) {
        press = null;
        h.ping?.(at, false);
        return true;
      }
      if (!fightOn(r, (id) => mobs.shown(id)) && knockSolid(r, at)) {
        press = null;
        return true;
      }
      press = { kind: 'walk', id: null, at };
      steer(at);
      return true;
    },
    move(at: Screen): void {
      if (!press) return;
      press.at = at;
      if (press.kind === 'walk') steer(at);
    },
    release(at: Screen, tap: boolean): void {
      const r = run;
      // T15-1: a HOLD on a breakable breaks it too (only while the finger still rests on it).
      if (r && !tap && press?.kind === 'smash' && press.id != null && smashOnRelease(false, press.id, life.under(r, fog.seen, screenOf, at))) {
        input({ t: 'smash', id: press.id });
      }
      if (press?.kind === 'enemy') foeHold.up(tap);
      else if (r && tap && press?.id != null) {
        if (press.kind === 'smash') input({ t: 'smash', id: press.id });
        else if (press.kind === 'chest') {
          const c = r.chests.find((x) => x.id === press!.id);
          // RUN 3D-4 #10: walk to the near side of the chest (inside the rule's open reach), not onto it.
          if (c) {
            const to = chestApproach(r.player, c, CHEST_OPEN_REACH);
            input({ t: 'click_point', x: to.x, y: to.y });
          }
        }
      }
      press = null;
      steerKey = null;
    },
    /** CONTROLS BY PLACE (main.ts, every frame): the stick steers like a held finger on the floor ahead of the avatar; letting go stops. */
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
      stickAim = stickScreenPoint(screenOf(new THREE.Vector3(disp.x / U, 0.3, disp.y / U)), v, STICK_STEER_REACH);
      if (!blowWaits()) steer(stickAim);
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
    frame(dt: number, t: number): void {
      const r = run;
      if (!active || !r) return;
      clockS = t;
      // The blow first, the stick's goal right behind it: the walk goes on in the same frame.
      const bag = bagOpen();
      if (bag && !readingBag) {
        press = null;
        fight.clearHold();
        input({ t: 'attack_release' });
        pendingMs = 0;
      }
      readingBag = bag;
      if (!bag) {
        if (press?.kind === 'enemy') foeHold.step(r, performance.now());
        holdAttack(r);
        steerer.update(performance.now());
      }
      // The run clock takes REAL elapsed time (the frame loop caps dt for the looks, game/frameClock.ts frameDt; on slow frames that
      // would slow the run).
      const realMs = gap.next(performance.now(), dt * 1000);
      // A question over the run ("Abandon run?", "Are you stuck?") stops its clock: nothing hits you while you read.
      const waiting = bag || runWaits();
      if (!halted && !document.hidden && !waiting) {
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
      // RUN 3D-3 #5: draw one tick behind the run clock, interpolated between the two tick positions around it (constant speed).
      const rt = renderClock.step(waiting ? 0 : realMs, r.timeMs, r.carryMs, DUNGEON_TICK_MS);
      const lp = trail.at(rt) ?? r.player;
      disp = { x: lp.x, y: lp.y };
      const kb = knockOffset(hurtAt, hurtDir.x, hurtDir.z, t, KNOCK.hurt);
      const hl = Math.hypot(hitDir.x, hitDir.z) || 1;
      const lunge = knockOffset(lungeAt, hitDir.x / hl, hitDir.z / hl, t);
      if (Math.hypot(disp.x - me.c.pos.x, disp.y - me.c.pos.y) > 0.05) {
        me.c.speed = 1e6;
        me.c.walk([me.c.pos, { ...disp }]);
      }
      me.update(dt, t);
      // 1 JAN: the step into a blow and the knock back only move the picture. They went through walk(), which turns the doll the way it goes:
      // after every blow it stood with its back to the foe.
      me.c.root.position.x += kb.x + lunge.x;
      me.c.root.position.z += kb.z + lunge.z;
      const bend = recoilLean(me.c.root.rotation.y, hurtAt, hurtDir.x, hurtDir.z, t);
      me.c.root.rotation.x = bend.x;
      me.c.root.rotation.z = bend.z;
      // Q9: the roll reads as a quick squash-and-stretch dash (the position comes from the rule's ticks).
      if (rollAt >= 0) {
        const k = (t - rollAt) / ROLL_ANIM_S;
        rollSquash(me.c.root, k);
        if (k >= 1) rollAt = -1;
      }
      const ax = disp.x / U;
      const az = disp.y / U;
      fog.update(r.map, disp, sightPx);
      const seen = (id: number): boolean => mobs.shown(id);
      const fighting = r.status === 'active' && fightOn(r, seen);
      if (!halted && !document.hidden) {
        if (wing.draw(r, fog.seen)) wisps.hide();
        else wisps.draw(r, fog.seen, prefersReducedMotion(), fighting);
      }
      const g = rig.ground();
      // C2 + C3: is a fight on? The camera leans in, the torch burns higher, what stands in the way sinks, messages wait.
      gate.update(performance.now(), fighting);
      const near = r.fight2 ? foesNear(r, seen, CAM_FOE_BLOCKS * U) : [];
      cam = stepFightCam(cam, dt, r.player, near, prefersReducedMotion());
      const lean = camK(cam);
      const base: Focus = { zoom: 1 + (innerWidth < innerHeight ? CAM_ZOOM_PHONE : CAM_ZOOM) * lean, x: cam.x * lean, z: cam.z * lean };
      const g0 = rig.ground();
      const half = (rig.camera.right * focusZoom) / rig.camera.zoom;
      const right = { x: g0.z, z: -g0.x };
      const own = new THREE.Vector3(ax, 0, az).project(rig.camera).x * (half / focusZoom) + (focusAt.x * right.x + focusAt.z * right.z);
      const framed = framePair(base, pairNear(r, (id) => inView(r, id)).map((e) => ({ x: e.x / U - ax, z: e.y / U - az })), right, half, own);
      pairCam = easeFocus(pairCam, { zoom: framed.zoom / base.zoom, x: framed.x - base.x, z: framed.z - base.z }, dt, prefersReducedMotion());
      focusZoom = base.zoom * pairCam.zoom;
      focusAt = { x: base.x + pairCam.x, z: base.z + pairCam.z };
      rig.setFocus(focusZoom, focusAt.x, focusAt.z);
      const mid = near.length > 0 ? { x: near.reduce((a, e) => a + e.x, 0) / near.length / U, z: near.reduce((a, e) => a + e.y, 0) / near.length / U } : null;
      setPropFade(r.fight2 && fighting ? 1 : 0, { x: ax, z: az }, mid, g, dt);
      const calm = !gate.busy(performance.now());
      const picture = viewHalf(rig.camera);
      map.refresh(r, fog.seen, { x: ax, z: az }, g, picture);
      map.setCalm(r.fight2 ? lean : 0);
      map.update(dt, t, fog.seen, { x: ax, z: az }, picture);
      // The small scenery bursts when you walk, roll or strike through it (look only: no loot, no rule).
      const broke = map.breakClutter({ x: ax, z: az }, swung, fog.seen);
      swung = null;
      for (const b of broke) fx.kill(b.tones, b.at, b.at.x - ax, b.at.z - az, prefersReducedMotion(), b.style);
      if (broke.length > 0) h.sfx?.('break', 0.4);
      motes.update(dt, t, { x: ax, z: az }, prefersReducedMotion());
      shade.begin();
      mobs.update(dt, t, r, fog.lit, { x: ax, z: az }, { pos: (id) => mobTrails.at(id, rt), frozen: t < hitStopUntil });
      shade.end();
      fx.fight = fighting;
      if (t >= hitStopUntil) for (const f of afterStop.splice(0)) f();
      dodgeFx.update(t, r, fog.lit, prefersReducedMotion());
      // TWO THUMBS: the facing (stick, else the drawn movement), the ACTION word and the target ring.
      const sp = stickAim ? floorPx(stickAim) : null;
      aim.track(disp, steerer.dir ?? (sp ? { x: sp.x - disp.x, y: sp.y - disp.y } : null));
      const thumbsOn = (h.thumbs?.() ?? false) && r.status === 'active';
      fight.meaning(thumbsOn ? actionLabel(r, false) : null);
      const tgt = thumbsOn ? aim.ringTarget(r, r.timeMs + r.carryMs) : r.status === 'active' ? attackTarget(r) : null;
      const tp = tgt ? (mobTrails.at(tgt.id, rt) ?? tgt) : null;
      // 1 JAN: the mark also without the thumbs scheme: under the foe Hit takes, else round the pot or crate it breaks.
      const pot = r.status !== 'active' || (thumbsOn && useTarget(r)) ? null : smashInReach(r);
      const mark = tp ?? pot;
      ring.show(mark ? { x: mark.x / U, z: mark.y / U } : null, t, prefersReducedMotion());
      // CRYPT 10 DEC LANDMARK WAKE: walking up to the floor's landmark wakes it once: its line, a cool light pillar, and the stairs
      // arrow from then on (the way down before the stairs were seen). Look only.
      if (landmark && !woken && r.status === 'active' && landmarkNear(landmark, disp.x, disp.y, U)) {
        woken = true;
        say(landmarkWhisper(r.seed, r.floor, landmark.kind));
        fx.pillar({ x: landmark.c + 0.5, z: landmark.r + 0.5 }, '#2ce8f5', 1.2);
        h.sfx?.('door');
        haptic('hit');
      }
      // CRYPT 10 DEC BOSS: the first sight of the boss shakes the room and names it; its bar shows while it lives.
      const boss = bossBar(r, (id) => mobs.shown(id));
      if (boss && !bossSeen) {
        bossSeen = true;
        hud.bossHint([`${boss.name} rises! Leave the red circle, then strike.`, elderNews(r)].filter((t) => t !== '').join(' ')); // the Elder on the boss floor is named too
        if (elderNews(r) !== '') audio3d.day('elderRise'); // 19 DEC SOUND
        shake = Math.max(shake, 0.24);
        flashScreen(h.ui, 160, 'hurt');
        haptic('hurt');
      }
      hud.boss(bossSeen ? bossBar(r, () => true) : null);
      fx.loot(mobs.rareDrops(t, prefersReducedMotion()));
      fx.update(dt, { x: ax, z: az });
      slash.update(t, ax, az);
      tells.update(dt, t, r, (id) => mobs.shown(id), (id) => mobTrails.at(id, rt), prefersReducedMotion());
      foeSlash.update(t, foeSlashAt.x, foeSlashAt.z);
      cracks.update(t, prefersReducedMotion());
      blots.update(t, prefersReducedMotion());
      wardFx.update(dt, t, r.player.ward === true, { x: ax, z: az }, prefersReducedMotion());
      shrine.update(t, r, fog.seen, calm);
      runes.update(t, r, fog.seen, prefersReducedMotion());
      gateCard.update(r, calm);
      bossFx.update(dt, r, (id) => mobs.modelOf(id));
      if (thud && clockS >= thud.at) {
        for (const k of [-0.7, 0, 0.7]) fx.puff({ x: thud.x + k, z: thud.z + 0.3 }, '#8b9bb4', prefersReducedMotion());
        audio3d.act('slam', 1.2);
        shake = Math.max(shake, 0.18);
        thud = null;
      }
      traps.update(t, r, fog.seen, prefersReducedMotion());
      life.update(dt, t, r, fog.seen, woken, new Set(r.enemies.filter((x) => x.head).map((x) => x.id)), calm);
      if (r.packs && t - duoAt > 0.3) {
        duoAt = t;
        sayDuo(r);
      }
      // D2 M2 / C5: a sleeper in sight (a bat, a pack that has not woken) breathes a small 'z' now and then.
      if (r.life && !fighting && t - zzzAt > 1.6) {
        zzzAt = t;
        // CRYPT 18 DEC (FIXLIST T15-5, look only): no 'z' from a bat under or beside the Attack / Roll discs (it drifted through them
        // and read as an HUD glitch); the bat sleeps on as before.
        const fb = fight.el.hidden ? null : fight.el.getBoundingClientRect();
        const underDiscs = (p: { x: number; y: number } | null): boolean => !!fb && !!p && fb.width > 0 && p.y > fb.top - 60 && p.x > fb.left - 60 && p.x < fb.right + 60;
        for (const b of r.enemies) {
          if (!foeAsleep(r, b) || !mobs.shown(b.id)) continue;
          const at = enemyPoint(b.id);
          if (!underDiscs(at())) hud.float('z', 'sleep', at);
        }
      }
      const seenStairs = r.map.exit.c >= 0 && fog.seen.has(r.map.exit.r * r.map.cols + r.map.exit.c);
      // The bell offer and its active route have their own directions. Keep the
      // stairs usable, but avoid putting two gold directions over the same room.
      const showStairs = hud.wing.root.hidden && !halted && r.status === 'active';
      hud.arrow(showStairs && (woken || seenStairs), rig.toScreen(new THREE.Vector3(ax, 0.8, az)), rig.toScreen(new THREE.Vector3(r.map.exit.c + 0.5, 0.3, r.map.exit.r + 0.5)), t, r, showStairs && seenStairs);
      // TESTER 4 DEC DAY 3 #6: a corner disc (Potion / Food) over an unopened chest goes see-through and lets the tap through.
      hud.loot(r.chests.filter((c) => !c.opened && fog.seen.has(Math.floor(c.y / U) * r.map.cols + Math.floor(c.x / U))).map((c) => screenOf(new THREE.Vector3(c.x / U, 0.3, c.y / U))));
      torch.position.set(ax + 0.3, 2.7, az + 0.2);
      torch.distance = torchReach * (1 + FIGHT_TORCH_REACH * lean);
      torch.intensity = torchPower * (1 + FIGHT_TORCH * lean) + Math.sin(t * 7) * 0.12 + Math.sin(t * 19) * 0.06;
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]!;
        c.age += dt;
        c.v.y -= 10 * dt;
        c.mesh.position.addScaledVector(c.v, dt);
        c.mesh.rotation.y += dt * 9;
        if (c.mesh.position.y < 0.05) {
          c.mesh.position.y = 0.05;
          c.v.multiplyScalar(0.3);
        }
        // Then the coins fly into the avatar (the gold is already in the run bag).
        if (c.age > 0.55) c.mesh.position.lerp(new THREE.Vector3(ax, 1, az), Math.min(1, dt * 10));
        if (c.age > 0.9) {
          scene.remove(c.mesh);
          coins.splice(i, 1);
        }
      }
      // RUN 3D-1 #5: a tight follow like the mine (the room slack let the avatar sit near the phone's edge).
      rig.update(dt, { x: ax, z: az }, CRYPT_FOLLOW_SLACK * Math.min(1, innerWidth / innerHeight));
      // The fog: dark fades in behind the avatar (the camera's distance to the floor point).
      const dist = rig.camera.position.distanceTo(new THREE.Vector3(ax, 0, az));
      fogged.near = dist - 2;
      fogged.far = dist + 11;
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
      h.popups.update(rig.toScreen(new THREE.Vector3(ax, floatAbove(me.c.headTopY()), az))); // DOLL HEIGHTS
      hud.update(dt);
      if (!worldCovered() && !worldResting()) h.stage.renderer.render(scene, rig.camera);
    },
    calls: () => h.stage.renderer.info.render.calls,
    get run(): DungeonRun | null {
      return run;
    },
    seen: () => fog.seen,
  };
}

export type Crypt3d = ReturnType<typeof setupCrypt3d>;
