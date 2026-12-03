// A1 INSTALLABLE APP (PWA): the service worker. Built to dist/sw.js by the pwa plugin in vite.config.ts (one classic script, the two
// __PWA_*__ values filled in per build). The decisions are the pure rules in pwaRules.ts; this file only does the browser calls.
// SAFE UPDATE: a new worker installs beside the running one into its OWN cache and WAITS. It takes over (skipWaiting) only when the page
// sends SKIP_WAITING_MESSAGE, i.e. after the player tapped Reload, or when every tab of the game is closed. Old caches go on activate.
// It never sees saves (localStorage) and never stores a server call (fetchPlan 'network' = hands off).
import { HTML_TIMEOUT_MS, SKIP_WAITING_MESSAGE, cacheName, fetchPlan, htmlCacheKey, staleCaches, storable } from './pwaRules.ts';

/** The build id (a hash of the built file names + the start page). */
declare const __PWA_BUILD_ID__: string;
/** Files fetched at install, relative to the worker's folder ('' = the start page): the 3D page's code, styles, fonts and pictures. */
declare const __PWA_PRECACHE__: readonly string[];

// The few worker types this file needs (the client tsconfig has the DOM lib, not WebWorker; the two cannot be loaded together).
interface WaitEvent extends Event {
  waitUntil(p: Promise<unknown>): void;
}
interface FetchEv extends WaitEvent {
  readonly request: Request;
  respondWith(r: Promise<Response>): void;
}
interface MessageEv extends Event {
  readonly data: unknown;
}
interface SwScope {
  readonly registration: { readonly scope: string };
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', f: (e: WaitEvent) => void): void;
  addEventListener(type: 'fetch', f: (e: FetchEv) => void): void;
  addEventListener(type: 'message', f: (e: MessageEv) => void): void;
}
const sw = self as unknown as SwScope;

const SCOPE = sw.registration.scope;
const CACHE = cacheName(SCOPE, __PWA_BUILD_ID__);
const PRECACHE_PARALLEL = 6;

/** One file into this build's cache: already there (an install that was cut short goes on) = nothing; a hashed file an older build has = copied; else fetched. */
async function precacheOne(cache: Cache, rel: string): Promise<void> {
  const url = new URL(rel, SCOPE).href;
  if (await cache.match(url)) return;
  const plan = fetchPlan({ method: 'GET', url, scope: SCOPE });
  if (plan === 'asset') {
    const old = await caches.match(url);
    if (old && storable(old)) {
      await cache.put(url, old);
      return;
    }
  }
  // The start page must be the server's newest, never the browser's HTTP cache copy.
  const res = await fetch(new Request(url, { cache: plan === 'asset' ? 'default' : 'no-cache' }));
  if (!storable(res)) throw new Error(`precache ${rel}: ${res.status}`);
  await cache.put(url, res);
}

async function precache(): Promise<void> {
  const cache = await caches.open(CACHE);
  const todo = [...__PWA_PRECACHE__];
  const worker = async (): Promise<void> => {
    for (let rel = todo.shift(); rel !== undefined; rel = todo.shift()) await precacheOne(cache, rel);
  };
  await Promise.all(Array.from({ length: PRECACHE_PARALLEL }, worker));
}

/** Hashed build files: the cache, else the network (and kept). */
async function cacheFirst(req: Request): Promise<Response> {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (storable(res)) void cache.put(req.url, res.clone());
  return res;
}

/** Pages and unhashed files: the network (and kept), the cached copy when offline or, for a page, when the network is very slow. */
async function networkFirst(req: Request, key: string, page: boolean): Promise<Response> {
  const cache = await caches.open(CACHE);
  const cached = (await cache.match(key)) ?? (page && req.mode === 'navigate' ? await cache.match(SCOPE) : undefined);
  const net = fetch(req).then((res) => {
    if (storable(res)) void cache.put(key, res.clone());
    return res;
  });
  if (!cached) return net;
  const fallback = net.catch(() => cached);
  if (!page) return fallback;
  return Promise.race([fallback, new Promise<Response>((done) => setTimeout(() => done(cached), HTML_TIMEOUT_MS))]);
}

sw.addEventListener('install', (e) => {
  // No skipWaiting here: a running game keeps its own code and cache until the player says Reload.
  e.waitUntil(precache());
});

sw.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(staleCaches(names, SCOPE, __PWA_BUILD_ID__).map((n) => caches.delete(n)));
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener('message', (e) => {
  const d = e.data as { type?: unknown } | null;
  if (d && d.type === SKIP_WAITING_MESSAGE) void sw.skipWaiting();
});

sw.addEventListener('fetch', (e) => {
  const req = e.request;
  const plan = fetchPlan({ method: req.method, url: req.url, scope: SCOPE, navigate: req.mode === 'navigate', range: req.headers.has('range') });
  if (plan === 'network') return; // not ours: the browser does it, nothing stored
  if (plan === 'asset') e.respondWith(cacheFirst(req));
  else if (plan === 'html') e.respondWith(networkFirst(req, htmlCacheKey(req.url), true));
  else e.respondWith(networkFirst(req, req.url, false));
});
