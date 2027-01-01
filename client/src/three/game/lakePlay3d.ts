// THE LAKESIDE in 3D play (the 3D port of lakeside/lakesideScreen.ts): the 8 trees (tap or hold to chop: walk next to it, swing at
// the axe cooldown, a shake per hit, a fall, a stump that grows back, from LakesideView), and FISHING (tap the water:
// walk to the cast spot the API picks, cast, the bobber floats, nibbles and goes UNDER on a bite; then the reel. OWNER 25 Dec: the
// player's own doll does it in the world, the bobber lands where you tap, and the reel panel with its lane (fishTouch3d.ts) comes in at the bite:
// hold = the box goes right, let go = it sinks back left). While the line is out a press anywhere on the room is the reel press (press = hook /
// push the box, release = let go), like the pour. The session runs in shared/src/fishing.ts through the GameAPI (fishStart / fishStep / fishStop). No rules here.
// W6 POND (the realm's pond by the tavern): place.pond is the same fishing (bobber dip, reel, fish bar) cast from a pond bank in the
// realm scene: the realm hands it a tap on a water column and its own walk; shared/src/realm/pond.ts picks the bank cell (never water).
import './lakeBait3d.css';
import './fishCalm3d.css';
import { createDoorWatch, matMiddle, OUT_RIGHT, tapsDoorway, type DoorHere } from './doorIntent.ts';
import { bagBait, baitReturned, lastBaitText, recordBagCatch, refreshBagBait, setBagFishRecords } from './bagBait.ts';
import * as THREE from 'three';
import {
  atJetty, AXE_COOLDOWN_MS, bandOdds, getSurpriseSource, escapeText, BASE_CATCH_TYPES, FISH_REEL_FULL, FISH_REEL_START, bobberState, dragRoom, fishTopSpeed, FISH_STREAK_N, CHOP_REACH_PX, FISH_NIBBLE_PULSE_MS, FISH_TICK_MS, PALETTE, RANK_COLORS, fishRecastReady, getCatchType, getMaterialType, isWater, RANK_NAMES, TREE_COUNT, weighInTalkLine, weighInView, type WeighInView,
  isPaletteName, fishBulk, fishPrice, fishWeightG, fishSizeOf, nearestPondCast, pondRoom, onParkGate, paletteColor, pondBobberCell, pondOf, REALM_POND_WATER_TOP, treeAnchor, treeAt, treeStand, type FishInput, type FishUpdate, type FishBait, type FishSession, type GameAPI, type LakesideView, type MaterialId, type Point, type RealmCell, type RealmGrid, type Room,
  nextRod, nextRodLine,
  pageFilledBy,
  type SeenMap,
} from '@pixel-hotel/shared';
import { audio3d } from '../audio/audio3d.ts';
import { topMark } from '../audio/dayCues3d.ts';
import { HoldControl } from '../../input/holdControl.ts';
import { fishNeed, fishSupper } from '../../ui/fishSupper.ts';
import { createFishTouch } from './fishTouch3d.ts';
import { createLakeClock } from './lakeClock.ts';
import { tapOnPlane } from './tapPlane.ts';
import { createReelTrack, type ReelLook } from './fishReel.ts';
import { anglerPose, lineRed, lineTight, type AnglerPhase } from './fishCue.ts';
import { tellOnce } from '../../ui/firstFind.ts';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { lacksTool, offerTool } from './toolTake3d.ts';
import type { Screen } from '../core/input.ts';
import { ball, cyl, mat, reducedMotion, U } from '../kit.ts';
import { leafyTree, treeStump } from '../outdoors/outdoorKit.ts';
import { WATER_Y } from '../outdoors/lakeScene.ts';
import { PIER_BOARD } from '../outdoors/pierBoard.ts';
import { personCue, thingCue } from '../core/cueShapes.ts';
import { cloneWithSnow, parkWinter, snowCover } from '../outdoors/parkWinter3d.ts';
import { heldModel, rodTierOf } from '../people/held3d.ts';
import type { RodTier } from '../fx/toolTiers3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { CAST_LOOSE_MS } from '../people/pose3d.ts';
import { loadFish } from '../fx/fishModels3d.ts';
import { buildFish3d, hangs, heldScale, setupCatchShow3d } from './catchShow3d.ts';
import { catchBadge, threeCasts, threeCastText, type ThreeCastRound } from './threeCasts.ts';
import { catchMoment, RECORD_TUNE, STAR_TUNE, TROPHY_TUNE } from '../outdoors/fishShowCatch3d.ts';
import type { Place3d } from './places3d.ts';
import { guideEvent } from './guideEvents3d.ts';
import { waitImpact } from '../people/strike.ts';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { haptic } from '../core/haptics3d.ts';
import { createParkLife, type ParkLife3d } from '../outdoors/parkLife3d.ts';
import { PARK_SEAT_Y, type ParkSeat } from '../outdoors/parkPlan.ts';
import { onlineLinks } from '../online/onlineLinks.ts';
import { createFightMarks, createFishWater, createRings, createSplash } from './fishWater3d.ts';
import type { OpenRequest } from '../fx/surpriseOpen3d.ts';
import { type Carrier3d, createCarrier3d } from '../fx/surpriseCarrier3d.ts';
import { CHEST_BEHIND, CHEST_DIP, CHEST_REEL_NOTE, CHEST_SHADOW, CHEST_SUNK, chestColor, chestLostText, chestRank, chestReelText } from './fishChestLook.ts';
import { freeHeldCopies, showHeld, showThrough } from '../core/avatarXray3d.ts';
import { createFishLeap } from './fishLeap3d.ts';
import { createOneAtATime, onFreeEscape } from './lineGuards.ts';
import { createFishLine } from './fishLine3d.ts';
import { biteRings, bobberPose, castRecovery, DIVE_RATE, glide, type Glide, RISE_RATE, standAside, fishGlint, NIBBLE_WEIGHT, fightLeapNow, flightElapsed, lineHum, lineSag, openingMove, OPENING_LEAP_MS, pressCounts, rodKick, rodLoad, sagStep, springStep, thrashSplash, type RodSpring } from './fishFeel.ts';
import { createBiteTray } from './biteTray3d.ts';
import { createFishSpots, createWordPop } from './fishSpots3d.ts';
import { castWord, endWord, type FishWord } from './fishSpotLook.ts';
import {
  DIVE_DIP, pondTally, RARE_SHADOW_PLUS, rareInWater, reelNote, reelSide, REEL_SIDE, shadowDistance, shadowLength, shadowOpacity,
  REEL_SHADOW_K, REEL_SHADOW_OPACITY, shadowShimmers, tugBuzz, tugNow,
} from './fishLook.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { CARD_H, catchPoints, crownHides, floatMarker, linePoints, SHOT_TOP, shotFree, stripH, type FishShot } from './fishShot.ts';
import { fishingElapsed } from '../core/calmControls.ts';
import { CATCH_LEAP_MS } from './fishFeel.ts';
import { reelClicks, ROD_FEEL } from './rodFeel.ts';
import { stageOpen } from './stageStore.ts';
import { setLakeSee } from '../outdoors/lakeSee3d.ts';
import { ISO_PITCH, ISO_VIEW_H } from '../core/isoCamera.ts';
import { sessionYaw } from '../core/cameraPrefs.ts';
import { weighInCatchText } from './weighInText.ts';

const SHAKE_MS = 220;
/** The line behind a tree or a hedge: a thin thread, so it stays nearly solid. */
const LINE_THROUGH = 0.95;
const FALL_MS = 520;
const CAST_MS = 420;
/** The body's own fishing poses (people/pose3d.ts). */
const ANGLER: readonly (string | null)[] = ['cast', 'angle', 'bite', 'reel', 'land'];
/** The crank turns this fast on a slack line (radians/s); a tight one is wound slower, and a fish that takes line turns it back. */
const WIND_RATE = 15;
/** The angler stays this far (world units) from the fish at the end of the reel; realm water has no shore rule here, so it comes less far. */
const REEL_NEAR = 1.15;
const REEL_IN_REALM = 0.7;
/** How much bigger the bobber is drawn than its base model (RUN 3D-1 #15). */
const BOBBER_SCALE = 2.1;
/** 25 DEC: a line that comes in without a fish flies back to the rod tip in this time (it used to vanish). */
const HOME_MS = 340;
/** How fast the bobber follows the pull of the fish (glide rate, 1/s). */
const TOW_RATE = 16;
/** The axe stays in the hand this long after a swing. */
const AXE_MS = 900;

type TreeLook = 'tree' | 'stump';
interface Tree3d {
  root: THREE.Group;
  tree: THREE.Group;
  stump: THREE.Group;
  look: TreeLook | null;
  shake: number;
  fall: number;
  size: number;
  /** F1: 1 = solid .. TREE_FADE = see-through (it stands in front of the angler or the bobber); its own materials while under 1. */
  fade: number;
  own: { mesh: THREE.Mesh; solid: THREE.Material | THREE.Material[]; clear: THREE.Material }[] | null;
}

type FishingView = Pick<CameraRig, 'camera' | 'toScreen'>;

export interface Lake3dHooks {
  rig: FishingView;
  api: GameAPI;
  ui: HTMLElement;
  scene: THREE.Object3D;
  me: OwnAvatar3d;
  toast: Toast;
  popups: GainPopups;
  /** The bag and the Book changed. */
  afterChange(): void;
  /** L2e TOWN PARK: stepping onto the park's town gate walks back onto the castle square. Absent = no gate (park off). */
  toTown?(): void;
  /** Nothing open on top: no gate button over the map or a panel. */
  playing?(): boolean;
  /** Same destination as the tavern pin on the travel map. */
  toTavern?(): void;
  /** SURPRISE LADDER V5: a chest landed from the line goes to the shared opening (fx/surpriseOpen3d.ts). */
  surprise?(r: OpenRequest): void;
  /** TESTER 22 DEC #3: a line goes out: the card of the last chest makes room for the fishing bar. */
  castStarted?(): void;
  /** The pet walking with you (outdoors/parkAnimals.ts). */
  petOut?(): string | null;
  /** F1: Settings 'Fishing focus' (asked once per cast); absent = on. */
  frameFishing?(): boolean;
  /** 25 DEC: gets the shaders of `o` ready for `scene` in the background (three compileAsync), so the first cast does not stall. */
  warm?(o: THREE.Object3D, scene: THREE.Object3D): void;
}

const yawTo = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.y - from.y);
/** S2 ONLINE: no seats held by others (solo, outside the live park). */
const NO_SEATS: ReadonlySet<number> = new Set();

interface WaterCast {
  beach?: boolean;
  surfaceY?: () => number;
  scene?: THREE.Object3D;
  at: { x: number; y: number; z: number };
  baited?: boolean;
  stocked?: readonly string[];
  again?: () => void;
}

/** W6: a cast into the realm pond: the realm scene, its grid, where the avatar stands, the tapped water column and the realm's walk. */
export interface PondCast {
  scene: THREE.Object3D;
  grid: RealmGrid;
  /** The avatar's stand cell (ties between bank cells go to the nearer one). */
  from: RealmCell | null;
  water: { x: number; z: number };
  /** Walks the avatar to the bank cell; resolves true on arrival (false: no way there, or the walk was cut). */
  walk(to: RealmCell): Promise<boolean>;
  /** WG5 ANY WATER: the bank cell and the TOP water cell the realm's API picked (realmFish); absent = the W6 pond's own pick. */
  plan?: { spot: RealmCell; bobber: RealmCell };
}

