// Production tabs check the tiny version file independently of the optional offline worker.
// A quiet chip offers Reload and Later. Only a tap and a successful local save can reload this tab.
import './pwa.css';
import { el } from '../ui/dom.ts';
import type { Toast } from '../ui/toast.ts';
import type { GameMenu } from '../three/core/gameMenu3d.ts';
import { PRIVACY_URL } from '../ui/deleteAccountFlow.ts';
import { UPDATE_LETTERS, letterDay, lettersDue } from '@pixel-hotel/shared';
import { PWA_WORKER_ON, SKIP_WAITING_MESSAGE, UPDATE_CHIP_AGAIN_MS, UPDATED_FLAG_KEY, VERSION_FILE, canRegister, installOffer, parseVersionInfo, updateChipShows, updateHeadline, type DeviceFacts, type VersionInfo } from './pwaRules.ts';
import { pageSearch } from '../api/pageQuery.ts';

/** Chrome / Edge / Android: the browser's own install offer (not in the DOM lib). */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Visible games poll a tiny metadata file. Hidden games make no scheduled requests. */
const UPDATE_CHECK_MS = 5 * 60 * 1000;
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
  saveBeforeReload(): boolean;
  /** The first place is on the screen: only then the worker is registered (its install fetches the whole game). Default: at once. */
  firstShown?: Promise<unknown>;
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

type UpdateStatus = 'available' | 'current' | 'unavailable';
let manualCheck: (() => Promise<UpdateStatus>) | null = null;
let latest: VersionInfo | null = null;

/** The build that loaded this tab. The first network response may already be a later release. */
export function runningBuild(): string | null {
  return document.querySelector<HTMLMetaElement>('meta[name="pb-build"]')?.content || null;
}

export function latestVersion(): VersionInfo | null {
  return latest;
}

/** A manual check can bring back a dismissed offer, but never accepts it. */
export async function checkForUpdate(): Promise<UpdateStatus> {
  return manualCheck ? manualCheck() : 'unavailable';
}

async function readVersion(): Promise<VersionInfo | null> {
  const request = new AbortController();
  const timeout = window.setTimeout(() => request.abort(), 10_000);
  try {
    const res = await fetch(`./${VERSION_FILE}`, { cache: 'no-store', signal: request.signal });
    const info = res.ok ? parseVersionInfo(await res.json()) : null;
    return info && /^[0-9a-f]{16}$/.test(info.build) ? info : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function setupPwa(d: PwaDeps): void {
  // Settings > App 'Privacy' (Play: the policy must be reachable inside the app): the static page in a new tab, by a RELATIVE URL
  // (works under /PIXEL-HOTEL/, /preview/<branch>/ and /). Always there, account or not; the game keeps running behind it.
  d.menu.addSetting(() => 'Privacy', () => void window.open(PRIVACY_URL, '_blank', 'noopener'), 'What the game keeps on this device and on our server. Opens in a new tab', 'App');
  setupInstallRow(d);
  const build = runningBuild();
  if (d.prod && build) setupUpdates(d, build);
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

function setupUpdates(d: PwaDeps, build: string): void {
  let reg: ServiceWorkerRegistration | null = null;
  let offered = false;
  let accepted = false;
  let reloading = false;
  const reload = (): void => {
    if (!accepted || reloading) return;
    // A worker switch can take seconds. Save at the last possible moment, including any intervening play.
    let saved = false;
    try {
      saved = d.saveBeforeReload();
    } catch {
      // A blocked write or a failed serialization must keep the running game open.
    }
    if (!saved) {
      accepted = false;
      d.toast("Couldn't save. Keep playing and try again.");
      return;
    }
    reloading = true;
    try {
      sessionStorage.setItem(UPDATED_FLAG_KEY, '1');
    } catch {
      /* private mode: the letter still waits in its disc */
    }
    location.reload();
  };

  const accept = (): void => {
    if (accepted || !offered) return;
    accepted = true;
    const waiting = reg?.waiting;
    if (!waiting) return reload();
    waiting.postMessage({ type: SKIP_WAITING_MESSAGE });
    window.setTimeout(reload, RELOAD_FALLBACK_MS);
  };

  // The chip: text + Reload + Later, in #ui. Later hides it; the Settings row stays.
  const chip = el('div', 'pwa-update ui-panel');
  chip.setAttribute('role', 'status');
  chip.hidden = true;
  const go = el('button', 'btn small pwa-update-go', 'Reload');
  go.type = 'button';
  go.addEventListener('click', () => { if (d.quiet?.() ?? true) accept(); });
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
  let readyRow: HTMLButtonElement | null = null;
  let timer: number | undefined;
  const showVersion = (info: VersionInfo): void => {
    latest = info;
    offered = info.build !== build;
    if (!offered) {
      // A rollback can put the running version back on the server.
      chip.hidden = true;
      if (readyRow) readyRow.hidden = true;
      window.clearInterval(timer);
      timer = undefined;
      showing = armed = false;
      laterAt = null;
      return;
    }
    const now = new Date();
    const today = letterDay(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const mine = lettersDue(UPDATE_LETTERS, today)[0]?.id ?? null;
    text.textContent = chip.title = updateHeadline(info, mine, today);
    readyRow ??= d.menu.addSetting(() => 'Update ready: reload', accept, 'Save on this device and reload the game', 'App');
    readyRow.hidden = false;
    timer ??= window.setInterval(tick, CHIP_POLL_MS);
    tick();
  };

  // Version checks work for guests and signed-in players even when offline installation is disabled.
  let pending: Promise<UpdateStatus> | null = null;
  let lastCheck = -Infinity;
  const check = (): Promise<UpdateStatus> => {
    if (pending) return pending;
    lastCheck = Date.now();
    pending = readVersion().then((info): UpdateStatus => {
      if (!info) return 'unavailable';
      showVersion(info);
      if (offered && reg && !reg.waiting && !reg.installing) void reg.update().catch(() => undefined);
      return offered ? 'available' : 'current';
    }).finally(() => { pending = null; });
    return pending;
  };
  manualCheck = async () => {
    const result = await check();
    if (result === 'available') {
      laterAt = null;
      tick();
    }
    return result;
  };
  d.menu.addSetting(() => 'Check for updates', () => {
    void checkForUpdate().then((status) => {
      d.toast(status === 'available' ? `Build ${latestVersion()?.build.slice(-6)} is ready. Reload when you like.`
        : status === 'current' ? 'You have the latest version.' : "Couldn't check for updates. Try again when online.");
    });
  }, `Running build ${build.slice(-6)}`, 'App');

  const poll = (): void => {
    if (document.visibilityState === 'visible' && navigator.onLine !== false && Date.now() - lastCheck >= 30_000) void check();
  };
  document.addEventListener('visibilitychange', poll);
  window.addEventListener('online', poll);
  window.setInterval(poll, UPDATE_CHECK_MS);
  poll();

  if (!canRegister({ prod: d.prod, protocol: location.protocol, hostname: location.hostname, hasServiceWorker: 'serviceWorker' in navigator, automated: navigator.webdriver === true || !PWA_WORKER_ON, search: pageSearch() })) return;
  const sw = navigator.serviceWorker;
  sw.addEventListener('controllerchange', () => {
    if (accepted) reload();
    else void check(); // another tab activated a worker. This tab can only offer an update.
  });
  void Promise.resolve(d.firstShown).then(() => sw.register('./sw.js', { scope: './', updateViaCache: 'none' })).then((registration) => {
    reg = registration;
  }).catch(() => undefined);
}
