// LAND SHORE 25 DEC: banks, slopes and loose stone of one fixed island (seed 7) from four camera angles, 360 x 780.
// node e2e/tools/land-shore-25dec.mjs <port> <outDir> [summer|winter] [spots a,b,..]   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5641', out = 'out', season = 'winter', only = ''] = process.argv.slice(2);
const SPOTS = { lake: [36, 9, 30], stone: [32, 9, 50], coast: [11, 9, 45], pond: [43, 9, 51], slope: [66, 10, 40], river: [51, 9, 20] };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl/i.test(m.text())) errors.push(m.text().slice(0, 500)); });
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
mkdirSync(out, { recursive: true });
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&square=0&weather=clear&hour=11`, { timeout: 240000, waitUntil: 'domcontentloaded' });
const open = page.locator('button:has-text("Open my tavern")').first();
await open.waitFor({ timeout: 120000 });
await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
await open.dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(4000);
if (season === 'summer') await page.evaluate(() => { window.__ph3d.api.getSeason = async () => null; });
const enter = async () => { for (let i = 0; i < 4 && !(await page.evaluate(() => !!window.__ph3d.realm.active)); i++) { await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {}); await wait(6000); } };
// the island first, then in: a land that is already drawn keeps its old seed
await page.evaluate(async (root) => {
  const S = await import(`/@fs/${root}/shared/src/index.ts`);
  const a = window.__ph3d.api;
  a.commit({ ...a.state, realm: S.newRealm(7, undefined, 2) });
  a.realmGrid = null;
}, process.cwd().replaceAll('\\', '/'));
await enter();
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
await wait(3000);
await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden!important}' });
for (const [name, at] of Object.entries(SPOTS)) {
  if (only && !only.split(',').includes(name)) continue;
  await page.evaluate((s) => Promise.race([window.__ph3d.realm.e2e.walkNear(...s), new Promise((ok) => setTimeout(ok, 45000))]), at);
  await wait(1200);
  for (const yaw of [0, 90, 180, 270]) {
    await page.screenshot({ path: `${out}/${name}-${yaw}.png` });
    await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700);
  }
  if (name === 'lake') { // wade in: the water stays whole round the doll
    await page.keyboard.down('w'); for (let i = 0; i < 4; i++) { await wait(500); await page.keyboard.press('Space'); } await page.keyboard.up('w'); await wait(900);
    console.log('wade', JSON.stringify(await page.evaluate(() => { const e = window.__ph3d.realm.e2e, f = e.feet; return { f: { x: f.x, y: f.y, z: f.z }, under: [0, 1, 2].map((d) => e.kindAt(Math.floor(f.x), Math.floor(f.y) - d, Math.floor(f.z))) }; })));
    for (const yaw of [0, 90, 180, 270]) { await page.screenshot({ path: `${out}/wade-${yaw}.png` }); await page.keyboard.down('c'); await wait(900); await page.keyboard.up('c'); await wait(700); }
  }
  console.log(name, JSON.stringify(await page.evaluate(() => { const r = window.__ph3d.realm, s = r.stats(); return { cell: r.e2e.cell, calls: s.calls, triangles: s.triangles, ms: s.chunk.workerMs }; })));
}
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await b.close();
