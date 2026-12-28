// FIRST LOAD 6 LOOK (28 Dec): plays the new player's start against a local PRODUCTION build and counts what a phone does afterwards.
//   npx vite build (in client) && node tools/start-look.mjs --dist client/dist --out <dir> [--only maker,tabs,idle,shadow,guide]
// maker  = slow 4G: the maker, the wait after 'Open my tavern' and the tavern as pictures, and what is in when each shows;
// tabs   = the maker stands open while another tab makes a game: that game must open and stay as it was;
// idle   = bytes fetched while a new player and a returning one just stay in the tavern (40 s);
// shadow = ?quality=medium and high: draw calls a frame, shadow redraws; guide = page reads a second made by the guide and the rest.
// Drawn on the processor, about 5 frames a second; the guide needs --gpu (60 frames a second, one such browser on the PC at a time). Not a phone.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const DIST = resolve(arg('dist', 'client/dist'));
const OUT = resolve(arg('out', '.'));
const ONLY = arg('only', 'maker,tabs,idle,shadow,guide').split(',');
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(DIST, path));
  if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end();
  const text = ['.html', '.js', '.css', '.json', '.svg'].includes(extname(file));
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache', ...(text ? { 'Content-Encoding': 'gzip' } : {}) }).end(text ? gzipSync(readFileSync(file)) : readFileSync(file));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: process.argv.includes('--gpu') ? ['--use-gl=angle', '--ignore-gpu-blocklist'] : ['--disable-gpu', '--enable-unsafe-swiftshader'] });
const PHONE = { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' };
const errors = [];
const watch = (page) => page.on('pageerror', (e) => errors.push(e.message));
const slow = async (context, page) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1638 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 });
};
const play = async (page) => {
  await page.locator('.title3d-play').waitFor({ timeout: 120_000 });
  await page.locator('.title3d-play').click({ force: true });
  await page.getByLabel('Display name').waitFor({ timeout: 120_000 });
};
const make = async (page, name) => {
  await page.getByLabel('Display name').fill(name);
  await page.getByText('Open my tavern').click();
};
const playable = (page) => page.waitForFunction(() => performance.getEntriesByName('pb-playable').length > 0, undefined, { timeout: 180_000, polling: 50 });
const kb = (page) => page.evaluate(() => Math.round(performance.getEntriesByType('resource').reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0) / 1024));
const names = (page) => page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.encodedBodySize > 20_000).map((e) => `${e.name.split('/').pop()} ${Math.round(e.encodedBodySize / 1024)}`));
const saveName = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => /save\.v\d+$/.test(k)).map((k) => JSON.parse(localStorage.getItem(k)).state.player.name));

if (ONLY.includes('maker')) {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  watch(page);
  await slow(context, page);
  await page.goto(URL0, { waitUntil: 'commit' });
  await play(page);
  const t0 = await page.evaluate(() => performance.now());
  console.log('maker: name field at', Math.round(t0), 'ms, KB in', await kb(page));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(OUT, 'maker.png') });
  await make(page, 'Early');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, 'maker-wait.png') });
  await playable(page);
  console.log('maker: tavern at', Math.round(await page.evaluate(() => performance.getEntriesByName('pb-playable')[0].startTime)), 'ms');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: join(OUT, 'maker-tavern.png') });
  console.log('maker: save', await saveName(page), 'title still there:', await page.locator('.title3d').count(), 'maker still there:', await page.locator('.cm3d').count());
  await context.close();
}

