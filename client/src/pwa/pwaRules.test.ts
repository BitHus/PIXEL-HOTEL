import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '@pixel-hotel/shared';
import { buildIdOf, cacheName, cachePrefix, canRegister, fetchPlan, htmlCacheKey, installOffer, isIos, isIosSafari, isStandalone, scopePath, staleCaches, storable } from './pwaRules.ts';

const PAGES = 'https://bithus.github.io/PIXEL-HOTEL/';
const LIVE = 'https://pocketbarrel.com/';
const plan = (url: string, scope = LIVE, more: { method?: string; navigate?: boolean; range?: boolean } = {}) => fetchPlan({ method: 'GET', url, scope, ...more });

describe('PWA cache names', () => {
  it('names a cache by folder and build', () => {
    expect(scopePath(PAGES)).toBe('/PIXEL-HOTEL/');
    expect(scopePath(LIVE)).toBe('/');
    expect(cacheName(LIVE, 'abc')).toBe('pocketbarrel|/|abc');
    expect(cacheName(PAGES, 'abc')).toBe('pocketbarrel|/PIXEL-HOTEL/|abc');
    expect(cacheName(LIVE, 'abc')).not.toBe(cacheName(LIVE, 'abd'));
    expect(cacheName(LIVE, 'abc').startsWith(cachePrefix(LIVE))).toBe(true);
  });

  it('deletes only the other builds of its own folder', () => {
    const names = [cacheName(LIVE, 'old1'), cacheName(LIVE, 'old2'), cacheName(LIVE, 'new'), cacheName('https://pocketbarrel.com/preview/cloud-x/', 'p1'), 'someone-elses-cache', 'pocketbarrel-other'];
    expect(staleCaches(names, LIVE, 'new')).toEqual([cacheName(LIVE, 'old1'), cacheName(LIVE, 'old2')]);
    expect(staleCaches(names, 'https://pocketbarrel.com/preview/cloud-x/', 'p2')).toEqual([cacheName('https://pocketbarrel.com/preview/cloud-x/', 'p1')]);
    expect(staleCaches([], LIVE, 'new')).toEqual([]);
  });

  it('gives the same build the same id and another build another id', () => {
    const a = buildIdOf(['', 'assets/three-AAAAAAAA.js', '<html>1</html>']);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(buildIdOf(['', 'assets/three-AAAAAAAA.js', '<html>1</html>'])).toBe(a);
    expect(buildIdOf(['', 'assets/three-AAAAAAAB.js', '<html>1</html>'])).not.toBe(a);
    expect(buildIdOf(['', 'assets/three-AAAAAAAA.js', '<html>2</html>'])).not.toBe(a);
    expect(buildIdOf(['ab', 'c'])).not.toBe(buildIdOf(['a', 'bc']));
  });
});