/** A tree's crown (outdoorKit leafyTree): its middle height and radius at scale 1, and how see-through it gets in front of the angler. */
const CROWN_Y = 1.5;
const CROWN_R = 0.72;
const TREE_FADE = 0.14;
/** The same for a tree in front of a player who just walks about: still a tree, with you behind it. */
const TREE_FADE_WALK = 0.35;

export function setupLake3d(h: Lake3dHooks) {
  const { api, me, toast } = h;
  const takeHooks = { api, toast, afterTake: () => h.afterChange() };
  const group = new THREE.Group();
  const HAND_AT = new THREE.Vector3();
  const makeShow = (scene: THREE.Object3D) => setupCatchShow3d({ scene, ui: h.ui, anchor: () => me.c.root.position, headTop: () => me.c.headTopY(), hand: () => me.c.socket('handL').getWorldPosition(HAND_AT) });
  const show = makeShow(h.scene);
  let lake: LakesideView | null = null;
  const clock = createLakeClock();
  let active = false;

  // ---------- Trees ----------
  const trees: Tree3d[] = Array.from({ length: TREE_COUNT }, (_, i) => {
    const a = treeAnchor(i);
    const root = new THREE.Group();
    root.position.set(a.x / U, 0, a.y / U - 0.25);
    root.userData.tree = i;
    const size = 0.95 + (i % 3) * 0.12;
    const tree = leafyTree(size, i);
    const stump = new THREE.Group().add(treeStump());
    root.add(tree, stump);
    group.add(root);
    return { root, tree, stump, look: null, shake: 0, fall: 0, size, fade: 1, own: null };
  });
  // MIDWINTER: snow on the choppable trees and stumps, like the rest of the park (only the park: h.toTown).
  if (h.toTown && parkWinter()) for (const tr of trees) snowCover(tr.root);
  /** F1: eases a tree to see-through (or back). The clear copies of its materials exist only while it is not solid. */
  const fadeTree = (tr: Tree3d, want: number, dtMs: number): void => {
    if (tr.fade === want) return;
    const step = dtMs / 260;
    tr.fade = want < tr.fade ? Math.max(want, tr.fade - step) : Math.min(want, tr.fade + step);
    if (!tr.own) {
      tr.own = [];
      tr.tree.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
        const clear = cloneWithSnow(o.material as THREE.Material);
        clear.transparent = true;
        clear.depthWrite = false;
        tr.own!.push({ mesh: o, solid: o.material, clear });
        o.material = clear;
        o.renderOrder = 3; // after the water (1) and the line (2)
      });
    }
    for (const x of tr.own) x.clear.opacity = tr.fade;
    if (tr.fade < 1) return;
    for (const x of tr.own) {
      x.mesh.material = x.solid;
      x.mesh.renderOrder = 0;
      x.clear.dispose();
    }
    tr.own = null;
  };
  const hidesView = (tr: Tree3d, yaw: number): boolean => {
    const r = tr.root.position;
    const crown = { x: r.x, y: CROWN_Y * tr.size, z: r.z };
    const p = me.c.root.position;
    const at = [{ x: p.x, y: p.y + 0.6, z: p.z }, { x: p.x, y: p.y + 1.7, z: p.z }];
    if (target) at.push({ x: target.x, y: target.y + 0.1, z: target.z }, { x: (p.x + target.x) / 2, y: 0.4, z: (p.z + target.z) / 2 });
    return at.some((q) => crownHides(crown, CROWN_R * tr.size, q, yaw, ISO_PITCH));
  };
  const regrowLeft = (i: number): number | null => clock.regrowLeft(lake?.trees[i]?.regrowInMs ?? null);
  const lookOf = (i: number): TreeLook => {
    const left = regrowLeft(i);
    return left === null ? 'tree' : 'stump'; // no mini tree while it grows back (owner 24 Dec)
  };
  /** WHAT BITES NOW: the small row of shapes while the player stands at the jetty (biteTray3d.ts). */
  const tray = createBiteTray(h.ui);
  const setLake = (v: LakesideView): void => {
    lake = v;
    clock.read(v.fishSpots?.endsInMs);
    spots3d.set(v.fishSpots?.spots);
    tray.set(v.bites ?? []);
  };
  const pickTree = (ray: THREE.Raycaster, ground: Point | null): number | null => {
    // L2e check 9 Dec: three.js rays also hit HIDDEN meshes: a felled tree's hidden crown stood over the water and ate the cast tap
    // ('This tree grows back'). Only a hit whose whole chain is visible counts (the stump still does).
    const shown = (x: THREE.Object3D | null): boolean => {
      for (let p = x; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    let o: THREE.Object3D | null = ray.intersectObjects(trees.map((t) => t.root), true).find((hit) => shown(hit.object))?.object ?? null;
    while (o && o.userData.tree === undefined) o = o.parent;
    if (o) return o.userData.tree as number;
    return ground ? treeAt(ground) : null;
  };

  let axeUntil = 0;
  const walkTo = async (p: Point, then: (() => void) | null = null): Promise<boolean> => {
    const path = await api.walk(p);
    if (!path) return false;
    me.follow(path, then, false);
    return true;
  };
  const near = (i: number): boolean => {
    const a = treeAnchor(i);
    return Math.hypot(me.pos.x - a.x, me.pos.y - a.y) <= CHOP_REACH_PX;
  };

  /** One swing. 'go' = hold on, 'stop' = felled or not choppable, 'walk' = walking to the tree first. */
  const swing = async (i: number): Promise<'go' | 'stop' | 'walk'> => {
    const r = await api.chopTree(i);
    if (!r && (await lacksTool(api, 'axe'))) {
      offerTool(takeHooks, 'axe'); // TOOLS 21 DEC: no axe = one hint with 'Take it', never a dead tap
      return 'stop';
    }
    if (!r) {
      const ok = await walkTo(treeStand(i));
      return ok ? 'walk' : 'stop';
    }
    setLake(r.lakeside);
    if (r.gains.length > 0) h.popups.show(r.gains);
    if (r.kind === 'cooldown') return 'go';
    if (r.kind === 'regrowing') {
      toast('This tree grows back later.');
      return 'stop';
    }
    me.c.face(yawTo(me.pos, treeAnchor(i)));
    me.c.hold('axe');
    // O20: the axe strike; the chop sound and the shake land on its impact.
    await waitImpact(me.c.strike(AXE_COOLDOWN_MS, { tool: 'axe', reduced: prefersReducedMotion() }));
    audio3d.sfx(r.kind === 'felled' ? 'treeFall' : 'chop');
    haptic(r.kind === 'felled' ? 'break' : 'hit'); // HF1
    axeUntil = performance.now() + AXE_MS;
    const t = trees[i]!;
    t.shake = SHAKE_MS;
    if (r.kind === 'felled') {
      guideEvent('tree_chopped');
      t.fall = FALL_MS;
      for (const [id, qty] of Object.entries(r.loot ?? {}) as [MaterialId, number][]) {
        const m = getMaterialType(id);
        if (m.rank !== 'common') toast([{ name: m.name, rank: m.rank }, `! (${RANK_NAMES[m.rank]})`]);
        else if (qty > 0 && id !== 'wood') toast(`+${qty} ${m.name}`);
      }
      h.afterChange();
    }
    return r.kind === 'felled' ? 'stop' : 'go';
  };
  const holdSwing = async (i: number): Promise<'go' | 'stop' | 'walk'> => {
    if (near(i)) return swing(i);
    // A quick tap (the finger is up again): one swing on arrival. A held press swings by itself.
    const ok = await walkTo(treeStand(i), () => { if (active && !hold.repeating && near(i)) void swing(i); });
    if (!ok) {
      toast('There is no way to that tree.');
      return 'stop';
    }
    return 'walk';
  };
  const hold = new HoldControl({
    now: () => performance.now(),
    walking: () => me.c.walking,
    hit: async (t) => (t.kind === 'tree' ? holdSwing(t.index) : 'stop'),
  });

  // ---------- Fishing ----------
  const bar = createFishTouch(h.ui, {
    onHold(on) {
      if (session && (!on || pressCounts(session.phase, landedMs))) queue.push({ t: on ? 'press' : 'release' });
    },
    onStop: () => stopFishing(),
    onStrain() {
      audio3d.fishCue('creak');
      haptic('hurt');
    },
  });
  const marker = document.createElement('div');
  marker.className = 'fish-float-marker';
  marker.hidden = true;
  h.ui.append(marker);
  function updateMarker(rig: FishingView): void {
    // At the bite the float goes under, including its on-screen cue.
    const mark = session && castAge === null && session.phase !== 'bite'
      ? floatMarker(rig.toScreen(bobber.position), innerWidth, innerHeight, rig.camera.zoom, session.phase === 'reel')
      : null;
    marker.hidden = !mark;
    if (!mark) return;
    marker.style.transform = `translate(${mark.x}px, ${mark.y}px)`;
    // The pop rises from the real float, which may be behind the meter. Keep its bottom above the cue.
    if (word.sprite.visible && mark.y > SHOT_TOP + 80) {
      const bottom = rig.toScreen(word.sprite.position).y;
      const pixelsPerUnit = innerHeight * rig.camera.zoom / ISO_VIEW_H;
      word.sprite.position.y += Math.max(0, bottom - mark.y + 18) / (pixelsPerUnit * Math.cos(ISO_PITCH));
    }
  }
  const bobber = new THREE.Group();
  // A real float (25 Dec): white under water, red on top and a short red stick.
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 10, 0, Math.PI * 2, Math.PI * 0.44, Math.PI * 0.56), mat('white').clone()); // never inside the cap: their see-through copies fought
  belly.position.y = 0.03;
  bobber.add(belly);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.073, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), mat('red').clone());
  cap.position.y = 0.03;
  bobber.add(cap);
  cyl(bobber, 0.009, 0.014, 0.1, 'red', 0, 0.11, 0, 8);
  // FISHING LADDER: a better rod has its own float: a bright ring round its middle and a bead on the stick.
  const ringMat = new THREE.MeshStandardMaterial({ roughness: 0.35, emissiveIntensity: 0.35 });
  const floatRing = new THREE.Group();
  floatRing.add(new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 8, 20).rotateX(Math.PI / 2), ringMat));
  floatRing.children[0]!.position.y = 0.036;
  ball(floatRing, 0.024, ringMat, 0, 0.215, 0, 1);
  bobber.add(floatRing);
  const splash = createSplash();
  const rings = createRings();
  const water = createFishWater();
  const marks = createFightMarks();
  group.add(water.ambient);
  // F1 + F2 (owner 14 Dec): the lake's hot spots (rings, circling shadows, bubbles) and the short word over the bobber.
  const spots3d = createFishSpots(WATER_Y);
  group.add(spots3d.group);
  const word = createWordPop();
  /** F1 + F2: the word to pop when the bobber lands (a hot spot, a quick bite). */
  let landWord: FishWord | null = null;
  // RUN 3D-1 #15: the bobber was tiny on a phone: drawn BOBBER_SCALE bigger (the dip and the line follow).
  // BAIT 4 DEC: the bait on the hook: a small bead in the dish's colour hanging under the bobber (seen in the throw and the reel).
  const beadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const bead = ball(bobber, 0.035, beadMat, 0, -0.05, 0, 1);
  bead.visible = false;
  /** The bead for this cast: the dish's icon colour, or hidden (no bait). */
  const baitOn = (dish: string | null): void => {
    bead.visible = dish !== null;
    if (!dish) return;
    const c = getMaterialType(dish as MaterialId).icon?.colors?.[0];
    beadMat.color.set(c && isPaletteName(c) ? paletteColor(c) : '#e4a672');
  };
  bobber.scale.setScalar(BOBBER_SCALE);
  bobber.visible = false;
  const LINE_N = 16;
  // FISHING FEEL 17 DEC: a round thread (fishLine3d.ts), not a 1-pixel GL line: it read as a loose hair on a phone.
  const linePts = new Float32Array(LINE_N * 3);
  const thread = createFishLine(LINE_N);
  const line = thread.mesh;
  line.visible = false;
  // A soft halo on the water round the floating bobber, so it is easy to find on a phone (RUN 3D-1 #15).
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.36, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0, depthWrite: false }));
  halo.visible = false;
  // The line, bobber, rings and halo: their own group, in the lake's group or (W6) moved into the realm scene for a pond cast.
  const fishGroup = new THREE.Group();
  fishGroup.add(bobber, rings.group, halo, line, splash.mesh, marks.group, water.rim, water.one, water.glint, word.sprite);
  // 25 DEC: a tree or a hedge in front stays whole: the line and the bobber show through it.
  showThrough(bobber);
  /** The see-through copies of the bobber: off while it is under water (it showed right through the pond and the pier). */
  const bobberGhosts: THREE.Object3D[] = [];
  bobber.traverse((o) => {
    if (o.userData.xray) bobberGhosts.push(o);
  });
  showHeld(line, LINE_THROUGH);
  /** The see-through copies draw over their own part: they take its colour along (the line stayed cream under a hard pull, found 27 Dec). */
  const sameColour = (root: THREE.Object3D, own: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial): void => root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.userData.xray) return;
    for (const m of [o.material].flat() as (typeof own)[]) {
      m.color = own.color;
      if ('emissive' in m && 'emissive' in own) m.emissive = own.emissive;
    }
  });
  sameColour(line, thread.material);
  sameColour(floatRing, ringMat);
  /** AFTER A TOO EARLY PULL: how much the float lights up (castRecovery); its materials are its own. */
  const lit = [belly, cap].map((m) => m.material as THREE.MeshStandardMaterial);
  sameColour(belly, lit[0]!);
  sameColour(cap, lit[1]!);
  const glowFloat = (k: number): void => {
    for (const m of lit) m.emissive.set(0xffe9b0).multiplyScalar(k);
  };
  // FISHING FEEL 17 DEC: the fish breaking the surface (fight leaps, the catch flying out to the angler) and the rod's bend spring.
  const leap = createFishLeap();
  fishGroup.add(leap.group);
  let rod: RodSpring = { x: 0, v: 0 };
  /** FISHING LADDER: the rod of this cast (rodFeel.ts), and the one line about the next step: told once a visit, on a catch card with room. */
  let tier: RodTier = 'starter';
  let feel = ROD_FEEL.starter;
  let rodNext: string | null = null;
  let rodTold = false;
  // SURPRISE LADDER V5: the chest on this line, riding under the bobber in the reel (its tier shows before it opens).
  let chest3d: Carrier3d | null = null;
  let chestAge = 0;
  const dropChest = (): void => {
    if (!chest3d) return;
    fishGroup.remove(chest3d.root);
    chest3d.dispose();
    chest3d = null;
  };
  let lastLeapAt = -1e9;
  let wakeMs = 0;
  const LINE_CALM = new THREE.Color(ROD_FEEL.starter.line);
  const LINE_TAUT = new THREE.Color(0xe43b44);
  /** How tight the line is (fishCue.ts lineTight: the body's lean, eased for the eye), how red the line is (the rule's tension, as on the panel), and the held press. */
  let tight = 0;
  let red = 0;
  /** How far the fish is in (0..1 between the hook and the hands; below 0 it takes line), eased. */
  let inFrac = 0;
  /** The catch is in the air to the hand: the rod stays up and the line still holds it. */
  let landing = false;
  // The drifting shadows swim over the lake's water cells (cell centres, world units).
  {
    const cells: { x: number; z: number }[] = [];
    for (let r = 0; r < 12; r++) for (let c = 0; c < 18; c++) {
      const p = { x: (c + 0.5) * U, y: (r + 0.5) * U };
      // Only cells with water all round (never a shadow on the bank or under the pier).
      if ([[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].every(([dx, dy]) => isWater({ x: p.x + dx!, y: p.y + dy! }))) cells.push({ x: p.x / U, z: p.y / U });
    }
    water.setWater(cells, WATER_Y);
  }
  group.add(fishGroup);

  let session: FishSession | null = null;
  /** Where the bobber floats (world units, at the water surface): the lake's plan.bobber or the pond's water column. */
  let target: THREE.Vector3 | null = null;
  let surfaceY: (() => number) | undefined;
  /** W6: the catch show of the realm scene for a pond cast (the lake one lives in the room scene). */
  let pondShow: ReturnType<typeof setupCatchShow3d> | null = null;
  let pondScene: THREE.Object3D | null = null;
  let inPond = false;
  let beachCast = false;
  /** This line is in the park's river, not in the pond (its shore and depth rules do not count). */
  let river = false;
  let casting = false;
  /** Whether realmFish took the bait. Lake and home pond casts read the bag directly. */
  let castBaited: boolean | null = null;
  let castStocked: readonly string[] = [];
  const stepping = createOneAtATime();
  let acc = 0;
  let queue: FishInput[] = [];
  /** The reel's ticks, read back smoothly (fishReel.ts), and the session time of the last answer. */
  const track = createReelTrack();
  let steppedMs = 0;
  let earlyAt: number | null = null;
  let castAge: number | null = null;
  /** Ms since the bobber landed; null = it is still in the air. */
  let landedMs: number | null = null;
  const castReady = (): boolean => fishRecastReady(earlyAt, performance.now());
  /** SMOOTH 25 DEC: how deep the bobber is pulled down and how far it is towed (world units), gliding; ms since the bite; and a line that
   *  comes in empty: from where and how long ago. */
  const REST: Glide = { x: 0, v: 0 };
  let sink = REST;
  let towX = REST;
  let towZ = REST;
  let biteAge = -1;
  let homing: { from: THREE.Vector3; age: number } | null = null;
  /** The rod of this line: something else in the hand meanwhile (the axe) stays there when the line is home. */
  let rodInHand: THREE.Object3D | null = null;
  /** R21-FISH-2: ms since the last nibble, whether this cast nibbled, and the drawn sag. */
  let nibbleAge = 1e9;
  let nibbled = false;
  let sag = 0.18;
  let gen = 0;
  /** F2: the same water once more ('Cast again'); F1: the fishing view is on for this cast, and the camera's yaw this frame. */
  let again: (() => void) | null = null;
  let frameFishing = true;
  let camYaw = 0;
  let lateGains: FishUpdate['gains'] = [];
  const nowShow = (): ReturnType<typeof setupCatchShow3d> => (inPond && pondShow ? pondShow : show);
  let roundLine: ThreeCastRound | null = null;
  function finishRound(caught: FishUpdate['caught'], chest: boolean): ThreeCastRound | null {
    const result = threeCasts.finish(roundLine, caught, chest);
    roundLine = null;
    return result;
  }
  // FISHING 10 Dec (look only): the fish's last reel mood (a new burst = a tug), where its shadow comes from (radians round the bobber),
  // the pond's Book tally line and the best sizes so far (the catch card says what the old best was).
  let prevMood: string | undefined;
  /** F3: how far (world units) the fish may pull the bobber to each side and outward before the pier or the bank. F4: ms since the hook. */
  let pull = { left: REEL_SIDE, right: REEL_SIDE, out: REEL_SIDE, in: 0 };
  let hookAge = 1e9;
  let openLeap = false;
  let shadowFrom = 0;
  /** F-C WEIGH-IN TALK: the view the park strollers talk from (read with the Book). */
  let weighView: WeighInView | null = null;
  let bestCm: Record<string, number> = {};
  let pondFound: { found: number; total: number } | null = null;
  let bookSeen: SeenMap = {};

  type SupperCard = { id: string; add: (recipe: string, lead?: string) => void };
  function retryAction(round: ThreeCastRound | null) {
    if (!round?.done) return undefined;
    const cast = gen, place = inPond ? pondScene : parkRoom;
    return {
      label: 'Retry',
      guarded: true,
      run() {
        if (cast !== gen || casting || session) return;
        if (inPond ? !realmOn || place !== pondScene : !active || place !== parkRoom) return;
        const next = threeCasts.retry(round);
        if (next) toast('Three casts - ' + next.target.name + '. Tap water to cast.');
      },
    };
  }
  /** The angler's pose and face for this moment (the same words another player's doll can be drawn from). */
  function fishPose(phase: AnglerPhase): void {
    const p = anglerPose(phase, reducedMotion());
    me.c.setMood(p.mood);
    if (me.c.gestureNow !== p.gesture) me.c.gesture(p.gesture);
  }
  /** The bobber at the rod tip goes, with its ready light. */
  function stopHoming(): void {
    homing = null;
    bobber.visible = false;
    bobber.scale.setScalar(BOBBER_SCALE);
    glowFloat(0);
  }
  /** The rod goes out of the hands (the catch is shown, or there was none). */
  function putRodAway(empty = true): void {
    landing = false;
    stopHoming();
    line.visible = false;
    me.c.bendHeld(null, 0);
    if (ANGLER.includes(me.c.gestureNow)) me.c.gesture(null);
    me.c.setMood('neutral');
    rod = { x: 0, v: 0 };
    if (empty) me.c.hold(null);
  }
  /** `landed` = the catch flies in on the line; `empty` = nothing on it: the bobber comes home first. */
  function endFishing(card?: SupperCard, landed = false, empty = false): void {
    // A stopped line still spends its reserved try. An interrupted walk has no reservation.
    if (roundLine) {
      const stopped = finishRound(null, session?.chest != null);
      if (stopped) toast(threeCastText(stopped), retryAction(stopped));
    }
    // Bait was paid at cast time. Cancelling or missing doesn't change the bag again.
    if (card) void refreshBait(card);
    session = null;
    target = null;
    surfaceY = undefined;
    casting = false;
    stepping.clear();
    acc = 0;
    queue = [];
    track.clear();
    castAge = null;
    marker.hidden = true;
    bar.show(false, landed);
    guideEvent('line_in');
    bobber.visible = empty;
    line.visible = empty;
    water.place(null, 0, 0, 0);
    bar.note('');
    prevMood = undefined;
    red = 0;
    bead.visible = false;
    dropChest();
    if (empty) {
      homing = { from: bobber.position.clone(), age: 0 };
      fishPose('wait');
    } else if (!landed) putRodAway();
  }
  function stopFishing(): void {
    if ((landing || homing) && !session && !casting) {
      leap.clear();
      putRodAway();
    }
    if (!session && !casting) return;
    gen++;
    void api.fishStop();
    leap.clear();
    endFishing();
  }
  onFreeEscape(window, () => !nowShow().busy && (h.playing?.() ?? true), () => {
    if (active || inPond) stopFishing();
  });

  const tapWater = async (p: Point): Promise<void> => {
    const cast = (): void => void (active && !session && !casting && tapWater(p));
    if (!castReady()) return;
    const plan = await api.castAt(p);
    if (!plan && (await lacksTool(api, 'rod'))) return offerTool({ ...takeHooks, goOn: cast }, 'rod'); // TOOLS 21 DEC
    if (!plan) return toast('There is no way to the water there.');
    const my = beginCast(at3(plan.bobber, WATER_Y));
    inPond = false;
    again = cast;
    group.add(fishGroup);
    // Already on the spot: cast at once. The path still names it, and a route of no length never arrives (people/gait.ts: 0 px left = speed 0).
    const there = Math.hypot(me.pos.x - plan.spot.x, me.pos.y - plan.spot.y) < 1;
    me.follow(there ? plan.path.slice(0, 1) : plan.path, () => {
      if (my !== gen) return;
      faceLine(yawTo(plan.spot, plan.bobber));
      startSession(my);
    }, false);
  };

  let realmOn = false;
  async function refreshBait(card?: SupperCard): Promise<void> {
    const cast = gen;
    if (!active && !realmOn) return;
    const inv = await api.getInventory();
    if (!active && !realmOn) return;
    if (card && cast === gen) {
      const recipe = fishSupper(card.id, inv.materials);
      const need = recipe ? null : fishNeed(card.id, inv.materials);
      if (recipe) card.add(recipe);
      else if (need) card.add(need, 'Almost: ');
    }
    refreshBagBait(inv.materials);
    void readBook();
  }
  /** FISHING 10 Dec: the Book's pond tally and the best sizes (for the wait line and the catch card). */
  async function readBook(): Promise<void> {
    const p = await api.getPlayer();
    pondFound = pondTally(p.seen);
    bookSeen = p.seen;
    weighView = weighInView(p.seen, Date.now());
    const next = stageOpen('workshop') ? nextRod(p.gear, (id) => p.materials[id] ?? 0) : null;
    rodNext = next && nextRodLine(next);
    bestCm = {};
    for (const [id, cm] of Object.entries(p.biggest ?? {})) bestCm[id] = cm;
    for (const [id, r] of Object.entries(p.fishRecords ?? {})) bestCm[id] = Math.max(bestCm[id] ?? 0, r.cm);
    setBagFishRecords(bestCm);
  }

  /** 25 DEC: the first cast froze the picture for half a second while the shaders of the rod, the float and the splash were made. They are made
   *  ready once per scene, in the background, as soon as the player is at the water (three compileAsync); the rod stays, so they are kept. */
  let warmFor: THREE.Object3D | null = null;
  const warmRod = heldModel('rod', true);
  if (warmRod) showHeld(warmRod);
  function warmUp(): void {
    let top: THREE.Object3D = me.c.root;
    while (top.parent) top = top.parent;
    if (!h.warm || warmFor === top || session || casting) return;
    warmFor = top;
    const all = new THREE.Group();
    const seen: [THREE.Object3D, boolean][] = [];
    fishGroup.traverse((o) => seen.push([o, o.visible]));
    for (const [o] of seen) o.visible = true;
    if (warmRod) all.add(warmRod);
    h.warm(fishGroup, top);
    h.warm(all, top);
    for (const [o, v] of seen) o.visible = v;
    h.warm(top, top); // and what the fishing view brings into the picture (the garden round the pond, a stroller)
  }

  /** The fish of this line as it will be held up (its see-through copy too): the shaders are made while the bobber floats, not at the catch. */
  let fishReady: THREE.Object3D | null = null;
  async function warmFish(s: FishSession): Promise<void> {
    const type = getCatchType(s.catchId);
    if (s.chest || type.kind !== 'fish') return;
    await loadFish(s.catchId).catch(() => undefined); // its model comes in now, unseen
    if (!h.warm || session !== s) return;
    const was = fishReady;
    fishReady = buildFish3d(s.catchId, type.icon.colors);
    showHeld(fishReady);
    h.warm(fishReady, warmFor ?? h.scene);
    if (was) freeHeldCopies(was); // the shapes never reached the card
  }

  /** The angler turns to the line, a little across it (standAside): the rod is seen from its side. */
  function faceLine(yaw: number): void {
    me.c.face(yaw + standAside(yaw, camYaw));
  }

  /** The line goes out toward `spot` (world, on the water): the rod in the hand, the bar waits. Returns the cast's generation. */
  function beginCast(spot: THREE.Vector3, stocked: readonly string[] = []): number {
    const my = ++gen;
    castStocked = stocked;
    beachCast = false;
    river = false;
    target = spot;
    surfaceY = undefined;
    casting = true;
    show.close();
    pondShow?.close();
    frameFishing = h.frameFishing?.() ?? true;
    h.castStarted?.();
    landing = false;
    stopHoming();
    sink = towX = towZ = REST;
    biteAge = -1;
    bar.show(true);
    me.c.hold('rod', true); // FISHING FEEL 17 DEC: the bendable rod
    rodInHand = me.c.heldModel;
    if (rodInHand) showHeld(rodInHand);
    tier = rodTierOf(me.c.shapeOf('rod'));
    feel = ROD_FEEL[tier];
    LINE_CALM.set(feel.line);
    bar.rod(tier);
    floatRing.visible = feel.ring !== null;
    if (feel.ring !== null) ringMat.emissive.copy(ringMat.color.set(feel.ring));
    audio3d.sfx('cast');
    return my;
  }

  /** At the cast spot: the API starts the session (the lake rules; W6: the pond type when standing on a pond bank). */
  function startSession(my: number): void {
    // GP3-9: the picked bait goes with every cast (lake, pond, realm water; a realmFish cast already took it, fishStart then returns the running line).
    const use = bagBait();
    const paysHere = use && castBaited === null;
    baitOn(castBaited === false ? null : (use?.dish ?? null));
    castBaited = null;
    const round = threeCasts.round;
    void api.fishStart(use).then((s) => {
      // A late answer may already have spent the dish even if the line was cancelled.
      if (s && paysHere) h.afterChange();
      if (my !== gen) return;
      casting = false;
      if (!s) {
        if (use) void refreshBait();
        return endFishing();
      }
      // The same hook accepts a lake cast or the running realm line. Never count the walk or a refusal.
      roundLine = threeCasts.accept(round);
      session = s;
      audio3d.sfx('splash');
      acc = 0;
      queue = [];
      track.clear();
      steppedMs = 0;
      bar.chest(s.chest ?? null);
      // FISHING 10 Dec: the fish that will come (its shadow's size and shimmer) and the pond's Book tally (the lake only: realm water
      // has its own table and its own hint).
      if (s.chest) water.castLook(CHEST_SHADOW[s.chest], chestColor(s.chest), true); // V5: a square shadow, in the tier colour above Bronze
      else fishShadow(s, 1);
      window.setTimeout(() => my === gen && session && warmFish(s), 900); // after the throw, well before the first bite
      dropChest();
      shadowFrom = openWaterSide();
      pull = pullRoom();
      hookAge = 1e9;
      openLeap = false;
      prevMood = undefined;
      landWord = inPond || river ? null : castWord(s);
      guideEvent('line_out'); // the very first time the frog says how it goes
      landedMs = null;
      if (s.bait) void tellLastBait(s.bait, my);
      castAge = reducedMotion() ? 0 : -CAST_LOOSE_MS; // the rod goes back first, the line leaves with the whip
      if (castAge < 0) fishPose('cast'); // it ends in the waiting pose
      inFrac = 0;
      tight = 0;
      nibbled = false;
      nibbleAge = 1e9;
    });
  }

  /** 1 JAN: the last portion went on the hook: said now, or the next casts quietly have none. */
  async function tellLastBait(dish: string, my: number): Promise<void> {
    const left = (await api.getInventory()).materials[dish as MaterialId] ?? 0;
    if (left <= 0 && my === gen && session) toast(lastBaitText(dish));
  }

  /** The shadow of this line's catch; a rare fish has its own outline, rim and glint (RARE IN THE WATER). */
  function fishShadow(s: FishSession, k: number): void {
    const color = PALETTE[RANK_COLORS[s.rank]] ?? null;
    water.castLook(shadowLength(s.cm) * k, shadowShimmers(s.rank) ? color : null, false, color && rareInWater(s) ? { id: s.catchId, color } : null);
  }

  /** FISHING 10 Dec: the side the fish's shadow comes from (radians off "straight out" from the angler): at the lake the first side with
   *  open water all the way (never from under the pier or across the bank); in realm water a random side near straight out. */
  function openWaterSide(): number {
    const rnd = (Math.random() - 0.5) * 1.2;
    if (inPond || river || !target) return rnd;
    const p = me.c.root.position;
    const base = Math.atan2(target.z - p.z, target.x - p.x);
    for (const off of [rnd, 0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
      const a = base + off;
      if ([0.4, 1, 1.7].every((d) => isWater({ x: (target!.x + Math.cos(a) * d) * U, y: (target!.z + Math.sin(a) * d) * U }))) return off;
    }
    return rnd;
  }

  /** F3: the bobber's room to each side and outward at this spot (the lake; realm water keeps the full pull). */
  function pullRoom(): typeof pull {
    if (!target) return { left: REEL_SIDE, right: REEL_SIDE, out: REEL_SIDE, in: 0 };
    const p = me.c.root.position;
    const l = Math.hypot(target.x - p.x, target.z - p.z) || 1;
    const near = Math.max(0, l - REEL_NEAR);
    if (inPond || river) return { left: REEL_SIDE, right: REEL_SIDE, out: REEL_SIDE, in: Math.min(near, REEL_IN_REALM) };
    const ox = (target.x - p.x) / l;
    const oz = (target.z - p.z) / l;
    const at = { x: target.x * U, y: target.z * U };
    const room = (x: number, y: number, far = REEL_SIDE): number => dragRoom(at, { x, y }, far * U) / U;
    return { left: room(oz, -ox), right: room(-oz, ox), out: room(ox, oz), in: room(-ox, -oz, near) };
  }

  /** The hooked fish jumps clear of the water beside the bobber (never toward the pier: the side with room). */
  function fightLeap(s: FishSession): void {
    if (reducedMotion() || s.cm === null || leap.busy) return;
    lastLeapAt = performance.now();
    const want = s.fishFace === 'right' ? 1 : -1;
    const side = (want > 0 ? pull.right : pull.left) >= 0.5 ? want : pull.right >= pull.left ? 1 : -1;
    const me3 = me.c.root.position;
    const ox = bobber.position.x - me3.x;
    const oz = bobber.position.z - me3.z;
    const ol = Math.hypot(ox, oz) || 1;
    audio3d.fishCue('leap', 0.4);
    splash.burst(bobber.position, 0.8);
    leap.fight({ x: bobber.position.x, y: target?.y ?? bobber.position.y, z: bobber.position.z }, { x: (-oz / ol) * side, z: (ox / ol) * side }, shadowLength(s.cm), s.rank, (at) => {
      splash.burst(at, 1);
      audio3d.fishCue('leap', 0.7);
    });
  }

  /** W6: a tap on a pond water column in the realm: walk to the nearest bank cell (never the water), face the water, cast. */
  const tapPond = (o: PondCast): void => {
    if (!castReady()) return;
    const spot = o.plan?.spot ?? nearestPondCast(o.grid, o.from, o.water);
    const bob = o.plan?.bobber ?? (spot ? pondBobberCell(o.grid, spot, o.water) : null);
    if (!spot || !bob) return toast('There is no way to the water there.');
    if (session || casting) stopFishing();
    const y = (o.plan ? o.plan.bobber.y : pondOf(o.grid).level) + REALM_POND_WATER_TOP;
    const my = beginCast(new THREE.Vector3(bob.x + 0.5, y, bob.z + 0.5));
    inPond = true;
    again = () => {
      if (realmOn && pondScene === o.scene && !session && !casting) tapPond(o);
    };
    if (pondScene !== o.scene) {
      pondShow?.dispose();
      pondShow = makeShow(o.scene);
      pondScene = o.scene;
    }
    o.scene.add(fishGroup);
    void o.walk(spot).then((ok) => {
      if (my !== gen) return;
      if (!ok) {
        toast('There is no way to the water there.');
        return stopFishing();
      }
      const p = me.c.root.position;
      faceLine(Math.atan2(bob.x + 0.5 - p.x, bob.z + 0.5 - p.z));
      startSession(my);
    });
  };

  /** REALM WATER 3D: the API already started a cast at realm water (realmFish 'cast'; the avatar stands on the bank): the line flies to
   * `at` (world, on the water surface) and the session runs with the lake rules (api.fishStart returns the running session). */
  const castAtWater = (o: WaterCast): void => {
    const my = beginCast(new THREE.Vector3(o.at.x, o.at.y, o.at.z), o.stocked);
    beachCast = !!o.beach;
    surfaceY = o.surfaceY;
    again = o.again ?? null;
    castBaited = o.baited ?? null;
    if (!o.scene) {
      // The park's own river: the lake place fishes on (its show, its fishing view), only the pond's shore rules are off.
      inPond = false;
      river = true;
      group.add(fishGroup);
    } else {
      inPond = true;
      if (pondScene !== o.scene) {
        pondShow?.dispose();
        pondShow = makeShow(o.scene);
        pondScene = o.scene;
      }
      o.scene.add(fishGroup);
    }
    const p = me.c.root.position;
    faceLine(Math.atan2(o.at.x - p.x, o.at.z - p.z));
    startSession(my);
  };

  /** The reel now, between the rule's ticks. */
  const reelNow = (): ReelLook | null => track.at(steppedMs + acc);

  /** SURPRISE LADDER V5: a landed chest opens beside the angler with the shared opening and card (the rules already paid it). */
  const openChest = (g: NonNullable<FishUpdate['surprise']>): void => {
    const src = getSurpriseSource(g.source);
    me.c.gesture('cheer', 900);
    haptic('catch');
    h.surprise?.({
      mode: src.mode, tier: g.tier, carrier: src.carrier, theme: src.theme, loot: g.loot, odds: bandOdds(src), first: g.first,
      had: { seen: (id) => g.seenBefore.includes(id), owned: (id) => g.ownedBefore.includes(id) },
      owned: new Set(g.ownedBefore),
      at: null,
    });
    if (!h.surprise) toast(`${chestReelText(g.tier).split('!')[0]} landed!`);
    void readBook();
    h.afterChange();
  };

  const apply = (s: FishSession, caught: FishUpdate['caught'], baitBack?: string, weighIn?: FishUpdate['weighIn'], chestLeft = 0, find?: FishUpdate['find']): void => {
    session = s.phase === 'done' ? null : s;
    const round = s.phase === 'done' ? finishRound(caught, s.chest != null) : null;
    const progress = round ? ' · ' + threeCastText(round) : '';
    steppedMs = s.timeMs + s.carryMs;
    if (s.phase === 'reel') {
      track.push(s.timeMs, { fishPos: s.fishPos, boxPos: s.boxPos, boxSize: s.boxSize, fill: s.fill, tension: s.tension ?? 0 });
      audio3d.reel(s.fill);
    }
    if (s.phase !== 'reel') bar.set(s.phase);
    // FISHING 10 Dec: a new burst in the reel is a tug on the line (a light buzz).
    if (s.phase === 'reel') {
      // D3: every strain move buzzes in its own weight (a dash a tick, a heavy pull longer, a dive the hardest).
      if (tugNow(prevMood, s.fishMood)) {
        haptic(s.fight ? tugBuzz(s.fishMood) : 'tug');
        // FISHING FEEL 17 DEC: the tug SHOWS and SOUNDS: the rod snaps down, the line sings, the water thrashes, a dash may leap clear.
        rod.v += rodKick('tug');
        audio3d.fishCue('zing', s.tension ?? 0.4);
        const wet = thrashSplash(s.fishMood);
        if (wet > 0) splash.burst(bobber.position, wet);
        if (fightLeapNow(prevMood, s.fishMood, performance.now() - lastLeapAt, Math.random())) fightLeap(s);
      }
      prevMood = s.fishMood;
    }
    const at = bobber.position;
    for (const e of s.events) {
      audio3d.fish(e.t);
      if (e.t === 'bite') {
        rod.v += rodKick('bite');
        // 25 DEC THE BITE IS IN THE WORLD: the bobber is pulled under in a crown of water with rings that keep coming (biteRings), the line and the
        // rod go tight, the angler starts, the reel comes in alight. No "!", no word and no flash.
        biteAge = 0;
        audio3d.fishCue('plunge');
        splash.burst(MARK_AT.copy(at).setY(target?.y ?? at.y), 1.15);
        haptic('bite'); // HF1: through the one helper (was a raw 40 ms buzz that ignored the Vibration switch)
      } else if (e.t === 'hooked') {
        // FISHING FEEL 17 DEC: THE STRIKE: the rod whips back, the line zings tight.
        rod.v += rodKick('hooked');
        hookAge = 0; // F4: the fish shows how it fights (openingMove)
        openLeap = s.fight === 'dart';
        if (s.fight === 'dive') audio3d.fishCue('plunge');
        if (!s.chest) fishShadow(s, REEL_SHADOW_K);
        audio3d.fishCue('strike');
        biteAge = -1;
        MARK_AT.copy(at).setY(target?.y ?? at.y);
        splash.burst(MARK_AT, e.perfect ? 1.3 : 0.9);
        rings.add(MARK_AT);
        if (e.perfect) word.show('perfect', MARK_AT); // F2
        bar.note(s.chest ? CHEST_REEL_NOTE : reelNote(s.rank, s.fishPower ?? 1, s.fight));
        bar.set('reel');
        if (s.chest && !chest3d) {
          // V5: the chest comes up under the bobber, in its tier's own shape.
          chest3d = createCarrier3d('chest', s.chest);
          chestAge = 0;
          fishGroup.add(chest3d.root);
        }
        haptic('tug');
      } else if (e.t === 'nibble') {
        if (target) rings.add(target, 'small', 0xffffff, rareInWater(s) && !s.chest ? NIBBLE_WEIGHT[s.rank] : 1);
        nibbleAge = 0;
        nibbled = true;
        rod.v += rodKick('nibble');
        audio3d.fishCue('nibble');
      } else if (e.t === 'caught') {
        // FISHING FEEL 17 DEC: the catch flies out of the water to the angler (glowing from rare up), a ring in the rank colour.
        audio3d.fishCue('landed', 0, e.chest ? chestRank(e.chest) : e.rank);
        if (reducedMotion()) {
          leap.clear();
          continue;
        }
        // A heavy fish throws up more water, and a second wall of it a moment later.
        const heavy = e.chest || e.cm === null ? 0.4 : fishBulk(fishWeightG(e.id, e.cm) ?? 0);
        splash.burst(at, 0.9 + heavy * 1.3);
        if (heavy > 0.55) window.setTimeout(() => splash.burst(at, heavy * 1.6), 110);
        MARK_AT.copy(at).setY(target?.y ?? at.y);
        rings.add(MARK_AT, 'wide', e.chest ? (chestColor(e.chest) ?? '#ffffff') : e.rank === 'common' ? '#ffffff' : (PALETTE[RANK_COLORS[e.rank]] ?? '#ffffff'), 1.3);
        rings.add(MARK_AT);
        fishGroup.updateWorldMatrix(true, false);
        // To where it is held up: beside the head (a small one), over it (a big one).
        const small = hangs(e.id, e.cm);
        me.c.root.updateWorldMatrix(true, false);
        const hand = fishGroup.worldToLocal(me.c.root.localToWorld(new THREE.Vector3(small ? -0.5 : 0, small ? 1 : 1.75, 0.15)));
        if (e.cm !== null) {
          leap.landed({ x: at.x, y: target?.y ?? at.y, z: at.z }, hand, shadowLength(e.cm), e.rank, e.chest ? null : buildFish3d(e.id, getCatchType(e.id).icon.colors), heldScale(e.id, e.cm));
          landing = true;
          fishPose('land');
        }
      } else if (e.t === 'escaped') {
        if (baitBack !== undefined) {
          baitReturned(baitBack);
          h.afterChange(); // the bag and the hotbar count it again
        }
        rod.v += rodKick('escaped');
        splash.burst(at, e.snapped ? 1 : 0.6);
        if (e.snapped) haptic('hurt');
        if (s.chest) toast(chestLostText(s.chest, e.snapped ? 'snapped' : 'escaped', chestLeft, baitBack !== undefined) + progress, retryAction(round)); // V5: nothing lost
        else toast(escapeText(s, e.snapped === true, baitBack !== undefined) + progress, retryAction(round)); // F-E: the one that got away; BAIT KEPT
      } else if (e.t === 'missed') {
        toast((s.chest ? chestLostText(s.chest, 'missed', chestLeft) : 'Too slow: the bobber came back up.') + progress, retryAction(round));
      }
      else if (e.t === 'early') {
        toast((nibbled ? 'Only a nibble!' : 'Too early!') + ' Cast again when the float lights up. Tap when it sinks.' + progress, retryAction(round));
        earlyAt = performance.now();
      }
    }
    if (s.phase !== 'done') return;
    let supper: SupperCard | undefined;
    if (caught) {
      const type = getCatchType(caught.id);
      const cast = gen;
      const lakeRoom = parkRoom;
      // D14 (outdoors/fishShowCatch3d.ts): size stars, the near-record line, the hold-up pose and the record fanfare.
      const moment = catchMoment(caught.id, caught.rank, caught.cm, bestCm[caught.id] ?? 0);
      audio3d.sfx('catch');
      const trophy = caught.trophy && (caught.trophy.won || caught.record || caught.trophy.perfect) ? caught.trophy : undefined; // the same length again is a normal good fish
      if (trophy) window.setTimeout(() => audio3d.tune(TROPHY_TUNE), 260);
      else if (moment.fanfare) window.setTimeout(() => audio3d.tune(RECORD_TUNE), 260);
      haptic('catch'); // HF1
      // FISHING 10 Dec: the card's last line: the old best a record beat, or the Book tally a first catch of this pond raised.
      const old = bestCm[caught.id] ?? 0;
      const inBase = BASE_CATCH_TYPES.some((c) => c.id === caught.id);
      const badge = catchBadge(round, caught.id, Date.now());
      // F-C: a weigh-in mark (or this week's best) leads the card's last line.
      const weighText = weighInCatchText(weighIn);
      const paidMark = topMark(weighIn);
      if (paidMark) window.setTimeout(() => audio3d.day('weighIn', paidMark), 500); // 19 DEC SOUND: after the catch sting
      const filled = caught.recordKind === 'first' ? pageFilledBy(bookSeen, caught.id) : null; // THE FISH BOOK: the sixth of its page
      const star = find === 'drowned_star';
      const detail = find === 'merrow_scale' ? 'A merrow scale came up with it! The fishmonger trades for these.' : weighText ? weighText : filled ? `${filled.name} is full! Look in your Book.` : caught.recordKind === 'record' && old > 0 ? `Old best: ${old} cm`
        : caught.recordKind === 'first' && !inPond && !river && inBase && pondFound ? `New in your Book (${Math.min(pondFound.total, pondFound.found + 1)} of ${pondFound.total} here)`
        : caught.recordKind === 'first' ? 'New in your Book!' : moment.closeLine ?? (badge && old > 0 ? `Your best: ${old} cm` : '');
      const extra = castStocked.includes(caught.id) ? `You stocked this species! ${detail}`.trimEnd() : detail;
      recordBagCatch(caught.id, caught.cm, old);
      const step = !round && !extra && !rodTold ? rodNext : null;
      if (step) rodTold = true;
      if (caught.cm !== null) bestCm[caught.id] = Math.max(old, caught.cm);
      // F2 THE CATCH IS ONE MOMENT: the fish flies in, the angler turns to the camera and holds it up, and one card says everything.
      const recast = again;
      const fish = type.kind === 'fish';
      if (star) window.setTimeout(() => { audio3d.tune(STAR_TUNE); haptic('catch'); }, 420);
      const add = nowShow().show(star ? {
        // THE DROWNED STAR (29 Dec): one catch in a thousand. The fish waits in the gain chips: this moment is the star's.
        id: 'drowned_star', rank: 'legendary', cm: null, treasure: { name: 'Drowned Star', line: 'It fell into the water before there was a town, and it still shines.' }, extra: 'The fishmonger can put it on a rod. Or keep it.', holdMs: 14_000,
        ...(recast ? { again: recast } : {}),
        held: (on) => {
          if (!on) {
            if (me.c.gestureNow === 'holdup') me.c.gesture(null);
            if (cast === gen) putRodAway();
            if (lateGains.length > 0) h.popups.show(lateGains);
            lateGains = [];
            return;
          }
          landing = false;
          line.visible = false;
          me.c.bendHeld(null, 0);
          leap.clear();
          if (me.c.walking) return putRodAway();
          me.c.face(camYaw);
          me.c.gesture('holdup');
        },
      } : {
        id: caught.id, badge, rank: caught.rank, cm: caught.cm, record: caught.record, ...(caught.recordKind ? { recordKind: caught.recordKind } : {}),
        ...(trophy ? { trophy } : {}), ...(extra ? { extra } : {}), ...(round ? { note: threeCastText(round) } : step ? { note: step } : fish && caught.cm !== null && !trophy ? { note: `The fishmonger pays ${fishPrice(caught.id, fishSizeOf(type, caught.cm))} gems.` } : {}), stars: moment.stars, holdMs: moment.holdMs + (trophy ? 3500 : 0),
        delayMs: caught.cm !== null && !reducedMotion() ? CATCH_LEAP_MS[caught.rank] : 0,
        ...(recast ? { again: recast } : {}),
        ...(active && !inPond && fish && h.toTavern ? {
          tavern: () => {
            if (active && !inPond && parkRoom === lakeRoom && cast === gen && !casting && !session) h.toTavern?.();
          },
        } : {}),
        held: (on) => {
          if (!on) {
            if (me.c.gestureNow === 'holdup' || me.c.gestureNow === 'showfish') me.c.gesture(null);
            if (cast === gen) putRodAway();
            if (lateGains.length > 0) h.popups.show(lateGains);
            lateGains = [];
            return;
          }
          landing = false;
          line.visible = false;
          me.c.bendHeld(null, 0);
          if (me.c.walking) return putRodAway();
          me.c.face(camYaw);
          if (!fish) me.c.gesture('cheer', 900);
          else if (hangs(caught.id, caught.cm)) fishPose('hold');
          else me.c.gesture('holdup');
        },
      });
      if (!star) tellOnce(caught.id); // the card shows its name and picture, no toast after it
      if (fish && !star) supper = { id: caught.id, add };
      if (!supper) void readBook();
      // The jetty's row: what was new is known now.
      if (active && !inPond) void api.getLakeside().then((v) => active && setLake(v));
      h.afterChange();
    }
    if (round && !caught && (s.outcome === 'caught' || s.outcome === 'cancelled')) toast(threeCastText(round), retryAction(round));
    const landed = caught !== undefined && caught !== null;
    endFishing(supper, landed, !landed && s.outcome !== 'caught');
  };

  /** Where the fight is now without its side pull: the focus moves as the fish comes in. */
  const fightAt = (): THREE.Vector3 => {
    const p = me.c.root.position;
    const t = target!;
    const l = Math.hypot(t.x - p.x, t.z - p.z) || 1;
    const k = (pull.in * Math.max(0, inFrac)) / l;
    return FIGHT_AT.set(t.x + (p.x - t.x) * k, t.y, t.z + (p.z - t.z) * k);
  };
  const FIGHT_AT = new THREE.Vector3();
  const at3 = (p: Point, y: number): THREE.Vector3 => new THREE.Vector3(p.x / U, y, p.y / U);
  /** The rod tip in the fish group's space (where the line, bobber and spot live). FISHING 14 Dec: read from the rod model in the hand
   *  (its tip marker, this frame's pose), so the line stays on the rod while the avatar turns, stands on the pier or in the realm; it was
   *  a guessed point 0.75 ahead at a fixed height 1.55 in the avatar parent's space, which floated off the rod (and off the realm's
   *  ground height). Fallback without the rod model: above the avatar's root, in world space too. */
  const tipW = new THREE.Vector3();
  const BEND_TO = new THREE.Vector3();
  const MARK_AT = new THREE.Vector3();
  const LINE_END = new THREE.Vector3();
  const rodTip = (): THREE.Vector3 => {
    if (!me.c.heldTip(tipW)) {
      me.c.root.updateWorldMatrix(true, false);
      me.c.root.localToWorld(tipW.set(-0.12, 1.2, 0.5));
    }
    fishGroup.updateWorldMatrix(true, false);
    return fishGroup.worldToLocal(tipW.clone());
  };
  /** FISHING FEEL 17 DEC: `sag` hangs the slack line (fishFeel lineSag); `strain` 0..1 makes a taut line hum sideways (lineHum). */
  const drawLine = (from: THREE.Vector3, to: THREE.Vector3, sag: number, strain = 0, t = 0): void => {
    // Sideways = across the line on the water (x/z).
    const lx = to.x - from.x;
    const lz = to.z - from.z;
    const ll = Math.hypot(lx, lz) || 1;
    for (let i = 0; i < LINE_N; i++) {
      const k = i / (LINE_N - 1);
      const hum = strain > 0 ? lineHum(strain, k, t) : 0;
      // A hanging line: the sag is deepest a little past the middle (the rod tip is higher than the bobber).
      const drop = Math.sin(k * Math.PI) * (1 - 0.25 * Math.cos(k * Math.PI)) * sag;
      linePts[i * 3] = from.x + lx * k - (lz / ll) * hum;
      linePts[i * 3 + 1] = from.y + (to.y - from.y) * k - drop;
      linePts[i * 3 + 2] = from.z + lz * k + (lx / ll) * hum;
    }
    thread.set(linePts, strain);
    line.visible = true;
  };

  const updateFishing = (dtMs: number, t: number): void => {
    if (landedMs !== null) landedMs += dtMs;
    warmUp();
    bar.turn(dtMs);
    nibbleAge += dtMs;
    const rareOne = session !== null && !session.chest && rareInWater(session);
    const heavy = session && rareOne ? NIBBLE_WEIGHT[session.rank] : 1;
    rings.update(dtMs);
    splash.update(dtMs);
    word.update(dtMs, active && !inPond && frameFishing ? 0.55 : 1);
    leap.update(dtMs, t);
    const s = session;
    if (!s || !target) {
      halo.visible = false;
      marks.group.visible = false;
      if (landing && leap.busy) {
        // The fish comes flying on the line, the rod still loaded.
        rod = springStep(rod, 0.8 * feel.bend, dtMs, feel);
        me.c.bendHeld(fishGroup.localToWorld(BEND_TO.copy(leap.group.position)), rod.x);
        thread.material.color.copy(LINE_CALM);
        drawLine(rodTip(), leap.group.position, 0.02);
      } else if (homing) {
        // Nothing on it: the bobber swings back to the rod tip, then the rod goes away.
        homing.age += dtMs;
        const k = Math.min(1, homing.age / HOME_MS);
        // Pulled up too early: it hangs at the tip until the next cast can go, then it lights up once.
        const wait = earlyAt === null ? null : castRecovery(performance.now() - earlyAt, reducedMotion());
        glowFloat(wait?.glow ?? 0);
        bobber.scale.setScalar(BOBBER_SCALE * (wait?.swell ?? 1));
        const e = k * k * (3 - 2 * k);
        rod = springStep(rod, 0, dtMs, feel);
        me.c.bendHeld(fishGroup.localToWorld(BEND_TO.copy(bobber.position)), rod.x);
        const tip = rodTip();
        bobber.position.lerpVectors(homing.from, tip, e);
        bobber.position.y += Math.sin(e * Math.PI) * 0.35 - 0.2 * e;
        for (const g of bobberGhosts) g.visible = true;
        red *= Math.exp(-dtMs / 80);
        thread.material.color.copy(LINE_CALM).lerp(LINE_TAUT, red);
        drawLine(tip, LINE_END.copy(bobber.position).setY(bobber.position.y + 0.14 * BOBBER_SCALE), 0.12 * (1 - e));
        const swapped = me.c.heldModel !== rodInHand;
        if (swapped || (k >= 1 && !wait) || me.c.walking) putRodAway(!swapped);
      } else if (!casting) line.visible = false;
      return;
    }
    if (surfaceY) target.y = surfaceY();
    const spot = target;
    const wy = spot.y;
    const st = bobberState(s);
    // R21-FISH-2: the halo marks a FLOATING bobber: it goes with the bobber at the bite.
    halo.visible = castAge === null && s.phase === 'wait';
    if (halo.visible) {
      halo.position.set(spot.x, wy + 0.008, spot.z);
      halo.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 3) * 0.15;
    }
    // FISHING 10 Dec: "out" from the angler (ox, oz: the shadow comes from out there) and sideways (-oz, ox: the reel pulls that way).
    const me3 = me.c.root.position;
    let ox = spot.x - me3.x;
    let oz = spot.z - me3.z;
    const ol = Math.hypot(ox, oz) || 1;
    ox /= ol;
    oz /= ol;
    marks.update(s.phase === 'reel' && !s.chest ? s.fight : undefined, hookAge, spot, { x: ox, z: oz }, reducedMotion());
    let y = wy + Math.sin(t * 2.2) * 0.012;
    const pose = bobberPose(st.look, nibbleAge, st.underFrac, reducedMotion(), heavy);
    // SMOOTH 25 DEC: down and up, and to the side, always a glide: nothing jumps between two moments.
    let deep = pose.drop * BOBBER_SCALE;
    if (s.chest && st.look === 'under' && deep > 0) deep += CHEST_DIP; // V5: a chest pulls the bobber deeper
    if (biteAge >= 0) {
      const was = biteAge;
      biteAge += dtMs;
      if (deep > 0) for (let n = biteRings(was, biteAge); n > 0; n--) rings.add(spot);
    }
    let dx = 0;
    let dz = 0;
    let jx = 0;
    let jz = 0;
    let strain = 0;
    if (st.look === 'reel') {
      // The fish pulls the bobber side to side with the bar's fish (the bar and the water tell the same story), thrashing harder and
      // the line reddening the further it is from the box.
      const r = reelNow();
      tight += (lineTight(s) - tight) * (1 - Math.exp(-dtMs / 70));
      red += (lineRed(r?.tension ?? 0) - red) * (1 - Math.exp(-dtMs / 90));
      strain = tight;
      const winding = bar.pressed && !reducedMotion();
      const wound = me.c.wind;
      me.c.wind += (dtMs / 1000) * (winding ? WIND_RATE * (1 - 0.65 * tight) : reducedMotion() ? 0 : -WIND_RATE * 0.3 * Math.min(1, Math.abs(s.fishVel) / 40));
      if (reelClicks(wound, me.c.wind, feel.clickEvery) > 0) audio3d.rodClick(tier);
      // The catch bar is the way in: the fish comes to the bank as it fills and takes line when it empties.
      const fill = ((r?.fill ?? FISH_REEL_START) - FISH_REEL_START) / (FISH_REEL_FULL - FISH_REEL_START);
      inFrac += (Math.max(-0.4, fill) - inFrac) * (1 - Math.exp(-dtMs / 160));
      hookAge += dtMs;
      const open = openingMove(reducedMotion() ? undefined : s.fight, hookAge);
      if (openLeap && hookAge >= OPENING_LEAP_MS) {
        openLeap = false;
        fightLeap(s);
      }
      const want = (r ? reelSide(r.fishPos) * REEL_SIDE : 0) + open.side;
      const side = Math.max(-pull.left, Math.min(pull.right, want));
      const out = Math.min(pull.out, open.out + Math.max(0, -inFrac)) - pull.in * Math.max(0, inFrac);
      const jit = 0.02 + 0.05 * strain;
      dx = -oz * side + ox * out;
      dz = ox * side + oz * out;
      jx = Math.sin(t * 13) * jit;
      jz = Math.cos(t * 11) * jit;
      y += Math.sin(t * 11) * (0.02 + 0.02 * strain);
      deep = Math.max(s.fishMood === 'dive' ? DIVE_DIP : 0, open.dip); // D3: a diver yanks the bobber under
      if (r) bar.reel(r);
      // FISHING FEEL 17 DEC: a fish on the move leaves a little wake at the bobber (faster = more often and bigger).
      wakeMs -= dtMs;
      const speed = Math.abs(s.fishVel) / Math.max(1, fishTopSpeed(s.rank, s.fishPower ?? 1));
      if (wakeMs <= 0 && speed > 0.25) {
        splash.burst(bobber.position, 0.2 + 0.4 * Math.min(1, speed));
        wakeMs = 420 - 220 * Math.min(1, speed);
      }
    }
    sink = glide(sink, deep, dtMs, deep > sink.x ? DIVE_RATE : RISE_RATE);
    towX = glide(towX, dx, dtMs, TOW_RATE);
    towZ = glide(towZ, dz, dtMs, TOW_RATE);
    y -= sink.x;
    const under = sink.x > 0.1 * BOBBER_SCALE;
    for (const g of bobberGhosts) g.visible = !under;
    // The bobber sways on a nibble (bobberPose) and rocks while the fish pulls.
    bobber.rotation.z = st.look === 'reel' ? Math.sin(t * 7) * (0.15 + 0.25 * strain) : Math.sin(t * 1.7) * 0.06 + pose.tilt + sink.x * 0.5;
    bobber.visible = true;
    // FISHING FEEL 17 DEC: the rod bends toward the line by its load (a spring: twitches, yanks and the strike's whip ease out).
    rod = springStep(rod, castAge !== null ? 0 : rodLoad(st.look, strain, s.fishMood) * feel.bend, dtMs, feel);
    if (st.look === 'reel' && red > 0.7) audio3d.fishCue('creak'); // the line's own tension: it creaked too when the box was only past the fish
    // The body fishes along; another gesture (an emote, the catch) goes first.
    const doing = me.c.gestureNow;
    me.c.pull = strain;
    const free = doing === null || (ANGLER.includes(doing) && (doing !== 'cast' || castAge === null));
    if (free) fishPose(st.look === 'reel' ? 'reel' : st.look === 'under' ? 'bite' : 'wait');
    me.c.bendHeld(fishGroup.localToWorld(BEND_TO.copy(bobber.position)), rod.x);
    const tip = rodTip();
    if (castAge !== null) {
      castAge += dtMs;
      const k = Math.min(1, Math.max(0, castAge / CAST_MS));
      bobber.position.lerpVectors(tip, spot, k);
      bobber.position.y += Math.sin(k * Math.PI) * 0.9;
      if (k >= 1) {
        castAge = null;
        landedMs = 0;
        rings.add(spot);
        splash.burst(spot, landWord ? 0.8 : 0.45);
        if (landWord) word.show(landWord, spot);
        landWord = null;
      }
    } else bobber.position.set(spot.x + towX.x + jx, y, spot.z + towZ.x + jz);
    if (chest3d) {
      // V5: the chest rides just behind the bobber, low in the water, rocking with the pull.
      chestAge += dtMs;
      const cr = chest3d.root;
      cr.visible = st.look === 'reel';
      cr.position.set(bobber.position.x + ox * CHEST_BEHIND, wy - CHEST_SUNK + Math.sin(t * 2.6) * 0.02, bobber.position.z + oz * CHEST_BEHIND);
      cr.rotation.set(reducedMotion() ? 0 : Math.sin(t * 5) * 0.08 * (1 + strain), Math.atan2(-ox, -oz), reducedMotion() ? 0 : Math.cos(t * 4) * 0.06);
      chest3d.lie(chestAge, reducedMotion());
    }
    // THE fish's shadow (fishWater3d): it closes in while the line waits, darts at a nibble, sits under the bobber at the bite and
    // swims with the bar's fish in the reel. Yaw of a heading (hx, hz) = atan2(-hz, hx).
    if (castAge === null) {
      const dist = shadowDistance(s.phase, s.waitMs, s.nibbleMs / FISH_NIBBLE_PULSE_MS);
      const a = Math.atan2(oz, ox) + shadowFrom + Math.sin(t * 0.7) * 0.25 * Math.min(1, dist);
      const sx = bobber.position.x + Math.cos(a) * dist;
      const sz = bobber.position.z + Math.sin(a) * dist;
      const right = s.fishFace === 'right' ? 1 : -1;
      const yaw = s.phase === 'reel' ? Math.atan2(-ox * right, -oz * right) : Math.atan2(sz - bobber.position.z, bobber.position.x - sx);
      const clear = s.phase === 'reel' ? REEL_SHADOW_OPACITY : shadowOpacity(dist) + (rareOne ? RARE_SHADOW_PLUS : 0);
      water.place(new THREE.Vector3(sx, wy, sz), yaw, clear, t, rareOne ? fishGlint(s.rank, t * 1000, reducedMotion()) : undefined);
    } else water.place(null, 0, 0, t);
    thread.material.color.copy(LINE_CALM).lerp(LINE_TAUT, red);
    // Under water the line ends at the surface.
    const end = LINE_END.copy(bobber.position);
    end.y = Math.max(end.y + 0.14 * BOBBER_SCALE, castAge === null ? wy : -Infinity);
    sag = castAge !== null ? 0.18 : sagStep(sag, lineSag(st.look, tip.distanceTo(end), strain), st.look, dtMs);
    drawLine(tip, end, sag, red, t);
    acc += castAge !== null && s.phase === 'wait' ? flightElapsed(s.waitMs - acc, dtMs) : fishingElapsed(s.phase, dtMs);
    if (stepping.busy) return;
    const inputs = queue.splice(0);
    const dt = acc;
    acc = 0;
    const my = gen;
    stepping.run(() => api.fishStep(inputs, dt), (u) => {
      if (my !== gen) return;
      if (!u) return endFishing();
      // V5: a chest's loot flies out of the opening itself. F2: what came with a catch pops up when its card closes (the fish itself is on it).
      if (u.caught) lateGains = u.gains.filter((g) => (u.find === 'drowned_star' ? g.itemId !== u.find : g.itemId !== u.caught!.id || g.rank !== 'common'));
      else if (u.gains.length > 0 && !u.surprise) h.popups.show(u.gains);
      const ew = endWord(u.streak, FISH_STREAK_N); // F2: this catch filled the streak: the next bite comes quick
      if (ew) word.show(ew, bobber.position.clone());
      apply(u.session, u.caught, u.baitBack, u.weighIn, u.chestLeft, u.find);
      if (u.surprise) openChest(u.surprise);
      if (u.pondRenown) toast(u.pondRenown.text); // WG8b: a record from your own pond
    });
  };

  /** L2e: the park as entered (the gate's cells). The gate is a door (DOOR INTENT, doorIntent.ts): a tap on the gateway, the door
   *  button on it, or the stick pushed out through it; walking over it never leaves. */
  let parkRoom: Room | null = null;
  const gateWatch = createDoorWatch();
  const GATE: DoorHere = { key: 'park-gate', out: OUT_RIGHT, label: 'Back to the square', go: () => h.toTown?.() };
  /** L2e S2: the park's townsfolk, ducks and benches (park on only), and the bench seat the avatar is on or walking to. */
  let life: ParkLife3d | null = null;
  let bench: { seat: ParkSeat; index: number; sat: boolean } | null = null;
  const seatPx = (s: ParkSeat): Point => ({ x: s.x * U, y: s.z * U });
  const leaveBench = (): void => {
    bench = null;
    life?.claim(null);
  };
  /** S2: a tap on a park bench: walk to the cell in front of the seat, step onto it and sit (look only; the API keeps the floor cell). */
  const tapBench = async (ray: THREE.Raycaster): Promise<boolean> => {
    const pick = life?.pickBench(ray) ?? null;
    if (!pick) return false;
    if (!pick.seat || pick.index === null) {
      toast('This bench is full.');
      return true;
    }
    if (bench?.sat && bench.index === pick.index) return true;
    if (casting || session) stopFishing();
    const seat = pick.seat;
    const index = pick.index;
    const stand = { x: seat.stand.x * U, y: seat.stand.z * U };
    const path = await api.walk(stand);
    const end = path?.[path.length - 1];
    if (!path || !end || Math.hypot(end.x - stand.x, end.y - stand.y) > U) {
      toast('There is no way to that bench.');
      return true;
    }
    bench = { seat, index, sat: false };
    life?.claim(index);
    me.follow([...path, seatPx(seat)], () => {
      if (bench?.index !== index) return;
      // S2 ONLINE: the seat index goes along, so a live park sends it as a FIXED seat (onlineTile3d seatUidAt).
      me.sit(Object.assign(seatPx(seat), { index }), seat.yaw, PARK_SEAT_Y);
      bench.sat = true;
    }, true);
    return true;
  };

  const place: Place3d & {
    press(s: Screen, ray: THREE.Raycaster, ground: Point | null): boolean;
    move(s: Screen, ray: THREE.Raycaster, ground: Point | null): void;
    release(): void;
    readonly fishing: boolean;
    /** A fish is on the line (the bite, the reel, the thumb's moment after the catch), here or at realm water. */
    readonly reeling: boolean;
    /** A quick tap that did not come through press(): a tap on the line while one is out. False = no line. */
    tapLine(): boolean;
    /** Redirect an approach to the river without interrupting an active line or catch. */
    cancelCastWalk(): boolean;
    waterAt(p: Point | null): boolean;
    /** 3D STICK IN ROOMS: the stick or the keys moved the avatar: a cast or a reel stops (the player walked away). */
    walkedAway(): void;
    /** S2 ONLINE (e2e, debug): who holds each park bench seat (folk index, -2 me, -3 another player, -1 nobody); null outside the park. */
    parkSeatOwners(): readonly number[] | null;
    /** F1: the fishing view on the angler and the bobber, or on the held-up catch (fishShot.ts); null = none, or switched off. */
    shot(): FishShot | null;
    /** e2e / debug: the line's phase and the bobber (world) while a session runs; null otherwise. */
    fishDebug(): { phase: string; x: number; y: number; z: number; waitMs: number; fight?: string; tension?: number; mood?: string; catchId: string; chest: string | null; biteMs: number; nibbleMs: number; boxPos: number; boxVel: number; fishPos: number } | null;
    /** W6 POND: the realm's hook (see the header). */
    readonly pond: {
      /** A line is out or on its way from a pond bank. */
      readonly fishing: boolean;
      /** A tap on a pond water column (getCell = R_WATER): walk to the bank, cast with the lake rules. */
      tap(o: PondCast): void;
      bait(): FishBait | undefined;
      /** A premature tap expires immediately, even if the player stays at the bank. */
      ready(): boolean;
      /** Realm water already started its own fishing session. No `scene` = the park's own river (woods/parkWood3d.ts). */
      castAt(o: WaterCast): void;
      /** While a pond line is out a press anywhere is the reel press; true = claimed (the realm must not punch or walk). */
      press(): boolean;
      release(): void;
      /** Per realm frame (dt s, t s). */
      update(dt: number, t: number, rig?: FishingView): void;
      /** The rod is out or the catch is held up there: the doll is drawn as in the park (showHeld). */
      readonly inHand: boolean;
      /** Leaving the realm, the stick moved, Escape: the line comes in. */
      stop(): void;
    };
  } = {
    shade: true,
    pond: {
      get fishing() {
        return inPond && (session !== null || casting || nowShow().quiet);
      },
      get inHand() {
        return inPond && (session !== null || casting || homing !== null || nowShow().busy);
      },
      tap: (o) => tapPond(o),
      bait: bagBait,
      ready: castReady,
      castAt: (o) => castAtWater(o),
      press() {
        if (inPond && nowShow().quiet) return true; // F2: still the reeling thumb
        if (!inPond || !session) return false;
        bar.water(true);
        return true;
      },
      release() {
        if (inPond && session) bar.water(false);
      },
      update(dt, t, rig) {
        if (!realmOn) { realmOn = true; void refreshBait(); }
        if (inPond) camYaw = sessionYaw();
        pondShow?.update(dt * 1000, t, camYaw);
        if (inPond) updateFishing(dt * 1000, t);
        if (inPond && session) updateMarker(rig ?? h.rig);
      },
      stop() {
        if (inPond) stopFishing();
        beachCast = false;
        // Pond frames stop outside the island. Remove the card and its pointer listener now.
        pondShow?.dispose();
        pondShow = null;
        pondScene = null;
        if (!active) realmOn = false;
      },
    },
    get fishing() {
      return session !== null || casting || (active && show.quiet);
    },
    get reeling() {
      return (session !== null && session.phase !== 'wait') || nowShow().quiet;
    },
    tapLine() {
      if (!session) return false;
      bar.water(true);
      bar.water(false);
      return true;
    },
    cancelCastWalk() {
      if (!casting || !me.c.walking || session || show.quiet) return false;
      stopFishing();
      return true;
    },
    parkSeatOwners: () => life?.owners() ?? null,
    fishDebug: () => (session && target ? { phase: session.phase, x: bobber.position.x, y: bobber.position.y, z: bobber.position.z, waitMs: session.waitMs, fight: session.fight, tension: session.tension, mood: session.fishMood, catchId: session.catchId, chest: session.chest ?? null, biteMs: session.biteMs, nibbleMs: session.nibbleMs, boxPos: session.boxPos, boxVel: session.boxVel, fishPos: session.fishPos } : null),
    shot() {
      if (!frameFishing || !(inPond ? beachCast : active)) return null;
      const p = me.c.root.position;
      const cut = reducedMotion();
      const card = nowShow();
      if (card.busy) return { angler: p, points: catchPoints(p, card.overHead, card.long), free: shotFree(innerWidth, innerHeight, CARD_H), cut };
      if (homing && !me.c.walking) return { angler: p, points: linePoints(p, homing.from), free: shotFree(innerWidth, innerHeight, stripH(innerHeight)), cut }; // the same picture until the bobber is home
      if (!target || me.c.walking) return null;
      return { angler: p, points: linePoints(p, fightAt()), free: shotFree(innerWidth, innerHeight, stripH(innerHeight)), cut };
    },
    walkedAway() {
      if (active && !show.quiet) show.close();
      if (active && (session !== null || casting)) stopFishing();
      // S2: up from a park bench by the stick or the keys: step back onto the floor cell first (the stick then steers from there).
      if (bench) {
        const b = bench;
        leaveBench();
        if (b.sat && me.c.seated) me.c.walk([{ ...me.pos }, { x: b.seat.stand.x * U, y: b.seat.stand.z * U }]);
      }
    },
    waterAt(p) {
      return p !== null && treeAt(p) === null && isWater(p);
    },
    async enter(room: Room) {
      if (room.kind !== 'lakeside') return;
      active = true;
      parkRoom = room;
      gateWatch.reset();
      rodTold = false;
      document.body.classList.add('in-lake3d'); // the letter envelope waits out of sight here (updateLetter3d.css)
      h.scene.add(group);
      // L2e S2: the park's life (townsfolk, ducks, sittable benches) while the park is on (the gate hook says so).
      life?.dispose();
      life = null;
      bench = null;
      if (h.toTown) {
        life = createParkLife(pondRoom(room), Math.floor(Date.now() / 86_400_000), { weighInLine: (seed) => weighInTalkLine(weighView, seed), me: () => ({ x: me.pos.x / U, z: me.pos.y / U }), ...(h.petOut ? { petOut: h.petOut } : {}) });
        group.add(life.group);
      }
      for (const t of trees) t.look = null;
      setLake(await api.getLakeside());
      void refreshBait();
    },
    leave() {
      if (!active) return;
      stopFishing();
      hold.stop();
      gateWatch.reset();
      active = false;
      life?.dispose();
      life = null;
      bench = null;
      document.body.classList.remove('in-lake3d');
      tray.frame(false, 0);
      show.close();
      for (const tr of trees) fadeTree(tr, 1, 1e9);
      setLakeSee(null);
      h.scene.remove(group);
    },
    press(_s, ray, ground) {
      if (!active) return false;
      if (show.quiet) return true; // F2: the reeling thumb after the catch does nothing yet
      if (session) {
        bar.water(true);
        return true;
      }
      if (casting) return false;
      const i = pickTree(ray, ground);
      if (i === null || regrowLeft(i) !== null) return false;
      hold.start({ kind: 'tree', index: i });
      return true;
    },
    move(_s, ray, ground) {
      if (!hold.repeating) return;
      const i = pickTree(ray, ground);
      if (i !== null && regrowLeft(i) === null) hold.retarget({ kind: 'tree', index: i });
    },
    release() {
      if (session) bar.water(false);
      hold.stop();
    },
    cues() {
      if (!active || !parkRoom) return [];
      const out = trees.flatMap((_, i) => {
        const a = treeAnchor(i);
        return lookOf(i) === 'tree' ? [thingCue(`tree:${i}`, a.x / U, a.y / U, 0.5, 1.7, 'axe', { quiet: true })] : [];
      });
      for (const p of life?.folkAt() ?? []) out.push(personCue(`folk:${p.who}`, p, 'talk', { quiet: true }));
      if (h.toTown) out.push(thingCue('pier-board', PIER_BOARD.x, PIER_BOARD.z, 0.42, 1.3, 'read', { quiet: true }));
      return out;
    },
    tap(ray, ground) {
      if (!active) return false;
      if (show.quiet) return true;
      const i = pickTree(ray, ground);
      if (i !== null) {
        const left = regrowLeft(i);
        if (left !== null) toast(`Regrows in ${Math.max(1, Math.ceil(left / 60_000))} min.`);
        return true;
      }
      // L2e S2: a park bench (it stands outside the walk area, so only its tap box finds it).
      if (life && life.pickBench(ray)) {
        void tapBench(ray);
        return true;
      }
      const wet = tapOnPlane(ray, WATER_Y); // the water lies lower than the floor: the bobber lands under the finger
      if (wet && place.waterAt(wet)) {
        if (casting) stopFishing();
        void tapWater(wet);
        return true;
      }
      // Tapping elsewhere while the line waits to be cast: the walk is cancelled.
      if (casting) stopFishing();
      // L2e: a tap on the gate while standing on it (arrived there with the line in) goes back to the square.
      if (ground && h.toTown && parkRoom && onParkGate(parkRoom, ground) && onParkGate(parkRoom, me.pos) && !me.c.walking) {
        h.toTown();
        return true;
      }
      // DOOR INTENT: a tap on the gateway itself (past the gate) walks onto the gate, then back to the square.
      if (ground && h.toTown && parkRoom && tapsDoorway(parkRoom, ground)) {
        const room = parkRoom;
        if (onParkGate(room, me.pos) && !me.c.walking) h.toTown();
        else
          void api.walk(matMiddle(room)).then((path) => {
            if (!path) return;
            const go = (): void => {
              if (active && onParkGate(room, me.pos)) h.toTown?.();
            };
            if (path.length <= 1) go();
            else me.follow(path, go, true);
          });
        return true;
      }
      return false;
    },
    update(dt, t, yaw) {
      if (!inPond) camYaw = yaw;
      show.update(dt * 1000, t, yaw);
      if (!active) return;
      const dtMs = dt * 1000;
      hold.tick();
      // L2e TOWN PARK: the town gate (DOOR INTENT): the button on it or a push out through it; never with a line out.
      if (h.toTown && parkRoom) gateWatch.frame(onParkGate(parkRoom, me.pos) ? GATE : null, me.c.walking, dt, session === null && !casting && (h.playing?.() ?? true));
      // S2: the park's townsfolk and ducks; a bench the avatar left (a walk elsewhere stood it up) is free again.
      life?.remote(onlineLinks()?.parkSeatsHeld() ?? NO_SEATS);
      life?.update(dt, t, prefersReducedMotion());
      if (bench && ((bench.sat && !me.c.seated) || (!bench.sat && !me.c.walking && !me.c.seated))) {
        // Stood up on the seat itself (a tap on the avatar): step back onto the floor cell in front, never stand inside the bench.
        if (bench.sat && !me.c.walking) me.c.walk([{ ...me.pos }, { x: bench.seat.stand.x * U, y: bench.seat.stand.z * U }]);
        leaveBench();
      }
      // F1: the hot spots move on the clock: read the view again when they do.
      if (clock.spotsDue()) {
        void api.getLakeside().then((v) => {
          if (active) setLake(v);
        });
      }
      // The hot spots step aside for the fight: one ring on the water, the bobber's own.
      spots3d.group.visible = session === null || session.phase === 'wait';
      spots3d.update(Date.now(), prefersReducedMotion());
      tray.frame(session === null && !casting && !show.busy && !me.c.seated && atJetty(me.pos) && (tray.on || !me.c.walking), dtMs);
      water.updateAmbient(dtMs, t, session === null && !casting && !prefersReducedMotion());
      if (axeUntil > 0 && performance.now() > axeUntil && !session && !casting) {
        axeUntil = 0;
        me.c.hold(null);
      }
      const lineOut = (target !== null && !me.c.walking) || show.busy;
      // F3: the pier board fades while it stands in front of the picture; the rest of the scenery stays whole and you show through it.
      setLakeSee(lineOut ? { at: me.c.root.position, bobber: show.busy ? null : target } : null);
      trees.forEach((tr, i) => {
        const look = lookOf(i);
        fadeTree(tr, look === 'tree' && tr.fall === 0 && hidesView(tr, yaw) ? (lineOut ? TREE_FADE : TREE_FADE_WALK) : 1, reducedMotion() ? 1e4 : dtMs);
        if (tr.fall > 0) {
          tr.fall = Math.max(0, tr.fall - dtMs);
          const k = 1 - tr.fall / FALL_MS;
          tr.tree.rotation.z = -(k * k) * (Math.PI / 2.1);
          tr.tree.position.y = -k * 0.1;
          tr.stump.visible = true;
          if (tr.fall > 0) return;
          tr.look = null;
        }
        if (tr.look !== look) {
          tr.look = look;
          tr.tree.visible = look === 'tree';
          tr.tree.rotation.set(0, 0, 0);
          tr.tree.position.y = 0;
          tr.stump.visible = look === 'stump';
        }
        if (tr.shake > 0) {
          tr.shake = Math.max(0, tr.shake - dtMs);
          tr.tree.rotation.x = Math.sin((1 - tr.shake / SHAKE_MS) * Math.PI * 5) * 0.06 * (tr.shake / SHAKE_MS);
        } else if (look === 'tree') {
          const crown = tr.tree.getObjectByName('crown');
          if (crown) crown.rotation.z = Math.sin(t * 0.9 + i) * 0.025;
        }
      });
      updateFishing(dtMs, t);
      if (session && !inPond) updateMarker(h.rig);
    },
  };
  return place;
}

export type Lake3d = ReturnType<typeof setupLake3d>;
