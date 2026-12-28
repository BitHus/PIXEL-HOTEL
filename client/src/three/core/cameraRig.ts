// 3D camera rig (owner 29 Nov): an ORTHOGRAPHIC camera at the fixed isometric tilt (isoCamera.ts). FREE ROTATION (owner 2 Dec): the yaw turns
// freely (drag, two-finger twist, rotate buttons, keys; yawCtl.ts), eased; 'Snap to quarters' (cameraPrefs.ts) is an option. Zoom is free
// between ISO_ZOOM_MIN and ISO_ZOOM_MAX, and the camera follows the avatar only as far as needed.
import { holdZoomVisit, startZoomVisit, zoomVisitStep, type ZoomVisit } from './zoomVisit.ts';
import * as THREE from 'three';
import { cameraSnap, followShared, releaseYaw, rememberYaw, sessionYaw, yawSync } from './cameraPrefs.ts';
import { cameraOffset, clampZoom, DRAG_TURN_RAD_PER_PX, FOLLOW_DEADZONE, followTarget, frameZoom, ISO_DISTANCE, ISO_VIEW_H, ISO_YAW0, panGround, spanZoomFloor, turnAbout } from './isoCamera.ts';
import type { FishShot } from '../game/fishShot.ts';
import { FREE_BOTTOM, freeArea, PHONE_MAX_W, STACK_H } from './freeArea.ts';
import { screenBox } from './arrivalFrame.ts';
import { convexHull, settleApplies, settleShift } from './viewSettle.ts';
import { YawCtl } from './yawCtl.ts';
import { clampPan, FREE_LOOK_OFF, freeLookPan, freeLookStep, RECENTRE_SMOOTH_S } from './freeLook.ts';
import { dampK, FOLLOW_SMOOTH_S, GLIDE_REST_MS, PINCH_ZOOM_SMOOTH_S, smoothDamp, smoothZoom, stepGlide, trackGlide, WHEEL_ZOOM_SMOOTH_S } from './mouseFeel.ts';

