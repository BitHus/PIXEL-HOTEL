// BIG-LAND-4 placed finds look check (19 Dec): wild finds placed as blocks on the land show their find model (not a cube), at 412 x 915
// and 360 x 780. node e2e/tools/placed-finds-19dec.mjs [port] -> docs/art-sheets/placed-finds-19dec/<w>-<shot>.png (needs `npx vite --port <port>` in client/)
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
const port = process.argv[2] || '5394';
const OUT = 'docs/art-sheets/placed-finds-19dec';
mkdirSync(OUT, { recursive: true });
const KINDS = ['wild_bush', 'berry_bush', 'reed_bundle', 'cattails', 'ice_crystal', 'golden_clover', 'pine_shrub', 'fairy_cap'];
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
for (const [w, h] of [[412, 915], [360, 780]]) {
  const log = [];
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&hour=12`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await wait(5000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await wait(900);
  }
  const enter = async () => {
    for (let tries = 0; tries < 5; tries++) {
      await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
      await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
      await wait(6000);
      if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
    }
    await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
    await wait(1500);
  };
  await enter();
  const placed = await page.evaluate(async (kinds) => {
    const ph = window.__ph3d;
    const a = ph.api;
    const p = a.state.player;
    const mats = { ...p.materials };
    for (const k of kinds) mats[k] = (mats[k] ?? 0) + 1;
    a.state = { ...a.state, player: { ...p, materials: mats } };
    const f = ph.realm.e2e.feet;
    const fx = Math.floor(f.x);
    const fz = Math.floor(f.z);
    const out = [];
    let i = 0;
    for (let dz = 2; dz <= 4 && i < kinds.length; dz++)
      for (let dx = -2; dx <= 2 && i < kinds.length; dx += 1) {
        const x = fx + dx;
        const z = fz + dz;
        let y = 23;
        while (y > 0 && ph.realm.e2e.kindAt(x, y, z) === 'air') y--;
        const r = await a.realmPlace({ x, y, z, n: [0, 1, 0] }, kinds[i]);
        out.push([kinds[i], x, y + 1, z, r.kind, r.problem ?? '']);
        if (r.kind === 'placed') i++;
      }
    return out;
  }, KINDS);
  console.log(w, JSON.stringify(placed));
  // Re-read the land (the hook places through the API, not the act path): leave and come back.
  await page.evaluate(() => window.__ph3d.realm.leave?.()).catch(() => {});
  await wait(2500);
  await enter();
  await page.evaluate(() => window.__ph3d.realm.zoom(1.4));
  await wait(2000);
  const st = await page.evaluate(() => window.__ph3d.realm.e2e.wild().placed);
  console.log(w, 'placed drawn', JSON.stringify(st));
  await page.screenshot({ path: `${OUT}/${w}-placed.png` });
  console.log(w, 'errors', log.slice(0, 4).join(' | ') || 'none');
  await ctx.close();
}
await b.close();
