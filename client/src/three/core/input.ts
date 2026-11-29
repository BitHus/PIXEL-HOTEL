// 3D pointer and key input (no rules): a TAP acts (hooks.tap), a press held HOLD_WALK_MS walks toward the pointer while it lasts
// (hooks.hold), a sideways DRAG turns the room with the pointer (it settles on a quarter view), two fingers pinch-zoom, the wheel zooms, Z / C turn (Q and E belong
// to the game: E uses / pours, Q drinks a potion). A press that something claims first (the pour: hooks.press) belongs to it until release.
/** A press is a tap only when it moved less than this (CSS px) and was shorter than TAP_MS. */
export const TAP_MOVE_PX = 8;
export const TAP_MS = 300;
/** Held this long (and not a drag), the press walks toward the pointer. */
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
  turn(dir: 1 | -1): void;
  /** A sideways drag turns the room by dx CSS px since the last call; dragEnd lets it settle. */
  drag(dx: number): void;
  dragEnd(): void;
  zoom(factor: number): void;
  /** True while something (an open panel) owns the screen: presses only close it (tap is still called). */
  blocked(): boolean;
}

export function attachInput(canvas: HTMLElement, h: InputHooks): void {
  const pointers = new Map<number, Screen>();
  let down: { id: number; x: number; y: number; t: number; claimed: boolean; holding: boolean; turning: boolean; last: Screen } | null = null;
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
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      // A second finger: the press is a pinch now (a claimed press ends first).
      if (down?.claimed) h.release(down.last, false);
      if (down?.turning) h.dragEnd();
      down = null;
      window.clearTimeout(holdTimer);
      pinch = spread();
      return;
    }
    if (pointers.size > 2) return;
    const at = { x: e.clientX, y: e.clientY };
    const claimed = !h.blocked() && h.press(at);
    down = { id: e.pointerId, ...at, t: performance.now(), claimed, holding: false, turning: false, last: at };
    window.clearTimeout(holdTimer);
    if (!claimed && !h.blocked()) {
      holdTimer = window.setTimeout(() => {
        if (!down || down.claimed || down.turning) return;
        down.holding = true;
        h.hold(down.last);
      }, HOLD_WALK_MS);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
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
    const dx = down.last.x - down.x;
    if (down.turning) h.drag(down.last.x - before.x);
    else if (Math.abs(dx) >= TAP_MOVE_PX && Math.abs(dx) > Math.abs(down.last.y - down.y)) {
      down.turning = true;
      window.clearTimeout(holdTimer);
      h.drag(dx);
    }
  });

  const end = (e: PointerEvent, cancelled: boolean): void => {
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
    if (d.turning) return h.dragEnd();
    if (cancelled || d.holding) return;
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
