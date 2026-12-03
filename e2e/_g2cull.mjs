// G2-1 measure: worst/mean draw calls + triangles on a gen 2 island at the doorstep and in the densest grove, default and wide zoom,
// while the camera spins round. SAVE=<file> on the first run, LOAD=<file> after (same seed). Usage: node cullmeasure.mjs <port> [W H DPR]
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [, , port = '5611', W = '412', H = '915', DPR = '2'] = process.argv;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +DPR, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
if (process.env.LOAD) await page.addInitScript((d) => { if (!sessionStorage.getItem('ws:loaded')) { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); sessionStorage.setItem('ws:loaded', '1'); } }, JSON.parse(readFileSync(process.env.LOAD, 'utf8')));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one&stats`);
await page.waitForTimeout(3000);
const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
const nm = page.locator('input[type="text"], input:not([type])').first();
if (!process.env.LOAD && (await nm.count())) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3000);
await click('button:has-text("Thanks")');
await click('button:has-text("Continue")');
if (process.env.SAVE) writeFileSync(process.env.SAVE, JSON.stringify(await page.evaluate(() => ({ ...localStorage }))));
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(8000);
console.log('gen', await page.evaluate(() => window.__ph3d.realm.e2e.grid?.gen));

async function spin(label) {
  const rows = [];
  for (let k = 0; k < 12; k++) {
    await page.keyboard.down('z');
    await page.waitForTimeout(260);
    await page.keyboard.up('z');
    await page.waitForTimeout(450);
    rows.push(await page.evaluate(() => window.__ph3d.realm.stats()));
  }
  const worst = { calls: Math.max(...rows.map((r) => r.calls)), tris: Math.max(...rows.map((r) => r.triangles)) };
  const mean = { calls: Math.round(rows.reduce((a, r) => a + r.calls, 0) / rows.length), tris: Math.round(rows.reduce((a, r) => a + r.triangles, 0) / rows.length) };
  console.log(`${label.padEnd(18)} worst ${worst.calls} calls ${worst.tris} tris | mean ${mean.calls} / ${mean.tris}`);
}
const zoom = (z) => page.evaluate((f) => window.__ph3d.realm.zoom(f), z);
await spin('door default');
await zoom(0.1);
await page.waitForTimeout(600);
await spin('door wide');
await zoom(1 / 0.35 * 1.15);
// The densest grove: the tree with the most trees within 5 columns.
const g = await page.evaluate(() => {
  const list = window.__ph3d.realm.e2e.trees().list;
  let best = null;
  for (const t of list) {
    const n = list.filter((o) => Math.hypot(o.x - t.x, o.z - t.z) <= 5).length;
    if (!best || n > best.n) best = { x: t.x, y: t.y, z: t.z, n };
  }
  return best;
});
console.log('grove', JSON.stringify(g));
const ok = await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x + 1, c.y + 1, c.z), new Promise((r) => setTimeout(() => r('timeout'), 15000))]), g);
await page.waitForTimeout(1500);
console.log('walked', ok, JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.cell)));
await spin('grove default');
await zoom(0.1);
await page.waitForTimeout(600);
await spin('grove wide');
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
console.log('errors', errs.length, errs.slice(0, 3).join(' | '));
await b.close();
