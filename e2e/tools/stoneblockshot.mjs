// Stone block look (owner 3 Dec "half blocks"): fresh save, two stone blocks on the tavern floor next to the avatar (one single, one
// stack of 2), shot at 412x915. Usage: node e2e/tools/stoneblockshot.mjs <port> <out.png>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5199';
const out = process.argv[3] ?? 'test-results/stoneblock.png';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
await page.waitForTimeout(3000);
const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(700); };
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');

await click('button:has-text("Open my tavern")');
await page.waitForTimeout(4000);
const info = await page.evaluate(async () => {
  const g = window.__ph3d;
  const api = g.api;
  const id = g.view.room.id;
  const room0 = api.state.rooms.find((r) => r.id === id);
  const S = { id: 'stone', hits: 0, hitAt: 0 };
  const c0 = 8, r0 = 12;
  const blocks = { ...room0.blocks, [`${c0 + 1},${r0}`]: [S], [`${c0 + 2},${r0 - 1}`]: [S, S] };
  const room = { ...room0, blocks };
  api.commitBlocks({ ...api.state, rooms: api.state.rooms.map((r) => (r.id === id ? room : r)) });
  g.view.room = room;
  g.blocks.setRoom(room);
  const path = await api.walk({ x: (c0 + 0.5) * 32, y: (r0 + 0.5) * 32 });
  if (path) g.me.follow(path);
  return { walked: !!path };
});
console.log(JSON.stringify(info));
await page.waitForTimeout(5000);
await page.screenshot({ path: out });
console.log('errors:', errors.slice(0, 5));
await browser.close();
