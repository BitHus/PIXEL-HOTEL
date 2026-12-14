// EMOTES + PHRASE WHEEL in 3D (COMBO C2). A round 44 px button at the top of the corner stack (and the T key) opens a compact card: a grid
// of the emotes (shared/src/emotes.ts) and the friendly phrases (game/phrases3d.json) under it. An emote plays the avatar gesture (wave,
// cheer; the rest borrow one and set the face); a phrase also shows a speech bubble over the avatar for the reading pace of its text.
// Nearby guests sometimes answer with a small cheer or wave (more in a tavern night). No money, nothing saved, no rules here.
import { DANCE_IDS, DANCE_LOOP_MS, EMOTE_MS, danceAfter, emoteAllowed, isDance, type DanceId, type EmoteId } from '@pixel-hotel/shared';
import type { Point } from '@pixel-hotel/shared';
import { el, typing } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { Gesture } from '../people/pose3d.ts';
import { bubbleMs, emoteLabel, emoteLook, emotePuff, PHRASES, reactors, wheelCaption, wheelEmotes } from './emotes3dModel.ts';
import './emotes3d.css';

// EMOTES 3D (4 Dec): laugh and the dances have their own motion; one Dance disc cycles the four dances (OPEN: own charms for dance
// and kiss; they borrow the shoe and the heart for now).
const ICON: Partial<Record<EmoteId, IconName>> = { wave: 'smile', dance: 'shoe', laugh: 'big_smile', cheer: 'heart', kiss: 'heart', jump: 'jump', sleep: 'sleep', bow: 'hat', yawn: 'sleep', point: 'look', floorsit: 'chair', shrug: 'shrug' };
/** Guests dancing along at night pick one of these (seated guests move the upper body only). */
const GUEST_DANCES: readonly Gesture[] = ['dance1', 'dance2', 'dance4'];

export interface Emotes3dDeps {
  ui: HTMLElement;
  panels: Panels;
  me: OwnAvatar3d;
  toast: (text: string) => void;
  /** The corner stack the round button joins (the HUD's right column). */
  column: HTMLElement | null;
  /** Is a tavern night running? (a cheer then flourishes a little more) */
  night: () => boolean;
  /** Guests near a point answer: how many, which gesture (the tavern view does it; no-op outside the tavern). */
  react: (from: Point, count: number, gesture: Gesture) => void;
  /** Where the player cannot emote (a run owns the screen, the menu is open ...). */
  blocked: () => boolean;
  /** 2.19 chat drawer: the player played an emote or said a phrase (the local chat log). Optional. */
  said?: (kind: 'say' | 'emote', text: string) => void;
}

export interface Emotes3d {
  button: HTMLButtonElement;
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  /** 2.19: shows a line in the speech bubble over the avatar (a typed chat line; no gesture, nothing logged here). */
  bubble(text: string): void;
  /** F8 player card: plays an emote as if picked on the wheel (logged, so a live space sends it too). */
  play(k: EmoteId): void;
  /** Every frame: head = the screen point above the avatar's head (CSS px) or null. Places the bubble, ends the emote when walking. */
  update(head: { x: number; y: number } | null): void;
}