describe('PWA fetch plan', () => {
  it('never touches server calls', () => {
    expect(plan('https://server.pocketbarrel.com/api/health')).toBe('network');
    expect(plan('https://server.pocketbarrel.com/api/save', LIVE, { method: 'POST' })).toBe('network');
    expect(plan('https://pocketbarrel.com/api/health')).toBe('network');
    expect(plan('https://pocketbarrel.com/API/login')).toBe('network');
    expect(plan('https://bithus.github.io/PIXEL-HOTEL/api/catalog', PAGES)).toBe('network');
    expect(plan('https://bithus.github.io/api/x', PAGES)).toBe('network');
    expect(plan('wss://server.pocketbarrel.com/ws')).toBe('network');
    expect(plan('ws://localhost:8080/')).toBe('network');
  });

  it('only handles GET of its own folder', () => {
    for (const method of ['POST', 'PUT', 'DELETE', 'HEAD', 'OPTIONS']) expect(plan(`${LIVE}assets/three-C2jMmdai.js`, LIVE, { method })).toBe('network');
    expect(plan('https://fonts.example.com/a.woff2')).toBe('network');
    expect(plan('https://bithus.github.io/OTHER-REPO/assets/x-C2jMmdai.js', PAGES)).toBe('network');
    expect(plan('https://bithus.github.io/', PAGES)).toBe('network');
    expect(plan('data:text/plain,hi')).toBe('network');
    expect(plan('blob:https://pocketbarrel.com/1234')).toBe('network');
    expect(plan('not a url')).toBe('network');
    expect(plan(`${LIVE}assets/tune-C2jMmdai.mp3`, LIVE, { range: true })).toBe('network');
  });

  it('leaves the worker, the manifest and preview builds to the network', () => {
    expect(plan(`${LIVE}sw.js`)).toBe('network');
    expect(plan(`${PAGES}manifest.webmanifest`, PAGES)).toBe('network');
    expect(plan('https://pocketbarrel.com/preview/cloud-x/')).toBe('network');
    expect(plan('https://pocketbarrel.com/preview/cloud-x/assets/three-C2jMmdai.js')).toBe('network');
    // ... but the preview's own worker handles its own folder.
    expect(plan('https://pocketbarrel.com/preview/cloud-x/assets/three-C2jMmdai.js', 'https://pocketbarrel.com/preview/cloud-x/')).toBe('asset');
  });

  it('takes pages from the network first', () => {
    expect(plan(LIVE)).toBe('html');
    expect(plan(`${LIVE}?square=0`, LIVE, { navigate: true })).toBe('html');
    expect(plan(`${PAGES}index.html`, PAGES)).toBe('html');
    expect(plan(`${PAGES}team-2d.html`, PAGES)).toBe('html');
    expect(plan(PAGES, PAGES, { navigate: true })).toBe('html');
  });

  it('takes hashed build files from the cache first, under both deploy folders', () => {
    expect(plan(`${LIVE}assets/three-C2jMmdai.js`)).toBe('asset');
    expect(plan(`${PAGES}assets/src-BZMspig5.css`, PAGES)).toBe('asset');
    expect(plan(`${PAGES}assets/favicon-16-d4p6UlfV.png`, PAGES)).toBe('asset');
    expect(plan(`${LIVE}assets/rolldown-runtime-XKyaHtl9.js?v=1`)).toBe('asset');
  });

  it('keeps unhashed files fresh', () => {
    expect(plan(`${LIVE}icons/icon-192.png`)).toBe('fresh');
    expect(plan(`${LIVE}assets/plain.png`)).toBe('fresh');
    expect(plan(`${LIVE}assets/deep/three-C2jMmdai.js`)).toBe('fresh');
  });

  it('keys a page without its query', () => {
    expect(htmlCacheKey(`${PAGES}index.html?square=0#a`)).toBe(PAGES);
    expect(htmlCacheKey(`${PAGES}?life=1`)).toBe(PAGES);
    expect(htmlCacheKey(`${PAGES}team-2d.html?x=1`)).toBe(`${PAGES}team-2d.html`);
  });

  it('stores only complete own answers', () => {
    expect(storable({ status: 200, type: 'basic' })).toBe(true);
    expect(storable({ status: 404, type: 'basic' })).toBe(false);
    expect(storable({ status: 206, type: 'basic' })).toBe(false);
    expect(storable({ status: 0, type: 'opaque' })).toBe(false);
    expect(storable({ status: 200, type: 'opaqueredirect' })).toBe(false);
  });
});

describe('PWA registration', () => {
  const f = { prod: true, protocol: 'https:', hostname: 'pocketbarrel.com', hasServiceWorker: true };
  it('registers only a production build on https or localhost', () => {
    expect(canRegister(f)).toBe(true);
    expect(canRegister({ ...f, prod: false })).toBe(false);
    expect(canRegister({ ...f, hasServiceWorker: false })).toBe(false);
    expect(canRegister({ ...f, protocol: 'http:' })).toBe(false);
    expect(canRegister({ ...f, protocol: 'http:', hostname: 'localhost' })).toBe(true);
    expect(canRegister({ ...f, protocol: 'http:', hostname: '127.0.0.1' })).toBe(true);
    expect(canRegister({ ...f, protocol: 'http:', hostname: '192.168.1.20' })).toBe(false);
    expect(canRegister({ ...f, protocol: 'file:', hostname: '' })).toBe(false);
    expect(canRegister({ ...f, automated: true })).toBe(false); // Playwright runs: no worker
    expect(canRegister({ ...f, automated: true, search: '?square=0&sw=1' })).toBe(true);
    expect(canRegister({ ...f, automated: false, search: '' })).toBe(true);
  });
});

