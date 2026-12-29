import { thumbHint } from './thumbs.ts';
// TWO THUMBS HUD (docs/PLAN-PHONE-CONTROLS-RUNS.md T5, ?controls=thumbs): the body classes and the first-time hint. No rules.
// - body.thumbs-on while the scheme is the style on a touch screen (thumbs3d.css moves the run buttons into the right-thumb cluster and
//   Leave / Rope up to the top right); body.hand-left mirrors them (Settings 'Left-handed').
// - THE HINT (obeys NO STICK RING): at rest NOTHING. Only on the first run entries (crypt, mine, realm): 4 small chevrons in a cross
//   (44 px, centre dot 6 px, cream 38%, no circle / dashes / fill) STICK_HINT_X px in from the left edge + one line for its reading time (readingMs); it fades in
//   400 ms when the stick engages; done for good after 2 s of stick drag in total (prefs stickHintDone / stickHintRuns, stickHintRule.ts).
//   NUDGE: 3 floor taps in the act zone in 10 s without the stick pulse the glyph once (reduced motion: no pulse).
import { readingMs } from '@pixel-hotel/shared';
import { loadPrefs, savePrefs } from '../../api/prefs.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { prefersReducedMotion } from './drawer3d.ts';
import type { Screen } from './input.ts';
import { hintDragged, hintEnter, hintFloorTap, initStickHint, type StickHintState } from './stickHintRule.ts';
import './thumbs3d.css';

export interface StickHint3dHooks {
  storage: SaveStorage;
  /** The two-thumbs style is chosen (not Tap only); the HUD layout follows it on a touch screen. */
  styleOn(): boolean;
  leftHand(): boolean;
  /** The screen point lies in the act zone (core/thumbs.ts zoneOf). */
  inActZone(at: Screen): boolean;
}

export interface StickHint3d {
  /** The stick showed under a thumb: the hint fades. */
  engaged(): void;
  /** The stick was pushed for ms (the drag time adds up). */
  pushed(ms: number): void;
  /** A floor ping in a run (the nudge counts the ones in the act zone). */
  floorPing(at: Screen): void;
  /** Settings changed (style, hand): the body classes follow. */
  sync(): void;
}

const RUN_CLASSES = ['in-crypt3d', 'in-mine3d', 'in-realm3d'];

export function createStickHint3d(ui: HTMLElement, h: StickHint3dHooks): StickHint3d {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const p = loadPrefs(h.storage);
  let s: StickHintState = initStickHint(p.stickHintDone, p.stickHintRuns);
  const glyph = document.createElement('div');
  glyph.className = 'th3d-hint';
  glyph.setAttribute('aria-hidden', 'true');
  for (const d of ['up', 'right', 'down', 'left', 'dot']) {
    const c = document.createElement('i');
    c.className = `th3d-${d}`;
    glyph.append(c);
  }
  const line = document.createElement('div');
  line.className = 'th3d-line';
  glyph.hidden = line.hidden = true;
  ui.append(glyph, line);
  let lineTimer = 0;

  const save = (): void => {
    const now = loadPrefs(h.storage);
    if (now.stickHintDone === s.done && now.stickHintRuns === s.runs) return;
    savePrefs(h.storage, { ...now, stickHintDone: s.done, stickHintRuns: s.runs });
  };
  const hide = (): void => {
    window.clearTimeout(lineTimer);
    glyph.classList.add('gone');
    line.hidden = true;
  };
  const sync = (): void => {
    line.textContent = thumbHint(h.leftHand());
    const on = coarse && h.styleOn();
    document.body.classList.toggle('thumbs-on', on);
    document.body.classList.toggle('hand-left', on && h.leftHand());
  };
  const inRun = (): boolean => RUN_CLASSES.some((c) => document.body.classList.contains(c));
  let wasRun = false;
  // A run entry = one of the run classes came on (the crypt, the mine, the realm set them).
  new MutationObserver(() => {
    const now = inRun();
    if (now === wasRun) return;
    wasRun = now;
    if (!now) {
      glyph.hidden = line.hidden = true;
      return;
    }
    if (!document.body.classList.contains('thumbs-on')) return;
    const r = hintEnter(s);
    s = r.state;
    save();
    glyph.hidden = !r.show;
    glyph.classList.remove('gone', 'pulse');
    if (!r.show) return;
    line.hidden = false;
    window.clearTimeout(lineTimer);
    lineTimer = window.setTimeout(() => (line.hidden = true), readingMs(line.textContent ?? ''));
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  sync();

  return {
    engaged: hide,
    pushed(ms) {
      const was = s.done;
      s = hintDragged(s, ms);
      if (s.done !== was) save();
    },
    floorPing(at) {
      if (!document.body.classList.contains('thumbs-on') || !h.inActZone(at)) return;
      const r = hintFloorTap(s, performance.now());
      s = r.state;
      if (!r.pulse || prefersReducedMotion()) return;
      // The glyph comes back for one pulse (it shows where the stick is), then fades again.
      glyph.hidden = false;
      glyph.classList.remove('gone', 'pulse');
      void glyph.offsetWidth;
      glyph.classList.add('pulse');
      window.setTimeout(() => glyph.classList.remove('pulse'), 900);
      window.setTimeout(() => glyph.classList.add('gone'), 900);
    },
    sync,
  };
}
