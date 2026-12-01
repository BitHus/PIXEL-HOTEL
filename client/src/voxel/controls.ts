// VOXEL PROTOTYPE input (DOM only; the finger rules are fingers.ts). Own pointer wiring instead of three/core/input.ts: that one treats
// ANY two fingers as a pinch, here the stick and an acting finger work together. Keys: WASD / arrows move, E or F = Action, Z / C turn,
// 1-3 pick the tool; the right mouse button dragged sideways turns the view.
import { HOLD_WALK_MS, type Screen, TAP_MOVE_PX, TAP_MS } from '../three/core/input.ts';
import { ACT_GRACE_MS, Fingers, type MoveMode, tapWalkOn } from './fingers.ts';
import { dragBase, type StickVec, stickVec } from '../three/core/moveMode.ts';

/** The stick's radius = full speed (CSS px). */
export const STICK_R = 52;

export interface ControlHooks {
  mode(): MoveMode;
  /** The stick moved (base and thumb for drawing) or was let go (null). */
  stick(view: { base: Screen; thumb: Screen } | null, vec: StickVec): void;
  /** An acting finger or the mouse presses; true = it punched or placed and owns the press. */
  press(at: Screen): boolean;
  /** An owning press moved. */
  slide(at: Screen): void;
  /** An owning press ended (lifted, cancelled or turned into a pinch). */
  release(): void;
  /** A short press that did not act. */
  tap(at: Screen): void;
  /** A short tap by the stick thumb (tap-to-walk only): it may walk, it never acts. */
  stickTap(at: Screen): void;
  /** Tap-to-walk only: a held or dragged press on the floor steers the walk. */
  hold(at: Screen): void;
  /** E / F pressed or let go. */
  action(down: boolean): void;
  tool(index: number): void;
  hover(at: Screen): void;
  turn(dir: 1 | -1): void;
  drag(dx: number): void;
  dragEnd(): void;
  zoom(factor: number): void;
}

export interface Controls {
  /** The keys' screen direction (x right, y down), length 0 or 1. */
  keyDir(): { x: number; y: number };
  /** Lets go of everything (the window lost focus, the phone was turned, the mode changed). */
  reset(): void;
}

interface Press {
  start: Screen;
  last: Screen;
  t: number;
  fired: boolean;
  owns: boolean;
  holding: boolean;
  moved: boolean;
  grace: number;
  holdTimer: number;
}

const MOVE_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
const NO_STICK: StickVec = { x: 0, y: 0, m: 0 };

