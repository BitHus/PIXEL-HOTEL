// South Beach palms from four sides, summer and winter, 360x780, and the bag with the four tavern pieces.
// node e2e/tools/palm-25dec.mjs <port> <outDir> [--yaws=0,90,180,270] [--scenes=summer,snow] [--at=40.2,10]
import { chromium } from 'playwright';
import fs from 'node:fs';
const [port, out, ...rest] = process.argv.slice(2);
const opt = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const scene of opt('scenes', 'summer,snow').split(',')) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
  await page.addInitScript((summer) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    const real = Date.now;
    const shift = (summer ? Date.UTC(2026, 6, 15, 12) : Date.UTC(2026, 11, 18, 12)) - real();
    Date.now = () => real() + shift;
  }, scene === 'summer');
  await page.goto(`http://127.0.0.1:${port}/three.html?notitle&e2e&stage=0&hour=12`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) { await name.fill('Robin'); for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await page.waitForTimeout(900); } }
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__ph3d.places.square().openTownMap());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/map.png` });
  await page.locator('.tw-beach').first().click();
  await page.waitForFunction(() => window.__ph3d.view.room.id === -130, null, { timeout: 60000 });
  await page.waitForTimeout(2000);
  const at = opt('at', '40.2,10').split(',').map(Number);
  console.log(await page.evaluate(([x, z]) => { const m = window.__ph3d.me; const was = JSON.stringify(m.pos); m.pos.x = x * 32; m.pos.y = z * 32; return was; }, at));
  await page.waitForTimeout(9000); // the first look at the lighthouse and the frog's line
  const home = await page.evaluate(() => window.__ph3d.rig.yaw);
  for (const y of opt('yaws', '0,90,180,270').split(',').map(Number)) {
    await page.evaluate(([h, y]) => window.__ph3d.rig.faceYaw(h + (y * Math.PI) / 180), [home, y]);
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const i = window.__ph3d.stage.renderer.info.render; done(`${i.calls} calls ${i.triangles} tris`); })));
    await page.screenshot({ path: `${out}/${scene}-${y}.png` });
    console.log(scene, y, info);
  }
  await ctx.close();
}
await b.close();
