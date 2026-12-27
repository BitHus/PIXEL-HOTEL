// TOWN GROUND LOOK: the castle square's ground in the real game, snow and no snow, four camera angles, phone 360 x 780. Dev tool, not in the build.
//   node e2e/tools/town-ground-27dec.mjs <port> <outDir> <tag> [--seasons=winter,summer] [--spots=plaza,west,...] [--yaws=0,90,180,270] [--hour=12] [--pc]
// Writes <outDir>/<tag>-<season>-<spot>-<yaw>.png and prints triangles / draw calls. One headless browser (GPU), it closes itself.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(root + '/')('playwright');
const [port, out, tag] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flag = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d).split(',');
if (!tag) throw new Error('usage: town-ground-27dec.mjs <port> <outDir> <tag>');
const pc = process.argv.includes('--pc');
// spot: cell to stand on, zoom factor against the first look
const SPOTS = { whole: [24.5, 27.5, 0.2], plaza: [24.5, 23.5, 1], west: [15.5, 13, 1], east: [32.5, 14, 1], south: [24.5, 30.5, 1], north: [24.5, 9.5, 1], tavern: [36, 5, 1], southwest: [12.5, 27.5, 1], feet: [20.5, 14.5, 1.8] };
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  for (const season of flag('seasons', 'winter,summer')) {
    const ctx = await browser.newContext({ viewport: pc ? { width: 1280, height: 800 } : { width: 360, height: 780 }, hasTouch: !pc, isMobile: !pc, deviceScaleFactor: pc ? 1 : 2, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error', e.message));
    await page.routeWebSocket(/.*/, () => {});
    if (season !== 'winter') await page.clock.install({ time: new Date('2027-07-06T12:00:00') });
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&weather=clear&hour=${flag('hour', '12')[0]}${season === 'winter' ? '&season=midwinter' : `&tseason=${season}`}`, { timeout: 120_000 });
    const nm = page.locator('input[type="text"], input:not([type])').first();
    await nm.waitFor({ timeout: 60_000 }).catch(() => {});
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.click().catch(() => {});
      await page.waitForTimeout(900);
    }
    await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 120_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.__ph3d.places.square().enter('tavern'));
    await page.waitForTimeout(7000);
    const look = () => page.evaluate(() => { const p = window.__ph3d; return [p.rig.yaw, (p.rig.camera ?? p.stage.camera).zoom]; });
    const [base, z0] = await look();
    for (const spot of flag('spots', 'plaza,whole,west,east,south')) {
      const [c, r, zoom] = SPOTS[spot];
      const ok = await page.evaluate(([x, y]) => { const p = window.__ph3d; return p.api.walk({ x: x * 32, y: y * 32 }).then((pa) => { if (pa) p.me.follow(pa); return !!pa; }); }, [c, r]);
      let far = 99;
      for (let i = 0; i < 60 && far > 40; i++) {
        await page.waitForTimeout(500);
        far = await page.evaluate(([x, y]) => Math.hypot(window.__ph3d.me.pos.x - x, window.__ph3d.me.pos.y - y), [c * 32, r * 32]);
      }
      if (!ok || far > 40) console.log('NOT THERE', spot, ok, Math.round(far));
      await page.evaluate((f) => window.__ph3d.rig.zoomBy(f), (z0 * zoom) / (await look())[1]);
      for (const deg of flag('yaws', '0,90,180,270')) {
        await page.evaluate((y) => { const g = window.__ph3d.rig; g.faceYaw(y); g.snapNow(); }, base + (deg * Math.PI) / 180);
        await page.waitForTimeout(1400);
        const n = await page.evaluate(() => { const i = window.__ph3d.stage.renderer.info.render; return `${i.triangles} / ${i.calls}`; });
        await page.screenshot({ path: `${out}/${tag}-${season}-${spot}-${deg}.png` });
        console.log(tag, season, spot, deg, n);
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