if (ONLY.includes('tabs')) {
  const context = await browser.newContext(PHONE);
  const one = await context.newPage();
  watch(one);
  let letGo;
  const held = new Promise((ok) => (letGo = ok));
  const isMain = readFileSync(join(DIST, 'index.html'), 'utf8').match(/assets\/(three-[^"]+\.js)/)?.[1];
  await one.route(/\/assets\/main-[^/]+\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await one.goto(URL0);
  await play(one);
  await one.getByLabel('Display name').fill('Ghost');
  const two = await context.newPage();
  watch(two);
  await two.goto(URL0);
  await play(two);
  await make(two, 'Real');
  await playable(two);
  await two.waitForTimeout(3000);
  console.log('tabs: second tab saved', await saveName(two), 'entry', isMain);
  letGo();
  await playable(one);
  await one.waitForTimeout(2500);
  await one.screenshot({ path: join(OUT, 'tabs-one.png') });
  console.log('tabs: first tab opened', await saveName(one), 'maker gone:', (await one.locator('.cm3d').count()) === 0, 'other tab stopped:', await two.getByText(/another tab/).count());
  await context.close();
}

const newGame = async (query = '') => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  watch(page);
  await page.goto(URL0 + query);
  await play(page);
  await make(page, 'Bench');
  await playable(page);
  return { context, page };
};

if (ONLY.includes('idle')) {
  const { context, page } = await newGame();
  await page.waitForTimeout(40_000);
  console.log('idle: new player KB', await kb(page), await names(page));
  const saved = await context.storageState();
  await context.close();
  const again = await browser.newContext({ ...PHONE, storageState: saved });
  const back = await again.newPage();
  watch(back);
  await back.goto(URL0);
  await back.locator('.title3d-play').click({ force: true });
  await playable(back);
  await back.waitForTimeout(40_000);
  console.log('idle: returning player KB', await kb(back));
  await again.close();
}

/** Page reads a second, layouts and script time over `ms`. */
const COUNT = () => {
  const n = (window.__n = { query: 0, rects: 0, styles: 0, frames: 0 });
  const wrap = (proto, name, key) => {
    const was = proto[name];
    proto[name] = function (...a) {
      n[key]++;
      return was.apply(this, a);
    };
  };
  for (const p of [Document.prototype, Element.prototype]) for (const f of ['querySelector', 'querySelectorAll']) wrap(p, f, 'query');
  for (const f of ['getBoundingClientRect', 'getClientRects']) wrap(Element.prototype, f, 'rects');
  wrap(window, 'getComputedStyle', 'styles');
  const beat = () => { n.frames++; requestAnimationFrame(beat); };
  beat();
};
if (ONLY.includes('guide')) {
  const { context, page } = await newGame();
  await page.waitForTimeout(8000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  await page.evaluate(COUNT);
  const a = await metrics();
  await page.waitForTimeout(15_000);
  const b = await metrics();
  const n = await page.evaluate(() => window.__n);
  const per = (x) => Math.round((x / n.frames) * 10) / 10;
  console.log('guide: a second: query', Math.round(n.query / 15), 'rects', Math.round(n.rects / 15), 'styles', Math.round(n.styles / 15), 'script ms', Math.round(((b.ScriptDuration - a.ScriptDuration) * 1000) / 15), 'layout + style ms', Math.round(((b.LayoutDuration + b.RecalcStyleDuration - a.LayoutDuration - a.RecalcStyleDuration) * 1000) / 15));
  console.log('guide: per frame: query', per(n.query), 'rects', per(n.rects), 'styles', per(n.styles), '| frames a second', Math.round(n.frames / 15), '| layouts per frame', per(b.LayoutCount - a.LayoutCount), 'style recalcs per frame', per(b.RecalcStyleCount - a.RecalcStyleCount));
  await context.close();
}

if (ONLY.includes('shadow')) {
  const made = await newGame(); // ?e2e skips the title, so it needs a player that exists
  const saved = await made.context.storageState();
  await made.context.close();
  for (const quality of ['high', 'medium']) {
    const context = await browser.newContext({ ...PHONE, storageState: saved });
    const page = await context.newPage();
    watch(page);
    await page.goto(`${URL0}?e2e&quality=${quality}`);
    await page.waitForFunction(() => window.__ph3d, undefined, { timeout: 180_000 });
    await page.waitForTimeout(6000);
    const r = await page.evaluate(async () => {
      const { stage } = window.__ph3d;
      const calls = [];
      const was = { ...stage.shadowStats };
      for (let i = 0; i < 60; i++) {
        const f = stage.renderer.info.render.frame;
        while (stage.renderer.info.render.frame === f) await new Promise((ok) => requestAnimationFrame(ok));
        calls.push(stage.renderer.info.render.calls);
      }
      return { mean: Math.round(calls.reduce((s, c) => s + c, 0) / calls.length), least: Math.min(...calls), most: Math.max(...calls), frames: stage.shadowStats.frames - was.frames, redraws: stage.shadowStats.redraws - was.redraws, tier: stage.quality.tier };
    });
    console.log('shadow:', quality, JSON.stringify(r));
    await page.screenshot({ path: join(OUT, `shadow-${quality}.png`) });
    await context.close();
  }
}
console.log('page errors:', errors.length, errors.slice(0, 5));
await browser.close();
server.close();
