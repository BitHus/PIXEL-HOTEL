// A1 INSTALLABLE APP (PWA), the page side (3D page only): registers the service worker (production, https or localhost), shows the
// "New version" chip when a new build waits (U1: it names the new Quill letter from version.json and waits while the player is busy), and adds the Settings > App rows (Privacy / Install app / the iOS hint / Update ready).
// SAFE UPDATE: the waiting worker takes over ONLY after the player taps Reload here; then the page reloads once. A running game never
// gets new code under it. Saves are in localStorage and are not touched. Rules: pwaRules.ts. NOTES "PWA".
import './pwa.css';
import { el } from '../ui/dom.ts';
import type { Toast } from '../ui/toast.ts';
import type { GameMenu } from '../three/core/gameMenu3d.ts';
import { PRIVACY_URL } from '../ui/deleteAccountFlow.ts';
import { UPDATE_LETTERS, letterDay, lettersDue } from '@pixel-hotel/shared';
import { PWA_WORKER_ON, SKIP_WAITING_MESSAGE, UPDATE_CHIP_AGAIN_MS, UPDATED_FLAG_KEY, VERSION_FILE, canRegister, installOffer, parseVersionInfo, updateChipShows, updateHeadline, type DeviceFacts } from './pwaRules.ts';
import { pageSearch } from '../api/pageQuery.ts';

/** Chrome / Edge / Android: the browser's own install offer (not in the DOM lib). */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** How often a long-open game asks the server for a new worker when it comes back to the front. */
const UPDATE_CHECK_MS = 30 * 60 * 1000;
/** U1: how often the chip looks whether the player is busy or changed place (cheap: two closures). */
const CHIP_POLL_MS = 1000;
/** After Reload: if the new worker has not taken over by then, reload anyway (the page is network-first, so it is the new one). */
const RELOAD_FALLBACK_MS = 4000;

// The browser may offer the install before the game is up: keep the offer from the first moment this module loads.
let installEvent: InstallPromptEvent | null = null;
let onInstallChange: (() => void) | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // no browser banner over the game: the row in Settings asks instead
    installEvent = e as InstallPromptEvent;
    onInstallChange?.();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    onInstallChange?.();
  });
}

function deviceFacts(): DeviceFacts {
  const nav = navigator as Navigator & { standalone?: boolean };
  const mode = (m: string): boolean => window.matchMedia?.(`(display-mode: ${m})`).matches === true;
  return { userAgent: nav.userAgent, maxTouchPoints: nav.maxTouchPoints, displayStandalone: mode('standalone') || mode('fullscreen') || mode('minimal-ui'), navigatorStandalone: nav.standalone === true };
}

export interface PwaDeps {
  ui: HTMLElement;
  menu: GameMenu;
  toast: Toast;
  /** import.meta.env.PROD. */
  prod: boolean;
  /** U1: false while the player is busy (a run, a pour, an open panel or the menu): the chip waits. Default: always quiet. */
  quiet?: () => boolean;
  /** U1: where the player is (room id / run); a change brings the chip back after Later (at most once an hour). */
  placeKey?: () => string;
}

/** U1: true once, right after the player tapped Reload on the chip (this tab): the new Quill letter then opens by itself. */
export function takeJustUpdated(): boolean {
  try {
    const on = sessionStorage.getItem(UPDATED_FLAG_KEY) === '1';
    if (on) sessionStorage.removeItem(UPDATED_FLAG_KEY);
    return on;
  } catch {
    return false;
  }
}

