// FIRST LOAD BENCH (coder 20 Dec): how heavy and how slow the 3D game's first load is on a phone, against a local PRODUCTION build.
//   npm run build && node tools/load-bench.mjs [--runs 3] [--cpu 1] [--down 1638] [--rtt 150] [--dist client/dist]
// Serves the dist folder like the live nginx (gzip for js/css/json/svg/html/manifest, /assets/ cached immutable), opens it in a cold
// Chromium phone context (412x915, touch) with network throttling (default = Lighthouse's mobile 'slow 4G': 1.6 Mbit/s down, 150 ms RTT,
// 675 kbit/s up) and measures, per run, in page time (ms from navigation start):
//   first  = the first contentful paint (words or a picture; the start page's plain blue alone does not count), and the first byte cost;
//   title  = the title's Play button is on screen (bytes + requests finished by then = what the title costs);
//   drawn  = the title is really drawn: two frames after Play appeared (its 3D scene is built and its shaders are in);
//   maker  = NEW player: Play tapped at once, the character maker's name field is on screen;
//   tavern = RETURNING player (a save made in a setup run): Play tapped at once, the HUD top bar is on screen and one frame drawn;
//   playable = the same player: the first frame of the tavern is drawn (mark pb-playable, core/crashGuard3d.ts) = the tavern can be used;
//   all    = bytes + requests in total 4 s after the tavern (the lazy pictures and chunks of the start).
// The service worker is blocked (a first visit has none). --profile <file.cpuprofile> = also one CPU profile of the returning player's start, from Play to playable, with the pb- marks. Options: --soft (no graphics card: drawn on the processor, so the PC stays free for others; slower, compare only soft with soft), --warm (the returning player has the files of an earlier visit in the browser's cache), --square (a player who opens on the castle square: also its name ribbon), --size 360x780 (screen), --strip <dir> (a picture every 0.5 s of the first visit). Results: median over the runs, printed as a table.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const RUNS = Number(arg('runs', '3'));
const CPU = Number(arg('cpu', '1'));
const DOWN_KBIT = Number(arg('down', '1638'));
const UP_KBIT = Number(arg('up', '675'));
const RTT = Number(arg('rtt', '150'));
const SIZE = arg('size', '412x915').split('x').map(Number);
const STRIP = arg('strip', '');
const PROFILE = arg('profile', '');
const SQUARE = process.argv.includes('--square');
const WARM = process.argv.includes('--warm');
const DIST = resolve(arg('dist', 'client/dist'));
if (!existsSync(join(DIST, 'index.html'))) throw new Error(`no build in ${DIST}: run npm run build first`);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary' };
const GZIP = new Set(['.html', '.js', '.css', '.json', '.svg', '.webmanifest']);
const gzCache = new Map();
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(DIST, path));
  if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  const ext = extname(file).toLowerCase();
  const head = { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' };
  let body = readFileSync(file);
  if (GZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    if (!gzCache.has(file)) gzCache.set(file, gzipSync(body, { level: 6 }));
    body = gzCache.get(file);
    head['Content-Encoding'] = 'gzip';
    head.Vary = 'Accept-Encoding';
  }
  res.writeHead(200, head).end(body);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const URL0 = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ args: process.argv.includes('--soft') ? ['--disable-gpu', '--enable-unsafe-swiftshader'] : ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const PHONE = { viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' };

/** In page: resource timing big enough, and the moments the title, the maker and the HUD first show. */
const MARKS = () => {
  performance.setResourceTimingBufferSize(10000);
  const w = window;
  w.__lb = {};
  const look = () => {
    const now = performance.now();
    if (w.__lb.title === undefined && document.querySelector('.title3d-play')) {
      w.__lb.title = now;
      requestAnimationFrame(() => requestAnimationFrame(() => { w.__lb.drawn = performance.now(); }));
    }
    if (w.__lb.maker === undefined && document.querySelector('[aria-label="Display name"]')) w.__lb.maker = now;
    if (w.__lb.square === undefined && /Castle Square/.test(document.querySelector('.place-ribbon-words')?.textContent ?? '')) w.__lb.square = now;
    if (w.__lb.hud === undefined && document.querySelector('.hud3d-top')) requestAnimationFrame(() => requestAnimationFrame(() => { w.__lb.hud ??= performance.now(); }));
  };
  new MutationObserver(look).observe(document, { childList: true, subtree: true });
};
/** In page: the first contentful paint, ms. */
const FIRST = () => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
/** In page: the start-up marks of main.ts (pb-...), ms. */
const MARKED = () => Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('pb-')).map((m) => [m.name.slice(3), Math.round(m.startTime)]));
/** In page: bytes (transfer, compressed) and requests finished by time t (the page itself included). */
const COST = (t) => {
  const all = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].filter((e) => t === null || e.responseEnd <= t);
  return { bytes: all.reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0), requests: all.length };
};

