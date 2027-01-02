// COMING HOME (3D; vault 'Vergelijking per spelmoment' change 1, 23 Dec; was the WELCOME BACK CARD of EE1): after AWAY_MIN_GAP_MS or more
// away, Puddock the frog says hello by name and shows at most three pictures of what is ready (shared/src/homecoming.ts, read through
// GameAPI.getAwaySummary); a tap brings you there (homeGo3d.ts), the big button brings you to your tavern. Nothing is paid or lost.
// ONE VOICE: from the moment a card is due until it is closed (#ui.home-due) toasts wait (ui/toastHold.ts), the event pennant waits, the
// guide card steps aside and Quill keeps an unread letter (updateLetter3d.ts flies only when its disc can be seen). It is a normal panel
// ('home'), so New cards, the pour and Escape behave as with every panel.
// The last-seen time lives on the device (the 3D page's own storage), not in the save: no SAVE bump. While a card is due it is not
// stamped, so a reload in the first seconds (a new version, a cloud save) does not eat the greeting.

import { AWAY_MIN_GAP_MS, FROG_NAME, homecomingHello, homecomingTiles, type GameAPI, type ReadyThing } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import type { Panels } from '../../ui/panels.ts';
import { pixelIcon } from '../../ui/pixelIcons.ts';
import { holdToasts } from '../../ui/toastHold.ts';
import { HUD_ICON } from '../core/hudIcons.ts';
import { createGuideFace } from './guideFace.ts';
import giftUrl from '../../assets/ui/icons/surprise_chest_gold.png';
import './welcomeBack3d.css';

const LAST_SEEN_KEY = 'lastSeenAt';
const OFF_KEY = 'welcomeBackOff';
/** How often the last-seen time is refreshed while the page is open (ms). */
const STAMP_EVERY_MS = 60_000;
/** The place must be calm this many looks in a row (a look every CALM_LOOK_MS) before he speaks. */
const CALM_LOOKS = 2;
const CALM_LOOK_MS = 200;
/** No calm moment in this long (a run that resumed, a card of something else): no greeting this time. */
const GIVE_UP_MS = 20_000;
/** He does not wait longer than this for the gift box to answer. */
const GIFTS_WAIT_MS = 2_500;

export interface WelcomeBack3dHooks {
  api: Pick<GameAPI, 'getAwaySummary' | 'getPlayer'>;
  storage: SaveStorage;
  ui: HTMLElement;
  panels: Panels;
  /** Gifts waiting on the server (0 = none, off or not signed in). */
  gifts(): Promise<number>;
  now?: () => number;
}

/** What the card needs from the running game (known once the places exist). */
export interface HomeWorld {
  /** The player stands somewhere and nothing else is going on: he may speak. */
  calm(): boolean;
  /** The player is in the own tavern now. */
  inTavern(): boolean;
  toTavern(): void;
  go(t: ReadyThing): void;
}

