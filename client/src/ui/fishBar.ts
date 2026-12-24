// The fishing bar (step 9f, docs/UI-REFERENCE.md "Lakeside"): a framed bar above the hotbar while the
// line is out. It says what the bobber is doing ("Wait until the bobber goes under...", "Under! Tap now!", "Keep
// the box on the fish!"). In the reel it is a Stardew-style bar: a fish icon swims back and forth
// along a track and a green catch box follows it; HOLD pushes the box to the right and it falls
// back to the left by itself. Under the track a catch bar fills while the fish is in the box (its
// border takes the colour of the fish's rank). The big Hold button, the track itself and Space
// all hold (they react on the press and the release, not on a click). ✗ stops. The bar only shows;
// the rules are in shared/src/fishing.ts and the session is run by lakeside/lakesideScreen.ts.

import { FISH_BAR, FISH_REEL_FULL, readingMs, type FishPhase, type Rank, type SurpriseTier } from '@pixel-hotel/shared';
import { el, textButton, typing } from './dom.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import { createFishScene } from '../render/fishScene.ts';
import { createFishSprite } from '../render/fishSprite.ts';
import { setRank } from './rank.ts';

export interface FishBarHooks {
  /** The hold began (true) or ended (false): the button, the track or Space. */
  onHold(on: boolean): void;
  onStop(): void;
  /** The 3D game: a drawn picture of the pond with the meter in it (three/game/fishPicture.ts); the bar's own parts then lie over it, unseen. */
  picture?: FishPicture;
}

/** What the bar tells the picture (`el` = the bar, `state` = everything it shows). */
export interface FishPicture {
  live(on: boolean, el: HTMLElement): void;
  show(state: FishPictureState): void;
}
export interface FishPictureState {
  phase: FishPhase;
  nibble: boolean;
  reel: ReelView | null;
  rank: Rank;
  chest: SurpriseTier | null;
  tension: number;
  catching: boolean;
}

/** What the reel shows: positions in bar units (0 to FISH_BAR), the catch bar (0 to FISH_REEL_FULL). */
export interface ReelView {
  fishPos: number;
  boxPos: number;
  boxSize: number;
  fill: number;
}

export interface FishBar {
  readonly el: HTMLElement;
  /** True while the bar shows. */
  readonly shown: boolean;
  show(on: boolean): void;
  /** The bobber state: phase and the fish's rank (its colour on the catch bar), and the reel while a fish is hooked. */
  set(phase: FishPhase, rank: Rank, reel?: ReelView, feedback?: { catching: boolean; draining: boolean; tension: number }): void;
  /** R21-FISH-2: the fish started nibbling (the wait line says so until the bite; a new cast or phase clears it). */
  nibble(): void;
  /** FISHING 10 Dec: a small second line under the text ('' = hidden): the pond's Book tally while waiting, the kind of fight in the reel. */
  note(text: string): void;
  /** SURPRISE LADDER V5: a chest of this tier is on the line (its picture rides the track, `reelText` replaces the reel line); null = a
   *  fish again. A new show() clears it. */
  chest(tier: SurpriseTier | null, reelText?: string): void;
  /** The drawn picture (hooks.picture) on or off; until the line is in the water (`waiting`) only the words and the X show. */
  picture(on: boolean, waiting?: boolean): void;
}

const TEXT: Record<FishPhase, string> = {
  wait: 'Wait until the bobber goes under...',
  bite: 'Under! Tap now!',
  reel: 'Keep the box on the fish!',
  done: '',
};

/** R21-FISH-2: the wait line once the fish nibbles. It stays until the bite (no flicker per nibble). */
const NIBBLE_TEXT = 'Just a nibble. Not yet...';

/** F1: this many reels of a session start with the plain how-to line; after that the kind of fight comes first. */
export const TEACH_REELS = 3;
/** F1: what the reel says, in order, one short line at a time: how to (the first reels), then the fight's own note. */
export function reelLines(howTo: string, note: string, reels: number): string[] {
  if (note === '') return [howTo];
  return reels <= TEACH_REELS ? [howTo, note] : [note];
}

