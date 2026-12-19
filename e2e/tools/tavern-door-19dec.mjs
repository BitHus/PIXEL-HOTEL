// BIG-TAV-3 TAVERN DOOR 19 DEC (look tool, not a spec): the tavern's outer door at a phone size, inside (default view and turned to face
// the front wall) and on the square (town preview page), with the Midwinter look on (today's date / ?season=midwinter) and off (the page
// clock moved to 1 July).
// node e2e/tools/tavern-door-19dec.mjs <port> <tag> [w] [h]  -> docs/art-sheets/tavern-door-19dec/<tag>-<w>-*.png
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5493';
const tag = process.argv[3] ?? 'before';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const out = 'docs/art-sheets/tavern-door-19dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const summer = () => {
  const real = Date.now.bind(Date);
  const off = Date.UTC(2026, 6, 1, 12) - real();
  Date.now = () => real() + off;
};

for (const season of ['winter', 'summer']) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  if (season === 'summer') await page.addInitScript(summer);
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&hour=12${season === 'winter' ? '&season=midwinter' : ''}`);
  await page.waitForTimeout(3500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForFunction(() => window.__ph3d?.view?.room?.kind === 'shop' && window.__ph3d.view.models.size > 5, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.addStyleTag({ content: '.guide-card,.guide3d,.place-ribbon{display:none!important}' });
  await page.evaluate(() => {
    const r = window.__ph3d.rig;
    r.pan = () => {};
    r.jumpTo = () => {};
    const fr = r.frame.bind(r);
    r.frame = () => r.camera.zoom;
    window.__frame = fr;
  });
  const door = await page.evaluate(() => {
    const room = window.__ph3d.view.room;
    return { x: (room.door?.x ?? room.w / 2) / 32, z: room.h / 32, room: `${room.shape} ${room.w}x${room.h} door=${JSON.stringify(room.door ?? null)}` };
  });
  console.log(season, door.room);
  const look = async (n, x, z, half, yaw) => {
    await page.evaluate((yaw) => {
      const r = window.__ph3d.rig;
      r.resetYaw();
      if (yaw) r.rotate(yaw);
    }, yaw);
    await page.waitForTimeout(1800);
    await page.evaluate(([x, z, half]) => {
      const g = window.__ph3d;
      const V = g.stage.scene.position.constructor;
      const pts = [];
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const y of [0, 2.2]) pts.push(new V(x + dx * half, y, z + dz * half));
      window.__frame(pts, { x: 0, y: 110, w: innerWidth, h: innerHeight - 220 }, 3);
    }, [x, z, half]);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${tag}-${season}-${W}-${n}.png` });
  };
  await look('in-default', door.x, door.z - 1, 2.2, 0);
  await look('in-facing', door.x, door.z - 0.5, 1.6, Math.PI);
  await look('in-quarter', door.x, door.z - 0.5, 1.8, Math.PI * 0.8);
  console.log(season, 'tavern errors', errs.length, errs.slice(0, 2).join(' / '));
  await ctx.close();

  // The square: the town preview page, your tavern's facade (cols 33-38, front on row 3; the door near col 36).
  const p2 = await browser.newPage({ viewport: { width: W, height: H } });
  if (season === 'summer') await p2.addInitScript(summer);
  for (const [n, at, yaw, zoom] of [['sq-near', '36,4', 45, 2.4], ['sq-mid', '36,5', 45, 1.3], ['sq-front', '36,4', 0, 2.4]]) {
    await p2.goto(`http://localhost:${port}/three-town.html?at=${at}&yaw=${yaw}&zoom=${zoom}${season === 'winter' ? '&season=midwinter' : ''}`);
    await p2.waitForFunction(() => document.title === 'town-ready', null, { timeout: 120000 });
    await p2.waitForTimeout(400);
    await p2.screenshot({ path: `${out}/${tag}-${season}-${W}-${n}.png` });
  }
  await p2.close();
}
await browser.close();
