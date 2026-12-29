// HOW OFTEN THE WORLD IS DRAWN (27 Dec 2026, phone speed: less heat). Pure decisions; core/frameLoop3d.ts applies them.

/** FRAME CAP: a frame this soon after the last one is skipped (ms). Under one beat of 100 Hz and over one of 120 Hz, so every screen keeps an
 *  EVEN beat: 60, 75 and 90 Hz draw every beat, 120 Hz every second one (60 a second), 144 Hz too (72). Forcing 90 Hz to 60 would stutter. */
export const FRAME_GAP_MS = 9.5;
export const frameDue = (now: number, drawnAt: number): boolean => now - drawnAt >= FRAME_GAP_MS;

/** A panel over this share of the screen counts as full: the world behind it shows only as a rim. */
export const FULL_PANEL_SHARE = 0.7;
/** Behind a full panel the world is drawn this often (ms); its size is looked at in the same beat (lists fill in after it opened). */
export const REST_DRAW_MS = 250;

/** Returns the check of one frame: true = leave the world undrawn. A closed, switched or small panel draws at once. */
export function panelRest(size: () => { width: number; height: number } | null, screen: () => number): (now: number, open: string | null) => boolean {
  let was: string | null = null;
  let lookAt = 0;
  let full = false;
  return (now, open) => {
    if (open === was && (open === null || now < lookAt)) return full;
    was = open;
    lookAt = now + REST_DRAW_MS;
    const s = open === null ? null : size();
    full = s !== null && s.width * s.height >= FULL_PANEL_SHARE * screen();
    return false;
  };
}

/** Only the last visual pass can rest. Keep close-ups and the departure photo current. */
export function roomVisualStep() {
  let elapsed = 0;
  return (dt: number, resting: boolean, closeUp: boolean, switching: boolean): number | null => {
    elapsed += dt;
    if (resting && !closeUp && !switching) return null;
    const step = elapsed;
    elapsed = 0;
    return step;
  };
}
