// A1 INSTALLABLE APP (PWA): the pure rules shared by the service worker (pwa/sw.ts), the page (pwa/pwaClient.ts) and the build
// (vite.config.ts). No DOM, no network, no clock: every fact is passed in. NOTES "PWA".
// Saves are NOT part of this: they stay in localStorage (and the cloud); the worker only ever caches GET files of its own folder.

/** Every cache of the game starts with this (other sites on the same origin, e.g. another GitHub Pages repo, never match). */
export const CACHE_PREFIX = 'pocketbarrel';
/** The page tells the waiting worker to take over with this message type (only after the player tapped Reload). */
export const SKIP_WAITING_MESSAGE = 'pb-skip-waiting';
/** Network-first HTML falls back to the cached copy when the network has not answered in this time (only when a copy exists). */
export const HTML_TIMEOUT_MS = 4000;

/** The folder of a worker scope URL, always with a leading and a trailing slash ('/', '/PIXEL-HOTEL/', '/preview/x/'). */
export function scopePath(scope: string): string {
  const p = new URL(scope).pathname;
  return p.endsWith('/') ? p : `${p}/`;
}

/** The start of every cache name of ONE install folder (the live game and a preview build on the same origin never share or delete each other's caches). */
export function cachePrefix(scope: string): string {
  return `${CACHE_PREFIX}|${scopePath(scope)}|`;
}

/** The cache of one build: a new build id = a new cache, so two versions never mix. */
export function cacheName(scope: string, buildId: string): string {
  return `${cachePrefix(scope)}${buildId}`;
}

/** The caches to delete when a worker activates: this folder's caches of every other build. Other folders and other sites stay. */
export function staleCaches(names: readonly string[], scope: string, buildId: string): string[] {
  const prefix = cachePrefix(scope);
  const keep = cacheName(scope, buildId);
  return names.filter((n) => n.startsWith(prefix) && n !== keep);
}

