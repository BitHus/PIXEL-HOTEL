// 3D pointer and key input (no rules): a TAP acts (hooks.tap), a press held HOLD_WALK_MS walks toward the pointer while it lasts
// (hooks.hold), a one-finger (left button) DRAG moves the view (owner 29 Nov), two fingers pinch-zoom, the wheel zooms.
// FREE LOOK (owner 4 Dec, core/freeLook.ts): two fingers also PAN by their midpoint (dead zone, together with pinch and twist); PC: the
// middle button or SHIFT + left drag pans (also over a waiting pour or a block); the rig eases back onto the avatar later (cameraRig.ts).
// CAMERA TURN (owner 2 Dec, FREE ROTATION, replaces the fixed-on-touch rule): the camera turns FREELY. Touch: two fingers TWIST (hooks.twist,
// together with the pinch zoom; a dead zone so a pure pinch never turns) and the on-screen rotate control (core/rotateControl3d.ts); one
// finger never turns. PC: the RIGHT mouse button dragged sideways turns the room (hooks.drag, hooks.dragEnd settles it), Z / C turn a step
// (held = they spin: hooks.spin). Q and E belong to the game (E uses / pours, Q drinks a potion). A press that something claims first (the pour: hooks.press) belongs to it until release.

import { tapLimits } from './calmControls.ts';
import { walkShortcut } from '../../ui/walkShortcut.ts';
import { classifyPress, pressMs, TAP_MOVE_PX, TAP_MS, wheelZoomFactor } from './mouseFeel.ts';
import { angleDelta, TWIST_START, twistStep } from './yawCtl.ts';
import { joinsTwist, PAIR_JOIN_MS, pairVerdict, turnKeyDir } from './gestures.ts';
import { MID_PAN_START, midPanStep, midpoint } from './freeLook.ts';

// A press is a tap only when it moved less than TAP_MOVE_PX (CSS px) and was shorter than TAP_MS (mouseFeel.ts classifyPress).
export { TAP_MOVE_PX, TAP_MS };
/** Held this long (and not a drag), the press walks toward the pointer (a drag before it moves the view, owner 29 Nov). */
export const HOLD_WALK_MS = TAP_MS;
/** A turn key held this long (ms) goes from one step to a steady spin. */
const SPIN_AFTER_MS = 350;

export interface Screen {
  x: number;
  y: number;
}