export function readLastSeen(storage: SaveStorage): number {
  const n = Number(storage.get(LAST_SEEN_KEY));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function picture(t: ReadyThing): Element {
  if (t.kind === 'commissions') return pixelIcon(HUD_ICON.commissions);
  const i = el('img', t.item ? 'home-pic-img' : 'home-pic-gift');
  i.src = t.item ? materialIconUrl(t.item) : giftUrl;
  i.alt = '';
  i.draggable = false;
  return i;
}

export function setupWelcomeBack3d(h: WelcomeBack3dHooks) {
  const now = h.now ?? Date.now;
  /** Set once start() ran; a card that is due before that waits for it. */
  let world: HomeWorld | null = null;
  let started: () => void = () => {};
  const ready = new Promise<void>((r) => (started = r));
  let due = false;

  const root = el('div', 'panel home-panel');
  const card = el('div', 'ui-panel panel-frame home-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Welcome back');
  const line = el('p', 'home-line');
  const face = createGuideFace(line);
  const more = el('div', 'home-more');
  const words = el('div', 'home-words');
  words.append(el('span', 'home-who', FROG_NAME), line, more);
  const head = el('div', 'home-head');
  head.append(face.el, words);
  const tiles = el('div', 'home-tiles');
  const home = el('button', 'btn primary home-tavern');
  home.type = 'button';
  card.append(head, tiles, home);
  root.append(card);
  h.ui.appendChild(root);

  const setDue = (on: boolean): void => {
    if (due === on) return;
    due = on;
    h.ui.classList.toggle('home-due', on);
    holdToasts(card, on);
  };
  const stamp = (): void => {
    if (!due) h.storage.set(LAST_SEEN_KEY, String(now()));
  };
  const done = (): void => {
    setDue(false);
    stamp();
  };
  h.panels.add('home', root, undefined, done);
  const close = (): void => {
    if (h.panels.open === 'home') h.panels.close();
  };
  // TESTER 9 DEC T4: a press anywhere outside the card puts it away; the press itself still does its own thing.
  document.addEventListener('pointerdown', (e) => {
    if (h.panels.open === 'home' && !card.contains(e.target as Node)) close();
  }, { capture: true });
  home.addEventListener('click', () => {
    close();
    if (world && !world.inTavern()) world.toTavern();
  });

  const tile = (t: ReadyThing): HTMLElement => {
    const b = el('button', 'home-tile');
    b.type = 'button';
    b.dataset.kind = t.kind;
    b.setAttribute('aria-label', `${t.name}, ${t.state}: go there`);
    const pic = el('span', 'home-pic');
    pic.append(picture(t));
    b.append(pic, el('span', 'home-name', t.name), el('span', 'home-state', t.state));
    b.addEventListener('click', () => {
      close();
      world?.go(t);
    });
    return b;
  };

  /** The first calm moment, or false when none came. */
  async function calmMoment(): Promise<boolean> {
    let calm = 0;
    for (let waited = 0; waited < GIVE_UP_MS; waited += CALM_LOOK_MS) {
      calm = world?.calm() ? calm + 1 : 0;
      if (calm >= CALM_LOOKS) return true;
      await new Promise((r) => setTimeout(r, CALM_LOOK_MS));
    }
    return false;
  }

  /** Reads the last-seen time and greets when the gap is long enough. One card per call. */
  async function check(): Promise<void> {
    if (due) return;
    const last = readLastSeen(h.storage);
    if (h.storage.get(OFF_KEY) === '1' || last <= 0 || now() - last < AWAY_MIN_GAP_MS) return stamp();
    setDue(true); // from here on everybody else waits
    try {
      const asked = ready.then(() => h.gifts()).catch(() => 0); // online is set up late: not before start()
      if (!(await calmMoment())) return done();
      const gifts = Promise.race([asked, new Promise<number>((r) => setTimeout(() => r(0), GIFTS_WAIT_MS))]);
      const [s, p, n] = await Promise.all([h.api.getAwaySummary(last, new Date().getTimezoneOffset()), h.api.getPlayer(), gifts]);
      const list = homecomingTiles(s.ready, n);
      if ((!s.show && list.length === 0) || h.panels.open !== null) return done();
      tiles.replaceChildren(...list.map(tile));
      tiles.hidden = list.length === 0;
      const extra = s.were.length > 0 ? s.were : s.note ? [s.note] : [];
      more.replaceChildren(...extra.map((x) => el('p', 'home-extra', x)));
      more.hidden = extra.length === 0;
      home.textContent = world?.inTavern() ? 'Good to be back' : 'To my tavern';
      h.panels.show('home');
      line.textContent = homecomingHello(p.name, new Date(now()).getHours(), s.gapMs, list.length);
      face.hello();
    } catch {
      done(); // never keep the other voices waiting
    }
  }

  window.setInterval(() => {
    if (document.visibilityState === 'visible') stamp();
  }, STAMP_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    // Hidden: the moment of leaving. Visible again: the greeting, if the gap was long (a tab left open overnight).
    if (document.visibilityState === 'hidden') stamp();
    else void check();
  });
  window.addEventListener('pagehide', stamp);

  void check();
  return {
    /** The places exist: he may speak at the first calm moment. */
    start(w: HomeWorld): void {
      world = w;
      started();
    },
    /** Settings off switch (device only). */
    off: (): boolean => h.storage.get(OFF_KEY) === '1',
    setOff(v: boolean): void {
      if (v) h.storage.set(OFF_KEY, '1');
      else h.storage.remove(OFF_KEY);
    },
  };
}
