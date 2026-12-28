// POLISH 7 DEC P1-P3 THE PLACE BEAT (DOM side; the rules of the look are in placeBeat.ts): one dusk cover and one name ribbon for
// every place switch. through(swap) fades out, swaps, fades in and shows the ribbon; dark() starts the cover early (leave the land first,
// then the next switch takes the cover over); arrive(name) shows only the ribbon (the land door's push-through, a run's entry).
// The cover takes taps ONLY while it is on (about the fade); the ribbon never takes taps. A watchdog lifts the cover after
// PLACE_FADE_MAX_MS whatever happens, so a slow load or a refused switch can never leave the screen dark.
// While the ribbon shows, <body> has the class 'place-arriving' (the guide card waits with its auto-unfold); at its end the window
// hears 'place-arrived'. No rules here.
import './placeBeat3d.css';
import { reducedMotion } from '../kit.ts';
import { holdToasts } from '../../ui/toastHold.ts';
import { beatTimes, PLACE_FADE_MAX_MS } from './placeBeat.ts';

export const PLACE_ARRIVED_EVENT = 'place-arrived';
const ARRIVING_CLASS = 'place-arriving';

export interface PlaceBeat {
  /** Fade out (unless already dark), run the swap, fade in; `name` (read after the swap) shows on the ribbon. */
  through<T>(swap: () => Promise<T>, name?: (result: T | undefined) => string | null): Promise<T>;
  /** Fade out now and resolve when dark (a leave that must happen before the next switch). The watchdog lifts it if nothing follows. */
  dark(): Promise<void>;
  /** Only the ribbon (the place came in by its own effect). */
  arrive(name: string | null): void;
  /** True while the cover is on. */
  readonly covered: boolean;
}

const wait = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms));

export function createPlaceBeat(ui: HTMLElement): PlaceBeat {
  const cover = document.createElement('div');
  cover.className = 'place-fade';
  const ribbon = document.createElement('div');
  ribbon.className = 'place-ribbon';
  ribbon.setAttribute('role', 'status');
  ribbon.setAttribute('aria-live', 'polite');
  const words = document.createElement('span');
  words.className = 'place-ribbon-words';
  ribbon.appendChild(words);
  ui.append(cover, ribbon);

  let covered = false;
  let watchdog = 0;
  let ribbonTimer = 0;
  /** The switches that hold the cover now, each by its own token (a dark() followed by a through() is one hand-over). */
  const holders = new Set<object>();

  /** The arrival is over (the ribbon went, or a switch ended without one): the guide card may unfold again. */
  const settle = (): void => {
    window.clearTimeout(ribbonTimer);
    ribbon.classList.remove('on');
    if (!document.body.classList.contains(ARRIVING_CLASS)) return;
    document.body.classList.remove(ARRIVING_CLASS);
    holdToasts(ribbon, false);
    window.dispatchEvent(new CustomEvent(PLACE_ARRIVED_EVENT));
  };
  const lift = (ms: number): void => {
    window.clearTimeout(watchdog);
    holders.clear();
    covered = false;
    cover.style.transitionDuration = `${ms}ms`;
    cover.classList.remove('on');
  };
  async function dark(): Promise<void> {
    window.clearTimeout(watchdog);
    watchdog = window.setTimeout(() => {
      lift(beatTimes(reducedMotion()).in);
      if (!ribbon.classList.contains('on')) settle();
    }, PLACE_FADE_MAX_MS);
    // From the first dark frame until the ribbon goes: the room opens under the cover, so the guide must already wait now.
    document.body.classList.add(ARRIVING_CLASS);
    holdToasts(ribbon, true); // one text at a time: the name of the place is read first
    if (covered) return;
    const t = beatTimes(reducedMotion());
    covered = true;
    if (t.out === 0) return; // reduced motion: no cover at all, the swap is a plain cut under the ribbon
    cover.style.transitionDuration = `${t.out}ms`;
    cover.classList.add('on');
    await wait(t.out);
  }
  function arrive(name: string | null): void {
    if (!name) return;
    window.clearTimeout(ribbonTimer);
    words.textContent = name;
    // Under the guide's card when that is taller than its one row (the frog is talking).
    const g = ui.querySelector<HTMLElement>('.g2:not([hidden])')?.getBoundingClientRect();
    ribbon.style.top = g && innerWidth <= 680 && g.bottom > 104 && g.top < innerHeight / 3 ? `${Math.round(g.bottom - ui.getBoundingClientRect().top + 8)}px` : '';
    // Restart the slide-in even when the same name shows again.
    ribbon.classList.remove('on');
    void ribbon.offsetWidth;
    ribbon.classList.add('on');
    document.body.classList.add(ARRIVING_CLASS);
    holdToasts(ribbon, true); // one text at a time: the name of the place is read first
    ribbonTimer = window.setTimeout(settle, beatTimes(reducedMotion()).ribbon);
  }
  async function through<T>(swap: () => Promise<T>, name?: (result: T | undefined) => string | null): Promise<T> {
    const mine = {};
    holders.add(mine);
    await dark();
    let result: T | undefined;
    try {
      result = await swap();
      return result;
    } finally {
      // Slower than the watchdog: its hold is gone, and a cover that is on now belongs to a later switch.
      const held = holders.delete(mine);
      if (holders.size === 0 && (held || !covered)) {
        if (held) lift(beatTimes(reducedMotion()).in);
        // The name is read one task later: a place marks itself 'in' right after its show() resolved (the square, the carnival).
        window.setTimeout(() => {
          const n = name?.(result) ?? null;
          if (n) arrive(n);
          else if (!ribbon.classList.contains('on')) settle(); // a ribbon the place showed itself (the land's entered hook) stays
        }, 0);
      }
    }
  }
  return {
    through,
    dark,
    arrive,
    get covered() {
      return covered;
    },
  };
}
