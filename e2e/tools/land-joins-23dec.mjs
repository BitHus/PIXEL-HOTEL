// LAND JOINS 23 DEC: a small build near the arrival (window wall, glass box, hedge, path, gable roof) from four camera angles, 360 x 780.
// node e2e/tools/land-joins-23dec.mjs <port> <outDir>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5433', out = 'out', hour = '11'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&square=0&weather=clear&hour=${hour}`, { timeout: 240000, waitUntil: 'domcontentloaded' });
const open = page.locator('button:has-text("Open my tavern")').first();
await open.waitFor({ timeout: 120000 });
await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
await open.dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(4000);
await page.evaluate(() => { window.__ph3d.api.getSeason = async () => null; });
for (let i = 0; i < 4 && !(await page.evaluate(() => !!window.__ph3d.realm.active)); i++) { await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {}); await wait(6000); }
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
const spot = await page.evaluate(async () => {
  const S = await import('/@fs/C:/Users/ajren/pb-agent-land3/shared/src/index.ts');
  const ph = window.__ph3d, e = ph.realm.e2e, a = ph.api, c = e.cell;
  const r = structuredClone(a.state.realm), g = S.decodeRealm(r);
  const gy = c.y - 1, X = c.x - 4, Z = c.z - 9; // floor level and the north-west corner of the site
  const put = (x, y, z, k) => S.setCell(g, X + x, gy + y, Z + z, S.kindIndex(g, k));
  for (let x = -3; x < 13; x++) for (let z = -2; z < 14; z++) for (let y = 0; y < 8; y++) { S.setCell(g, X + x, gy + y, Z + z, y ? 0 : 4); }
  // the house: 6 x 4, a 3 x 2 window in the south wall, glass on the east side, a gable roof
  for (let x = 0; x < 6; x++) for (let z = 0; z < 4; z++) if (x === 0 || x === 5 || z === 0 || z === 3) for (let y = 1; y < 4; y++) put(x, y, z, 'brick');
  for (let x = 1; x < 4; x++) for (let y = 2; y < 4; y++) put(x, y, 3, 'glass');
  put(5, 2, 1, 'red_glass'); put(5, 2, 2, 'blue_glass'); put(5, 3, 1, 'yellow_glass'); put(5, 3, 2, 'glass');
  for (let x = 0; x < 6; x++) { put(x, 4, 0, 'roof_tiles@2'); put(x, 5, 1, 'roof_tiles@2'); put(x, 5, 2, 'roof_tiles@0'); put(x, 4, 3, 'roof_tiles@0'); }
  for (const x of [0, 5]) for (const z of [1, 2]) put(x, 4, z, 'brick');
  // hedge: an L with a two-high end, and a single one
  for (let x = 0; x < 6; x++) put(x, 1, 6, 'hedge_block');
  for (let z = 7; z < 11; z++) put(0, 1, z, 'hedge_block');
  put(5, 2, 6, 'hedge_block'); put(3, 1, 9, 'hedge_block');
  // paths: gravel laid in the ground, cobble on top of it
  for (let z = 1; z < 12; z++) put(7, 0, z, 'pale_gravel');
  for (let x = 8; x < 12; x++) put(x, 0, 6, 'pale_gravel');
  for (let x = 8; x < 12; x++) put(x, 1, 10, 'cobblestone');
  // a glass box and a single glass block
  for (let x = 9; x < 11; x++) for (let z = 1; z < 3; z++) for (let y = 1; y < 3; y++) put(x, y, z, 'glass');
  put(9, 1, 4, 'glass');
  const all = [];
  r.plants = {}; r.palette = [...g.palette];
  for (let cz = 0; cz * 16 < g.d; cz++) for (let cx = 0; cx * 16 < g.w; cx++) { S.storeChunk(r, g, cx, cz); all.push(1); }
  a.commit({ ...a.state, realm: r });
  a.realmGrid = null;
  await e.resync();
  return { x: X, y: gy, z: Z };
});
await wait(2500);
console.log('site', JSON.stringify(spot));
await page.evaluate((s) => Promise.race([window.__ph3d.realm.e2e.walkNear(s.x + 5, s.y + 1, s.z + 7), new Promise((ok) => setTimeout(ok, 8000))]), spot);
await page.evaluate(() => window.__ph3d.realm.zoom?.(0.9));
await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden!important}' });
await wait(1500);
for (const yaw of [0, 90, 180, 270]) {
  if (yaw) { await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700); }
  await page.screenshot({ path: `${out}/land-${yaw}.png` });
}
console.log('stats', JSON.stringify(await page.evaluate(() => { const s = window.__ph3d.realm.stats(); return { calls: s.calls, triangles: s.triangles }; })), 'errors', errors.length, errors.slice(0, 3).join(' | '));
await b.close();