describe('PWA device facts', () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1';
  const IPHONE_WEBVIEW = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0]';
  const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

  it('knows iOS, also an iPad with the desktop user agent', () => {
    expect(isIos({ userAgent: IPHONE })).toBe(true);
    expect(isIos({ userAgent: IPAD_DESKTOP, maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: IPAD_DESKTOP, maxTouchPoints: 0 })).toBe(false); // a real Mac
    expect(isIos({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe(false);
  });

  it('knows Safari itself on iOS', () => {
    expect(isIosSafari({ userAgent: IPHONE })).toBe(true);
    expect(isIosSafari({ userAgent: IPAD_DESKTOP, maxTouchPoints: 5 })).toBe(true);
    expect(isIosSafari({ userAgent: IPHONE_CHROME })).toBe(false);
    expect(isIosSafari({ userAgent: IPHONE_WEBVIEW })).toBe(false);
    expect(isIosSafari({ userAgent: ANDROID })).toBe(false);
  });

  it('knows an installed app', () => {
    expect(isStandalone({ userAgent: ANDROID, displayStandalone: true })).toBe(true);
    expect(isStandalone({ userAgent: IPHONE, navigatorStandalone: true })).toBe(true);
    expect(isStandalone({ userAgent: IPHONE })).toBe(false);
  });

  it('offers the right install help', () => {
    expect(installOffer({ userAgent: ANDROID }, true)).toBe('prompt');
    expect(installOffer({ userAgent: ANDROID }, false)).toBe('none');
    expect(installOffer({ userAgent: IPHONE }, false)).toBe('ios-hint');
    expect(installOffer({ userAgent: IPHONE_CHROME }, false)).toBe('none');
    expect(installOffer({ userAgent: IPHONE, navigatorStandalone: true }, false)).toBe('none');
    expect(installOffer({ userAgent: ANDROID, displayStandalone: true }, true)).toBe('none');
  });
});

describe('PWA manifest and icons (client/public)', () => {
  const file = (rel: string) => readFileSync(fileURLToPath(new URL(`../../public/${rel}`, import.meta.url)));
  const manifest = JSON.parse(file('manifest.webmanifest').toString('utf8')) as {
    name: string; short_name: string; start_url: string; scope: string; id: string; display: string; orientation: string; theme_color: string; background_color: string;
    icons: { src: string; sizes: string; type: string; purpose: string }[];
  };

  it('is the PocketBarrel app, standalone, any orientation', () => {
    expect(manifest.name).toBe('PocketBarrel');
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('any');
  });

  it('uses relative paths only, so it works under /PIXEL-HOTEL/ and under /', () => {
    for (const p of [manifest.start_url, manifest.scope, manifest.id]) expect(p).toBe('./');
    for (const i of manifest.icons) expect(i.src).toMatch(/^icons\/[a-z0-9-]+\.png$/);
    expect(new URL(manifest.start_url, `${PAGES}manifest.webmanifest`).href).toBe(PAGES);
    expect(new URL(manifest.icons[0]!.src, `${PAGES}manifest.webmanifest`).href).toBe(`${PAGES}icons/icon-192.png`);
  });

  it('takes its colours from the palette', () => {
    expect(PALETTE as readonly string[]).toContain(manifest.theme_color);
    expect(PALETTE as readonly string[]).toContain(manifest.background_color);
  });

  it('has 192, 512 and a maskable 512 icon of the stated size, fully opaque', () => {
    expect(manifest.icons.map((i) => `${i.sizes} ${i.purpose}`).sort()).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
    for (const i of manifest.icons) {
      const png = PNG.sync.read(file(i.src));
      expect(`${png.width}x${png.height}`).toBe(i.sizes);
      let clear = 0;
      for (let a = 3; a < png.data.length; a += 4) if (png.data[a] !== 255) clear++;
      expect(clear).toBe(0);
    }
  });

  it('keeps the maskable art inside the safe zone (a centred circle of 80%)', () => {
    const png = PNG.sync.read(file(manifest.icons.find((i) => i.purpose === 'maskable')!.src));
    const bg = [png.data[0], png.data[1], png.data[2]];
    const c = (png.width - 1) / 2;
    let farthest = 0;
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) {
        const o = (y * png.width + x) * 4;
        if (png.data[o] !== bg[0] || png.data[o + 1] !== bg[1] || png.data[o + 2] !== bg[2]) farthest = Math.max(farthest, Math.hypot(x - c, y - c));
      }
    }
    expect(farthest).toBeGreaterThan(0);
    expect(farthest).toBeLessThanOrEqual(png.width * 0.4);
  });
});
