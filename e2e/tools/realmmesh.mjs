// OW1 / OW4 REALM MESH BENCH (coder, 2 Dec): enters the realm (?world=one) headless at phone and PC size, rebuilds every live chunk 5 times
// and prints the MAIN-THREAD ms per chunk (worker: upload only) and the worker ms, then seeds 100 plants and prints the draw calls.
// Usage: node e2e/tools/realmmesh.mjs <port> [extra query, e.g. '&mesh=main' for the main-thread fallback]; THROTTLE=4 = CPU x4 (phone-like).
// Run it on a BUILD served on your own port (not the dev server). Numbers of 2 Dec: docs/NOTES.md OW1 WORKER MESHER.
import { chromium } from 'playwright';
const port = process.argv[2];
const mode = process.argv[3] ?? '';
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
for (const v of [{ name: 'phone', width: 360, height: 780, dpr: 2, touch: true }, { name: 'pc', width: 1280, height: 800, dpr: 1, touch: false }]) {
  const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr, hasTouch: v.touch });
  const page = await ctx.newPage();
  if (process.env.THROTTLE) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) }); }
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one${mode}`);
  await page.waitForTimeout(2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(3500);
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(3000);
  const res = await page.evaluate(async () => {
    const r = window.__ph3d.realm;
    const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const times = { main: [], worker: [] };
    let mode = 'old';
    for (let i = 0; i < 5; i++) {
      if (r.e2e.rebuildTimes) { const t = await r.e2e.rebuildTimes(); times.main.push(...t.main); times.worker.push(...t.worker); mode = t.mode; }
      else times.main.push(...(await r.e2e.rebuildAll()));
      await sleep(100);
    }
    const st = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? { n: s.length, p50: +s[Math.floor(s.length / 2)].toFixed(2), max: +s[s.length - 1].toFixed(2) } : null; };
    await sleep(400);
    const bare = r.stats();
    // Seed 100 plants (3 kinds, 3 stages) and 30 resting drops far from the avatar, then enter again.
    const g = r.e2e.grid; const api = window.__ph3d.api; const realm = api.state.realm;
    const now = Date.now(); const seeds = ['turnip_seed', 'potato_seed', 'dirt_seed'];
    let n = 0;
    for (let z = g.z0 + 1; z < g.z0 + g.size - 1 && n < 100; z += 2) for (let x = g.x0 + 1; x < g.x0 + g.size - 1 && n < 100; x += 2) {
      let y = g.h - 1; while (y > 0 && !(g.flags[g.cells[(y * g.d + z) * g.w + x]] & 1)) y--;
      if (g.cells[(y * g.d + z) * g.w + x] !== 4) continue;
      const k = n % 3; realm.plants[`${x},${y},${z}`] = { seed: seeds[k], plantedAt: now - (n % 3) * 60000 - 1000, readyAt: now + 120000 - (n % 3) * 70000 }; n++;
    }
    await r.leave(); await sleep(300); await r.enter(); await sleep(2500);
    const withPlants = r.stats();
    return { mode, main: st(times.main), worker: st(times.worker), bare: { calls: bare.calls, tris: bare.triangles, meshes: bare.meshes, chunk: bare.chunk ?? null }, plants: n, withPlants: { calls: withPlants.calls, tris: withPlants.triangles } };
  });
  console.log(v.name, JSON.stringify(res), 'errors', errors.length, errors.slice(0, 3));
  await ctx.close();
}
await browser.close();
