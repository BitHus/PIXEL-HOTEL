// WA2 TODAY ON THE LAND + SINCE YOU WERE AWAY (docs/RESEARCH-WORLD-ACTIVITIES-4DEC.md F1): a small card at the top of the screen on
// entering the land (not during the first visit's arrival shot): today's corner, the finds, one land job, the jumping fish, and what
// changed since this device was last here. It stays LAND_TODAY_CARD_MS or its reading time (shared landToday ms); a tap keeps it, a second
// tap or a swipe closes it. No streak, no day count, nothing lost when ignored. The lines are shared/src/realm/landToday.ts (pure); the
// last visit is device memory (localStorage), never the save. Behind the realm life flag (?life=1). No HUD button.
import { landToday, type LandToday, type LandTodayInput } from '@pixel-hotel/shared';
import { el } from '../../ui/dom.ts';
import './landTodayCard3d.css';

/** Device memory: when this device last stood on which land ({ seed, at }). */
export const LAND_LAST_VISIT_KEY = 'pb_land_lastvisit';
/** A swipe of this many CSS px closes the card. */
const SWIPE_PX = 30;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const store = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** The last visit to land `seed` on this device (ms), or null (none, another land, or a broken entry). */
export function readLastVisit(seed: number, s: Store | null = store()): number | null {
  try {
    const o = JSON.parse(s?.getItem(LAND_LAST_VISIT_KEY) ?? 'null') as { seed?: unknown; at?: unknown } | null;
    return o && o.seed === seed && typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : null;
  } catch {
    return null;
  }
}

/** Notes that this device stands on land `seed` now. */
export function writeLastVisit(seed: number, at: number, s: Store | null = store()): void {
  try {
    s?.setItem(LAND_LAST_VISIT_KEY, JSON.stringify({ seed, at }));
  } catch {
    /* private mode: the next card has no 'while you were away' part, no harm */
  }
}

export interface LandTodayCard3d {
  /** Shows the card for this input (nothing to say = no card). Returns the lines shown (e2e), or null. */
  show(input: LandTodayInput): LandToday | null;
  hide(): void;
  /** e2e: the card's state. */
  stats(): { shown: boolean; kept: boolean; lines: string[] };
}

export function createLandTodayCard3d(ui: HTMLElement): LandTodayCard3d {
  const card = el('div', 'ui-panel rl3d-today');
  card.hidden = true;
  card.setAttribute('role', 'status');
  card.setAttribute('aria-live', 'polite');
  ui.append(card);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let kept = false;
  let lines: string[] = [];
  let down: { x: number; y: number } | null = null;

  const hide = (): void => {
    if (timer) clearTimeout(timer);
    timer = null;
    kept = false;
    card.hidden = true;
    card.classList.remove('rl3d-today-kept');
  };

  card.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    down = { x: e.clientX, y: e.clientY };
  });
  card.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    const d = down;
    down = null;
    if (!d) return;
    // The 44 px close cross (artist round 1) closes at once.
    if ((e.target as Element | null)?.closest?.('.rl3d-today-x')) return hide();
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= SWIPE_PX || kept) return hide();
    // A tap keeps it (no timer) until the next tap.
    kept = true;
    card.classList.add('rl3d-today-kept');
    if (timer) clearTimeout(timer);
    timer = null;
  });

  return {
    show(input) {
      const t = landToday(input);
      hide();
      if (!t) return null;
      lines = [...t.today, ...t.away];
      const x = el('button', 'rl3d-today-x', '×');
      x.type = 'button';
      x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', (e) => {
        if (e.detail === 0) hide(); // keyboard (a pointer tap closes on pointerup)
      });
      const top = el('div', 'rl3d-today-top');
      top.append(el('div', 'rl3d-today-head', 'Today on the land'), x);
      const parts: HTMLElement[] = [top];
      for (const l of t.today) parts.push(el('div', 'rl3d-today-line', l));
      if (t.away.length > 0) {
        parts.push(el('div', 'rl3d-today-head rl3d-today-away', 'While you were away'));
        for (const l of t.away) parts.push(el('div', 'rl3d-today-line', l));
      }
      card.replaceChildren(...parts);
      card.hidden = false;
      timer = setTimeout(hide, t.ms);
      return t;
    },
    hide,
    stats: () => ({ shown: !card.hidden, kept, lines: card.hidden ? [] : lines }),
  };
}