/** A build id from the names of the built files and the start page (Vite file names carry a content hash): the same build gives the same id. FNV-1a, 2 x 32 bit, hex. */
export function buildIdOf(parts: readonly string[]): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (const part of parts) {
    for (let i = 0; i <= part.length; i++) {
      const c = i < part.length ? part.charCodeAt(i) : 0x1f; // a separator after every part
      a = Math.imul(a ^ c, 0x01000193) >>> 0;
      b = Math.imul(b ^ ((c << 8) | (c >>> 8)), 0x85ebca6b) >>> 0;
      b = (b ^ (b >>> 13)) >>> 0;
    }
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

/** A Vite build file: assets/<name>-<hash>.<ext>. Its content never changes under that name, so it is safe to keep for ever. */
const HASHED = /^assets\/[^/]+-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$/;

/**
 * What the worker does with one request:
 * - 'network': hands off, the browser fetches as if there were no worker, nothing is stored (everything that is not a GET of our own folder: the
 *   server, /api, websockets, other origins, the worker file and the manifest, preview builds under the live game, media range requests).
 * - 'html': network first, the cached page only when offline (a deploy shows on the next load).
 * - 'asset': cache first (hashed build files).
 * - 'fresh': network first with the cached copy as the offline fallback (unhashed files of the folder, e.g. the app icons).
 */
export type FetchPlan = 'network' | 'html' | 'asset' | 'fresh';

export interface FetchFacts {
  method: string;
  url: string;
  /** The worker's scope URL (registration.scope). */
  scope: string;
  /** request.mode === 'navigate'. */
  navigate?: boolean;
  /** The request has a Range header (audio / video seek): never answered from the cache. */
  range?: boolean;
}

export function fetchPlan(f: FetchFacts): FetchPlan {
  if (f.method !== 'GET' || f.range) return 'network';
  let url: URL;
  let scope: URL;
  try {
    url = new URL(f.url);
    scope = new URL(f.scope);
  } catch {
    return 'network';
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'network'; // ws:, wss:, data:, blob:, chrome-extension:
  if (url.origin !== scope.origin) return 'network'; // server.pocketbarrel.com and every other host
  const base = scopePath(f.scope);
  if (!url.pathname.startsWith(base)) return 'network';
  const rel = url.pathname.slice(base.length);
  const first = rel.split('/')[0]!.toLowerCase();
  // Server calls never touch a cache, wherever the API is mounted (same origin behind a proxy too).
  if (first === 'api' || url.pathname.toLowerCase().startsWith('/api/') || url.pathname.toLowerCase() === '/api') return 'network';
  if (first === 'preview') return 'network'; // a branch preview under the live game has its own worker and its own caches
  if (rel === 'sw.js' || rel === 'manifest.webmanifest' || rel === VERSION_FILE) return 'network'; // always from the server (deploy: Cache-Control no-cache)
  if (f.navigate || rel === '' || rel.endsWith('/') || rel.endsWith('.html')) return 'html';
  if (HASHED.test(rel)) return 'asset';
  return 'fresh';
}

/** The cache key of a page: no query, no hash, and 'index.html' = its folder (so ?square=0 or /index.html find the cached start page). */
export function htmlCacheKey(url: string): string {
  const u = new URL(url);
  u.search = '';
  u.hash = '';
  if (u.pathname.endsWith('/index.html')) u.pathname = u.pathname.slice(0, -'index.html'.length);
  return u.href;
}

/** Only a complete, own-origin 200 answer goes into a cache (no errors, no redirects, no partial or opaque answers). */
export function storable(res: { status: number; type: string }): boolean {
  return res.status === 200 && res.type === 'basic';
}

// U1 THE UPDATE SAYS WHAT IS NEW (docs/PLAN-ONLINE-UPDATES-14DEC.md): every build writes version.json next to sw.js (vite.config.ts) with
// its build id and the newest Quill letters; the 'New version' chip reads it and names the newest letter. NOTES "U1 + U2".

/** The small file the build writes next to sw.js (never cached by the worker: fetchPlan 'network'). */
export const VERSION_FILE = 'version.json';
/** How many of the newest letters version.json carries (a letter written ahead waits for its date, so the chip needs the ones before it). */
export const VERSION_LETTERS = 5;
/** After Later the chip comes back at the next place change, at most once in this time. */
export const UPDATE_CHIP_AGAIN_MS = 60 * 60 * 1000;
/** sessionStorage key: set when the player taps Reload on the chip, read once after the reload (the new letter then opens by itself). */
export const UPDATED_FLAG_KEY = 'pb-just-updated';

export interface VersionInfo {
  build: string;
  /** Newest first, like shared/data/updateLetters.json. */
  letters: readonly { id: string; title: string }[];
}

/** version.json as the build writes it: the build id + the newest VERSION_LETTERS letters (id + title only). */
export function versionInfoOf(build: string, letters: readonly { id: string; title: string }[]): VersionInfo {
  return { build, letters: letters.slice(0, VERSION_LETTERS).map((l) => ({ id: l.id, title: l.title })) };
}

/** A fetched version.json, checked (anything else = null: the chip then just says 'New version'). */
export function parseVersionInfo(raw: unknown): VersionInfo | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as { build?: unknown; letters?: unknown };
  if (typeof r.build !== 'string' || !Array.isArray(r.letters)) return null;
  const letters = r.letters.filter((l): l is { id: string; title: string } => typeof l === 'object' && l !== null && typeof (l as { id?: unknown }).id === 'string' && typeof (l as { title?: unknown }).title === 'string');
  return { build: r.build, letters: letters.map((l) => ({ id: l.id, title: l.title.trim().slice(0, 60) })) };
}

/**
 * The chip's text: 'New: <title>' when the waiting build brings a letter (due on `today`, 'YYYY-MM-DD') that this running build does not
 * have as its newest due letter (`currentNewestId`), else 'New version' (a fix without a letter, no file, or a letter not due yet).
 */
export function updateHeadline(info: VersionInfo | null, currentNewestId: string | null, today: string): string {
  // Match lettersDue without importing the game's data into the worker or Vite config.
  const newest = info?.letters.find((l) => l.id.slice(0, 10) <= today);
  if (!newest || newest.title === '' || (currentNewestId !== null && newest.id <= currentNewestId)) return 'New version';
  return `New: ${newest.title}`;
}

/**
 * Whether the chip shows now. Never while the player is busy (`quiet` false: a run, a pour, an open panel or menu). Before Later
 * (`laterAt` null) it shows as soon as the player is quiet; after Later only on a place change at least UPDATE_CHIP_AGAIN_MS later.
 */
export function updateChipShows(f: { quiet: boolean; laterAt: number | null; now: number; placeChanged: boolean }): boolean {
  if (!f.quiet) return false;
  if (f.laterAt === null) return true;
  return f.placeChanged && f.now - f.laterAt >= UPDATE_CHIP_AGAIN_MS;
}

/** TRIAL SWITCH (cloud manager 4 Dec): the offline worker has not been seen in a real browser yet, so it registers only with ?sw=1 until the PC has checked it (docs/NOTES.md PWA); then set this to true. The manifest and the Install row work without it. */
export const PWA_WORKER_ON = false;

/**
 * The worker is registered only in a production build, on a secure page (https, or localhost for `vite preview`), in a browser that has
 * workers. Not in a browser driven by a test tool (navigator.webdriver: Playwright smoke, visual and shot runs stay as they were, without
 * a background download of the whole game per test), unless the address says ?sw=1.
 */
export function canRegister(f: { prod: boolean; protocol: string; hostname: string; hasServiceWorker: boolean; automated?: boolean; search?: string }): boolean {
  if (!f.prod || !f.hasServiceWorker) return false;
  if (f.automated && new URLSearchParams(f.search ?? '').get('sw') !== '1') return false;
  if (f.protocol === 'https:') return true;
  return f.protocol === 'http:' && (f.hostname === 'localhost' || f.hostname === '127.0.0.1' || f.hostname === '[::1]');
}

export interface DeviceFacts {
  userAgent: string;
  /** navigator.maxTouchPoints (an iPad says 'Macintosh' and has touch points). */
  maxTouchPoints?: number;
  /** matchMedia('(display-mode: standalone)').matches (also true for fullscreen / minimal-ui installs if the caller checks them). */
  displayStandalone?: boolean;
  /** iOS: navigator.standalone. */
  navigatorStandalone?: boolean;
}

/** An iPhone, iPod or iPad (an iPad with the desktop user agent too). */
export function isIos(d: DeviceFacts): boolean {
  if (/iPhone|iPad|iPod/.test(d.userAgent)) return true;
  return /Macintosh/.test(d.userAgent) && (d.maxTouchPoints ?? 0) > 1;
}

/** Safari itself on iOS: other iOS browsers and in-app web views name themselves (CriOS, FxiOS, EdgiOS, OPiOS, GSA, FBAN ...). */
export function isIosSafari(d: DeviceFacts): boolean {
  if (!isIos(d)) return false;
  if (!/Safari\//.test(d.userAgent)) return false; // in-app web views have no Safari token
  return !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser|FBAN|FBAV|Instagram|Line\//.test(d.userAgent);
}

/** The game already runs as an installed app (home screen icon), so no install row. */
export function isStandalone(d: DeviceFacts): boolean {
  return d.displayStandalone === true || d.navigatorStandalone === true;
}

export function fullscreenEntry(d: DeviceFacts, supported: boolean, active: boolean): 'hidden' | 'enter' | 'exit' | 'ios-hint' {
  if (isStandalone(d)) return 'hidden';
  if (active) return 'exit';
  if (supported) return 'enter';
  return isIosSafari(d) ? 'ios-hint' : 'hidden';
}

/** Which install help Settings shows: the browser's own prompt (when it offered one), the iOS Safari hint, or nothing. */
export function installOffer(d: DeviceFacts, promptReady: boolean): 'prompt' | 'ios-hint' | 'none' {
  if (isStandalone(d)) return 'none';
  if (promptReady) return 'prompt';
  return isIosSafari(d) ? 'ios-hint' : 'none';
}