export interface InputHooks {
  /** A press went down; true = it is claimed (the pour) and nothing else happens until it ends (release). */
  press(at: Screen): boolean;
  /** A claimed press moved (drags of a ghost or an item). */
  move(at: Screen): void;
  /** A claimed press ended; tap = it stayed under TAP_MOVE_PX and TAP_MS; cancelled = a second finger, a lost window or the browser took it. */
  release(at: Screen, tap: boolean, cancelled?: boolean): void;
  tap(at: Screen): void;
  /** The hold-walk: called when it starts and while the pointer moves. */
  hold(at: Screen): void;
  /** The finger of a running hold-walk lifted (or a second finger / the browser ended it). */
  holdEnd?(): void;
  /** False = nothing walks or acts on a hold now (building): a finger that rested first still drags the view. */
  canHold?(): boolean;
  /** Z / C: one turn step (PC keys). */
  turn(dir: 1 | -1): void;
  /** Z / C held longer than a tap: the room spins that way until the key lifts (spin(0)). */
  spin?(dir: -1 | 0 | 1): void;
  /** TWO-FINGER TWIST: the room turns by rad (the angle between the fingers changed, clockwise positive); twistEnd = the fingers lifted. */
  twist?(rad: number): void;
  twistEnd?(): void;
  /** A right-button mouse drag turns the room by dx CSS px since the last call; dragEnd lets it settle on a quarter view. */
  drag(dx: number): void;
  dragEnd(): void;
  /** One finger (or the middle mouse button) moved the view by this many CSS px; panEnd = it let go (the view may glide on). */
  pan(dx: number, dy: number): void;
  panEnd?(): void;
  /** `pinch` = two fingers (follow them closely); false = the wheel (softer ease). */
  zoom(factor: number, pinch?: boolean): void;
  /** True while something (an open panel) owns the screen: presses only close it (tap is still called). */
  blocked(): boolean;
  /**
   * 3D STICK IN ROOMS: a finger another module takes for its whole life (the floating stick, core/stick3d.ts). True = this input never
   * sees it: it is no press, no pan and never half of a pinch, so a second finger acts while the stick is held.
   */
  own?(e: PointerEvent): boolean;
  /** TWO-THUMB TWIST (REVIEW M4): the owner of this finger lets go of it (the stick releases); it becomes half of a pinch / twist. */
  disown?(id: number): void;
  /** REVIEW M5: true = the claimed press goes on when a second finger lands (a build drag, a held pour); the second finger is ignored. */
  keepsClaim?(): boolean;
  /** TWO THUMBS: true = this pointer is ignored for its whole life (a palm wider than PALM_PX). */
  ignore?(e: PointerEvent): boolean;
  /** TWO THUMBS: false = the two points lie in different zones (move / act): such fingers never join a pinch / twist. */
  sameSide?(a: Screen, b: Screen): boolean;
  /** TWIST OR WALK: how long (ms) a touch press waits for a second finger before `press` is asked (0 = at once: a pour, the reel, a fight). */
  pressWait?(at: Screen): number;
  /** TWIST OR WALK (gestures.ts pairVerdict): how long the stick finger and this one may rest undecided; 0 = they never make a pair here. */
  pairWait?(at: Screen): number;
  /** The owner of the first finger waits (true) or goes on (false) while the two are undecided. */
  undecided?(on: boolean): void;
  /** The right mouse button was clicked without a drag. */
  alt?(at: Screen): void;
}

