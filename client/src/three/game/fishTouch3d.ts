// FISHING IN THE WORLD (owner 24 Dec): what the thumb has while a line is out: ONE big button and one short line of text over it. The fight itself
// is on the rod, the line and the water (lakePlay3d.ts). Tap at the dip, hold to reel, let go when the line is too tight; a press anywhere on the
// world and Space do the same. The button fills as the fish comes in. Shows only; the rules are shared/src/fishing.ts. Styles: fishTouch3d.css.
import './fishTouch3d.css';
import { FISH_REEL_FULL, readingMs, type FishPhase } from '@pixel-hotel/shared';
import { el, textButton, typing } from '../../ui/dom.ts';

/** This many reels of a session start with the how-to line. */
export const TEACH_REELS = 3;
export const HOW_TO_REEL = 'Hold to reel. Red line? Let go!';
const NIBBLE_TEXT = 'Just a nibble. Not yet...';
const WAIT_TEXT = 'Wait until the bobber goes under.';

/** What the button says. */
export function touchWord(phase: FishPhase, ease: boolean): string {
  return phase === 'bite' ? 'Tap!' : phase === 'reel' ? (ease ? 'Let go!' : 'Hold to reel') : 'Waiting...';
}
/** The lines at the start of a reel, one at a time: how to (the first reels), then what kind of fight it is. */
export function reelLines(note: string, reels: number): string[] {
  return [...(reels <= TEACH_REELS ? [HOW_TO_REEL] : []), ...(note ? [note] : [])];
}

export function createFishTouch(ui: HTMLElement, h: { onHold(on: boolean): void; onStop(): void }) {
  // .fish-bar: the name the toasts, the park folk and the close button know a line by.
  const root = el('div', 'fish-bar fish-touch');
  root.hidden = true;
  const say = el('div', 'fish-say');
  say.setAttribute('role', 'status');
  const go = el('button', 'fish-go');
  go.type = 'button';
  const fill = el('span', 'fish-go-fill');
  const label = el('span', 'fish-go-word');
  go.append(fill, label);
  const stop = textButton('', () => h.onStop(), 'panel-close fish-quit');
  stop.title = 'Stop fishing';
  stop.setAttribute('aria-label', 'Stop fishing');
  root.append(say, stop, go);
  ui.appendChild(root);

  let phase: FishPhase = 'wait';
  let reels = 0;
  let waits = 0;
  let note = '';
  let timer = 0;
  let drawn = '';
  let pct = -1;
  let holding = false;

  /** One line at a time at reading pace, then nothing (`stay` = the last one stays). */
  const speak = (lines: readonly string[], stay = false): void => {
    window.clearTimeout(timer);
    const [first, ...rest] = lines;
    say.classList.toggle('off', !first);
    if (!first) return;
    say.textContent = first;
    if (rest.length > 0 || !stay) timer = window.setTimeout(() => speak(rest, stay), readingMs(first));
  };
  const hold = (on: boolean): void => {
    if (on === holding || (on && phase !== 'bite' && phase !== 'reel')) return;
    holding = on;
    go.classList.toggle('held', on);
    h.onHold(on);
  };
  go.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    go.setPointerCapture?.(e.pointerId);
    hold(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) go.addEventListener(type, () => hold(false));
  go.addEventListener('click', (e) => e.preventDefault());
  go.addEventListener('contextmenu', (e) => e.preventDefault());
  const key = (e: KeyboardEvent, on: boolean): void => {
    if (root.hidden || e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (!e.repeat) hold(on);
    e.preventDefault();
  };
  window.addEventListener('keydown', (e) => key(e, true));
  window.addEventListener('keyup', (e) => key(e, false));
  window.addEventListener('blur', () => hold(false));

  return {
    el: root,
    show(on: boolean): void {
      root.hidden = !on;
      ui.classList.toggle('fishing', on);
      if (!on) {
        hold(false);
        window.clearTimeout(timer);
        return;
      }
      note = '';
      drawn = '';
      this.set('wait');
    },
    /** `ease` = the line is too tight now, `fill` = how far the fish is in (0 .. FISH_REEL_FULL). Asked every frame: only a change is written. */
    set(p: FishPhase, o: { ease?: boolean; fill?: number } = {}): void {
      const now = `${p}|${o.ease === true}`;
      if (now !== drawn) {
        drawn = now;
        const started = p !== phase || p === 'wait';
        phase = p;
        root.dataset.phase = p;
        root.classList.toggle('ease', o.ease === true);
        label.textContent = touchWord(p, o.ease === true);
        go.setAttribute('aria-disabled', String(p !== 'bite' && p !== 'reel'));
        if (started && p === 'bite') speak([]);
        if (started && p === 'reel') speak(reelLines(note, ++reels));
        if (p === 'wait') speak([]);
      }
      const k = p === 'reel' ? Math.round(Math.max(0, Math.min(1, (o.fill ?? 0) / FISH_REEL_FULL)) * 200) / 2 : 0;
      if (k !== pct) fill.style.width = `${(pct = k)}%`;
    },
    /** The fish nibbles: the line says so until the bite. */
    nibble(): void {
      if (phase === 'wait') speak([NIBBLE_TEXT], true);
    },
    /** One more line: while waiting after the how-to of the first casts, in the reel at once. */
    note(t: string): void {
      if (t === note) return;
      note = t;
      if (phase === 'reel') {
        if (t) speak([t]);
      } else if (phase === 'wait') speak([...(waits++ < TEACH_REELS ? [WAIT_TEXT] : []), ...(t ? [t] : [])]);
    },
  };
}