/** U1: the chip text from the waiting build's version.json ('New: <letter title>' or 'New version'); never throws. */
async function headline(): Promise<string> {
  const now = new Date();
  const today = letterDay(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const mine = lettersDue(UPDATE_LETTERS, today)[0]?.id ?? null;
  try {
    const res = await fetch(`./${VERSION_FILE}`, { cache: 'no-store' });
    return updateHeadline(res.ok ? parseVersionInfo(await res.json()) : null, mine, today);
  } catch {
    return 'New version';
  }
}

export function setupPwa(d: PwaDeps): void {
  // Settings > App 'Privacy' (Play: the policy must be reachable inside the app): the static page in a new tab, by a RELATIVE URL
  // (works under /PIXEL-HOTEL/, /preview/<branch>/ and /). Always there, account or not; the game keeps running behind it.
  d.menu.addSetting(() => 'Privacy', () => void window.open(PRIVACY_URL, '_blank', 'noopener'), 'What the game keeps on this device and on our server. Opens in a new tab', 'App');
  setupInstallRow(d);
  if (!canRegister({ prod: d.prod, protocol: location.protocol, hostname: location.hostname, hasServiceWorker: 'serviceWorker' in navigator, automated: navigator.webdriver === true || !PWA_WORKER_ON, search: pageSearch() })) return;
  void setupUpdates(d).catch(() => undefined); // a failed registration only means no offline copy: the game runs as before
}

/** Settings > App: 'Install app' (only once the browser offered it) or the iOS Safari hint; gone when installed. */
function setupInstallRow(d: PwaDeps): void {
  let row: HTMLButtonElement | null = null;
  let shown: ReturnType<typeof installOffer> = 'none';
  const sync = (): void => {
    const offer = installOffer(deviceFacts(), installEvent !== null);
    if (offer === shown) return;
    shown = offer;
    if (row) {
      const body = row.parentElement;
      row.remove();
      row = null;
      if (body && body.childElementCount === 0 && body.parentElement) body.parentElement.hidden = true; // an empty group shows no heading
    }
    if (offer === 'prompt') {
      row = d.menu.addSetting(() => 'Install app', () => {
        const ev = installEvent;
        if (!ev) return;
        installEvent = null; // an offer can be used once
        void ev.prompt().then(() => ev.userChoice).then(sync, sync);
      }, 'Puts PocketBarrel on your home screen and opens it full screen. Your save stays on this device', 'App');
    } else if (offer === 'ios-hint') {
      row = d.menu.addSetting(() => 'Install app: how', () => d.toast('Tap Share, then Add to Home Screen.'), 'On iPhone and iPad: tap the Share button in Safari, then "Add to Home Screen"', 'App');
    }
  };
  onInstallChange = sync;
  sync();
}

async function setupUpdates(d: PwaDeps): Promise<void> {
  const sw = navigator.serviceWorker;
  /** A worker controlled this page when it loaded: only then a new one is an UPDATE (the first install takes over quietly). */
  const hadController = sw.controller !== null;
  let accepted = false;
  let reloading = false;
  const reload = (): void => {
    if (reloading) return;
    reloading = true;
    location.reload();
  };
  const reg = await sw.register('./sw.js', { scope: './', updateViaCache: 'none' });

  const accept = (): void => {
    accepted = true;
    try {
      sessionStorage.setItem(UPDATED_FLAG_KEY, '1'); // U1: after the reload the new letter opens by itself
    } catch {
      /* private mode: the letter still waits in its disc */
    }
    const waiting = reg.waiting;
    if (!waiting) return reload(); // another tab already switched: this page only needs the reload
    waiting.postMessage({ type: SKIP_WAITING_MESSAGE });
    window.setTimeout(reload, RELOAD_FALLBACK_MS);
  };

  // The chip: text + Reload + Later, in #ui. Later hides it; the Settings row stays.
  const chip = el('div', 'pwa-update ui-panel');
  chip.setAttribute('role', 'status');
  chip.hidden = true;
  const go = el('button', 'btn small pwa-update-go', 'Reload');
  go.type = 'button';
  go.addEventListener('click', accept);
  const later = el('button', 'btn small pwa-update-later', 'Later');
  later.type = 'button';
  later.setAttribute('aria-label', 'Later: keep playing this version');
  // U1: Later hides the chip; it comes back on a place change at least an hour later (updateChipShows), never while the player is busy.
  let showing = false;
  let laterAt: number | null = null;
  let armed = false;
  let lastPlace = d.placeKey?.() ?? '';
  later.addEventListener('click', () => {
    showing = false;
    laterAt = Date.now();
    armed = false;
    chip.hidden = true;
  });
  const text = el('span', 'pwa-update-text', 'New version');
  chip.append(text, go, later);
  d.ui.append(chip);

  let offered = false;
  const tick = (): void => {
    if (!offered || accepted) return;
    const now = Date.now();
    const place = d.placeKey?.() ?? '';
    if (place !== lastPlace && laterAt !== null && now - laterAt >= UPDATE_CHIP_AGAIN_MS) armed = true;
    lastPlace = place;
    const quiet = d.quiet?.() ?? true;
    if (!showing && updateChipShows({ quiet, laterAt, now, placeChanged: armed })) {
      showing = true;
      armed = false;
    }
    chip.hidden = !(showing && quiet);
  };
  const offer = (): void => {
    if (offered || accepted) return;
    offered = true;
    void headline().then((t) => {
      text.textContent = t;
      chip.title = t;
    });
    tick();
    window.setInterval(tick, CHIP_POLL_MS);
    d.menu.addSetting(() => 'Update ready: reload', accept, 'A new version of the game is ready. Reloading takes a moment; your save is kept', 'App');
  };

  const watch = (w: ServiceWorker | null): void => {
    if (!w) return;
    const check = (): void => {
      if (w.state === 'installed' && sw.controller) offer();
    };
    w.addEventListener('statechange', check);
    check();
  };
  if (reg.waiting && sw.controller) offer();
  watch(reg.installing);
  reg.addEventListener('updatefound', () => watch(reg.installing));

  sw.addEventListener('controllerchange', () => {
    if (accepted) reload();
    else if (hadController) offer(); // another tab said Reload: this one keeps running and only offers the reload
  });

  // A game left open (an installed app stays open for days) looks for a new build when it comes back to the front.
  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - lastCheck < UPDATE_CHECK_MS) return;
    lastCheck = Date.now();
    void reg.update().catch(() => undefined);
  });
}
