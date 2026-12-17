// PERF 17 DEC (docs/PERF-17DEC.md): frame times while breaking blocks on a STRESS LAND. Loads a save made by
// `tsx tools/realm-scale.bench.ts 2 <save.json>` (about 11,000 placed blocks, 120 plants, a full ledger), opens the land, throttles the
// CPU (CDP, default 4x) and holds a mouse press that slides over a ring of blocks around the feet, breaking them one by one.
// Prints: land load time, frames (p50 / p95 / max, frames over 50 and 100 ms), long tasks, save writes and their total time, blocks broken.
// Usage: node e2e/_perf17.mjs <port> <save.json> [cpu rate 4] [seconds 12]
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const savePath = process.argv[3];
const rate = Number(process.argv[4] ?? 4);
const seconds = Number(process.argv[5] ?? 12);
const text = readFileSync(savePath, 'utf8');
const version = JSON.parse(text).version;
const key = `ph3d:pixel-hotel.save.v${version}`;
const W = 412;
const H = 915;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(
  ([k, v]) => {
    if (!sessionStorage.getItem('perf-seeded')) {
      localStorage.setItem(k, v);
      localStorage.setItem('ph3d:pixel-hotel.world-epoch', '99');
      sessionStorage.setItem('perf-seeded', '1');
    }
    localStorage.setItem('ph3d:updateLettersOff', '1');
    // Count and time the save writes.
    const orig = Storage.prototype.setItem;
    window.__perfSaves = { n: 0, ms: 0, max: 0 };
    Storage.prototype.setItem = function (a, b) {
      const t0 = performance.now();
      const r = orig.call(this, a, b);
      const d = performance.now() - t0;
      if (String(a).includes('save.v')) {
        window.__perfSaves.n++;
        window.__perfSaves.ms += d;
        window.__perfSaves.max = Math.max(window.__perfSaves.max, d);
      }
      return r;
    };
  },
  [key, text],
);
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60_000 }).catch(async () => { await page.screenshot({ path: process.env.PERF_SHOT ?? 'perf-fail.png' }); console.log('no __ph3d', errors, await page.evaluate(() => document.body.innerText.slice(0, 400))); process.exit(1); });
await page.waitForTimeout(3000);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate });
const t0 = Date.now();
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForFunction(() => window.__ph3d.realm.active && !!window.__ph3d.realm.e2e.cell, null, { timeout: 120_000 });
await page.waitForFunction(() => (window.__ph3d.realm.stats?.().chunk?.queued ?? 0) === 0, null, { timeout: 120_000 }).catch(() => {});
const loadMs = Date.now() - t0;
await page.waitForTimeout(1500);
for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
await page.evaluate(() => window.__ph3d.realm.zoom?.(0.8));
await page.waitForTimeout(800);

// The ring of breakable blocks at feet level - 1 within 2 cells (not under the feet).
const ring = await page.evaluate(() => {
  const r = window.__ph3d.realm.e2e;
  const f = r.cell;
  const out = [];
  const ok = (x, y, z) => !['air', 'water', 'bedrock', 'lava'].includes(r.kindAt(x, y, z)) && r.kindAt(x, y + 1, z) === 'air' && !r.realm.plants[`${x},${y},${z}`];
  for (const [dx, dz] of [[1, 0], [2, 0], [2, 1], [1, 1], [0, 1], [0, 2], [-1, 2], [-1, 1], [-2, 1], [-2, 0], [-1, 0], [-1, -1], [0, -1], [1, -1], [2, -1], [2, -2]]) {
    const c = { x: f.x + dx, y: f.y - 1, z: f.z + dz };
    if (ok(c.x, c.y, c.z)) out.push(c);
  }
  return out;
});