export function attachInput(canvas: HTMLElement, h: InputHooks): void {
  const pointers = new Map<number, Screen>();
  /** Pointers owned by another module (hooks.own): ignored until they lift. */
  const owned = new Map<number, { x: number; y: number; t: number; stamp: number; last: Screen }>();
  /** TWO THUMBS: pointers ignored until they lift (a palm). */
  const ignored = new Set<number>();
  let down: { limits: ReturnType<typeof tapLimits>; id: number; x: number; y: number; t: number; stamp: number; claimed: boolean; waiting: boolean; armed: boolean; holding: boolean; panning: boolean; last: Screen } | null = null;
  /** The right mouse button is turning the room: its pointer id and last x (CSS px). */
  let turning: { id: number; x: number; y: number; moved: number } | null = null;
  /** PC MOUSE: the middle button (bit 4) or SHIFT + left drag (bit 1, FREE LOOK 4 Dec) pans the view (pointer id, last point, its buttons bit). */
  let midPan: { id: number; x: number; y: number; bit: number } | null = null;
  /** FREE LOOK (owner 4 Dec): TWO FINGERS pan by their midpoint (after a dead zone, freeLook.ts midPanStep) while they pinch and twist. */
  let pairMid = { x: 0, y: 0 };
  let pairPan = MID_PAN_START;
  const endPairPan = (): void => {
    if (pairPan.engaged) h.panEnd?.();
    pairPan = MID_PAN_START;
  };
  /** Cursor: grab while a drag moves the view, grabbing is the same drag held; '' gives the stylesheet back. */
  const cursor = (c: string): void => {
    canvas.style.cursor = c;
  };
  let pinch = 0;
  /** The angle between two fingers last move, and the twist's dead zone state. */
  let pinchAngle = 0;
  let twist = TWIST_START;
  const angle = (): number => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.atan2(b.y - a.y, b.x - a.x) : 0;
  };
  const endTwist = (): void => {
    if (twist.engaged) h.twistEnd?.();
    twist = TWIST_START;
  };
  let holdTimer = 0;
  const joinsPair = (ageMs: number, f: { x: number; y: number; last: Screen }): boolean =>
    ageMs <= PAIR_JOIN_MS && Math.hypot(f.last.x - f.x, f.last.y - f.y) < TAP_MOVE_PX;
  const spread = (): number => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  /** Two fingers are down: from here they pinch, twist and pan. */
  const startPinch = (): void => {
    // A second finger: the press is a pinch now (a claimed press ends first; a pan ends so its glide state is clean, REVIEW L6).
    if (down?.claimed) h.release(down.last, false, true);
    if (down?.holding) h.holdEnd?.();
    if (down?.panning) {
      cursor('');
      h.panEnd?.();
    }
    down = null;
    window.clearTimeout(waitTimer);
    window.clearTimeout(holdTimer);
    pinch = spread();
    pinchAngle = angle();
    twist = TWIST_START;
    const [p0, p1] = [...pointers.values()];
    if (p0 && p1) pairMid = midpoint(p0, p1);
    pairPan = MID_PAN_START;
  };
  /** The press acts: asked now (it waited for a second finger, or not at all). */
  let waitTimer = 0;
  const begin = (): void => {
    window.clearTimeout(waitTimer);
    if (!down?.waiting) return;
    down.waiting = false;
    down.claimed = !h.blocked() && h.press({ x: down.x, y: down.y });
    if (down.claimed || h.blocked()) return;
    down.armed = true;
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      if (!down || down.claimed || down.panning || h.canHold?.() === false) return;
      down.holding = true;
      h.hold(down.last);
    }, Math.max(0, down.limits.ms - (performance.now() - down.t)));
  };
  /** TWIST OR WALK: the stick's finger and the pressing one, both still new and unmoved (gestures.ts pairVerdict decides). */
  let pair: { stick: number; from: Screen; t: number; movedAt: number; wait: number; timer: number } | null = null;
  const makePair = (stick: number, from: Screen, wait: number): void => {
    window.clearTimeout(waitTimer);
    window.clearTimeout(holdTimer);
    pair = { stick, from, t: performance.now(), movedAt: 0, wait, timer: window.setInterval(judge, 16) };
    h.undecided?.(true);
  };
  const dropPair = (): void => {
    if (!pair) return;
    window.clearInterval(pair.timer);
    pair = null;
    h.undecided?.(false);
  };
  /** Walk with one, act with the other. */
  const splitPair = (): void => {
    dropPair();
    begin();
  };
  const judge = (): void => {
    const o = pair && owned.get(pair.stick);
    if (!pair || !o || !down) return splitPair();
    const now = performance.now();
    const stickPx = Math.hypot(o.last.x - o.x, o.last.y - o.y);
    const otherPx = Math.hypot(down.last.x - pair.from.x, down.last.y - pair.from.y);
    if (!pair.movedAt && Math.max(stickPx, otherPx) >= TAP_MOVE_PX) pair.movedAt = now;
    const v = pairVerdict({ stickPx, otherPx, ageMs: now - pair.t, movedMs: pair.movedAt ? now - pair.movedAt : 0, wait: pair.wait });
    if (v === 'wait') return;
    if (v === 'apart') return splitPair();
    const id = pair.stick;
    h.disown?.(id);
    dropPair();
    owned.delete(id);
    pointers.set(id, o.last);
    startPinch();
  };

  // The canvas is a game, not a picture: the browser must never drag, select or open a menu on it or around it.
  for (const type of ['dragstart', 'selectstart', 'contextmenu']) document.addEventListener(type, (e) => e.target instanceof HTMLInputElement || e.preventDefault());
  // Middle button: no browser autoscroll or paste-link; its click never reaches the game as a tap.
  canvas.addEventListener('mousedown', (e) => e.button === 1 && e.preventDefault());
  canvas.addEventListener('auxclick', (e) => e.preventDefault());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (h.ignore?.(e)) {
      ignored.add(e.pointerId);
      return;
    }
    if (pair) {
      ignored.add(e.pointerId); // a third finger while two are undecided
      return;
    }
    canvas.setPointerCapture?.(e.pointerId);
    // FREE LOOK (PC): SHIFT + left drag pans the view even over a thing a press would take (a waiting pour, a block); no tap, no walk.
    if (e.pointerType === 'mouse' && e.button === 0 && e.shiftKey && !down && !turning && !midPan && !h.blocked()) {
      midPan = { id: e.pointerId, x: e.clientX, y: e.clientY, bit: 1 };
      cursor('grabbing');
      return;
    }
    const now = performance.now();
    const here = { x: e.clientX, y: e.clientY };
    // TWIST OR WALK: where two fingers may wait undecided, they do (makePair); elsewhere they join at once, by time and place alone.
    const pairs = (h.pairWait?.(here) ?? 0) > 0;
    // REVIEW M4: a plain press that just went down and has not moved + this finger = a two-finger twist, so the stick must not take this one.
    const joinPress =
      e.button === 0 &&
      down !== null &&
      !down.claimed &&
      !pairs &&
      pointers.size === 1 &&
      joinsTwist(pressMs(down.stamp, e.timeStamp, down.t, now), Math.hypot(down.last.x - down.x, down.last.y - down.y), h.sameSide?.(down, here) ?? true);
    if (e.button === 0 && !joinPress && h.own?.(e)) {
      owned.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, stamp: e.timeStamp, last: { x: e.clientX, y: e.clientY } });
      if (down && !down.holding && !down.panning && pointers.size === 1 && !(down.claimed && h.keepsClaim?.())) {
        const wait = h.pairWait?.(down) ?? 0;
        if (wait > 0 && joinsPair(pressMs(down.stamp, e.timeStamp, down.t, now), down)) makePair(e.pointerId, down.last, wait);
      }
      return;
    }
    // REVIEW M4: a stick finger that just went down and has not moved + this finger = a twist: the stick lets go, nobody walks.
    if (e.button === 0 && pointers.size === 0 && h.disown && !pairs) {
      for (const [id, o] of owned) {
        if (!joinsTwist(pressMs(o.stamp, e.timeStamp, o.t, now), Math.hypot(o.last.x - o.x, o.last.y - o.y), h.sameSide?.(o, here) ?? true)) continue;
        h.disown(id);
        owned.delete(id);
        pointers.set(id, o.last);
        break;
      }
    }
    // REVIEW M5: a build drag or a held pour keeps its press; the second finger does nothing (the rotate buttons and Z / C still turn).
    if (e.button === 0 && pointers.size === 1 && down?.claimed && h.keepsClaim?.()) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      startPinch();
      return;
    }
    if (pointers.size > 2) return;
    // The right mouse button turns the room, the middle one pans (PC only); other non-left buttons do nothing. Only the left button (or a finger / pen) acts.
    if (e.button !== 0) {
      pointers.delete(e.pointerId);
      if (e.pointerType === 'mouse' && e.button === 2 && !down && !turning && !midPan && !h.blocked()) turning = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
      if (e.pointerType === 'mouse' && e.button === 1 && !down && !turning && !midPan && !h.blocked()) {
        midPan = { id: e.pointerId, x: e.clientX, y: e.clientY, bit: 4 };
        cursor('grabbing');
      }
      return;
    }
    const at = { x: e.clientX, y: e.clientY };
    down = { limits: tapLimits(e.pointerType), id: e.pointerId, ...at, t: now, stamp: e.timeStamp, claimed: false, waiting: true, armed: false, holding: false, panning: false, last: at };
    window.clearTimeout(holdTimer);
    if (e.pointerType === 'mouse' || h.blocked()) return begin();
    // TWIST OR WALK: the stick's finger went down just before and has not moved: these two may be a twist.
    const pairMs = h.pairWait?.(at) ?? 0;
    if (pairMs > 0) {
      for (const [id, o] of owned) if (joinsPair(pressMs(o.stamp, e.timeStamp, o.t, now), o)) return makePair(id, at, pairMs);
    }
    const ms = h.pressWait?.(at) ?? 0;
    if (ms > 0) waitTimer = window.setTimeout(begin, ms);
    else begin();
  });

  canvas.addEventListener('pointermove', (e) => {
    const o = owned.get(e.pointerId);
    if (o) {
      o.last = { x: e.clientX, y: e.clientY };
      if (pair?.stick === e.pointerId) judge();
      return;
    }
    if (turning && turning.id === e.pointerId) {
      // Buttons bit 2 = the right button; it was let go outside the window: settle.
      if ((e.buttons & 2) === 0) return endTurn();
      if (h.blocked()) return endTurn();
      cursor('grabbing');
      turning.moved += Math.abs(e.clientX - turning.x) + Math.abs(e.clientY - turning.y);
      turning.y = e.clientY;
      h.drag(e.clientX - turning.x);
      turning.x = e.clientX;
      return;
    }
    if (midPan && midPan.id === e.pointerId) {
      if ((e.buttons & midPan.bit) === 0 || h.blocked()) return endMid();
      h.pan(e.clientX - midPan.x, e.clientY - midPan.y);
      midPan.x = e.clientX;
      midPan.y = e.clientY;
      return;
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch > 0) {
      const now = spread();
      if (now > 0) h.zoom(now / pinch, true);
      pinch = now;
      // REVIEW L3: an open panel owns the screen: two fingers may still zoom the room behind it, never turn it.
      if (h.twist && !h.blocked()) {
        const a = angle();
        const r = twistStep(twist, angleDelta(pinchAngle, a));
        pinchAngle = a;
        twist = r.state;
        if (r.applied !== 0) h.twist(r.applied);
      }
      // FREE LOOK: the fingers' midpoint pans the view (an open panel owns the screen: never then).
      const [p0, p1] = [...pointers.values()];
      if (p0 && p1) {
        const m = midpoint(p0, p1);
        const r = midPanStep(pairPan, m.x - pairMid.x, m.y - pairMid.y);
        pairMid = m;
        pairPan = r.state;
        if ((r.dx !== 0 || r.dy !== 0) && !h.blocked()) h.pan(r.dx, r.dy);
      }
      return;
    }
    if (!down || down.id !== e.pointerId) return;
    const before = down.last;
    down.last = { x: e.clientX, y: e.clientY };
    if (pair) return judge();
    if (down.waiting && Math.hypot(down.last.x - down.x, down.last.y - down.y) >= down.limits.px) begin(); // it slides: one finger, it acts now
    if (down.holding) return h.hold(down.last);
    if (down.claimed) return h.move(down.last);
    if (h.blocked()) return;
    if (down.panning) h.pan(down.last.x - before.x, down.last.y - before.y);
    else if (Math.hypot(down.last.x - down.x, down.last.y - down.y) >= down.limits.px) {
      down.panning = true;
      window.clearTimeout(holdTimer);
      if (e.pointerType === 'mouse') cursor('grabbing');
      h.pan(down.last.x - down.x, down.last.y - down.y);
    }
  });

  const endTurn = (): void => {
    if (!turning) return;
    turning = null;
    cursor('');
    h.dragEnd();
  };
  const endMid = (): void => {
    if (!midPan) return;
    midPan = null;
    cursor('');
    h.panEnd?.();
  };
  const end = (e: PointerEvent, cancelled: boolean): void => {
    if (ignored.delete(e.pointerId)) return;
    if (owned.delete(e.pointerId)) {
      if (pair?.stick === e.pointerId) splitPair();
      return;
    }
    if (turning && turning.id === e.pointerId && (cancelled || (e.buttons & 2) === 0)) {
      const click = !cancelled && turning.moved < TAP_MOVE_PX;
      endTurn();
      if (click) h.alt?.({ x: e.clientX, y: e.clientY });
      return;
    }
    if (midPan && midPan.id === e.pointerId && (cancelled || (e.buttons & midPan.bit) === 0)) return endMid();
    pointers.delete(e.pointerId);
    if (pointers.size < 2) {
      pinch = 0;
      endTwist();
      endPairPan();
    }
    if (!down || down.id !== e.pointerId) return;
    if (pair) dropPair();
    if (down.waiting && !cancelled) begin(); // a quick tap: it acts now, at the lift
    if (!down) return;
    const d = down;
    down = null;
    window.clearTimeout(waitTimer);
    window.clearTimeout(holdTimer);
    if (d.holding) h.holdEnd?.();
    // CR1: the press time comes from the events' own stamps (a long frame must not turn a quick tap into a hold).
    const ms = pressMs(d.stamp, e.timeStamp, d.t, performance.now());
    if (d.claimed) {
      const at = { x: e.clientX, y: e.clientY };
      h.release(at, !cancelled && classifyPress(Math.hypot(at.x - d.x, at.y - d.y), ms, true, d.limits) === 'tap', cancelled);
      return;
    }
    if (d.panning) {
      cursor('');
      h.panEnd?.();
    }
    if (cancelled || d.panning) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    // CR1: a still press is a TAP when it was short by the event stamps, or when the hold-walk never began although it was armed (a busy
    // main thread starves the hold timer: such a press used to be neither a tap nor a hold and did nothing). A hold-walk that only began
    // because the lift waited behind a long frame is still a tap when the stamps say it was short.
    const moved = Math.hypot(dx, dy);
    if (classifyPress(moved, ms, true, d.limits) === 'tap' || (moved < d.limits.px && d.armed && !d.holding)) {
      h.tap({ x: e.clientX, y: e.clientY });
    }
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (h.blocked()) return;
      h.zoom(wheelZoomFactor(e.deltaY, e.deltaMode), false);
    },
    { passive: false },
  );
  // The window lost focus mid-drag (alt-tab, a dialog): settle every drag, nothing stays stuck.
  window.addEventListener('blur', () => {
    endTurn();
    endMid();
    if (down?.panning) {
      cursor('');
      h.panEnd?.();
    }
    dropPair();
    window.clearTimeout(waitTimer);
    if (down?.claimed) h.release(down.last, false, true);
    if (down?.holding) h.holdEnd?.();
    down = null;
    pointers.clear();
    owned.clear();
    ignored.clear();
    pinch = 0;
    endTwist();
    endPairPan();
    stopSpin();
    window.clearTimeout(holdTimer);
  });
  // Z / C: a tap = one step; held longer than SPIN_AFTER_MS = it spins until the key lifts.
  let spinKey: string | null = null;
  let spinTimer = 0;
  const stopSpin = (): void => {
    window.clearTimeout(spinTimer);
    if (spinKey !== null) h.spin?.(0);
    spinKey = null;
  };
  // The page was hidden mid-spin (REVIEW L2): it stops like on blur.
  document.addEventListener('visibilitychange', () => document.hidden && stopSpin());
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    // REVIEW L4: Ctrl+C / Ctrl+Z (and Cmd, Alt) never turn the room; text fields never do.
    const field = e.target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable);
    const k = walkShortcut(e);
    const dir = turnKeyDir(k, { ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey }, field);
    if (dir === 0) return;
    h.turn(dir);
    if (!h.spin) return;
    stopSpin();
    spinKey = k;
    spinTimer = window.setTimeout(() => h.spin?.(dir), SPIN_AFTER_MS);
  });
  window.addEventListener('keyup', (e) => {
    if (walkShortcut(e) === spinKey) stopSpin();
  });
}