export function attachControls(canvas: HTMLElement, h: ControlHooks): Controls {
  const fingers = new Fingers();
  const presses = new Map<number, Press>();
  const keys = new Set<string>();
  const actionKeys = new Set<string>();
  let base: Screen | null = null;
  let pinch = 0;
  let turning: { id: number; x: number } | null = null;

  // The page is a game: no selection, menu, drag, double-tap zoom, page pinch or scroll.
  for (const type of ['dragstart', 'selectstart', 'contextmenu', 'dblclick', 'gesturestart']) document.addEventListener(type, (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  const clearTimers = (p: Press): void => {
    window.clearTimeout(p.grace);
    window.clearTimeout(p.holdTimer);
  };
  /** The press takes effect: it acts, or (tap-to-walk) it may become a hold-walk. */
  const fire = (p: Press): void => {
    if (p.fired) return;
    p.fired = true;
    window.clearTimeout(p.grace);
    p.owns = h.press(p.last);
  };
  const startHold = (p: Press): void => {
    if (p.owns || p.holding || !tapWalkOn(h.mode())) return;
    window.clearTimeout(p.holdTimer);
    p.holding = true;
    h.hold(p.last);
  };
  /** Ends a world press without a tap. */
  const drop = (id: number): void => {
    const p = presses.get(id);
    if (!p) return;
    presses.delete(id);
    clearTimers(p);
    if (p.owns) h.release();
  };
  const letStickGo = (): void => {
    base = null;
    h.stick(null, NO_STICK);
  };
  const pushStick = (at: Screen): void => {
    if (!base) return;
    base = dragBase(base, at, STICK_R);
    h.stick({ base, thumb: at }, stickVec(at.x - base.x, at.y - base.y, STICK_R));
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const at = { x: e.clientX, y: e.clientY };
    const mouse = e.pointerType === 'mouse';
    if (mouse && e.button !== 0) {
      if (e.button === 2 && presses.size === 0) turning = { id: e.pointerId, x: e.clientX };
      return;
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone cannot be captured.
    }
    const { role, ended } = fingers.down(e.pointerId, at.x, at.y, !mouse, h.mode(), innerWidth, innerHeight);
    if (ended !== null) drop(ended);
    if (role === 'pinch') pinch = fingers.spread();
    if (role === 'stick') {
      base = at;
      pushStick(at);
    }
    // A stick finger in Both mode keeps a press record only so a short tap there can still WALK (it can never act).
    if (role !== 'world' && !(role === 'stick' && tapWalkOn(h.mode()))) return;
    const p: Press = { start: at, last: at, t: performance.now(), fired: role === 'stick', owns: false, holding: false, moved: false, grace: 0, holdTimer: 0 };
    presses.set(e.pointerId, p);
    if (role === 'stick') return;
    if (mouse) fire(p);
    else p.grace = window.setTimeout(() => fire(p), ACT_GRACE_MS);
    p.holdTimer = window.setTimeout(() => {
      fire(p);
      startHold(p);
    }, HOLD_WALK_MS);
  });

  canvas.addEventListener('pointermove', (e) => {
    const at = { x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse') h.hover(at);
    if (turning && turning.id === e.pointerId) {
      if ((e.buttons & 2) === 0) return endTurn();
      h.drag(e.clientX - turning.x);
      turning.x = e.clientX;
      return;
    }
    const f = fingers.move(e.pointerId, at.x, at.y);
    if (!f) return;
    if (f.role === 'pinch') {
      const now = fingers.spread();
      if (now > 0 && pinch > 0) h.zoom(now / pinch);
      pinch = now;
      return;
    }
    const p = presses.get(e.pointerId);
    if (p) {
      p.last = at;
      if (Math.hypot(at.x - p.start.x, at.y - p.start.y) >= TAP_MOVE_PX) p.moved = true;
    }
    if (f.role === 'stick') return pushStick(at);
    if (!p) return;
    if (p.moved) fire(p);
    if (p.owns) return h.slide(at);
    if (p.holding) return h.hold(at);
    if (p.moved) startHold(p);
  });

  const endTurn = (): void => {
    turning = null;
    h.dragEnd();
  };
  const end = (e: PointerEvent, cancelled: boolean): void => {
    if (turning && turning.id === e.pointerId && (cancelled || (e.buttons & 2) === 0)) return endTurn();
    const f = fingers.up(e.pointerId);
    if (!f) return;
    if (f.role === 'stick') letStickGo();
    const p = presses.get(e.pointerId);
    if (!p) return;
    presses.delete(e.pointerId);
    clearTimers(p);
    const short = !cancelled && !p.moved && performance.now() - p.t < TAP_MS;
    // Lifted before the grace ran out: it acts now.
    if (!cancelled && !p.fired) fire(p);
    if (p.owns) return h.release();
    if (!short || p.holding) return;
    const at = { x: e.clientX, y: e.clientY };
    if (f.role === 'stick') h.stickTap(at);
    else h.tap(at);
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));
  canvas.addEventListener('lostpointercapture', (e) => end(e, true));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      h.zoom(Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false },
  );

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code in MOVE_KEYS) {
      e.preventDefault();
      keys.add(e.code);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      const first = actionKeys.size === 0;
      actionKeys.add(e.code);
      if (first) h.action(true);
    }
    if (e.code === 'KeyZ') h.turn(-1);
    if (e.code === 'KeyC') h.turn(1);
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (n >= 0) h.tool(n);
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (actionKeys.delete(e.code) && actionKeys.size === 0) h.action(false);
  });

  const reset = (): void => {
    for (const id of [...presses.keys()]) drop(id);
    fingers.clear();
    keys.clear();
    if (actionKeys.size > 0) h.action(false);
    actionKeys.clear();
    if (turning) endTurn();
    letStickGo();
  };
  addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => document.hidden && reset());

  return {
    keyDir() {
      let x = 0;
      let y = 0;
      for (const k of keys) {
        x += MOVE_KEYS[k]![0];
        y += MOVE_KEYS[k]![1];
      }
      x = Math.sign(x);
      y = Math.sign(y);
      const l = Math.hypot(x, y) || 1;
      return { x: x / l, y: y / l };
    },
    reset,
  };
}
