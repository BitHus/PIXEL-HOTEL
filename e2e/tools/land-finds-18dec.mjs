// BIG-LAND-4 look check: the wild finds and the mushroom ring on the gen 2 land, a punch on a find, the Book's Land tab, at 412 x 915 and 360 x 780.
// node e2e/tools/land-finds-18dec.mjs [port]  -> docs/art-sheets/land-finds/<w>-<shot>.png (needs `npx vite --port <port>` in client/)
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
const port = process.argv[2] || '5393';
const OUT = 'docs/art-sheets/land-finds';
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
for (const [w, h] of [[412, 915], [360, 780]]) {
  const log = [];
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (name) => page.screenshot({ path: `${OUT}/${w}-${name}.png` });
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await wait(5000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await wait(900);
  }
  for (let tries = 0; tries < 5; tries++) {
    await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
    await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
    await wait(6000);
    if (await page.evaluate(() => !!window.__ph3d?.realm.active).catch(() => false)) break;
  }
  await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
  await wait(1500);
  const info = await page.evaluate(async () => {
    const ph = window.__ph3d;
    const v = await ph.api.getRealmWild();
    const f = ph.realm.e2e.feet;
    const d = (s) => Math.hypot(s.x - f.x, s.z - f.z);
    const near = [...v.finds].sort((a, b) => d(a.spot) - d(b.spot));
    const kinds = {};
    for (const x of v.finds) kinds[x.spot.kind] = (kinds[x.spot.kind] ?? 0) + 1;
    return { n: v.finds.length, kinds, ring: v.ring, first: near[0]?.spot, rare: near.find((x) => x.rank !== 'common')?.spot };
  });
  console.log(w, JSON.stringify(info));
  const go = async (s, dx = 2, dz = 2) => {
    await page.evaluate((g) => Promise.race([window.__ph3d.realm.e2e.walkNear(g.x, g.y, g.z), new Promise((ok) => setTimeout(ok, 15000))]), { x: s.x + dx, y: s.y, z: s.z + dz });
    await wait(2500);
  };
  await page.evaluate(() => window.__ph3d.realm.zoom(1.3));
  if (info.first) {
    await go(info.first);
    console.log(w, 'stats near first', JSON.stringify((await page.evaluate(() => window.__ph3d.realm.e2e.wild())).spots.length));
    await shot('find');
  }
  if (info.rare) {
    await go(info.rare);
    await shot('rare');
    const before = await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.player.materials));
    await page.evaluate((s) => window.__ph3d.realm.e2e.punch(s.x, s.y, s.z), info.rare);
    await wait(900);
    await shot('taken');
    const after = await page.evaluate(() => JSON.stringify(window.__ph3d.api.state.player.materials));
    console.log(w, 'bag changed', before !== after);
  }
  if (info.ring) {
    await go({ x: info.ring.x, y: info.ring.y, z: info.ring.z }, 0, 0);
    await wait(3000);
    const s = await page.evaluate(() => window.__ph3d.realm.e2e.wild());
    console.log(w, 'inRing', s.inRing);
    await shot('ring');
  }
  console.log(w, 'errors', log.slice(0, 4).join(' | ') || 'none');
  await ctx.close();
}
await b.close();
