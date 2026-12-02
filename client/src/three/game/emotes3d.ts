// EMOTES + PHRASE WHEEL in 3D (COMBO C2). A round 44 px button at the top of the corner stack (and the T key) opens a compact wheel: a ring
// of the emotes (shared/src/emotes.ts) and the friendly phrases (game/phrases3d.json) under it. An emote plays the avatar gesture (wave,
// cheer; the rest borrow one and set the face); a phrase also shows a speech bubble over the avatar for the reading pace of its text.
// Nearby guests sometimes answer with a small cheer or wave (more in a tavern night). No money, nothing saved, no rules here.
import { EMOTE_MS, emoteAllowed, startEmote, type EmoteKind } from '@pixel-hotel/shared';
import type { Point } from '@pixel-hotel/shared';
import { el, typing } from '../../ui/dom.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon, type IconName } from '../../ui/pixelIcons.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import type { Gesture } from '../people/pose3d.ts';
import { bubbleMs, emoteLabel, emoteLook, PHRASES, reactors, ringLayout, wheelEmotes } from './emotes3dModel.ts';
import './emotes3d.css';

const ICON: Record<EmoteKind, IconName> = { wave: 'smile', dance: 'big_smile', laugh: 'big_smile', cheer: 'heart', sleep: 'shrug' };
/** The ring of emotes: radius (px) from the wheel centre. 5 discs of 48 px fit well inside. */
const RING_R = 84;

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
  /** Every frame: head = the screen point above the avatar's head (CSS px) or null. Places the bubble, ends the emote when walking. */
  update(head: { x: number; y: number } | null): void;
}

export function setupEmotes3d(d: Emotes3dDeps): Emotes3d {
  const back = el('div', 'em3d-back');
  back.hidden = true;
  const box = el('div', 'ui-panel em3d');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Emotes and phrases');
  const ring = el('div', 'em3d-ring');
  const x = el('button', 'btn em3d-x', '✗');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close emotes');
  const mid = el('span', 'em3d-mid', 'Emote');
  ring.append(mid);
  const emotes = wheelEmotes();
  ringLayout(emotes.length, RING_R).forEach((p, i) => {
    const k = emotes[i]!;
    const b = el('button', 'btn em3d-disc');
    b.type = 'button';
    b.title = emoteLabel(k);
    b.setAttribute('aria-label', emoteLabel(k));
    b.style.setProperty('--dx', `${p.x}px`);
    b.style.setProperty('--dy', `${p.y}px`);
    b.append(pixelIcon(ICON[k]), el('span', 'em3d-cap', emoteLabel(k)));
    b.addEventListener('click', () => playEmote(k));
    ring.append(b);
  });
  const says = el('div', 'em3d-says');
  for (const ph of PHRASES) {
    const b = el('button', 'btn em3d-say', ph.text);
    b.type = 'button';
    b.setAttribute('aria-label', `Say: ${ph.text}`);
    b.addEventListener('click', () => say(ph.text, ph.gesture));
    says.append(b);
  }
  box.append(x, ring, says);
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
    back.hidden = false;
    button.classList.add('on');
  };

  /** The gesture and the nearby guests' answer shared by an emote and a phrase. */
  const perform = (g: Gesture | null, ms: number, cheerful: boolean): void => {
    if (g) d.me.c.gesture(g, ms);
    if (cheerful && (g === 'cheer' || g === 'wave')) {
      const n = reactors(3, d.night(), Math.random);
      if (n > 0) d.react({ x: d.me.pos.x, y: d.me.pos.y }, n, g);
    }
  };

  function playEmote(k: EmoteKind): void {
    close();
    const a = startEmote(k, performance.now());
    if (!a) return;
    if (!emoteAllowed(d.me.c.walking ? 'walk' : d.me.c.seated ? 'sit' : 'idle')) {
      d.toast('Stand still to emote');
      return;
    }
    const look = emoteLook(k);
    d.me.c.setMood(look.mood);
    emoteUntil = a.untilMs;
    perform(look.gesture, EMOTE_MS[k], k !== 'sleep');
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
    update(head) {
      const now = performance.now();
      if (emoteUntil > 0 && (now >= emoteUntil || d.me.c.walking)) {
        emoteUntil = 0;
        d.me.c.setMood('neutral');
        if (d.me.c.walking) d.me.c.gesture(null);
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