await page.evaluate(() => {
  const f = (window.__perfFrames = []);
  window.__perfLong = [];
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) window.__perfLong.push(e.duration);
    }).observe({ type: 'longtask', buffered: false });
  } catch {}
  let last = performance.now();
  const tick = (now) => {
    f.push(now - last);
    last = now;
    if (window.__perfOn) requestAnimationFrame(tick);
  };
  window.__perfOn = true;
  // The synchronous part of the GameAPI calls a punch makes (the rule + the commit + the save write).
  const a = window.__ph3d.api;
  window.__perfApi = {};
  for (const name of ['realmHit', 'realmPlace', 'realmPlant', 'realmDropsStep', 'getRealm']) {
    const fn = a[name].bind(a);
    a[name] = (...args) => {
      const t0 = performance.now();
      const p = fn(...args);
      const d = performance.now() - t0;
      const s = (window.__perfApi[name] ??= { n: 0, ms: 0, max: 0 });
      s.n++;
      s.ms += d;
      s.max = Math.max(s.max, d);
      return p;
    };
  }
  window.__perfSaves.n = 0;
  window.__perfSaves.ms = 0;
  window.__perfSaves.max = 0;
  requestAnimationFrame(tick);
});
const kindOf = (c) => page.evaluate((c) => window.__ph3d.realm.e2e.kindAt(c.x, c.y, c.z), c);
const screen = (c) => page.evaluate((c) => window.__ph3d.realm.e2e.screenOf(c.x, c.y, c.z, [0, 1, 0]), c);
let broken = 0;
if (process.env.PERF_PROFILE) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
}
const start = Date.now();
if (ring.length > 0) {
  const p = await screen(ring[0]);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  if (process.env.PERF_SHOT) { await page.waitForTimeout(300); await page.screenshot({ path: process.env.PERF_SHOT }); }
  for (const c of ring) {
    if (Date.now() - start > seconds * 1000) break;
    const q = await screen(c);
    await page.mouse.move(q.x, q.y, { steps: 4 });
    const until = Date.now() + 2500;
    while (Date.now() < until && (await kindOf(c)) !== 'air') await page.waitForTimeout(60);
    if ((await kindOf(c)) === 'air') broken++;
  }
  await page.mouse.up();
}
const heldMs = Date.now() - start;
if (process.env.PERF_PROFILE) {
  const { profile } = await cdp.send('Profiler.stop');
  // Self time and total time per function (url:line), the top 25 of each.
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const dt = new Map();
  profile.samples.forEach((id, i) => dt.set(id, (dt.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const name = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').slice(-2).join('/').split('?')[0]}:${n.callFrame.lineNumber + 1}`;
  const self = new Map();
  const total = new Map();
  for (const [id, ms] of dt) {
    const n = byId.get(id);
    self.set(name(n), (self.get(name(n)) ?? 0) + ms);
    const seen = new Set();
    for (let p = id; p !== undefined; p = parent.get(p)) {
      const k = name(byId.get(p));
      if (seen.has(k)) continue;
      seen.add(k);
      total.set(k, (total.get(k) ?? 0) + ms);
    }
  }
  const top = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `${v.toFixed(0).padStart(6)} ms  ${k}`).join('\n');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.env.PERF_PROFILE, `SELF\n${top(self)}\n\nTOTAL\n${top(total)}\n`);
}
if (process.env.PERF_SHOT) await page.screenshot({ path: process.env.PERF_SHOT });
await page.waitForTimeout(800);
const res = await page.evaluate(() => {
  window.__perfOn = false;
  const f = window.__perfFrames.slice(2).sort((a, b) => a - b);
  const q = (p) => f[Math.min(f.length - 1, Math.floor(f.length * p))] ?? 0;
  return {
    frames: f.length,
    p50: q(0.5),
    p95: q(0.95),
    max: f[f.length - 1] ?? 0,
    over50: f.filter((d) => d > 50).length,
    over100: f.filter((d) => d > 100).length,
    longTasks: window.__perfLong.length,
    longMax: Math.max(0, ...window.__perfLong),
    saves: window.__perfSaves,
    api: window.__perfApi,
    stats: window.__ph3d.realm.stats?.(),
  };
});
console.log(JSON.stringify({ cpu: `${rate}x`, loadMs, ring: ring.length, broken, heldMs, ...res, errors: errors.slice(0, 3) }, null, 1));
await browser.close();