async function throttled(context, page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RTT, downloadThroughput: (DOWN_KBIT * 1024) / 8, uploadThroughput: (UP_KBIT * 1024) / 8 });
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
}

const mark = (page, key, timeout) => page.waitForFunction((k) => window.__lb?.[k] !== undefined, key, { timeout, polling: 50 }).then(() => page.evaluate((k) => window.__lb[k], key));
const pressPlay = async (page) => {
  const play = page.locator('.title3d-play');
  await play.waitFor({ timeout: 120_000 });
  await play.click({ force: true });
};

// SETUP: one unthrottled new game through the character maker, to get a returning player's save.
const setupCtx = await browser.newContext(PHONE);
const setup = await setupCtx.newPage();
await setup.goto(URL0);
await pressPlay(setup);
await setup.getByLabel('Display name').fill('Bench');
await setup.getByText('Open my tavern').click();
await setup.locator('.hud3d-top').waitFor({ timeout: 60_000 });
await setup.waitForTimeout(3000);
const saved = await setupCtx.storageState();
await setupCtx.close();
// --square: the save of somebody who has served guests before: his game opens on the castle square, behind the tavern.
if (SQUARE) {
  const all = saved.origins.flatMap((o) => o.localStorage).filter((e) => /"tavern":/.test(e.value) && /"state":/.test(e.value));
  for (const e of all) {
    const file = JSON.parse(e.value);
    file.state.tavern.renown = 5;
    e.value = JSON.stringify(file);
  }
  if (all.length === 0) throw new Error('--square: no save found');
}

