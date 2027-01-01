// NO CLUTTER LAYERS (ui 18 Dec; owner: "buttons over texts, toasts over buttons, menus over toasts, toasts over menus"). ONE contract
// for everything that floats over the game (docs/NOTES.md NO CLUTTER LAYERS):
//  1. Every floating layer sits in one named band of the z scale below (CSS: var(--z-...) from ui/layers.css; keep both in step).
//  2. A toast is the top game layer but never covers anything: it is placed in FREE space (placeClear below), squeezes a tall menu
//     if it must (#ui.toast-squeeze), waits a moment if the screen has no room, and leaves early if a menu opens under it.
//  3. Buttons never overlap buttons; a card / panel either covers a button completely (an open panel over the HUD) or not at all.
// e2e/overlap.mjs checks 2 and 3 on the main screens at 412x915, 360x780 and 1280x720.

/** The z bands, low to high. A new floating layer picks the band of its kind, never a new number. */
export const Z = {
  /** Side panels (.panel) over the room. */
  panel: 1,
  /** HUD lanes: side buttons, run tops, orders strip, hotbar, build bars (2 to 9). */
  hud: 2,
  hotbar: 7,
  /** Chat drawer. */
  chat: 10,
  /** Guide card, world marks, small cards on the room (11 to 12). */
  card: 12,
  /** Scene fades between places. */
  fade: 20,
  /** Menu popup, emote wheel, lift, pour gauge (30 to 31). */
  menu: 30,
  /** Sheets that ask: welcome back, update letter, player card, catch card, photo (36 to 41). */
  sheet: 40,
  /** The toast: above every menu and sheet, placed in free space. */
  toast: 45,
  /** Full screens: character maker, big find. */
  screen: 60,
  /** The title screen. */
  title: 200,
} as const;

/** How long a toast that finds no free room waits for the screen to change before it shows anyway (ms). */
export const TOAST_HOLD_MS = 2000;
/** How often a visible toast checks that nothing opened under it (ms). */
export const TOAST_RECHECK_MS = 300;
/** The clear gap a toast keeps from buttons and panels (px). */
export const TOAST_GAP = 4;

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The area two rects share (0 when apart). */
export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Where a floating box goes: the shift (dx, dy) from its natural place that keeps it clear of every blocker and inside the view,
 * nearest first (a step up or down is cheaper than a step sideways; up wins a tie). overlap 0 = a free spot was found; otherwise
 * the spot with the least covered area. Pure: the client measures, this decides. */
export function placeClear(natural: Rect, blockers: readonly Rect[], view: Rect, step = 8, gap = TOAST_GAP): { dx: number; dy: number; overlap: number } {
  const w = natural.x1 - natural.x0;
  const h = natural.y1 - natural.y0;
  const grown = blockers.map((b) => ({ x0: b.x0 - gap, y0: b.y0 - gap, x1: b.x1 + gap, y1: b.y1 + gap }));
  const covered = (dx: number, dy: number): number => {
    const r = { x0: natural.x0 + dx, y0: natural.y0 + dy, x1: natural.x1 + dx, y1: natural.y1 + dy };
    let a = 0;
    for (const b of grown) a += overlapArea(r, b);
    return a;
  };
  // Shifts that keep the box inside the view (a box wider or taller than the view keeps its own place on that axis).
  const range = (lo: number, hi: number, at: number, size: number): number[] => {
    if (hi - lo < size) return [0];
    const min = lo - at;
    const max = hi - size - at;
    const out = new Set<number>([Math.min(max, Math.max(min, 0))]);
    for (let d = step; d <= Math.max(-min, max); d += step) {
      if (-d >= min) out.add(-d);
      if (d <= max) out.add(d);
    }
    out.add(min);
    out.add(max);
    return [...out];
  };
  const dxs = range(view.x0, view.x1, natural.x0, w);
  const dys = range(view.y0, view.y1, natural.y0, h);
  let best = { dx: 0, dy: 0, overlap: Number.POSITIVE_INFINITY, cost: Number.POSITIVE_INFINITY };
  for (const dy of dys) {
    for (const dx of dxs) {
      const cost = Math.abs(dy) + (dy > 0 ? 0.5 : 0) + 3 * Math.abs(dx);
      if (best.overlap === 0 && cost >= best.cost) continue;
      const overlap = covered(dx, dy);
      if (overlap < best.overlap || (overlap === best.overlap && cost < best.cost)) best = { dx, dy, overlap, cost };
    }
  }
  return { dx: best.dx, dy: best.dy, overlap: best.overlap };
}

/** A toast that already shows looks for a place again: something opened over it (a panel counts even for a forced toast), or an
 * earlier step aside now leaves it outside the view (the screen it stepped aside for is gone). Pure. */
export function toastMustMove(t: { onPanel: boolean; covered: boolean; shifted: boolean; offView: boolean }): boolean {
  return t.onPanel || t.covered || (t.shifted && t.offView);
}