export function setupEmotes3d(d: Emotes3dDeps): Emotes3d {
  const back = el('div', 'em3d-back');
  back.hidden = true;
  const box = el('div', 'ui-panel em3d');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Emotes and phrases');
  const head = el('div', 'em3d-head');
  const ring = el('div', 'em3d-grid');
  const x = el('button', 'btn em3d-x', '✗');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close emotes');
  head.append(el('span', 'em3d-mid', 'Emote'), x);
  const emotes = wheelEmotes();
  /** The emote playing now (null = none) and the dance the Dance disc played last. */
  let playing: EmoteId | null = null;
  let playingGesture: Gesture | null = null;
  let lastDance: DanceId = 'dance';
  let danceCap: HTMLElement | null = null;
  let danceBtn: HTMLButtonElement | null = null;
  const nextDance = (): DanceId => danceAfter(playing, lastDance);
  const refreshDance = (): void => {
    const n = DANCE_IDS.indexOf(nextDance()) + 1;
    if (danceCap) danceCap.textContent = wheelCaption('dance', n);
    if (danceBtn) {
      danceBtn.title = `${wheelCaption('dance', n)}: ${emoteLabel(nextDance())}`;
      danceBtn.setAttribute('aria-label', danceBtn.title);
    }
  };
  for (const k of emotes) {
    const b = el('button', 'btn em3d-disc');
    b.type = 'button';
    b.title = emoteLabel(k);
    b.setAttribute('aria-label', emoteLabel(k));
    const cap = el('span', 'em3d-cap', wheelCaption(k, 1));
    // D8: the toast wears the root ale's own icon (there is no mug among the pixel icons).
    let art: Element = pixelIcon(ICON[k] ?? 'smile');
    if (k === 'toast') {
      const mug = el('img', 'pixel-icon');
      mug.src = materialIconUrl('root_ale');
      mug.alt = '';
      art = mug;
    }
    b.append(art, cap);
    if (k === 'dance') {
      danceCap = cap;
      danceBtn = b;
    }
    b.addEventListener('click', () => playEmote(k === 'dance' ? nextDance() : k));
    ring.append(b);
  }
  refreshDance();
  const says = el('div', 'em3d-says');
  for (const ph of PHRASES) {
    const b = el('button', 'btn em3d-say', ph.text);
    b.type = 'button';
    b.setAttribute('aria-label', `Say: ${ph.text}`);
    b.addEventListener('click', () => say(ph.text, ph.gesture));
    says.append(b);
  }
  box.append(head, ring, says);
  back.append(box);
  d.ui.append(back);

  const bubble = el('div', 'em3d-bubble');
  bubble.hidden = true;
  d.ui.append(bubble);
  let bubbleUntil = 0;
  let emoteUntil = 0;

  const button = el('button', 'btn icon-btn em3d-btn');
  button.type = 'button';
  button.title = 'Emotes and phrases (T)';
  button.setAttribute('aria-label', 'Emotes and phrases (T)');
  button.append(pixelIcon('smile'));
  if (d.column) d.column.prepend(button);
  else d.ui.append(button);

  let isOpen = false;
  const close = (): void => {
    if (!isOpen) return;
    isOpen = false;
    back.hidden = true;
    button.classList.remove('on');
  };
  const open = (): void => {
    if (d.blocked()) return;
    if (d.panels.open !== null) d.panels.close();
    isOpen = true;
    refreshDance();
    back.hidden = false;
    button.classList.add('on');
  };

  /** The gesture and the nearby guests' answer shared by an emote and a phrase. */
  const perform = (g: Gesture | null, ms: number, cheerful: boolean): void => {
    if (g) d.me.c.gesture(g, ms);
    if (cheerful && (g === 'cheer' || g === 'wave')) {
      const n = reactors(3, d.night(), Math.random);
      if (n > 0) d.react({ x: d.me.pos.x, y: d.me.pos.y }, n, g);
    } else if (cheerful && d.night() && g && g.startsWith('dance')) {
      // A tavern night: a few nearby guests dance along for a moment (the react hook times it).
      const n = reactors(3, true, Math.random);
      if (n > 0) d.react({ x: d.me.pos.x, y: d.me.pos.y }, n, GUEST_DANCES[Math.floor(Math.random() * GUEST_DANCES.length)]!);
    }
  };

  function playEmote(k: EmoteId): void {
    close();
    if (!emoteAllowed(d.me.c.walking ? 'walk' : d.me.c.seated ? 'sit' : 'idle')) {
      d.toast('Stand still to emote');
      return;
    }
    // Dances loop until the avatar walks, sits or does something else (DANCE_LOOP_MS at most); the rest play their time.
    const ms = isDance(k) ? DANCE_LOOP_MS : EMOTE_MS[k];
    const look = emoteLook(k);
    d.me.c.setMood(look.mood);
    emoteUntil = performance.now() + ms;
    playing = k;
    playingGesture = look.gesture;
    if (isDance(k)) lastDance = k;
    perform(look.gesture, ms, k !== 'sleep');
    const puff = emotePuff(k);
    if (puff) showBubble(puff);
    d.said?.('emote', emoteLabel(k));
  }

  function showBubble(text: string): void {
    const ms = bubbleMs(text);
    bubble.textContent = text;
    bubble.hidden = false;
    bubbleUntil = performance.now() + ms;
  }

  function say(text: string, g: Gesture | null): void {
    close();
    d.said?.('say', text);
    showBubble(text);
    // The gesture only when standing; a bubble is fine while walking.
    if (g && !d.me.c.walking && !d.me.c.seated) perform(g, EMOTE_MS[g === 'wave' ? 'wave' : 'cheer'], true);
  }

  button.addEventListener('click', () => (isOpen ? close() : open()));
  x.addEventListener('click', close);
  back.addEventListener('pointerdown', (e) => {
    if (e.target === back) {
      e.preventDefault();
      close();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (typing(e) || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && isOpen) {
      e.stopImmediatePropagation();
      close();
    } else if (e.key === 't' || e.key === 'T') {
      if (isOpen) close();
      else open();
    }
  }, true);
  d.panels.onChange(() => {
    if (d.panels.open !== null) close();
  });

  return {
    button,
    get isOpen() {
      return isOpen;
    },
    open,
    close,
    bubble: showBubble,
    play: playEmote,
    update(head) {
      const now = performance.now();
      // Ends at its time, on walking or sitting, or when another action (a pour, a punch) replaced the emote's gesture.
      const replaced = playingGesture !== null && d.me.c.gestureNow !== playingGesture;
      if (emoteUntil > 0 && (now >= emoteUntil || d.me.c.walking || d.me.c.seated || replaced)) {
        emoteUntil = 0;
        d.me.c.setMood('neutral');
        if ((d.me.c.walking || d.me.c.seated) && !replaced) d.me.c.gesture(null);
        playing = null;
        playingGesture = null;
      }
      if (!bubble.hidden && (now >= bubbleUntil || !head)) bubble.hidden = true;
      if (!bubble.hidden && head) {
        bubble.style.left = `${Math.round(head.x)}px`;
        bubble.style.top = `${Math.round(head.y - 52)}px`;
      }
      if (isOpen && d.blocked()) close();
    },
  };
}
