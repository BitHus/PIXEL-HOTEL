// INPUT ROUTER (3D, split out of main.ts, NOTES MAIN SPLIT): who gets a press, a tap, a hold, a drag, a pinch and the stick.
// A tap acts, a hold walks, a drag moves the view, two fingers zoom AND twist (FREE ROTATION, owner 2 Dec; PC: right-drag or Z / C turns, free).
// 3D STICK IN ROOMS (NOTES): moving is separate from acting. 'Move with' (Settings): Joystick = the floating stick (left part of a
// touch screen) and the keys move, a tap on empty floor only shows a ring; Tap = tap / hold the floor to walk (as before); Both =
// either. Not chosen: Both everywhere (AUDIT 2 DEC). WASD / arrows always move in rooms.
// Order (NOTES 3D MODULE LAYOUT): press = run > paint > pour > build > lake > blocks; tap = panel close > build > cat > usable > place >
// blocks > door > walk; hold = water stop > line place > hold-walk. No rules here.
import type * as THREE from 'three';
import { Box3 } from 'three';
import { BUILD_CELL, type GameAPI } from '@pixel-hotel/shared';
import { loadPrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import type { Panels } from '../../ui/panels.ts';
import type { Build3d } from '../build/build3d.ts';
import type { Paint3d } from '../build/paint3d.ts';
import type { Cat3d } from '../cat/cat3d.ts';
import type { BlockPlay3d } from '../game/blockPlay3d.ts';
import type { Inventory3d } from '../game/inventory3d.ts';
import type { ItemUse3d } from '../game/itemUse3d.ts';
import type { Lake3d } from '../game/lakePlay3d.ts';
import type { Places3d } from '../game/places3d.ts';
import { setupStickWalk3d } from '../game/stickWalk3d.ts';
import type { TapForgive3d } from '../game/tapForgive3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { Realm3d } from '../realm/realm3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import type { CameraRig } from './cameraRig.ts';
import type { GameMenu } from './gameMenu3d.ts';
import { attachInput, type Screen } from './input.ts';
import { controlsStyle, defaultMode, isMoveKey, keysDir, type MoveMode, placeMode, tapWalkOn, runStickOn } from './moveMode.ts';
import { createStick3d } from './stick3d.ts';
import { setHoldSteering } from '../../input/holdControl.ts';
import { PAIR_WAIT_MS, PRESS_WAIT_MS, secondFingerOnClaim } from './gestures.ts';
import { edgeScroll, keepPiece, keepRoom, viewKeysScroll } from '../build/buildView.ts';
import { type ThumbCtx, type ThumbPlace, zoneOf } from './thumbs.ts';
import { PALM_PX } from './thumbsConfig.ts';
import { beatsStand, type PourPassTarget, pourPasses } from '../tavern/pourPass.ts';
import { pageSearch } from '../../api/pageQuery.ts';
import { placedMarks } from './worldMarkStore.ts';
import { MARK, type PlacedMark } from './worldMarks.ts';

/** A displaced order disc still belongs to its guest. Outside the visible rim use ordinary tap forgiveness. */
export function orderDiscGuest(at: Screen, marks: readonly PlacedMark[]): number | null {
  let guest: number | null = null;
  let nearest = MARK.orderRim / 2;
  for (const mark of marks) {
    if (!mark.tappable || !mark.thing.startsWith('guest:')) continue;
    const distance = Math.hypot(mark.x - at.x, mark.y - at.y);
    if (distance > nearest) continue;
    guest = Number(mark.thing.slice('guest:'.length));
    nearest = distance;
  }
  return guest;
}

/** The move settings: 'Move with' (null = auto) and CONTROLS BY PLACE (trial, NOTES CONTROLS BY PLACE: the Settings row or ?controls=place). */
export interface MoveModes3d {
  /** The stored 'Move with' choice, null = auto. */
  chosen: MoveMode | null;
  /** The stored controls style choice (the flag in the address wins). */
  controlsChosen: ReturnType<typeof loadPrefs>['controls'];
  /** ?controls=... in the address, or null. */
  readonly controlsFlag: string | null;
  controls(): ReturnType<typeof controlsStyle>;
  /** The active mode: the place (a run or a room) and the controls style decide, else the chosen (or auto) mode. */
  moveMode(): MoveMode;
  /** TWO THUMBS (?controls=thumbs): Settings 'Left-handed' (the stick on the right). */
  leftHand: boolean;
  /** The last press was a finger or a pen (a mouse: false). */
  touch(): boolean;
  /** TWO THUMBS: the scheme is on for the pointer now (style thumbs, not Tap only, the last press was a finger or a pen; a mouse never). */
  thumbs(): boolean;
  /** TWO THUMBS: the screen context of core/thumbs.ts zoneOf (size, hand, safe area, top bar) for this place. */
  thumbCtx(place: ThumbPlace): ThumbCtx;
}

/** The safe-area insets (CSS px): one hidden probe padded by env(safe-area-inset-*), read when asked (0 on a plain screen). */
let saProbe: HTMLDivElement | null = null;
function safeInsets(): ThumbCtx['safe'] {
  if (!saProbe) {
    saProbe = document.createElement('div');
    saProbe.setAttribute('aria-hidden', 'true');
    saProbe.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.append(saProbe);
  }
  const cs = getComputedStyle(saProbe);
  const px = (v: string): number => Number.parseFloat(v) || 0;
  return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
}

export function createMoveModes3d(storage: SaveStorage, inRun: () => boolean, inRealm: () => boolean = () => false): MoveModes3d {
  const touchFirst = matchMedia('(pointer: coarse)').matches;
  const prefs = loadPrefs(storage);
  /** The pointer type of the last press anywhere (the capture runs before the canvas and the stick see it). */
  let touchNow = touchFirst;
  addEventListener('pointerdown', (e) => (touchNow = e.pointerType !== 'mouse'), { capture: true });
  const m: MoveModes3d = {
    chosen: prefs.moveWith,
    controlsChosen: prefs.controls,
    controlsFlag: new URLSearchParams(pageSearch()).get('controls'),
    leftHand: prefs.leftHand,
    controls: () => controlsStyle(m.controlsChosen, m.controlsFlag),
    moveMode: () => {
      const style = m.controls();
      // TWO THUMBS: the realm is a run for the scheme (the stick moves, a floor tap never walks on touch).
      const run = inRun() || (style === 'thumbs' && inRealm());
      return placeMode(run ? 'run' : 'room', style, m.chosen ?? defaultMode(touchFirst, innerWidth, innerHeight), touchNow);
    },
    touch: () => touchNow,
    thumbs: () => m.controls() === 'thumbs' && m.chosen !== 'tap' && touchNow,
    thumbCtx: (place) => {
      const safe = safeInsets();
      return {
        w: innerWidth,
        h: innerHeight,
        hand: m.leftHand ? 'left' : 'right',
        style: m.chosen === 'tap' ? 'tap' : 'thumbs',
        place,
        safe,
        // Fingers over the top bar belong to the HUD (a hidden bar measures 0: the safe area only).
        topBar: Math.max(safe.top, document.querySelector<HTMLElement>('.hud3d-top')?.getBoundingClientRect().bottom ?? 0),
      };
    },
  };
  return m;
}

/** O18: half the width (world units) of the own figure's tap box while seated or lying. */
const SELF_HALF = 0.35;

/** A run that owns the screen and the input (the mine, the crypt or the realm). */
interface RunInput {
  press(at: Screen): boolean;
  move(at: Screen): void;
  release(at: Screen, tap: boolean, cancelled?: boolean): void;
  zoom(f: number): void;
  turn(d: number): void;
  drag(dx: number): void;
  dragEnd(): void;
  /** FREE ROTATION (owner 2 Dec): the camera's yaw controls, the same on the room rig, the crypt, the mine and the realm. */
  spin(dir: -1 | 0 | 1): void;
  rotate(rad: number): void;
  rotateEnd(): void;
  resetYaw(): void;
  readonly yaw: number;
}

export interface InputRouter3dHooks {
  api: GameAPI;
  canvas: HTMLElement;
  ui: HTMLElement;
  panels: Panels;
  menu: GameMenu;
  rig: CameraRig;
  view: RoomView3d;
  me: OwnAvatar3d;
  modes: MoveModes3d;
  rayAt(s: Screen): THREE.Raycaster;
  /** The first view stops at the first walk or pan. */
  walked(): void;
  /** The run on screen, or null in a room. */
  runOn(): RunInput | null;
  mineOrCrypt(): boolean;
  /** The crypt is on: a hit there goes out at the press. */
  fight(): boolean;
  realm: Realm3d;
  build: Build3d;
  paint: Paint3d;
  blocks: BlockPlay3d;
  lake: Lake3d;
  places: Places3d;
  cat: Cat3d;
  /** YOUR DOG (dog/dog3d.ts): a tap pets it. */
  dog?: { tap(ray: THREE.Raycaster): boolean };
  /** STORY 23 DEC (game/progress3d.ts): a tap on the cold hearth or the resting frog; true = taken. */
  story?(at: Screen): boolean;
  usables: ItemUse3d;
  /** C5: a tap on a showcase piece (curio shelf, plaque) opens its panel (game/showcasePanel3d.ts). */
  showcase?: { tap(ray: THREE.Raycaster): boolean };
  /** D9 FURNITURE THAT DOES THINGS (room/interactive3d.ts): asked LAST of the room taps, exact hits only (low priority). */
  interactive?: { tap(ray: THREE.Raycaster): boolean };
  forgive: TapForgive3d;
  tapOrderDisc(guestId: number): void;
  /** EVERY TAP ANSWERS AT ONCE: a small ring under the finger, with a soft tick on a thing (`thing`; the walk there comes after). */
  answer?(at: Screen, thing: boolean): void;
  /** A finger on a near cue's bubble: the point of the thing it belongs to (core/nearCue3d.ts bubbleAt); null = no bubble there. */
  bubble?(at: Screen): Screen | null;
  /** A press a place took for itself (hold to chop, to dig): no tap follows, the near cue still answers it. */
  taken?(at: Screen): void;
  /** A walk tap found no route. */
  noWay?(): void;
  inventory: Inventory3d;
  /** The tavern's pour (a press anywhere in the tavern while a pour waits). */
  pour: { claims(at: Screen): boolean; onStand?(at: Screen): boolean; down(at: Screen): void; up(tapAt?: Screen): void };
  /** SLOT + BAG (26 Dec): a hold or a right-click on a station opens its slots; true = it was one. */
  slotsAt?(at: Screen): boolean;
  /** COLD READER round 2: hands the pour a pass-through, so a quick tap on a clear target acts as a room tap (tavern/pourPass.ts). */
  pourPass?: (fn: (at: Screen, waitedGuest: number | null) => boolean) => void;
  /** C1 Lantern Glass: while on, a tap shows an info card and a press never punches or walks. */
  glass?: { on(): boolean; tap(at: Screen): boolean };
  /** F8 player card (online/playerCard3d.ts): a tap on another player in a live space opens the card. */
  people?: { tap(ray: THREE.Ray): boolean; under?(ray: THREE.Ray): boolean };
  /** TWO THUMBS: the first-time stick hint (core/stickHint3d.ts) counts the stick's use. */
  hint?: { engaged(): void; pushed(ms: number): void };
}

/** How far (room px) behind the floor's edge a back wall still shows. */
const WALL_BEHIND_PX = 128;

export function setupInputRouter3d(h: InputRouter3dHooks) {
  const { api, panels, menu, rig, view, me, modes, rayAt, realm, build, paint, blocks, lake, places, cat, usables, forgive, inventory } = h;
  const moveMode = modes.moveMode;
  /** The stick and the keys may move the avatar: a room in play mode, nothing open, not building or painting. */
  const freeToMove = (): boolean => !h.mineOrCrypt() && !realm.active && panels.open === null && !menu.isOpen && !build.busy && !paint.active && !inventory.drawer.isOpen;
  /** Q8: in a run the stick always works (no panel or menu open); By place feeds it to the run's stick(), Same to its Q8 steerer. */
  const stickMayTake = (): boolean => (h.mineOrCrypt() ? panels.open === null && !menu.isOpen : freeToMove());
  // TWO THUMBS (?controls=thumbs, docs/PLAN-PHONE-CONTROLS-RUNS.md T2): the place of the scheme, its screen context while it is on for
  // this pointer, and fishing (a line is out: the stick is OFF and every finger is the reel).
  const fishingNow = (): boolean => (view.room.kind === 'lakeside' && lake.fishing) || lake.pond.fishing;
  /** 1 JAN: a fish is on (or its catch has just landed): every finger is the reel, also the left thumb low on the screen, whose slip walked you
   *  away from your fish. While the line only waits, the stick still walks you off. */
  const reelingNow = (): boolean => fishingNow() && lake.reeling;
  const thumbPlace = (): ThumbPlace => (fishingNow() ? 'fishing' : realm.active ? 'realm' : h.mineOrCrypt() ? 'run' : 'room');
  const thumbsNow = (): ThumbCtx | null => (modes.thumbs() ? modes.thumbCtx(thumbPlace()) : null);
  let holdCell = '';
  /** This press has not held on anything yet. */
  let holdFresh = false;
  /** Where the finger on the room is (null = none): after walking with the stick or keys a held action aims again from here. */
  let heldAt: Screen | null = null;
  let reAim = 0;
  // O18 NEVER STUCK ON A SEAT: seated or lying, a tap on your own figure stands up (GameAPI.walk to where you are: the rule picks the
  // nearest cell the door reaches, never a shut pocket), and in Joystick mode a floor tap stands up too instead of only the ring.
  const seatedNow = (): boolean => me.c.seated || me.c.lying;
  const standUp = (): void => {
    h.walked();
    rig.acted();
    void api.walk({ ...me.pos }).then((path) => path && me.follow(path, null, false));
  };
  const selfBox = new Box3();
  const tapsSelf = (r: THREE.Raycaster): boolean => {
    const p = me.c.root.position;
    selfBox.min.set(p.x - SELF_HALF, p.y, p.z - SELF_HALF);
    selfBox.max.set(p.x + SELF_HALF, me.c.headTopY() + 0.1, p.z + SELF_HALF);
    return r.ray.intersectsBox(selfBox);
  };
  const walkTo = (s: Screen, ring: boolean): void => {
    const p = view.floorPoint(rayAt(s));
    if (!p) return;
    // Joystick only: a tap on empty floor never walks (a ring shows where it landed); taps on things still walk there and use them.
    if (!tapWalkOn(moveMode())) {
      if (seatedNow()) return standUp();
      if (ring) me.mark(p);
      return;
    }
    h.walked();
    rig.acted();
    // A tap that finds no route says so (a held walk stays silent).
    void api.walk(p).then((path) => (path ? me.follow(path, null, ring) : ring && h.noWay?.()));
  };
  /** The normal room tap (set where attachInput is wired below); a quick stick tap in a room uses it too (AUDIT 2 DEC). */
  let roomTap: (at: Screen) => void = () => {};
  /** COLD READER round 2: the next room tap uses the exact hit (no forgiveness), set by the pour's pass-through. */
  let exactNext = false;
  const discAt = (at: Screen) => view.room.kind === 'shop' && !exactNext && !build.busy && !paint.active && !blocks.handAt(at)
    ? orderDiscGuest(at, placedMarks()) : null;
  const stick = createStick3d(h.canvas, h.ui, {
    // A run's own press handles taps; the stick must still be on there (Q8), so the run counts as Both (Same) or Joystick (By place).
    mode: () => (h.mineOrCrypt() && !runStickOn(modes.controls()) ? 'both' : moveMode()),
    // In the realm the stick moves the realm avatar (realm/realmInput3d.ts reads stick.vec).
    allowed: () => (stickMayTake() || (realm.active && panels.open === null && !menu.isOpen)) && !(modes.thumbs() && fishingNow()) && !reelingNow(),
    thumbs: thumbsNow,
    ...(h.hint ? { engaged: () => h.hint?.engaged(), pushed: (ms: number) => h.hint?.pushed(ms) } : {}),
    tapWalk: (at) => {
      if (realm.active) return realm.tapWalk(at);
      if (h.mineOrCrypt()) return;
      holdCell = '';
      walkTo(at, true);
    },
    // REVIEW M1: in the crypt and the mine a short stick tap is a normal run tap (hit an enemy, open a chest, dig, walk there).
    tapActs: () => h.mineOrCrypt(),
    inRealm: () => realm.active,
    // AUDIT 2 DEC: in a room a quick tap by the stick thumb is the normal room tap (a guest or a thing in the stick zone is served / used).
    act: (at) => {
      const rn = h.runOn();
      if (rn) {
        if (rn.press(at)) rn.release(at, true);
        return;
      }
      // 1 JAN: while a pour waits the left thumb's quick tap is the pour's, like a tap anywhere else (it opened the Bar panel behind the close look).
      if (!build.busy && view.room.kind === 'shop' && h.pour.claims(at)) {
        h.pour.down(at);
        return h.pour.up(at);
      }
      // A line in the water: the left thumb's tap is a tap on the line too (it used to throw it in again).
      if (fishingNow() && lake.tapLine()) return;
      roomTap(at);
    },
  });
  const stickWalk = setupStickWalk3d({
    api,
    me,
    camera: () => rig.camera,
    room: () => view.room,
    items: () => view.items,
    stick: () => stick.vec,
    enabled: freeToMove,
    inRoom: () => !h.mineOrCrypt() && !realm.active,
    moved: () => {
      h.walked();
      rig.acted();
      if (view.room.kind === 'lakeside') lake.walkedAway();
      places.current.hands?.walkedAway();
    },
  });
  /** A hover must aim at the same guest or piece as the next click. */
  const roomAim = (at: Screen, inHand: boolean) => {
    const exact = exactNext || inHand || view.room.kind === 'lakeside' || (places.current.claims?.(rayAt(at)) ?? false);
    return { exact, r: rayAt(exact ? at : forgive.aim(at, me.c.walking)) };
  };
  /** A tap on the room in play; true = it met a thing (guest, station, door ...), false = open floor. */
  const tapRoom = (at: Screen): boolean => {
    // FREE LOOK: a room tap acts (serve, use, sit, walk): a look around eases back onto the avatar.
    rig.acted();
    const guestId = discAt(at);
    if (guestId !== null) {
      h.tapOrderDisc(guestId);
      return true;
    }
    if (cat.tap(rayAt(at)) || h.dog?.tap(rayAt(at))) return true;
    // STORY 23 DEC: the cold hearth while its step is on, and the frog at home beside it.
    if (h.story?.(at)) return true;
    // F8: another player under the finger (exact ray, before the forgiveness aims at a usable thing).
    if (h.people?.tap(rayAt(at).ray)) return true;
    // SERVE 17 DEC (tester 17 Dec: the 'Go out' ring lost to the stove beside it): a tap on the guide's doorstep ring walks through that door.
    const inHand = blocks.handAt(at); // speeltest 25 Dec: a seed that cannot go here switched the near-miss help off (tap stand missed)
    const ring = !inHand && !exactNext ? forgive.guideDoorAt(at) : null;
    if (ring) {
      const rr = rayAt(ring);
      const ground = view.groundPoint(rr);
      if (!places.tapDoor(rr, ground)) walkTo(ring, true);
      return true;
    }
    // rayAt shares one Raycaster: aim() runs before the rayAt that sets r. A place's own exact hit (a stall) skips the forgiveness.
    const { exact, r } = roomAim(at, inHand);
    const ground = view.groundPoint(r);
    if (seatedNow() && tapsSelf(r)) {
      standUp();
      return true;
    }
    if (places.current.tapFirst?.(r)) return true;
    if (usables.tap(r)) return true;
    if (h.showcase?.tap(r)) return true;
    if (places.current.tap(r, ground)) return true;
    // D9: a cupboard, curtain, clock ... answers only after guests, orders, stations, seats and uses (and only on an exact hit).
    if (h.interactive?.tap(exact ? r : rayAt(at))) return true;
    if (blocks.tap(at)) return true;
    if (places.tapDoor(r, ground)) return true;
    holdCell = '';
    walkTo(at, true);
    return false;
  };
  /** The finger's own timing counts: a line is out, or a pour waits under it. */
  const timed = (at: Screen): boolean => fishingNow() || (!h.runOn() && !build.busy && view.room.kind === 'shop' && h.pour.claims(at));
  /** Who owns the press now: the pour, building, the lake, the blocks or the paint. */
  let owner: 'pour' | 'build' | 'lake' | 'place' | 'blocks' | 'paint' | null = null;
  /** PAINT: where the painting finger went down and is now (null = none), for the edge scroll. */
  let dragFrom: Screen | null = null;
  let dragAt: Screen | null = null;
  /** The camera a held Z / C spins (REVIEW L2). */
  let spunOn: { spin(dir: -1 | 0 | 1): void } | null = null;
  let onBubble: Screen | null = null;
  const acts: Parameters<typeof attachInput>[1] = {
    press: (finger) => {
      // A finger on a bubble works its thing: one choice for the whole touch.
      onBubble = build.busy || paint.active ? null : (h.bubble?.(finger) ?? null);
      const at = onBubble ?? finger;
      const rn = h.runOn();
      if (rn) return rn.press(at);
      heldAt = at;
      owner = null;
      holdFresh = true;
      blocks.pressEnded();
      if (h.glass?.on()) return false;
      if (paint.press(at)) {
        owner = 'paint';
        dragFrom = dragAt = at;
        return true;
      }
      if (!build.busy && view.room.kind === 'shop' && h.pour.claims(at)) {
        h.pour.down(at);
        owner = 'pour';
      } else if (build.press(at)) owner = 'build';
      else if (view.room.kind === 'lakeside') {
        const r = rayAt(at);
        // L2e S2 ONLINE: a press on another player (the park is live) is theirs (the card on the tap), never the tree behind them.
        // With a bite or a fish on the line the rod wins over the player under the finger.
        if ((lake.reeling || !h.people?.under?.(r.ray)) && lake.press(at, r, view.groundPoint(r))) (owner = 'lake'), h.taken?.(at);
      } else if (places.current.hands) {
        // R22-PLACE THE WOODLAND: the place owns its things (hold to chop) and the reel; nothing to punch here otherwise.
        const r = rayAt(at);
        if (places.current.hands.press(r, view.groundPoint(r))) (owner = 'place'), h.taken?.(at);
      } else if (blocks.press(at)) owner = 'blocks';
      // FREE LOOK: pouring, punching or fishing is acting: a look around eases back onto the avatar (building keeps the view).
      if (owner !== null && owner !== 'build') rig.acted();
      return owner !== null;
    },
    move: (at) => {
      const rn = h.runOn();
      if (rn) return rn.move(at);
      heldAt = at;
      if (owner === 'paint' && dragFrom) dragAt = at;
      if (owner === 'paint') paint.move(at);
      if (owner === 'build') build.move(at);
      if (owner === 'blocks') blocks.move(at);
      if (owner === 'lake') {
        const r = rayAt(at);
        lake.move(at, r, view.groundPoint(r));
      }
      if (owner === 'place') {
        const r = rayAt(at);
        places.current.hands?.move(r, view.groundPoint(r));
      }
    },
    release: (finger, tap, cancelled) => {
      const at = (tap ? onBubble : null) ?? finger;
      dragFrom = dragAt = null;
      heldAt = null;
      const rn = h.runOn();
      if (rn) {
        if (tap) h.taken?.(at);
        return rn.release(at, tap, cancelled);
      }
      if (owner === 'pour') h.pour.up(tap ? at : undefined);
      if (owner === 'paint') cancelled ? paint.cancel() : paint.release(at, tap);
      if (owner === 'build') build.release(at, tap, cancelled);
      if (owner === 'blocks') blocks.release(cancelled);
      if (owner === 'lake') lake.release();
      if (owner === 'place') places.current.hands?.release();
      owner = null;
    },
    blocked: () => panels.open !== null,
    own: (e) => !(panels.open === null && !h.runOn() && !build.busy && view.room.kind === 'shop' && h.pour.onStand?.({ x: e.clientX, y: e.clientY })) && stick.own(e),
    alt: (at) => void (panels.open === null && !h.runOn() && !build.busy && !h.glass?.on() && (places.current.inspect?.(rayAt(at)) || h.slotsAt?.(at))),
    // REVIEW M4: two thumbs that land together twist / pinch: the stick lets go of the first one (nobody walks).
    disown: () => stick.release(),
    // REVIEW M5: a second finger never places a dragged piece at the half-way cell, nor ends a held pour (gestures.ts).
    // TWO THUMBS fishing: the reel keeps its press (no pinch while a line is out; the other finger does nothing).
    keepsClaim: () => (modes.thumbs() && fishingNow()) || (!h.runOn() && secondFingerOnClaim(owner, build.dragging !== null) === 'keep'),
    // TWO THUMBS: a palm is ignored; fingers from the move and the act zone never join a pinch / twist (move + act at once).
    ignore: (e) => modes.thumbs() && e.pointerType !== 'mouse' && (e.width ?? 0) > PALM_PX,
    sameSide: (a, b) => {
      const ctx = thumbsNow();
      return !ctx || zoneOf(a.x, a.y, ctx) === zoneOf(b.x, b.y, ctx);
    },
    // TWIST OR WALK (gestures.ts pairVerdict): a pour and the reel are timed by the finger, a fight wants its hit at once.
    pressWait: (at) => (h.fight() || timed(at) ? 0 : PRESS_WAIT_MS),
    pairWait: (at) => (timed(at) ? 0 : h.fight() ? PRESS_WAIT_MS : PAIR_WAIT_MS),
    undecided: (on) => stick.wait(on),
    tap: (roomTap = (finger) => {
      const at = onBubble ?? finger;
      onBubble = null;
      // A tap on the room with a panel open only closes the panel.
      if (panels.open !== null) return panels.close();
      if (h.glass?.tap(at)) return;
      if (build.tap(at)) return;
      h.answer?.(at, tapRoom(at));
    }),
    canHold: () => !build.busy,
    holdEnd: () => ((heldAt = null), blocks.holdEnd()),
    hold: (at) => {
      heldAt = at;
      if (build.busy || h.glass?.on() || panels.open !== null) return;
      const fresh = holdFresh;
      holdFresh = false;
      if (fresh && !h.runOn() && (places.current.inspect?.(rayAt(at)) || h.slotsAt?.(at))) return;
      // A press on the pond never hold-walks (a tap casts); with a block selected a hold places a line.
      if (view.room.kind === 'lakeside' && lake.waterAt(view.groundPoint(rayAt(at)))) return;
      if (places.current.hands?.holdBlocked(view.groundPoint(rayAt(at)))) return;
      if (blocks.holdPlace(at)) return;
      // Hold-to-walk only exists with tap-to-walk on (Tap or Both).
      if (!tapWalkOn(moveMode())) return;
      const p = view.floorPoint(rayAt(at));
      if (!p) return;
      const cell = `${Math.floor(p.x / BUILD_CELL)}:${Math.floor(p.y / BUILD_CELL)}`;
      if (cell === holdCell) return;
      holdCell = cell;
      walkTo(at, false);
    },
    turn: (d) => (h.runOn() ?? rig).turn(d),
    // REVIEW L2: a key spin stops on the camera it started on (a run that began or ended meanwhile never keeps spinning).
    spin: (dir) => {
      spunOn?.spin(0);
      spunOn = dir === 0 ? null : (h.runOn() ?? rig);
      spunOn?.spin(dir);
    },
    // Two fingers twist the room (with the pinch zoom); an open panel never turns it (input.ts, REVIEW L3).
    twist: (rad) => {
      if (!h.runOn()) h.walked();
      (h.runOn() ?? rig).rotate(rad);
    },
    twistEnd: () => (h.runOn() ?? rig).rotateEnd(),
    // PC: the right mouse button dragged sideways turns the room FREELY (owner 2 Dec; Settings 'Camera: Snap to quarters' settles it on a quarter).
    drag: (dx) => (h.runOn() ?? rig).drag(dx),
    dragEnd: () => (h.runOn() ?? rig).dragEnd(),
    // FREE LOOK (owner 4 Dec, core/freeLook.ts): a one-finger drag on free floor, TWO FINGERS (their midpoint, with pinch and twist), the
    // middle mouse button or SHIFT + left drag pan the room view; it eases back onto the avatar on an action, a walk or 4 s idle.
    pan: (dx, dy) => {
      // REVIEW L5: a run (crypt, mine) steers its own camera, your land has its own look around (realm/realmCamera.ts); a middle drag there never moves the hidden room view.
      if (h.runOn()) {
        if (realm.active) realm.pan(dx, dy);
        return;
      }
      // The player took over the view: the first-view framing stops, and so does an ease to a new ghost or a listed piece.
      h.walked();
      build.lookedAround();
      rig.pan(dx, dy);
    },
    panEnd: () => (realm.active ? realm : rig).panEnd(),
    // PC MOUSE: in a room the zoom eases to its goal (wheel softer, pinch tighter); runs keep their own camera.
    zoom: (f, pinch) => {
      const rn = h.runOn();
      if (rn) rn.zoom(f);
      else rig.zoomEased(f, pinch);
    },
  };
  attachInput(h.canvas, acts);
  /** THE HAND BUTTON in a room (core/handButton3d.ts): the same as a finger on that point; a thing that takes a hold (a tree) keeps it. */
  let handAt: Screen | null = null;
  const hand = {
    down(at: Screen): void {
      if (acts.press(at)) handAt = at;
      else {
        acts.release(at, true, false);
        acts.tap(at);
      }
    },
    up(): void {
      if (handAt) acts.release(handAt, false, false);
      handAt = null;
    },
  };
  // COLD READER round 2 (tavern/pourPass.ts): while a pour waits, a quick tap on a clear target is a normal room tap. The target is the
  // forgiving pick, except that a real hit on another piece wins over the tap stand (the pour makes the stand 'urgent', and the barrel
  // stands right beside it); that piece is then used exactly.
  h.pourPass?.((at, waitedGuest) => {
    if (panels.open !== null || view.room.kind !== 'shop') return false;
    const guestId = discAt(at);
    if (guestId !== null) {
      if (!pourPasses({ kind: 'guest', id: guestId }, waitedGuest, null)) return false;
      roomTap(at);
      return true;
    }
    const c = forgive.choose(at);
    const hit = view.pick(rayAt(at));
    let target: PourPassTarget = null;
    let exact = false;
    if (c === 'exact' && hit) target = { kind: 'item', typeId: hit.typeId };
    else if (c && c !== 'exact') {
      const ref = c.cand.ref;
      if (ref.kind === 'guest') target = { kind: 'guest', id: ref.id };
      else if (ref.item.typeId === 'tap_stand' && hit && beatsStand(hit.typeId) && forgive.candidates().some((x) => x.ref.kind === 'item' && x.ref.item.uid === hit.uid)) {
        target = { kind: 'item', typeId: hit.typeId };
        exact = true;
      } else target = { kind: 'item', typeId: ref.item.typeId };
    }
    let standPx: number | null = null;
    for (const x of forgive.candidates()) {
      if (x.ref.kind !== 'item' || x.ref.item.typeId !== 'tap_stand') continue;
      const d = Math.hypot(at.x - (x.bounds.x + x.bounds.w / 2), at.y - (x.bounds.y + x.bounds.h / 2));
      standPx = standPx === null ? d : Math.min(standPx, d);
    }
    if (!pourPasses(target, waitedGuest, standPx)) return false;
    exactNext = exact;
    try {
      roomTap(at);
    } finally {
      exactNext = false;
    }
    return true;
  });
  // BUILD MODE KEYS: the avatar stands while you build, so WASD / arrows move the view (the walk keys, game/stickWalk3d.ts, take over after it).
  const viewKeys = new Set<string>();
  setHoldSteering(() => stickWalk.steering);
  const keysLook = (): boolean => (build.busy || paint.active) && !h.runOn() && panels.open === null && !menu.isOpen;
  addEventListener('keydown', (e) => {
    const field = e.target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable);
    if (e.ctrlKey || e.metaKey || e.altKey || field || !isMoveKey(e.code) || !keysLook()) return;
    e.preventDefault();
    viewKeys.add(e.code);
  });
  addEventListener('keyup', (e) => viewKeys.delete(e.code));
  addEventListener('blur', () => viewKeys.clear());
  let keyVel = { x: 0, y: 0 };
  /** This screen point shows the room: its floor, or (for wall pieces and paint) its back walls, which stand over ground up to `behind` px behind it. */
  const showsRoom = (behind: number) => (p: Screen): boolean => {
    const g = view.groundPoint(rayAt(p));
    return g !== null && g.x >= -behind && g.y >= -behind && g.x <= view.room.w + behind && g.y <= view.room.h + behind;
  };
  /** Every room frame, before the camera step: the keys, a dragged piece or a painting finger at the screen edge move the view. */
  const buildView = (dt: number): void => {
    // Two frames after the stick or keys let go (the held action has dropped its old target by then): aim again under the finger.
    if (stickWalk.steering) reAim = 2;
    else if (reAim > 0 && --reAim === 0 && heldAt && !h.runOn() && panels.open === null) {
      if (owner === 'blocks') blocks.move(heldAt);
      else if (owner === 'lake') lake.move(heldAt, rayAt(heldAt), view.groundPoint(rayAt(heldAt)));
      else if (owner === 'place') places.current.hands?.move(rayAt(heldAt), view.groundPoint(rayAt(heldAt)));
      else if (owner === null) blocks.holdSlide(heldAt);
    }
    if (viewKeys.size > 0 && !keysLook()) viewKeys.clear();
    keyVel = viewKeysScroll(keyVel, keysDir(viewKeys), dt);
    const d = build.dragging ?? (dragFrom && dragAt ? { from: dragFrom, at: dragAt } : null);
    const wish = d ? edgeScroll(d.from, d.at, innerWidth, innerHeight) : { x: 0, y: 0 };
    const edge = d && (wish.x !== 0 || wish.y !== 0) ? keepRoom(wish, d.at, showsRoom(build.dragging && !build.wallPiece ? 0 : WALL_BEHIND_PX)) : wish;
    const ghost = build.dragging && (edge.x !== 0 || edge.y !== 0) ? build.ghostAt() : null;
    const e = ghost ? keepPiece(edge, ghost, innerWidth, innerHeight) : edge;
    const x = (keyVel.x + e.x) * dt;
    const y = (keyVel.y + e.y) * dt;
    if (x === 0 && y === 0) return;
    h.walked();
    build.lookedAround();
    rig.slide(x, y);
    // The finger did not move but the floor under it did: the piece stays under the finger.
    if (build.dragging) build.follow();
    else if (dragAt) paint.move(dragAt);
  };
  return { stick, stickWalk, buildView, hand, discAt, roomAim };
}

export type InputRouter3d = ReturnType<typeof setupInputRouter3d>;
