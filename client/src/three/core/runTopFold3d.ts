// CALM PLACES 20 DEC (owner phone shot: "too much happens on the screen"): the run HUD's top column (mine, crypt) folds its second-tier
// lines (the floor counts, the trip goal, today's twist) a few seconds after they last changed, so a phone shows the hp bar and ONE title
// line while you play. They come back for a while when what they say changes (a vein mined, a rune found, a new floor), and a tap on the
// title line opens or folds them. Nothing is removed; look only, no rules.
import './runTopFold3d.css';

/** How long (ms) the second-tier lines stay open after they last changed or were asked for. */
export const RUN_TOP_HOLD_MS = 8000;

export interface FoldState {
  /** What the second-tier lines say now ('' = nothing to show). */
  key: string;
  /** Open until this time (ms). */
  until: number;
}

/** Pure: the fold after the second-tier lines say `key` at `now`. A changed key with words opens them for `hold` ms; the same key keeps the
 *  time it had. */
export function foldNote(s: FoldState, key: string, now: number, hold: number = RUN_TOP_HOLD_MS): FoldState {
  if (key === s.key) return s;
  return { key, until: key ? now + hold : s.until };
}

/** Pure: the lines show (open) at `now`. */
export function foldOpen(s: FoldState, now: number): boolean {
  return s.key !== '' && now < s.until;
}

export interface RunTopFold {
  /** The second-tier lines now say `key` (their joined words; '' = none). A change opens them for a while. */
  note(key: string): void;
  /** Arriving (a run starts or a floor changes): open them for a while. */
  wake(): void;
}

/** Marks `top` as a folding column: elements with the class 'run3d-extra' fold; `head` (the title line) becomes the tap to open / fold.
 *  quiet (C3, the crypt): nothing opens by itself, only the tap does. */
export function runTopFold(top: HTMLElement, head: HTMLElement, now: () => number = () => performance.now(), quiet = false): RunTopFold {
  let s: FoldState = { key: '', until: 0 };
  let timer = 0;
  top.classList.add('run3d-fold');
  head.classList.add('run3d-fold-head');
  head.setAttribute('role', 'button');
  head.tabIndex = 0;
  const paint = (): void => {
    const open = foldOpen(s, now());
    top.classList.toggle('awake', open);
    top.classList.toggle('has-more', s.key !== '');
    head.setAttribute('aria-expanded', String(open));
    head.title = open ? 'Fewer lines' : 'More: floor counts and goal';
    window.clearTimeout(timer);
    if (open) timer = window.setTimeout(paint, Math.max(0, s.until - now()) + 20);
  };
  const toggle = (e: Event): void => {
    e.stopPropagation();
    e.preventDefault();
    s = { ...s, until: foldOpen(s, now()) ? 0 : now() + RUN_TOP_HOLD_MS };
    paint();
  };
  head.addEventListener('click', toggle);
  head.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') toggle(e);
  });
  return {
    note(key) {
      const next = quiet ? (key === s.key ? s : { ...s, key }) : foldNote(s, key, now());
      if (next === s) return;
      s = next;
      paint();
    },
    wake() {
      if (quiet) return paint();
      s = { ...s, until: now() + RUN_TOP_HOLD_MS };
      paint();
    },
  };
}
