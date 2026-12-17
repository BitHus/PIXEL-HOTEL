// OP-1..OP-4 TAVERN NEAT (17 Dec, look tool, not a spec): a fresh save's starter tavern at a phone size: the arrival view, a whole
// room overview, and close-ups of the dining group, the kitchen hearth and the bar, plus the toast after a few seconds and the
// shop's item list. node e2e/tools/tavern-neat-17dec.mjs <port> <tag> <w> <h>  -> docs/art-sheets/tavern-neat-17dec/<tag>-<w>-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const port = process.argv[2] ?? '5391';
const tag = process.argv[3] ?? 'before';
const W = Number(process.argv[4] ?? 412), H = Number(process.argv[5] ?? 915);
const out = 'docs/art-sheets/tavern-neat-17dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one&square=0`);
await page.waitForTimeout(3500);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(800);
}
await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 40000 });
await page.waitForTimeout(7000);
const shot = (n) => page.screenshot({ path: `${out}/${tag}-${W}-${n}.png` });
console.log('arrival zoom', await page.evaluate(() => window.__ph3d.rig.camera.zoom.toFixed(2)));
await shot('1-arrival');
const items = await page.evaluate(async () => {
  const g = window.__ph3d;
  const st = { items: await g.api.getItems() };
  const room = g.view.room;
  return { room: `${room.shape} L${room.level} ${room.w}x${room.h} apart=${room.backRooms}`, items: (st?.items ?? []).filter((i) => i.roomId === room.id).map((i) => `${i.typeId}@${i.x},${i.y} ${i.facing}${i.onItemUid ? ' on' : ''}`) };
});
console.log(items.room);
console.log(items.items.join('\n'));
await page.addStyleTag({ content: '.guide-card,.guide3d,.place-ribbon{display:none!important}' });
await page.evaluate(() => { const r = window.__ph3d.rig; r.resetYaw(); r.pan = () => {}; r.jumpTo = () => {}; const fr = r.frame.bind(r); r.frame = () => r.camera.zoom; window.__frame = fr; });
await page.waitForTimeout(2000);
const look = async (n, x, z, zoom) => {
  // Frame a box of cells (x, z = its centre in cells, zoom = its half size in cells) in the screen.
  await page.evaluate(([x, z, half]) => { const g = window.__ph3d; const r = g.rig; const V = g.stage.scene.position.constructor; const pts = []; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const y of [0, 1.5]) pts.push(new V(x + dx * half, y, z + dz * half)); window.__frame(pts, { x: 0, y: 110, w: innerWidth, h: innerHeight - 220 }, 3); }, [x, z, zoom]);
  await page.waitForTimeout(150);
  await shot(n);
};
const rw = await page.evaluate(() => [window.__ph3d.view.room.w / 32, window.__ph3d.view.room.h / 32]);
await look('2-overview', rw[0] / 2, rw[1] / 2, 9);
await look('3-dining', 14, 12, 2.6);
await look('4-kitchen', 13, 2.5, 3.5);
await look('5-bar', 8, 7.5, 2.5);
await look('6-start-table', 6, 11.5, 2.6);
await look('7-nook', 2.5, 13.5, 2.4);
await look('8-hearth', 13.5, 1, 1.6);
await look('9-taps', 7.5, 7.5, 0.9);
console.log('toasts', await page.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].filter((e) => e.offsetParent).map((e) => e.textContent.trim()).join(' | ')));
console.log('errors', errs.length, errs.slice(0, 3).join(' / '));
await browser.close();