export interface CameraRig {
  camera: THREE.OrthographicCamera;
  /** One step (+1 or -1): a free step, or a whole quarter when 'Snap to quarters' is on; eased. */
  turn(dir: 1 | -1): void;
  /** A held rotate button: -1 / +1 spins, 0 lets go. */
  spin(dir: -1 | 0 | 1): void;
  /** A two-finger twist turned the room by this many radians (clockwise positive); rotateEnd = the fingers lifted. */
  rotate(rad: number): void;
  rotateEnd(): void;
  /** Back to the first view (a compass tap); in a room it also ends a free look (the view eases back onto the avatar). */
  resetYaw(): void;
  /** FREE LOOK (core/freeLook.ts): the player acted (tap to walk, use, sit, serve): a free look eases back onto the avatar. */
  acted(): void;
  /** True while the player looks around (a pan moved the view off the avatar and it has not eased back yet). */
  readonly freeLooking: boolean;
  /** The yaw now (the compass reads it). */
  readonly yaw: number;
  /** CALM SCREEN 20 DEC: the first view's yaw (what resetYaw turns back to); the compass shows only while the view is turned off it. */
  readonly homeYaw?: number;
  /** The Settings 'Camera: Snap to quarters' just turned on: settle on a quarter. */
  snapNow(): void;
  /** The pointer drags the room sideways by dx CSS px: it turns with it until dragEnd. */
  drag(dx: number): void;
  /** The drag ended: settle where it carries on to (a quarter view when snapped). */
  dragEnd(): void;
  /** Moves the view with the finger (CSS px): the floor follows it. */
  /** `unclamped` (the guide peek): no room-bounds clamp, so a target near the room edge can still be eased into view. */
  pan(dx: number, dy: number, unclamped?: boolean): void;
  /** Moves the view like a pan but without a glide after it (build mode: a piece at the screen edge, WASD, the ease to a piece). */
  slide(dx: number, dy: number): void;
  /** The room's size in world units: panning stays within PAN_MARGIN of it. `wallH` (indoors) = its back walls' height, for the view settle. */
  setBounds(w: number, d: number, wallH?: number): void;
  /** TAVERN VIEW 22 DEC: the world points a view settle (after a turn or a stop) brings on screen beside the avatar (the tavern's bar line); empty = none. */
  setInterest(points: () => readonly THREE.Vector3[]): void;
  /** Multiplies the zoom at once (callers that read camera.zoom right after). */
  zoomBy(f: number): void;
  /** PC MOUSE: multiplies the zoom GOAL; the zoom eases to it (critically damped, frame-rate independent). `pinch` = a tighter ease. */
  zoomEased(f: number, pinch?: boolean): void;
  /** A finger / the middle button let go of a pan: the view glides on a little (a pointer that rested does not). */
  panEnd(): void;
  setSize(w: number, h: number): void;
  /** Eases the turn and the follow; `avatar` in world units (x, z), or null while it stands (the view stays put). */
  /** `deadzone` = the follow slack as a share of the view height (default FOLLOW_DEADZONE; the runs pass a tighter one on a phone). */
  /** `here` (rooms only) = where the avatar stands now, walking or not, and `hold` = build / paint mode: it drives the FREE LOOK re-centre. */
  update(dtS: number, avatar: { x: number; z: number } | null, deadzone?: number, here?: { at: { x: number; z: number }; hold: boolean; feet?: { x: number; z: number } }): void;
  /** The camera direction on the ground (from the target to the camera), for the wall cut-away. */
  ground(): { x: number; z: number };
  /** Screen point (CSS px) of a world point; `out` (optional) is filled and returned, so a per-frame caller makes no garbage. */
  toScreen(p: THREE.Vector3, out?: { x: number; y: number }): { x: number; y: number };
  /** Turns the shorter way to a view where the back walls show (wall items are placed there). */
  showBackWalls(): void;
  /** Zooms and moves (at once) so these world points fit in the free screen rectangle (CSS px), at most zoom `maxZoom`. Returns the zoom
   * the points needed (before the clamps): below camera.zoom = they did not all fit. */
  frame(points: readonly THREE.Vector3[], free: { x: number; y: number; w: number; h: number }, maxZoom?: number): number;
  /** Eases the view so the player (`own`) and `other` are both in `free`, zooming out no further than `minZoom`; when they cannot both fit
   *  the view stays (an empty half screen beside the player helps nobody). A walk, a turn or a pan takes the view back. */
  showPair(own: readonly THREE.Vector3[], other: readonly THREE.Vector3[], free: { x: number; y: number; w: number; h: number }, minZoom: number, closer?: number, visit?: boolean): void;
  /** Zooms out by `f` to show something and comes back by itself (core/zoomVisit.ts); showPair does the same with `visit`. */
  zoomVisit(f: number): void;
  /** Called each frame while what the visit shows is still needed: it does not go home yet (a walk or a pinch ends it as always). */
  holdVisit(): void;
  /** The zoom the view rests at: the one a running visit goes back to, else zoomGoal. */
  readonly restZoom: number;
  /** SQ2 (per place): the lowest zoom spans at most this many world units of ground (isoCamera spanZoomFloor); null = plain ISO_ZOOM_MIN. */
  setZoomSpan(span: number | null): void;
  /** SQ2 (per place): the yaw of this place's first view (the compass goes back to it); null = the usual first view. */
  setHomeYaw(yaw: number | null): void;
  /**
   * SQ2: jump the yaw to this PLACE'S OWN yaw now (the square's north view, a room switch under the fade). TESTER 7 DEC H2: it stays
   * local: the shared session yaw (cameraPrefs) is not written while a place yaw is on, and setHomeYaw(null) (the next place's arrival)
   * turns back to the player's own yaw. A manual turn ends the temporary view and travels with the player.
   */
  faceYaw(yaw: number): void;
  /** TESTER 7 DEC H2: true while a place's own yaw (faceYaw) holds the view; the player's own yaw waits in the session. */
  readonly placeYaw: boolean;
  /** The zoom the view goes to (camera.zoom eases there). */
  readonly zoomGoal: number;
  /**
   * T15-6 (tester 15 Dec, 360x780): while the bag drawer is open the whole picture sits this many CSS px higher, so the avatar stands
   * above the hotbar; 0 = none. Eased; projection and taps follow it (frustum shift).
   */
  setLift(px: number): void;
  /** T15-6: the lift (CSS px) shown now (eased toward the last setLift). */
  readonly lift: number;
  /**
   * F1 FISHING (game/fishShot.ts): while a shot is set, the view eases to hold its points in its free screen rectangle at any yaw (turning
   * stays free). A zoom or a pan by the player wins (the zoom until the next shot key); null = the zoom from before and the avatar again.
   * Set every frame before update.
   */
  setShot(s: FishShot | null): void;
  /** C2 (the crypt's fight camera, crypt/fightCam.ts): a lean-in on top of the player's own view: zoom times `zoom`, the middle moved by
   *  (x, z) units. The player's zoom, yaw and the follow stay as they are; (1, 0, 0) = none. Call before update(). */
  setFocus(zoom: number, x: number, z: number): void;
  /** Jumps the view to this ground point (a room change). */
  jumpTo(p: { x: number; z: number }): void;
}

