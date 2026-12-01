// 3D pointer and key input (no rules): a TAP acts (hooks.tap), a press held HOLD_WALK_MS walks toward the pointer while it lasts
// (hooks.hold), a one-finger (left button) DRAG moves the view (owner 29 Nov), two fingers pinch-zoom, the wheel zooms.
// CAMERA TURN (owner 30 Nov, after PLAN-3D-UI slice 1): FIXED on touch (no twist, no sideways slide, no buttons); on a PC the RIGHT mouse
// button dragged sideways turns the room (hooks.drag, eased to the nearest quarter on release: hooks.dragEnd) and Z / C turn a quarter.
// Q and E belong to the game (E uses / pours, Q drinks a potion). A press that something claims first (the pour: hooks.press) belongs to it until release.

/** A press is a tap only when it moved less than this (CSS px) and was shorter than TAP_MS. */
export const TAP_MOVE_PX = 8;
export const TAP_MS = 300;
/** Held this long (and not a drag), the press walks toward the pointer (a drag before it moves the view, owner 29 Nov). */
export const HOLD_WALK_MS = 300;

export interface Screen {
  x: number;
  y: number;
}

export interface InputHooks {
  /** A press went down; true = it is claimed (the pour) and nothing else happens until it ends (release). */
  press(at: Screen): boolean;
  /** A claimed press moved (drags of a ghost or an item). */
  move(at: Screen): void;
  /** A claimed press ended; tap = it stayed under TAP_MOVE_PX and TAP_MS. */
  release(at: Screen, tap: boolean): void;
  tap(at: Screen): void;
  /** The hold-walk: called when it starts and while the pointer moves. */
  hold(at: Screen): void;
  /** Z / C: a quarter turn (PC keys). */
  turn(dir: 1 | -1): void;
  /** A right-button mouse drag turns the room by dx CSS px since the last call; dragEnd lets it settle on a quarter view. */
  drag(dx: number): void;
  dragEnd(): void;
  /** One finger moved the view by this many CSS px. */
  pan(dx: number, dy: number): void;
  zoom(factor: number): void;
  /** True while something (an open panel) owns the screen: presses only close it (tap is still called). */
  blocked(): boolean;
  /**
   * 3D STICK IN ROOMS: a finger another module takes for its whole life (the floating stick, core/stick3d.ts). True = this input never
   * sees it: it is no press, no pan and never half of a pinch, so a second finger acts while the stick is held.
   */
  own?(e: PointerEvent): boolean;
}

export function attachInput(canvas: HTMLElement, h: InputHooks): void {
  const pointers = new Map<number, Screen>();
  /** Pointers owned by another module (hooks.own): ignored until they lift. */
  const owned = new Set<number>();
  let down: { id: number; x: number; y: number; t: number; claimed: boolean; holding: boolean; panning: boolean; last: Screen } | null = null;
  /** The right mouse button is turning the room: its pointer id and last x (CSS px). */
  let turning: { id: number; x: number } | null = null;
  let pinch = 0;
  let holdTimer = 0;
  const spread = (): number => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  // The canvas is a game, not a picture: the browser must never drag, select or open a menu on it or around it.
  for (const type of ['dragstart', 'selectstart', 'contextmenu']) document.addEventListener(type, (e) => e.target instanceof HTMLInputElement || e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    if (e.button === 0 && h.own?.(e)) {
      owned.add(e.pointerId);
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      // A second finger: the press is a pinch now (a claimed press ends first).
      if (down?.claimed) h.release(down.last, false);
      down = null;
      window.clearTimeout(holdTimer);
      pinch = spread();
      return;
    }
    if (pointers.size > 2) return;
    // The right mouse button turns the room (PC only); other non-left buttons do nothing. Only the left button (or a finger / pen) acts.
    if (e.button !== 0) {
      pointers.delete(e.pointerId);
      if (e.pointerType === 'mouse' && e.button === 2 && !down && !h.blocked()) turning = { id: e.pointerId, x: e.clientX };
      return;
    }
    const at = { x: e.clientX, y: e.clientY };
    const claimed = !h.blocked() && h.press(at);
    down = { id: e.pointerId, ...at, t: performance.now(), claimed, holding: false, panning: false, last: at };
    window.clearTimeout(holdTimer);
    if (!claimed && !h.blocked()) {
      holdTimer = window.setTimeout(() => {
        if (!down || down.claimed || down.panning) return;
        down.holding = true;
        h.hold(down.last);
      }, HOLD_WALK_MS);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (owned.has(e.pointerId)) return;
    if (turning && turning.id === e.pointerId) {
      // Buttons bit 2 = the right button; it was let go outside the window: settle.
      if ((e.buttons & 2) === 0) return endTurn();
      h.drag(e.clientX - turning.x);
      turning.x = e.clientX;
      return;
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch > 0) {
      const now = spread();
      if (now > 0) h.zoom(now / pinch);
      pinch = now;
      return;
    }
    if (!down || down.id !== e.pointerId) return;
    const before = down.last;
    down.last = { x: e.clientX, y: e.clientY };
    if (down.holding) return h.hold(down.last);
    if (down.claimed) return h.move(down.last);
    if (h.blocked()) return;
    if (down.panning) h.pan(down.last.x - before.x, down.last.y - before.y);
    else if (Math.hypot(down.last.x - down.x, down.last.y - down.y) >= TAP_MOVE_PX) {
      down.panning = true;
      window.clearTimeout(holdTimer);
      h.pan(down.last.x - down.x, down.last.y - down.y);
    }
  });

  const endTurn = (): void => {
    turning = null;
    h.dragEnd();
  };
  const end = (e: PointerEvent, cancelled: boolean): void => {
    if (owned.delete(e.pointerId)) return;
    if (turning && turning.id === e.pointerId && (cancelled || (e.buttons & 2) === 0)) return endTurn();
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (!down || down.id !== e.pointerId) return;
    const d = down;
    down = null;
    window.clearTimeout(holdTimer);
    if (d.claimed) {
      const at = { x: e.clientX, y: e.clientY };
      h.release(at, !cancelled && Math.hypot(at.x - d.x, at.y - d.y) < TAP_MOVE_PX && performance.now() - d.t < TAP_MS);
      return;
    }
    if (cancelled || d.holding || d.panning) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const ms = performance.now() - d.t;
    if (Math.hypot(dx, dy) < TAP_MOVE_PX && ms < TAP_MS) {
      h.tap({ x: e.clientX, y: e.clientY });
    }
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      h.zoom(Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false },
  );
  window.addEventListener('keydown', (e) => {
    if (e.repeat || (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName))) return;
    if (e.key === 'z' || e.key === 'Z') h.turn(-1);
    if (e.key === 'c' || e.key === 'C') h.turn(1);
  });
}