const rows = [];
for (let r = 0; r < RUNS; r++) {
  // NEW player: title, then the character maker.
  {
    const context = await browser.newContext(PHONE);
    const page = await context.newPage();
    await page.addInitScript(MARKS);
    await throttled(context, page);
    await page.goto(URL0, { waitUntil: 'commit' });
    const title = await mark(page, 'title', 180_000);
    const atTitle = await page.evaluate(COST, title);
    const drawn = await mark(page, 'drawn', 60_000);
    const first = await page.evaluate(FIRST);
    await pressPlay(page);
    const maker = await mark(page, 'maker', 180_000);
    rows.push({ kind: 'new', first, title, drawn, maker, titleKB: atTitle.bytes / 1024, titleReq: atTitle.requests });
    await context.close();
  }
  // RETURNING player: title, then the tavern.
  {
    const context = await browser.newContext({ ...PHONE, storageState: saved });
    const page = await context.newPage();
    if (WARM) {
      const earlier = await context.newPage();
      await earlier.goto(URL0);
      await pressPlay(earlier);
      await earlier.waitForFunction(() => performance.getEntriesByName('pb-playable').length > 0, undefined, { timeout: 120_000 });
      await earlier.waitForTimeout(3000);
      await earlier.close();
    }
    await page.addInitScript(MARKS);
    await throttled(context, page);
    await page.goto(URL0, { waitUntil: 'commit' });
    const title = await mark(page, 'title', 180_000);
    const atTitle = await page.evaluate(COST, title);
    await pressPlay(page);
    const hud = await mark(page, 'hud', 240_000);
    const atHud = await page.evaluate(COST, hud);
    await page.waitForFunction(() => performance.getEntriesByName('pb-playable').length > 0, undefined, { timeout: 240_000, polling: 50 });
    const marks = await page.evaluate(MARKED);
    const square = SQUARE ? await mark(page, 'square', 120_000) : null;
    await page.waitForTimeout(4000);
    const all = await page.evaluate(COST, null);
    rows.push({ kind: 'back', title, tavern: hud, playable: marks.playable, square, marks, titleKB: atTitle.bytes / 1024, titleReq: atTitle.requests, tavernKB: atHud.bytes / 1024, tavernReq: atHud.requests, allKB: all.bytes / 1024, allReq: all.requests });
    await context.close();
  }
  console.log(`run ${r + 1}/${RUNS}`, JSON.stringify(rows.slice(-2).map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v])))));
}
// PROFILE: where the time between Play and a usable tavern goes (open the file in the browser's Performance panel).
if (PROFILE) {
  const context = await browser.newContext({ ...PHONE, storageState: saved });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await throttled(context, page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
  await cdp.send('Profiler.start');
  await page.goto(URL0, { waitUntil: 'commit' });
  await pressPlay(page);
  await page.waitForFunction(() => performance.getEntriesByName('pb-playable').length > 0, undefined, { timeout: 240_000, polling: 50 });
  const { profile } = await cdp.send('Profiler.stop');
  profile.marks = await page.evaluate(MARKED);
  profile.files = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => [Math.round(e.startTime), Math.round(e.responseEnd), Math.round((e.transferSize || e.encodedBodySize) / 1024), e.name.split('/').pop()]));
  for (const [from, to, kb, name] of profile.files) if (kb >= 10) console.log(`${from} -> ${to} ms ${kb} KB ${name}`);
  writeFileSync(PROFILE, JSON.stringify(profile));
  await context.close();
}
// STRIP: what the player SEES on a first visit, from the browser's own film (a screenshot call would wait for a busy page).
if (STRIP) {
  mkdirSync(STRIP, { recursive: true });
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  const film = await context.newCDPSession(page);
  const frames = [];
  film.on('Page.screencastFrame', (f) => {
    frames.push({ at: f.metadata.timestamp, data: f.data });
    film.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined);
  });
  await throttled(context, page);
  await film.send('Page.startScreencast', { format: 'png', maxWidth: SIZE[0], maxHeight: SIZE[1], everyNthFrame: 1 });
  await page.goto(URL0, { waitUntil: 'commit' });
  const t0 = (await page.evaluate(() => performance.timeOrigin)) / 1000;
  await page.waitForTimeout(10_000);
  await film.send('Page.stopScreencast');
  for (let ms = 0; ms <= 8000; ms += 500) {
    const seen = frames.filter((f) => f.at - t0 <= ms / 1000).pop();
    if (seen) writeFileSync(join(STRIP, `${String(ms).padStart(5, '0')}.png`), Buffer.from(seen.data, 'base64'));
  }
  await context.close();
}
await browser.close();
server.close();

const med = (xs) => {
  const s = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  return s.length ? Math.round(s[Math.floor(s.length / 2)]) : null;
};
const pick = (kind, key) => med(rows.filter((x) => x.kind === kind).map((x) => x[key]));
console.log(`\nFIRST LOAD (${RUNS} runs, median; ${DOWN_KBIT} kbit/s down, ${RTT} ms RTT, CPU x${CPU}; gzip like nginx; no service worker)`);
console.table({
  'new player': { 'first paint ms': pick('new', 'first'), 'drawn ms': pick('new', 'drawn'), 'title ms': pick('new', 'title'), 'title KB': pick('new', 'titleKB'), 'title req': pick('new', 'titleReq'), 'maker ms': pick('new', 'maker') },
  'returning player': { 'title ms': pick('back', 'title'), 'title KB': pick('back', 'titleKB'), 'title req': pick('back', 'titleReq'), 'tavern ms': pick('back', 'tavern'), 'playable ms': pick('back', 'playable'), ...(SQUARE ? { 'square ms': pick('back', 'square') } : {}), 'tavern KB': pick('back', 'tavernKB'), 'tavern req': pick('back', 'tavernReq'), 'all KB (+4 s)': pick('back', 'allKB'), 'all req': pick('back', 'allReq') },
});
