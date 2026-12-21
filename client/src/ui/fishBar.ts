// The fishing bar (step 9f, docs/UI-REFERENCE.md "Lakeside"): a framed bar above the hotbar while the
// line is out. It says what the bobber is doing ("Wait until the bobber goes under...", "Under! Tap now!", "Keep
// the box on the fish!"). In the reel it is a Stardew-style bar: a fish icon swims back and forth
// along a track and a green catch box follows it; HOLD pushes the box to the right and it falls
// back to the left by itself. Under the track a catch bar fills while the fish is in the box (its
// border takes the colour of the fish's rank). The big Hold button, the track itself and Space
// all hold (they react on the press and the release, not on a click). ✗ stops. The bar only shows;
// the rules are in shared/src/fishing.ts and the session is run by lakeside/lakesideScreen.ts.

import { FISH_BAR, FISH_REEL_FULL, type FishPhase, type Rank, type SurpriseTier } from '@pixel-hotel/shared';
import { el, textButton, typing } from './dom.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';
import { createFishSprite } from '../render/fishSprite.ts';
import { setRank } from './rank.ts';

export interface FishBarHooks {
  /** The hold began (true) or ended (false): the button, the track or Space. */
  onHold(on: boolean): void;
  onStop(): void;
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
}

const TEXT: Record<FishPhase, string> = {
  wait: 'Wait until the bobber goes under...',
  bite: 'Under! Tap now!',
  reel: 'Keep the box on the fish!',
  done: '',
};

/** R21-FISH-2: the wait line once the fish nibbles. It stays until the bite (no flicker per nibble). */
const NIBBLE_TEXT = 'Just a nibble. Not yet...';

export function createFishBar(parent: HTMLElement, hooks: FishBarHooks): FishBar {
  const root = el('div', 'ui-panel fish-bar');
  root.hidden = true;
  const text = el('div', 'fish-text', TEXT.wait);
  const stop = textButton('', () => hooks.onStop(), 'panel-close fish-stop');
  stop.title = 'Stop fishing';
  stop.setAttribute('aria-label', 'Stop fishing');
  const head = el('div', 'fish-head');
  head.append(text, stop);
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

  root.append(head, noteEl, track, meter, tap);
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
      if (!on) hold(false);
      if (on) this.set('wait', 'common');
    },
    set(phase, rank, reel, feedback) {
      if (phase !== 'wait') nibbling = false;
      text.textContent = nibbling ? NIBBLE_TEXT : phase === 'reel' && chestText ? chestText : TEXT[phase];
      root.dataset.phase = phase;
      const inReel = phase === 'reel' && reel !== undefined;
      track.hidden = !inReel;
      meter.hidden = !inReel;
      tap.classList.toggle('on', phase === 'bite');
      tap.disabled = phase === 'wait' || phase === 'done';
      tap.querySelector('.fish-tap-text')!.textContent = phase === 'bite' ? 'Tap!' : 'Hold!';
      setRank(meter, null, inReel ? rank : null);
      setRank(track, null, inReel ? rank : null);
      if (!inReel) {
        track.classList.remove('catching', 'draining');
        return;
      }
      box.style.left = pct(reel.boxPos - reel.boxSize / 2);
      box.style.width = pct(reel.boxSize);
      fish.style.left = pct(reel.fishPos);
      // Face the way it swims; the tail beats faster the quicker it moves.
      if (lastFishPos >= 0 && reel.fishPos !== lastFishPos) swimmer.face(reel.fishPos > lastFishPos ? 'right' : 'left');
      swimmer.speed(lastFishPos < 0 ? 0.3 : Math.min(1, Math.abs(reel.fishPos - lastFishPos) / (FISH_BAR * 0.02)));
      lastFishPos = reel.fishPos;
      fill.style.width = `${Math.max(0, Math.min(100, (reel.fill / FISH_REEL_FULL) * 100))}%`;
      // The box goes green while the fish is inside it.
      const f = feedback ?? { catching: Math.abs(reel.fishPos - reel.boxPos) <= reel.boxSize / 2, draining: false, tension: 0 };
      track.classList.toggle('catching', f.catching);
      track.classList.toggle('draining', f.draining);
      track.style.setProperty('--tension', f.tension.toFixed(2));
    },
    nibble() {
      nibbling = true;
      if (root.dataset.phase === 'wait') text.textContent = NIBBLE_TEXT;
    },
    chest(tier, reelText = '') {
      chestIcon?.remove();
      chestIcon = tier ? pixelIcon(`surprise_chest_${tier}` as IconName) : null;
      if (chestIcon) fish.appendChild(chestIcon);
      swimmer.el.style.display = tier ? 'none' : '';
      chestText = tier ? reelText : '';
      root.classList.toggle('fish-chest', tier !== null);
    },
    note(t) {
      if (noteEl.textContent !== t) noteEl.textContent = t;
      noteEl.hidden = t === '';
    },
  };
}
