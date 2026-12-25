// NO DOTS 25 DEC: the same spots before and after: the park (behind scenery, a cast) and your land (behind a wall, under a roof).
// node e2e/tools/nodots-25dec.mjs <port> <outDir> <repoRoot>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5461', out = 'tools/out/nodots', root = process.cwd().replaceAll('\\', '/')] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&square=0&weather=clear&hour=11`, { timeout: 240000, waitUntil: 'domcontentloaded' });
const open = page.locator('button:has-text("Open my tavern")').first();
await open.waitFor({ timeout: 180000 });
await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
await open.dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(4000);
const S = (n) => page.screenshot({ path: `${out}/${n}.png` });
await page.evaluate(() => {
  window.__ph3d.places.enterPark();
  const a = window.__ph3d.api;
  if (!a.state.player.gear.includes('basic_rod')) a.state = { ...a.state, player: { ...a.state.player, gear: [...a.state.player.gear, 'basic_rod'] } };
});
await wait(9000);
// spots in the park behind the ring trees and hedges (px)
const spots = [[60, 180], [40, 120], [60, 60], [20, 200]];
for (const [i, [x, y]] of spots.entries()) {
  await page.evaluate(async ([x, y]) => { const { api, me } = window.__ph3d; const p = await api.walk({ x, y }); if (p) me.follow(p, null, false); }, [x, y]);
  await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 40000 });
  await wait(1500);
  for (let k = 0; k < 4; k++) {
    await S(`park-${i}-${k}`);
    await page.keyboard.down('c');
    await wait(1700);
    await page.keyboard.up('c');
    await wait(900);
  }
  console.log('park', i, JSON.stringify(await page.evaluate(() => window.__ph3d.me.pos)));
}
await page.evaluate(async () => { const { api, me } = window.__ph3d; const p = await api.walk({ x: 176, y: 208 }); if (p) me.follow(p, null, false); });
await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 40000 });
for (let k = 0; k < 2; k++) {
  if (k) { await page.keyboard.down('c'); await wait(1800); await page.keyboard.up('c'); }
  await page.evaluate(() => window.__ph3d.lake.tap({ intersectObjects: () => [], intersectObject: () => [], ray: { distanceSqToPoint: () => 1e9, intersectBox: () => null, intersectsBox: () => false } }, { x: 300, y: 120 }));
  await wait(2500);
  await S(`cast-${k}`);
  await page.keyboard.press('Escape');
  await wait(800);
}
// your land
for (let i = 0; i < 4 && !(await page.evaluate(() => !!window.__ph3d.realm.active)); i++) { await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {}); await wait(7000); }
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
const site = await page.evaluate(async (root) => {
  const S = await import(`/@fs/${root}/shared/src/index.ts`);
  const ph = window.__ph3d, e = ph.realm.e2e, a = ph.api, c = e.cell;
  const r = structuredClone(a.state.realm), g = S.decodeRealm(r);
  const gy = c.y - 1, X = c.x - 4, Z = c.z - 9;
  const put = (x, y, z, k) => S.setCell(g, X + x, gy + y, Z + z, S.kindIndex(g, k));
  for (let x = -3; x < 13; x++) for (let z = -2; z < 14; z++) for (let y = 0; y < 8; y++) S.setCell(g, X + x, gy + y, Z + z, y ? 0 : 4);
  // a house with a roof (west) and a high wall (east)
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) { if (x === 0 || x === 4 || z === 0 || z === 4) for (let y = 1; y < 4; y++) if (!(x === 4 && z === 2 && y < 3)) put(x, y, z, 'brick'); put(x, 4, z, 'brick'); }
  for (let x = 7; x < 12; x++) for (let y = 1; y < 4; y++) put(x, y, 5, 'brick');
  r.plants = {}; r.palette = [...g.palette];
  for (let cz = 0; cz * 16 < g.d; cz++) for (let cx = 0; cx * 16 < g.w; cx++) S.storeChunk(r, g, cx, cz);
  a.commit({ ...a.state, realm: r });
  a.realmGrid = null;
  await e.resync();
  return { x: X, y: gy, z: Z };
}, root);
await wait(2500);
for (const [n, dx, dz] of [['land-wall', 9, 4], ['land-roof', 2, 2], ['land-behind', -2, 2]]) {

  await page.evaluate(([x, y, z]) => Promise.race([window.__ph3d.realm.e2e.walkNear(x, y, z), new Promise((ok) => setTimeout(ok, 9000))]), [site.x + dx, site.y + 1, site.z + dz]);
  await wait(3000);
  console.log(n, JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.cell)), JSON.stringify(site));
  await S(n);
}
console.log('errors', errors);
await b.close();
