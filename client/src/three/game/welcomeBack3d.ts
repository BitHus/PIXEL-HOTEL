// WELCOME BACK CARD (3D; PLAN-BUILD-ORDER 2.4, EE1): after a gap of AWAY_MIN_GAP_MS or more since the game was last open, one warm card lists
// what happened (shared/src/awaySummary.ts, through GameAPI.getAwaySummary). Nothing is paid, nothing expires, no loss words. A line that
// can be opened is a button (the commission board; FH-C1: land plants say the way to the land); the rest are plain lines. One card per open; Settings has an off switch.
// The last-seen time lives on the device (the 3D page's own storage), not in the save: no SAVE bump.

import { AWAY_CARD_ENABLED, AWAY_MIN_GAP_MS, type AwayLine } from '@pixel-hotel/shared';
import type { GameAPI } from '@pixel-hotel/shared';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { el } from '../../ui/dom.ts';
import './welcomeBack3d.css';

const LAST_SEEN_KEY = 'lastSeenAt';
const OFF_KEY = 'welcomeBackOff';
/** How often the last-seen time is refreshed while the page is open (ms). */
const STAMP_EVERY_MS = 60_000;

export interface WelcomeBack3dHooks {
  api: Pick<GameAPI, 'getAwaySummary'>;
  storage: SaveStorage;
  ui: HTMLElement;
  /** Opens the thing a line points at; return false when the line has nowhere to go (it then stays a plain line). */
  canGo: (go: AwayLine['go']) => boolean;
  go: (go: AwayLine['go']) => void;
  now?: () => number;
  /** Resolves when the update letter is done: the welcome card never shows at the same time. */
  gate?: () => Promise<void>;
  /** JOB 6: extra lines from outside the save (gifts waiting on the server); each a button that opens its thing. Asked after the gate. */
  extra?: () => Promise<WelcomeExtra[]>;
}

/** A welcome line from outside the save (JOB 6: 'A gift is waiting in your gift box.' opens the gift box). */
export interface WelcomeExtra {
  text: string;
  open(): void;
}

export function readLastSeen(storage: SaveStorage): number {
  const n = Number(storage.get(LAST_SEEN_KEY));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function setupWelcomeBack3d(h: WelcomeBack3dHooks) {
  const now = h.now ?? Date.now;
  const tz = (): number => new Date().getTimezoneOffset();
  const stamp = (): void => {
    h.storage.set(LAST_SEEN_KEY, String(now()));
  };

  const card = el('div', 'ui-panel welcome-back');
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Welcome back');
  const title = el('h2', 'plate welcome-title', 'Welcome back');
  const lead = el('div', 'catalog-sub welcome-lead', 'While you were out, the tavern kept busy:');
  const list = el('div', 'welcome-lines');
  const ok = el('button', 'btn welcome-ok', 'Thanks');
  ok.type = 'button';
  card.append(title, lead, list, ok);
  h.ui.appendChild(card);
  const close = (): void => {
    card.hidden = true;
  };
  ok.addEventListener('click', close);
  // TESTER 9 DEC T4: the card stayed on top of the Menu and the Catalog opened behind it. A press anywhere outside the card (the Menu
  // disc, a HUD button, the world) puts it away, like Thanks; the press itself still does its own thing.
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!card.hidden && !card.contains(e.target as Node)) close();
    },
    { capture: true },
  );

  const draw = (lines: readonly AwayLine[], extra: readonly WelcomeExtra[] = []): void => {
    const extras = extra.map((x) => {
      const b = el('button', 'btn welcome-line welcome-go welcome-extra', x.text);
      b.type = 'button';
      b.addEventListener('click', () => {
        close();
        x.open();
      });
      return b;
    });
    list.replaceChildren(
      ...extras,
      ...lines.map((l) => {
        if (!h.canGo(l.go)) return el('div', 'welcome-line', l.text);
        const b = el('button', 'btn welcome-line welcome-go', l.text);
        b.type = 'button';
        b.addEventListener('click', () => {
          close();
          h.go(l.go);
        });
        return b;
      }),
    );
  };

  /** Reads the last-seen time, shows the card when the gap is long enough, then stamps. One card per call. */
  async function check(): Promise<void> {
    const last = readLastSeen(h.storage);
    const off = h.storage.get(OFF_KEY) === '1';
    stamp();
    if (off || last <= 0 || !card.hidden) return;
    const s = await h.api.getAwaySummary(last, tz());
    // JOB 6: a long enough gap with only a gift waiting still gets the card (the gift line alone).
    const longGap = AWAY_CARD_ENABLED && s.gapMs >= AWAY_MIN_GAP_MS;
    if (!s.show && !(longGap && h.extra)) return;
    await h.gate?.();
    const extra = longGap && h.extra ? await h.extra().catch(() => []) : [];
    if (!card.hidden || (!s.show && extra.length === 0)) return;
    draw(s.show ? s.lines : [], extra);
    card.hidden = false;
  }

  const timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') stamp();
  }, STAMP_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    // Hidden: the moment of leaving. Visible again: the card, if the gap was long (a tab left open overnight).
    if (document.visibilityState === 'hidden') stamp();
    else void check();
  });
  window.addEventListener('pagehide', stamp);
  void timer;

  void check();
  return {
    /** Settings off switch (device only). */
    off: (): boolean => h.storage.get(OFF_KEY) === '1',
    setOff(v: boolean): void {
      if (v) h.storage.set(OFF_KEY, '1');
      else h.storage.remove(OFF_KEY);
    },
  };
}