export function createFishBar(parent: HTMLElement, hooks: FishBarHooks): FishBar {
  const root = el('div', 'ui-panel fish-bar');
  root.hidden = true;
  const text = el('div', 'fish-text', TEXT.wait);
  const stop = textButton('', () => hooks.onStop(), 'panel-close fish-stop');
  stop.title = 'Stop fishing';
  stop.setAttribute('aria-label', 'Stop fishing');
  const head = el('div', 'fish-head');
  head.append(text);
  const noteEl = el('div', 'fish-note');
  noteEl.hidden = true;

  // The track: the catch box and the fish.
  const track = el('div', 'fish-track');
  const box = el('div', 'fish-box');
  const fish = el('div', 'fish-fish');
  const swimmer = createFishSprite(['orange', 'gold']);
  fish.appendChild(swimmer.el);
  let lastFishPos = -1;
  let chestIcon: Element | null = null;
  let chestText = '';
  track.append(box, fish);
  const meter = el('div', 'fish-meter');
  const fill = el('div', 'fish-fill');
  meter.appendChild(fill);
  // Owner 23 Dec: how far the fish is caught, as a small number on the bar.
  const pctText = el('span', 'fish-pct', '0%');
  meter.appendChild(pctText);

  // F1 (22 Dec) ONE SHORT LINE in the reel: the lines take turns at reading pace, then the text steps aside (.fish-read): eyes on the water.
  let reels = 0;
  let noteNow = '';
  /** What the phase drew last: the bar is asked every frame, only a change is written (30 fps on phones came from writes like these). */
  let drawn = '';
  let lineTimer = 0;
  let shownNow = '';
  const say = (lines: readonly string[]): void => {
    window.clearTimeout(lineTimer);
    const [first, ...rest] = lines;
    root.classList.toggle('fish-read', first === undefined);
    if (first === undefined) return;
    shownNow = first;
    text.textContent = first;
    lineTimer = window.setTimeout(() => say(rest), readingMs(first));
  };

  // Hold: on the press and the release, so every push counts and a held finger keeps pushing.
  let holding = false;
  let nibbling = false;
  const hold = (on: boolean): void => {
    if (on === holding) return;
    holding = on;
    tap.classList.toggle('held', on);
    hooks.onHold(on);
  };
  const tap = el('button', 'btn fish-tap');
  tap.type = 'button';
  tap.append(pixelIcon('fish'), el('span', 'fish-tap-text', 'Hold!'));
  for (const target of [tap, track] as HTMLElement[]) {
    target.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      target.setPointerCapture?.(e.pointerId);
      hold(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) target.addEventListener(type, () => hold(false));
  }
  tap.addEventListener('click', (e) => e.preventDefault());
  tap.addEventListener('contextmenu', (e) => e.preventDefault());

  // 24 Dec (sheet ui-screens): the same trough of water in every phase. Before the reel the float sits in it, so nothing jumps when a fish bites.
  const water = createFishScene();
  water.setBobberX(0.5);
  water.el.addEventListener('pointerdown', (e: PointerEvent) => {
    if (root.dataset.phase !== 'bite') return;
    e.preventDefault();
    hold(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) water.el.addEventListener(type, () => hold(false));

  root.append(head, stop, water.el, noteEl, track, meter, tap);
  parent.appendChild(root);

  const keyHold = (e: KeyboardEvent, on: boolean): void => {
    if (root.hidden || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    if (e.key === ' ') {
      if (!e.repeat) hold(on);
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', (e) => {
    keyHold(e, true);
    if (!root.hidden && e.key === 'Escape' && !e.repeat) hooks.onStop();
  });
  window.addEventListener('keyup', (e) => keyHold(e, false));
  window.addEventListener('blur', () => hold(false));

  const phaseLook = (phase: FishPhase, rank: Rank, inReel: boolean): void => {
    if (phase !== 'reel') {
      window.clearTimeout(lineTimer);
      root.classList.remove('fish-read');
      text.textContent = nibbling ? NIBBLE_TEXT : TEXT[phase];
    }
    track.hidden = !inReel;
    meter.hidden = !inReel;
    water.el.hidden = inReel;
    water.setState(phase === 'bite' ? 'bite' : nibbling ? 'nibble' : 'wait');
    tap.classList.toggle('on', phase === 'bite');
    tap.disabled = phase === 'wait' || phase === 'done';
    tap.querySelector('.fish-tap-text')!.textContent = phase === 'bite' ? 'Tap!' : 'Hold!';
    setRank(meter, null, inReel ? rank : null);
    setRank(track, null, inReel ? rank : null);
  };
  /** The drawn picture: what it shows now. */
  let drawnLook: 'off' | 'soon' | 'on' = 'off';
  let onLine: SurpriseTier | null = null;
  const paint = (phase: FishPhase, rank: Rank, reel: ReelView | null, tension = 0, catching = false): void => {
    if (drawnLook === 'on') hooks.picture?.show({ phase, nibble: nibbling, reel, rank, chest: onLine, tension, catching });
  };
  const pct = (v: number): string => `${Math.max(0, Math.min(100, (v / FISH_BAR) * 100))}%`;

  return {
    el: root,
    get shown() {
      return !root.hidden;
    },
    show(on) {
      root.hidden = !on;
      parent.classList.toggle('fishing', on);
      nibbling = false;
      this.chest(null);
      window.clearTimeout(lineTimer);
      root.classList.remove('fish-read');
      if (!on) {
        hold(false);
        this.picture(false);
      }
      drawn = '';
      if (on) this.set('wait', 'common');
    },
    set(phase, rank, reel, feedback) {
      if (phase !== 'wait') nibbling = false;
      const started = phase === 'reel' && root.dataset.phase !== 'reel';
      if (root.dataset.phase !== phase) root.dataset.phase = phase;
      if (started) say(reelLines(chestText || TEXT.reel, noteNow, ++reels));
      const inReel = phase === 'reel' && reel !== undefined;
      const now = `${phase}|${nibbling}|${inReel ? rank : ''}`;
      if (now !== drawn) {
        drawn = now;
        phaseLook(phase, rank, inReel);
      }
      if (!inReel) {
        track.classList.remove('catching', 'draining');
        paint(phase, rank, null);
        return;
      }
      box.style.left = pct(reel.boxPos - reel.boxSize / 2);
      box.style.width = pct(reel.boxSize);
      fish.style.left = pct(reel.fishPos);
      // Face the way it swims; the tail beats faster the quicker it moves.
      if (lastFishPos >= 0 && reel.fishPos !== lastFishPos) swimmer.face(reel.fishPos > lastFishPos ? 'right' : 'left');
      swimmer.speed(lastFishPos < 0 ? 0.3 : Math.min(1, Math.abs(reel.fishPos - lastFishPos) / (FISH_BAR * 0.02)));
      lastFishPos = reel.fishPos;
      const caught = Math.max(0, Math.min(100, (reel.fill / FISH_REEL_FULL) * 100));
      fill.style.width = `${caught}%`;
      const words = `${Math.floor(caught)}%`;
      if (pctText.textContent !== words) pctText.textContent = words;
      // The box goes green while the fish is inside it.
      const f = feedback ?? { catching: Math.abs(reel.fishPos - reel.boxPos) <= reel.boxSize / 2, draining: false, tension: 0 };
      track.classList.toggle('catching', f.catching);
      track.classList.toggle('draining', f.draining);
      track.style.setProperty('--tension', f.tension.toFixed(2));
      paint(phase, rank, reel, f.tension, f.catching);
    },
    picture(on, waiting = false) {
      const want = !on || !hooks.picture ? 'off' : waiting ? 'soon' : 'on';
      if (want === drawnLook) return;
      drawnLook = want;
      root.classList.toggle('fish-drawn', want !== 'off');
      root.classList.toggle('fish-soon', want === 'soon');
      if (want !== 'soon') hooks.picture?.live(want === 'on', root);
      if (want === 'on') paint('wait', 'common', null);
    },
    nibble() {
      nibbling = true;
      if (root.dataset.phase !== 'wait') return;
      text.textContent = NIBBLE_TEXT;
      water.setState('nibble');
      paint('wait', 'common', null);
    },
    chest(tier, reelText = '') {
      onLine = tier;
      chestIcon?.remove();
      chestIcon = tier ? pixelIcon(`surprise_chest_${tier}` as IconName) : null;
      if (chestIcon) fish.appendChild(chestIcon);
      swimmer.el.style.display = tier ? 'none' : '';
      chestText = tier ? reelText : '';
      root.classList.toggle('fish-chest', tier !== null);
    },
    note(t) {
      if (root.dataset.phase === 'reel' && t !== '' && t !== noteNow && t !== shownNow) say([t]);
      noteNow = t;
      if (noteEl.textContent !== t) noteEl.textContent = t;
      noteEl.hidden = t === '';
    },
  };
}
