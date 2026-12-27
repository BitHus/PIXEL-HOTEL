// PLACING HITCH (27 Dec): how long the first ghost of a heavy piece holds the game up, with the processor 4x slower (360x780, local save).
// node e2e/tools/place-hitch-27dec.mjs [now|ahead] [cpu]   now = placed before anything was built ahead; ahead = after models/prebuild.ts is done.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2] ?? 'ahead';
const rate = Number(process.argv[3] ?? 4);
const TYPES = ['sofa', 'gilded_chair', 'stone_fireplace', 'brewing_barrel', 'twin_lanterns', 'heartwood_throne', 'honey_table', 'gumdrop_lamp'];
const vite = await createServer({ root: fileURLToPath(new URL('../../client/', import.meta.url)), logLevel: 'error', server: { host: '127.0.0.1', port: 5611, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => /Not built ahead/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    globalThis.__frames = [];
    let last = 0;
    const f = (t) => { if (last) globalThis.__frames.push(t - last); last = t; requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await page.goto('http://127.0.0.1:5611/three.html?e2e&stage=0&quality=medium', { timeout: 120000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 120000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 120000 });
  await page.waitForTimeout(6000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const frames = (ms) => page.evaluate(async (ms) => {
    globalThis.__frames.length = 0;
    await new Promise((ok) => setTimeout(ok, ms));
    const a = [...globalThis.__frames].sort((x, y) => x - y);
    return { n: a.length, median: +a[a.length >> 1].toFixed(1), p95: +a[Math.floor(a.length * 0.95)].toFixed(1), worst: a.slice(-4).map((v) => Math.round(v)) };
  }, ms);
  const quiet = await frames(4000);
  const bag = (refresh) => page.evaluate(async ([types, refresh]) => {
    const { api, build, inventory } = window.__ph3d;
    const s = api.state;
    let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
    const add = types.map((typeId) => ({ uid: uid++, ownerId: s.items[0].ownerId, roomId: null, typeId, facing: 'down', onItemUid: null, x: 0, y: 0 }));
    api.commit({ ...s, items: [...s.items, ...add], nextUid: Math.max(s.nextUid ?? 0, uid + 1), player: { ...s.player, staged: false, level: 20 } });
    build.setItems(await api.getItems());
    if (refresh) await inventory.refresh();
  }, [TYPES, refresh]);
  let ahead = null;
  await bag(mode === 'ahead');
  if (mode === 'ahead') {
    const t = Date.now();
    await page.evaluate(() => { globalThis.__frames.length = 0; });
    await page.waitForFunction(() => window.__ph3d.prebuild.waiting === 0, null, { timeout: 120000 });
    ahead = { ms: Date.now() - t, ...(await page.evaluate(() => { const a = [...globalThis.__frames].sort((x, y) => x - y); return { n: a.length, median: +a[a.length >> 1].toFixed(1), p95: +a[Math.floor(a.length * 0.95)].toFixed(1), worst: a.slice(-8).map((v) => Math.round(v)) }; })) };
  }
  const out = [];
  for (const id of TYPES) {
    out.push(await page.evaluate(async (id) => {
      const { build } = window.__ph3d;
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const worst = () => Math.round(Math.max(...globalThis.__frames));
      globalThis.__frames.length = 0;
      const t = performance.now();
      const ok = build.startPlacing(id);
      const ghost = Math.round(performance.now() - t);
      await wait(900);
      const ghostFrame = worst();
      globalThis.__frames.length = 0;
      const placed = ok && build.placer.valid ? await build.placer.place() : null;
      await wait(900);
      const placeFrame = worst();
      build.placer.cancel();
      return { id, ok, ghost, ghostFrame, placed, placeFrame };
    }, id));
  }
  await page.screenshot({ path: fileURLToPath(new URL(`../../tools/out/place-hitch-${mode}.png`, import.meta.url)) });
  console.log(JSON.stringify({ mode, rate, quiet, ahead }));
  console.table(out);
  if (errors.length) console.log(errors);
} finally {
  await browser.close();
  await vite.close();
}