/** F1: the fishing view's ease in and out (the zoom and the move travel together). */
const SHOT_SMOOTH_S = 0.3;

export function createCameraRig(start: { x: number; z: number }): CameraRig {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, ISO_DISTANCE * 2.5);
  const yawCtl = new YawCtl(sessionYaw());
  // ONE SHARED YAW (cameraPrefs.ts): this rig writes the shared yaw when it settles and adopts another camera's before it turns or draws.
  const me = {};
  const sync = yawSync();
  /** TESTER 7 DEC H2: the player's own yaw while a place's own yaw (the square) holds the view; null = none (keep writes the session). */
  let ownYaw: number | null = null;
  const keep = (): void => {
    if (ownYaw === null) rememberYaw(yawCtl.goal, me);
  };
  const follow = (): void => followShared(yawCtl, sync, me);
  let target = { ...start };
  let shown = { ...start };
  let zoom = 1;
  let zoomGoal = 1;
  let zoomVel = 0;
  let visit: ZoomVisit | null = null;
  let zoomSmooth = WHEEL_ZOOM_SMOOTH_S;
  /** The follow ease's velocities, the pan speed (px/s) while dragging, when it last moved, and whether a pan is going. */
  let shownVel = { x: 0, z: 0 };
  let panSpeed = { x: 0, y: 0 };
  let panAt = 0;
  let panning = false;
  /** toScreen's scratch vector (no clone per call). */
  const projected = new THREE.Vector3();
  let bounds = { w: start.x * 2, d: start.z * 2 };
  /** The room's back wall height (units; 0 = outdoors): the view settle counts the walls above the floor as room, not sky. */
  let wallH = 0;
  /** FREE LOOK (owner 4 Dec): the look state, an action since the last frame, an ease back running, and the avatar's last known spot. */
  let look = FREE_LOOK_OFF;
  let actedSince = false;
  let recentring = false;
  let home: { x: number; z: number } | null = null;
  /**
   * What a turn goes round and a free look is anchored to: the avatar's real spot. Up on a tower `home` (the ground point that lies behind
   * the avatar as the camera looks) moves with the yaw, so turning round it threw the view out to sea (play test 3, 25 Dec 2026).
   */
  let feet: { x: number; z: number } | null = null;
  const endLook = (): void => {
    look = FREE_LOOK_OFF;
    actedSince = false;
    recentring = false;
  };
  /**
   * T13B-11 (tester 13 Dec B: a twist with the avatar off centre, just in by the door, swung it off screen until the compass was tapped):
   * a yaw the PLAYER turns (twist, drag, keys, compass) turns round the own avatar, so it keeps its screen spot; a free look (the player
   * looks elsewhere) and an ease back still turn round the view's middle. A place's own yaw, a frame or a jump turn no pivot.
   */
  let pivotTurn = false;
  let interest: () => readonly THREE.Vector3[] = () => [];
  /** T18-1: a player turn (or a compass reset) ended; when the yaw settles the view slides to show more floor (core/viewSettle.ts). */
  let settleTurn = false;
  /** The settle's goal; it holds the follow target until reached, the player acts or a guide peek takes the view. */
  let settleAt: { x: number; z: number } | null = null;
  /** F1 the held fishing view: the shot, the zoom goal from before it, and whether the player zoomed by hand since this cast. */
  let shot: FishShot | null = null;
  let shotBefore = 1;
  let shotOwnZoom = false;
  let shotCut = false;
  /** fix/first-view 18 Dec: the avatar walked last frame (a stop in a small place settles the view too). */
  let wasMoving = false;
  const swing = (before: number): void => {
    const d = yawCtl.yaw - before;
    if (!pivotTurn || d === 0 || !feet || look.on || recentring || shot) return;
    shown = turnAbout(shown, feet, d);
    target = turnAbout(target, feet, d);
    const v = turnAbout(shownVel, { x: 0, z: 0 }, d);
    shownVel = { x: v.x, z: v.z };
  };
  let w = 1;
  let h = 1;
  /** T15-6: the picture lift (CSS px) now and its goal. */
  let lift = 0;
  let liftGoal = 0;
  /** C2: the fight's lean-in (setFocus). */
  let focus = { zoom: 1, x: 0, z: 0 };
  /** SQ2: the place's ground span cap (the zoom floor) and its first-view yaw (null = none / the usual one). */
  let span: number | null = null;
  let homeYaw: number | null = null;
  const clampZ = (z: number): number => clampZoom(z, spanZoomFloor(span, w, h));
  /** A floor that rose (a new place, a resize) lifts the zoom at once. */
  const reclamp = (): void => {
    zoomGoal = clampZ(zoomGoal);
    const z = clampZ(zoom);
    if (z !== zoom) {
      zoom = z;
      zoomVel = 0;
    }
  };

  const frustum = (): void => {
    const hh = ISO_VIEW_H / 2;
    const hw = hh * (w / h);
    // Three scales the frustum height around its centre. Shift that centre by exactly lift CSS px at any zoom.
    const o = (lift / h) * (ISO_VIEW_H / (zoom * focus.zoom));
    Object.assign(camera, { left: -hw, right: hw, top: hh - o, bottom: -hh - o });
    camera.zoom = zoom * focus.zoom;
    camera.updateProjectionMatrix();
  };
  const place = (): void => {
    const o = cameraOffset(yawCtl.yaw);
    const x = shown.x + focus.x;
    const z = shown.z + focus.z;
    camera.position.set(x + o.x, o.y, z + o.z);
    camera.lookAt(x, 0, z);
    // MARKS JITTER FIX (4 Dec): lookAt refreshes the world matrix BEFORE it sets the new rotation, so toScreen (every mark, timer,
    // popup and nameplate) projected with the new position but last frame's yaw until the renderer redrew: marks swung while turning.
    camera.updateMatrixWorld();
  };

  const applyPan = (dx: number, dy: number, unclamped: boolean): void => {
    const g = panGround(dx, dy, yawCtl.yaw, ISO_VIEW_H / zoom / h);
    const moved = { x: shown.x + g.x, z: shown.z + g.z };
    shown = unclamped ? moved : clampPan(moved, bounds.w, bounds.d, undefined, shown);
    target = { ...shown };
    shownVel = { x: 0, z: 0 };
    place();
  };

  /** The zoom the points need in `free`, the zoom taken (at most maxZoom, or `fixed`) and the ground point to look at, for this yaw. */
  const solveFrame = (points: readonly { x: number; y: number; z: number }[], free: { x: number; y: number; w: number; h: number }, maxZoom: number, yaw: number, fixed?: number): { fit: number; zoom: number; x: number; z: number } => {
    // The camera's screen axes on the world at this yaw.
    const o = cameraOffset(yaw);
    const f = new THREE.Vector3(-o.x, -o.y, -o.z).normalize();
    const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
    const u = new THREE.Vector3().crossVectors(r, f);
    let rx0 = Infinity;
    let rx1 = -Infinity;
    let uy0 = Infinity;
    let uy1 = -Infinity;
    for (const p of points) {
      const a = p.x * r.x + p.y * r.y + p.z * r.z;
      const b = p.x * u.x + p.y * u.y + p.z * u.z;
      rx0 = Math.min(rx0, a);
      rx1 = Math.max(rx1, a);
      uy0 = Math.min(uy0, b);
      uy1 = Math.max(uy1, b);
    }
    const fit = frameZoom(rx1 - rx0, uy1 - uy0, free.w, free.h, h);
    const z = fixed ?? clampZ(Math.min(maxZoom, fit));
    const ppu = (h * z) / ISO_VIEW_H;
    // The middle of the points lands on the middle of the free rectangle; then slide along the view line down to the ground.
    const mid = r.clone().multiplyScalar((rx0 + rx1) / 2).add(u.clone().multiplyScalar((uy0 + uy1) / 2));
    const ox = free.x + free.w / 2 - w / 2;
    const oy = free.y + free.h / 2 - (h / 2 - lift); // T15-6: the look point sits `lift` px above the middle
    const c = mid.sub(r.multiplyScalar(ox / ppu)).add(u.multiplyScalar(oy / ppu));
    c.add(f.multiplyScalar(-c.y / f.y));
    return { fit, zoom: z, x: c.x, z: c.z };
  };

  /** The held view at this frame's yaw: with its `near` points while they cost no closeness. */
  const solveShot = (s: FishShot): ReturnType<typeof solveFrame> => {
    const fixed = shotOwnZoom ? zoomGoal : undefined;
    if (!s.near) return solveFrame(s.points, s.free, s.maxZoom, yawCtl.yaw, fixed);
    const cap = Math.max(s.maxZoom, shotBefore);
    const all = solveFrame([...s.points, ...s.near.points], s.free, cap, yawCtl.yaw, fixed);
    return all.fit >= Math.max(s.near.minZoom, shotBefore) ? all : solveFrame(s.points, s.free, cap, yawCtl.yaw, fixed);
  };

  /** Scratch for the settle's projections. */
  const sp = new THREE.Vector3();
  const screenOf = (x: number, y: number, z: number): { x: number; y: number } => {
    const v = sp.set(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  };
  /**
   * The ground goal of a view settle (core/viewSettle.ts) with the avatar at `at`: the room's floor (the bounds) covers more of the free
   * area, the avatar stays in its middle; null = a big place, or no clear gain.
   */
  const settleGoal = (at: { x: number; z: number }, keep: readonly THREE.Vector3[] = []): { x: number; z: number } | null => {
    if (!settleApplies(bounds, ISO_VIEW_H / zoom)) return null;
    place();
    // The room box (floor + back wall height): what lies above the floor's far edges is wall, not sky.
    const corners = [[0, 0], [bounds.w, 0], [bounds.w, bounds.d], [0, bounds.d]] as const;
    const floor = convexHull(corners.flatMap(([x, z]) => [screenOf(x, 0, z), screenOf(x, wallH, z)]));
    const pad = keep.length > 0 ? 0.42 : 0.7;
    const body = [];
    for (const [ox, oz] of [[-pad, -pad], [pad, pad], [-pad, pad], [pad, -pad]] as const) body.push(screenOf(at.x + ox, 0, at.z + oz), screenOf(at.x + ox, 2, at.z + oz));
    const box = screenBox(body);
    if (!box) return null;
    const area = freeArea(w, h);
    // With the bar line to keep, the avatar may stand half the corner stack lower: the room sits in the middle, not high over an empty band.
    const free = keep.length > 0 && w <= PHONE_MAX_W ? { ...area, h: area.h + STACK_H / 2 } : area;
    const s = settleShift(free, { ...free, h: Math.max(free.h, h - free.y - FREE_BOTTOM) }, floor, box, keep.map((p) => screenOf(p.x, p.y, p.z)));
    if (!s) return null;
    const g = panGround(s.dx, s.dy, yawCtl.yaw, ISO_VIEW_H / zoom / h);
    return { x: shown.x + g.x, z: shown.z + g.z };
  };

  /** The room's rest round the avatar, at the zoom the view goes to. */
  const settleHome = (at: { x: number; z: number }): void => {
    const z = zoom;
    zoom = zoomGoal;
    frustum();
    settleAt = settleGoal(at, interest());
    zoom = z;
    frustum();
    place();
  };

  return {
    camera,
    turn(dir) {
      follow();
      ownYaw = null;
      settleAt = null; // T18-1: a new turn takes the view
      pivotTurn = true;
      yawCtl.nudge(dir, cameraSnap());
      settleTurn = true;
      keep();
    },
    spin(dir) {
      follow();
      if (dir !== 0) ownYaw = null;
      settleAt = null; // T18-1: a new turn takes the view
      pivotTurn = true;
      yawCtl.spin(dir, cameraSnap());
      if (dir === 0) settleTurn = true;
      if (dir === 0) keep();
    },
    rotate(rad) {
      follow();
      if (rad !== 0) ownYaw = null;
      settleAt = null; // T18-1: a new turn takes the view
      pivotTurn = true;
      const y = yawCtl.yaw;
      yawCtl.rotate(rad, performance.now());
      swing(y);
      place();
    },
    rotateEnd() {
      settleTurn = true;
      yawCtl.end(performance.now(), cameraSnap());
      keep();
    },
    resetYaw() {
      follow();
      pivotTurn = true;
      yawCtl.reset(homeYaw ?? ISO_YAW0);
      settleAt = null;
      settleTurn = true; // T15D-6: the compass view settles like a turn (it framed the room in the lower half with sky above)
      // The place's first view is lent, never the player's own turn: the next place opens at its own first view (play test 28 Dec).
      releaseYaw(me);
      ownYaw = homeYaw === null ? null : sessionYaw();
      if (look.on) {
        look = FREE_LOOK_OFF;
        recentring = home !== null;
        panSpeed = { x: 0, y: 0 };
      }
    },
    acted() {
      actedSince = true;
    },
    get freeLooking() {
      return look.on || recentring;
    },
    snapNow() {
      follow();
      ownYaw = null;
      yawCtl.snapNow();
      keep();
    },
    get homeYaw() {
      return homeYaw ?? ISO_YAW0;
    },
    get yaw() {
      return yawCtl.yaw;
    },
    drag(dx) {
      follow();
      if (dx !== 0) ownYaw = null;
      settleAt = null; // T18-1: a new turn takes the view
      pivotTurn = true;
      const y = yawCtl.yaw;
      yawCtl.rotate(-dx * DRAG_TURN_RAD_PER_PX, performance.now());
      swing(y);
      place();
    },
    dragEnd() {
      settleTurn = true;
      yawCtl.end(performance.now(), cameraSnap());
      keep();
    },
    pan(dx, dy, unclamped = false) {
      if (!unclamped) {
        const now = performance.now();
        panSpeed = panning ? trackGlide(panSpeed, dx, dy, (now - panAt) / 1000) : { x: 0, y: 0 };
        panning = true;
        panAt = now;
        // A player pan: the free look starts (or goes on); an ease back that was running stops under the finger.
        look = freeLookPan(look, now, feet);
        recentring = false;
      } else {
        // The guide peek (a NEW target) takes the view: it is no free look, so the idle re-centre never undoes it, nor does a settle.
        if (look.on || recentring) endLook();
        settleAt = null;
      }
      applyPan(dx, dy, unclamped);
    },
    slide(dx, dy) {
      look = freeLookPan(look, performance.now(), feet);
      recentring = false;
      panning = false;
      panSpeed = { x: 0, y: 0 };
      settleAt = null;
      applyPan(dx, dy, false);
    },
    panEnd() {
      if (!panning) return;
      panning = false;
      if (performance.now() - panAt > GLIDE_REST_MS) panSpeed = { x: 0, y: 0 };
    },
    setBounds(bw, bd, wh = 0) {
      bounds = { w: bw, d: bd };
      wallH = wh;
    },
    setInterest(points) {
      interest = points;
    },
    zoomBy(f) {
      shotOwnZoom = true;
      zoom = clampZ(zoom * f);
      zoomGoal = zoom;
      zoomVel = 0;
      frustum();
    },
    zoomEased(f, pinch = false) {
      shotOwnZoom = true;
      zoomGoal = clampZ(zoomGoal * f);
      zoomSmooth = pinch ? PINCH_ZOOM_SMOOTH_S : WHEEL_ZOOM_SMOOTH_S;
    },
    setSize(nw, nh) {
      w = Math.max(1, nw);
      h = Math.max(1, nh);
      reclamp();
      frustum();
      place();
    },
    update(dtS, avatar, deadzone = FOLLOW_DEADZONE, here) {
      follow();
      if (here) {
        home = { x: here.at.x, z: here.at.z };
        const f = here.feet ?? here.at;
        feet = { x: f.x, z: f.z };
        const now = performance.now();
        // A drag still going (a pan input within the last second: a build edge pan never calls panEnd) or a glide after it.
        const dragging = (panning && now - panAt < 1000) || panSpeed.x !== 0 || panSpeed.y !== 0;
        const r = freeLookStep(look, { now, avatar: feet, dragging, hold: here.hold, acted: actedSince });
        actedSince = false;
        look = r.state;
        if (r.recentre) {
          recentring = true;
          panSpeed = { x: 0, y: 0 };
        }
      }
      const y0 = yawCtl.yaw;
      yawCtl.update(dtS);
      swing(y0);
      // T15-6: the bag lift eases (about 0.2 s) and lands on whole px.
      if (lift !== liftGoal) {
        lift += (liftGoal - lift) * dampK(12, dtS);
        if (Math.abs(liftGoal - lift) < 0.5) lift = liftGoal;
        frustum();
      }
      // F1: the fishing view: solved at this frame's yaw, so a turn keeps both in the picture.
      const held = shot && !look.on ? solveShot(shot) : null;
      if (held && !shotOwnZoom) {
        zoomGoal = held.zoom;
        zoomSmooth = SHOT_SMOOTH_S;
      }
      if (shotCut && zoom !== zoomGoal && !shotOwnZoom) {
        zoom = zoomGoal;
        zoomVel = 0;
        frustum();
      }
      // A zoom-out that only showed something goes home: the player's own zoom, the avatar in the room's rest (a walk's follow does that itself).
      if (visit) {
        const r = zoomVisitStep(visit, zoomGoal, dtS, avatar !== null);
        visit = r.visit;
        if (r.home !== null) {
          zoomGoal = clampZ(r.home);
          zoomSmooth = SHOT_SMOOTH_S;
          if (home && !avatar && !look.on && !recentring && !shot) {
            target = { ...home };
            settleHome(home);
          }
        }
      }
      // Eased zoom (wheel / pinch): critically damped in log space.
      if (zoom !== zoomGoal) {
        const z = smoothZoom({ value: zoom, vel: zoomVel }, zoomGoal, zoomSmooth, dtS);
        zoom = z.value;
        zoomVel = z.vel;
        frustum();
      }
      // A pan that let go glides on and dies off.
      if (!panning && (panSpeed.x !== 0 || panSpeed.y !== 0)) {
        const g = stepGlide(panSpeed, dtS);
        panSpeed = g.next;
        if (g.move.x !== 0 || g.move.y !== 0) applyPan(g.move.x, g.move.y, false);
      }
      const visible = ISO_VIEW_H / zoom;
      // FREE LOOK: while the player looks around the view stays where they put it; the ease back aims at the avatar itself (centred).
      // T18-1: a player turn that settled (not dragging, at its goal) with the avatar standing: show the room, not the sky beside it.
      // fix/first-view 18 Dec: the same when the avatar comes to rest in a room (after a serve the lower third was often empty sky).
      const turned = settleTurn && !yawCtl.dragging && yawCtl.spinning === 0 && Math.abs(yawCtl.goal - yawCtl.yaw) < 1e-3;
      // The open bag lifts the picture (setLift): a rest found now would be wrong by that lift once it closes. It waits for the bag.
      const lifted = lift > 0 || liftGoal > 0;
      const stopped = wasMoving && !avatar && here !== undefined;
      if (lifted) settleTurn ||= stopped;
      else if (turned) settleTurn = false;
      wasMoving = avatar !== null && here !== undefined;
      if (!lifted && (turned || stopped) && here && !here.hold && !avatar && !look.on && !recentring) settleAt = settleGoal(here.at, interest());
      if (settleAt && (avatar || look.on || recentring)) settleAt = null;
      if (settleAt) {
        target = { ...settleAt };
        if (Math.hypot(settleAt.x - shown.x, settleAt.z - shown.z) < 0.02) settleAt = null;
      }
      if (recentring && home) target = { ...home };
      else if (avatar && !look.on) target = followTarget(target, avatar, visible * deadzone);
      if (held) {
        settleAt = null;
        target = { x: held.x, z: held.z };
      }
      if (shotCut && !look.on && !recentring) {
        shown = { ...target };
        shownVel = { x: 0, z: 0 };
      }
      if (!shot) shotCut = false;
      // The follow: critically damped, so any frame rate gives the same glide (no stop-start).
      const ease = recentring ? RECENTRE_SMOOTH_S : held ? SHOT_SMOOTH_S : FOLLOW_SMOOTH_S;
      const sx = smoothDamp({ value: shown.x, vel: shownVel.x }, target.x, ease, dtS);
      const sz = smoothDamp({ value: shown.z, vel: shownVel.z }, target.z, ease, dtS);
      shown = { x: sx.value, z: sz.value };
      shownVel = { x: sx.vel, z: sz.vel };
      if (recentring && Math.hypot(target.x - shown.x, target.z - shown.z) < 0.01) recentring = false;
      place();
    },
    setFocus(z, x, zz) {
      const zoomed = z !== focus.zoom;
      focus = { zoom: z, x, z: zz };
      if (zoomed) frustum();
    },
    ground() {
      return { x: Math.sin(yawCtl.yaw), z: Math.cos(yawCtl.yaw) };
    },
    toScreen(p, out = { x: 0, y: 0 }) {
      const v = projected.copy(p).project(camera);
      out.x = ((v.x + 1) / 2) * w;
      out.y = ((1 - v.y) / 2) * h;
      return out;
    },
    showBackWalls() {
      follow();
      pivotTurn = true;
      yawCtl.showBackWalls();
      keep();
    },
    frame(points, free, maxZoom = 1) {
      if (points.length === 0) return zoom;
      follow();
      // At the view this turn settles on.
      const c = solveFrame(points, free, maxZoom, yawCtl.dragging ? yawCtl.yaw : yawCtl.goal);
      zoom = c.zoom;
      zoomGoal = zoom;
      zoomVel = 0;
      frustum();
      shot = null;
      endLook();
      settleAt = null;
      pivotTurn = false;
      target = { x: c.x, z: c.z };
      shown = { ...target };
      shownVel = { x: 0, z: 0 };
      place();
      return c.fit;
    },
    zoomVisit(f) {
      visit = startZoomVisit(visit, zoomGoal, clampZ(zoomGoal * f));
      visit.to = clampZ(visit.to);
      zoomGoal = visit.to;
      zoomSmooth = SHOT_SMOOTH_S;
      shotOwnZoom = true;
    },
    holdVisit() {
      visit = holdZoomVisit(visit);
    },
    get restZoom() {
      return visit && Math.abs(visit.to - zoomGoal) < 1e-6 ? visit.from : zoomGoal;
    },
    showPair(own, other, free, minZoom, closer = 0, asVisit = false) {
      const c = solveFrame([...own, ...other], free, Math.max(zoomGoal, closer), yawCtl.goal);
      if (c.fit < Math.min(zoomGoal, minZoom)) return;
      visit = asVisit && c.zoom < zoomGoal - 1e-6 ? { ...startZoomVisit(visit, zoomGoal, c.zoom), to: c.zoom } : null;
      zoomGoal = c.zoom;
      zoomSmooth = SHOT_SMOOTH_S;
      settleAt = { x: c.x, z: c.z };
    },
    setShot(s) {
      if (s) {
        if (!shot) shotBefore = this.restZoom;
        if (!shot || shot.key !== s.key) shotOwnZoom = false;
        shotCut = s.cut;
      } else if (shot) {
        // Back out: the zoom from before the cast (unless the player chose one), the avatar in the middle.
        if (!shotOwnZoom) {
          zoomGoal = clampZ(shotBefore);
          zoomSmooth = SHOT_SMOOTH_S;
        }
        if (home && !look.on) {
          target = { ...home };
          if (shot.settle) settleHome(home);
        }
      }
      shot = s;
    },
    setZoomSpan(v) {
      span = v;
      reclamp();
      frustum();
    },
    setHomeYaw(v) {
      homeYaw = v;
      // H2: out of a place with its own yaw: back to the player's own (the session's), at once (the switch is under the fade).
      if (v === null && ownYaw !== null) {
        // The session yaw: the own one from before the square, or a newer one another camera (the land, a run) wrote meanwhile.
        ownYaw = null;
        pivotTurn = false;
        yawCtl.face(sessionYaw());
        place();
      }
    },
    faceYaw(v) {
      follow();
      pivotTurn = false;
      if (ownYaw === null) ownYaw = sessionYaw();
      yawCtl.face(v);
      place();
    },
    get zoomGoal() {
      return zoomGoal;
    },
    get placeYaw() {
      return ownYaw !== null;
    },
    setLift(px) {
      liftGoal = Math.max(0, Math.round(px));
    },
    get lift() {
      return lift;
    },
    jumpTo(p) {
      endLook();
      shot = null;
      settleAt = null;
      pivotTurn = false;
      target = { ...p };
      shown = { ...p };
      shownVel = { x: 0, z: 0 };
      place();
    },
  };
}
