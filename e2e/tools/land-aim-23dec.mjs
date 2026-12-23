// LAND COMFORT 23 DEC: a finger places, aims (hold, then slide: the ghost rides above it) and harvests plant by plant; the seed's item card.
// node e2e/tools/land-aim-23dec.mjs <port> <outDir>   (dev server: npx vite --port <port> --strictPort in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5433', out = 'out'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&square=0&weather=clear&hour=11`, { timeout: 240000, waitUntil: 'domcontentloaded' });
const open = page.locator('button:has-text("Open my tavern")').first();
await open.waitFor({ timeout: 120000 });
await page.locator('input[type="text"], input:not([type])').first().fill('Tess').catch(() => {});
await open.dispatchEvent('click');
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await wait(4000);
for (let i = 0; i < 4 && !(await page.evaluate(() => !!window.__ph3d.realm.active)); i++) { await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {}); await wait(6000); }
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
// a level field of soil round the player, six ripe turnips in a row, stone and seeds in the bag
const at = await page.evaluate(async () => {
  const S = await import('/@fs/C:/Users/ajren/pb-agent-land3/shared/src/index.ts');
  const ph = window.__ph3d, e = ph.realm.e2e, a = ph.api, c = e.cell;
  const r = structuredClone(a.state.realm), g = S.decodeRealm(r);
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) for (let y = 0; y < 5; y++) S.setCell(g, c.x + x, c.y - 1 + y, c.z + z, y ? 0 : S.kindIndex(g, 'dirt'));
  r.palette = [...g.palette];
  for (let cz = 0; cz * 16 < g.d; cz++) for (let cx = 0; cx * 16 < g.w; cx++) S.storeChunk(r, g, cx, cz);
  r.plants = {};
  for (let i = -2; i <= 2; i++) r.plants[`${c.x + i},${c.y - 1},${c.z - 2}`] = { seed: 'turnip_seed', plantedAt: a.now() - 200000, readyAt: a.now() - 1000 };
  a.commit({ ...a.state, realm: r, player: { ...a.state.player, materials: { ...a.state.player.materials, stone: 20, turnip_seed: 5 } } });
  await e.resync();
  await ph.inventory.refresh?.();
  return { x: c.x, y: c.y - 1, z: c.z };
});
await wait(6000);
let p;
const cdp = await ctx.newCDPSession(page);
const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
const on = (x, z) => page.evaluate(([x, y, z]) => window.__ph3d.realm.e2e.screenOf(x, y, z, [0, 1, 0]), [at.x + x, at.y, at.z + z]);
const kinds = () => page.evaluate((c) => { const o = []; for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) for (let y = 1; y < 5; y++) if (window.__ph3d.realm.e2e.kindAt(c.x + x, c.y + y, c.z + z) === 'stone') o.push([x, y, z].join()); return o; }, at);
// 4 hold and drag over the turnips with the bare hand
await page.evaluate(() => window.__ph3d.inventory.pickMaterial(null));
await wait(500);
const plants = () => page.evaluate(() => Object.keys(window.__ph3d.api.state.realm.plants).length);
await page.screenshot({ path: `${out}/harvest-0.png` });
p = await on(-2, -2); const e = await on(2, -2);
console.log('plants', await plants());
const t0 = Date.now();
await touch('touchStart', p); await wait(120);
const seen = [];
for (let i = 1; i <= 24; i++) { await touch('touchMove', { x: p.x + ((e.x - p.x) * i) / 24, y: p.y + ((e.y - p.y) * i) / 24 }); await wait(40); seen.push(await plants()); }
await page.screenshot({ path: `${out}/harvest-1.png` });
for (let i = 0; i < 20; i++) { await wait(100); seen.push(await plants()); }
await touch('touchEnd');
console.log('plants while dragging', seen.join(' '), 'ms', Date.now() - t0, 'dirt left under', await page.evaluate((c) => [-2, -1, 0, 1, 2].map((x) => window.__ph3d.realm.e2e.kindAt(c.x + x, c.y, c.z - 2)).join(), at));
await wait(500);
await page.evaluate(() => window.__ph3d.inventory.pickMaterial('stone'));
await wait(800);
// 1 a tap
p = await on(2, 0);
await touch('touchStart', p); await wait(90);
console.log('while down', await kinds());
await touch('touchEnd'); await wait(600);
console.log('after tap', await kinds());
// 2 hold, slide, let go
p = await on(2, 1);
await touch('touchStart', p); await wait(450);
for (let i = 1; i <= 10; i++) { await touch('touchMove', { x: p.x - 3 * i, y: p.y + 7 * i }); await wait(16); }
await wait(200);
await page.evaluate(([x, y]) => { const d = document.createElement('div'); d.id = 'thumb'; d.style.cssText = `position:fixed;z-index:9999;width:44px;height:44px;border-radius:50%;background:#e8b08a99;border:2px solid #8a5a3c;left:${x - 22}px;top:${y - 22}px;pointer-events:none`; document.body.append(d); }, [p.x - 30, p.y + 70]);
await page.screenshot({ path: `${out}/aim.png` });
console.log('while aiming', await kinds());
await touch('touchEnd'); await wait(700);
console.log('after aim', await kinds());
await page.evaluate(() => document.getElementById('thumb').remove());
// 3 a quick slide = a line
p = await on(1, -1); const q = await on(-1, -1);
await touch('touchStart', p); await wait(30);
for (let i = 1; i <= 20; i++) { await touch('touchMove', { x: p.x + ((q.x - p.x) * i) / 20, y: p.y + ((q.y - p.y) * i) / 20 }); await wait(45); }
await touch('touchEnd'); await wait(600);
console.log('after line', await kinds());
// 5 the seed's card
await page.evaluate(async () => { const m = await import('/src/ui/itemCard.ts'); m.openItemCard(document.getElementById('ui'), 'sunmelon_seed'); });
await wait(600);
await page.screenshot({ path: `${out}/seed-card.png` });
console.log('card', await page.locator('.item-card .ic-line').first().innerText(), 'errors', errors.length, errors.slice(0, 3).join(' | '));
await b.close();
