// Artist TROPHIES 9 DEC: a bronze, a silver and a gold trophy standing on free bar pieces + the square table in the real tavern (412x915),
// plus the Book Trophies tab head. Usage: node e2e/tools/trophies-9dec.mjs <out dir> [port]   (needs `npx vite --port <port>` in client/)
import fs from 'node:fs';
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'trophy-shots';
const port = process.argv[3] ?? '5380';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(3000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForTimeout(4000);
const placed = await page.evaluate(() => {
  const api = window.__ph3d.api;
  const s = api.state;
  const shop = s.rooms.find((r) => r.kind === 'shop');
  const inShop = s.items.filter((i) => i.roomId === shop.id);
  const busy = new Set(inShop.map((i) => i.onItemUid).filter((u) => u != null));
  const bars = inShop.filter((i) => i.typeId === 'bar' && !busy.has(i.uid));
  const table = inShop.find((i) => /table/.test(i.typeId) && !busy.has(i.uid));
  const hosts = [...bars.slice(0, 2), table].filter(Boolean);
  const ids = ['trophy_brews', 'trophy_ores', 'trophy_fish'];
  let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
  const add = hosts.map((h, k) => ({ uid: uid++, typeId: ids[k], ownerId: h.ownerId, roomId: shop.id, x: h.x, y: h.y, facing: 'down', onItemUid: h.uid }));
  api.commit({ ...s, items: [...s.items, ...add] });
  return add.map((a) => `${a.typeId}@${a.x},${a.y} on ${a.onItemUid}`);
});
console.log('placed', placed.join(' | '));
await page.waitForTimeout(1500);
await page.reload();
await page.waitForTimeout(7000);
console.log('after reload', await page.evaluate(() => window.__ph3d.api.state.items.filter((i) => i.typeId.startsWith('trophy_')).map((i) => `${i.typeId}:${i.roomId}`).join(' ')));
// walk the avatar close to the bar so the camera frames the trophies
await page.evaluate(async () => { const a = window.__ph3d.api; if (a.walkTo) await a.walkTo({ x: 208, y: 256 }); }).catch(() => {});
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/tavern-412.png` });
console.log('stats', JSON.stringify(await page.evaluate(() => { const r = window.__ph3d.renderer?.info?.render; return r ? { calls: r.calls, tris: r.triangles } : null; })));
// Book > Trophies head
await page.locator('.gm3d-tile[data-tile="book"]').first().dispatchEvent('click').catch(() => {});
await page.waitForTimeout(800);
const tab = page.locator('.tab-btn[aria-label="Trophies"]').first();
if (await tab.count()) { await tab.dispatchEvent('click'); await page.waitForTimeout(800); }
await page.screenshot({ path: `${out}/book-trophies-412.png` });
console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
