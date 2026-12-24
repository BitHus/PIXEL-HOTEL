// BLOCK FACES 24 DEC: walls, pillars and loose blocks of six kinds on the real land, from four camera angles, 360 x 780.
// node e2e/tools/block-faces-24dec.mjs <port> <outDir> [hour] [ids]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5433', out = 'out', hour = '11', ids = 'quartz,starcore,aurora_glass,rune_stone,tidestone,lava_glass'] = process.argv.slice(2);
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
const spot = await page.evaluate(async ([ids, root]) => {
  const S = await import(`/@fs/${root}/shared/src/index.ts`);
  const ph = window.__ph3d, e = ph.realm.e2e, a = ph.api, c = e.cell;
  const r = structuredClone(a.state.realm), g = S.decodeRealm(r);
  const gy = c.y - 1, X = c.x - 4, Z = c.z - 9; // floor level and the north-west corner of the site
  const put = (x, y, z, k) => S.setCell(g, X + x, gy + y, Z + z, S.kindIndex(g, k));
  for (let x = -3; x < 14; x++) for (let z = -2; z < 14; z++) for (let y = 0; y < 8; y++) { S.setCell(g, X + x, gy + y, Z + z, y ? 0 : 4); }
  // walls two high, a pillar and a loose block of each kind
  const kinds = ids.split(',');
  kinds.forEach((id, i) => {
    const x = (i % 3) * 4, z = Math.floor(i / 3) * 4;
    for (let w = 0; w < 3; w++) for (let h = 1; h < (w === 0 ? 4 : 3); h++) put(x + w, h, z, id);
    put(x + 1, 1, z + 2, id);
  });
  const all = [];
  r.plants = {}; r.palette = [...g.palette];
  for (let cz = 0; cz * 16 < g.d; cz++) for (let cx = 0; cx * 16 < g.w; cx++) { S.storeChunk(r, g, cx, cz); all.push(1); }
  a.commit({ ...a.state, realm: r });
  a.realmGrid = null;
  await e.resync();
  return { x: X, y: gy, z: Z };
}, [ids, process.cwd().replaceAll('\\', '/')]);
await wait(2500);
console.log('site', JSON.stringify(spot));
await page.evaluate((s) => Promise.race([window.__ph3d.realm.e2e.walkNear(s.x + 7.5, s.y + 1, s.z + 6.5), new Promise((ok) => setTimeout(ok, 8000))]), spot);
await page.evaluate(() => window.__ph3d.realm.zoom?.(0.9));
await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden!important}' });
await wait(1500);
for (const yaw of [0, 90, 180, 270]) {
  if (yaw) { await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700); }
  await page.screenshot({ path: `${out}/land-${yaw}.png` });
  if (!yaw) for (let i = 0; i < 4; i++) { await wait(300); await page.screenshot({ path: `${out}/water-${i}.png`, clip: { x: 105, y: 180, width: 190, height: 220 } }); } // the water runs
}
console.log('stats', JSON.stringify(await page.evaluate(() => { const s = window.__ph3d.realm.stats(); return { calls: s.calls, triangles: s.triangles }; })), 'errors', errors.length, errors.slice(0, 3).join(' | '));
await b.close();
