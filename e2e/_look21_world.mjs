// LOOK 21 DEC (pakket C) probe: land / park shots + renderer.info. node e2e/_look21_world.mjs port W H outdir tag place hour [weather]
import { chromium } from 'playwright';
const [port = '5391', Ws = '360', Hs = '780', OUT = '.', tag = 'x', place = 'land', hour = '12', weather = ''] = process.argv.slice(2);
const W = +Ws, H = +Hs;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: W < 600, isMobile: W < 600, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => { localStorage.setItem('ph3d:updateLettersOff', '1'); localStorage.setItem('pb_debug_cave_mine', '1'); });
const page = await ctx.newPage();
if (process.env.DATE) await page.clock.setFixedTime(new Date(process.env.DATE));
const e = (f, a) => page.evaluate(f, a);
const boot = async () => {
  await page.waitForTimeout(4000);
  if (await page.getByLabel('Display name').count()) {
    await page.getByLabel('Display name').fill('Tess');
    await page.getByText('Open my tavern').click();
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
};
const q = `e2e&square=0&stage=0&hour=${hour}${weather ? `&weather=${weather}` : ''}${process.env.QX ?? ''}`;
await page.goto(`http://localhost:${port}/three.html?${q}`);
await boot();
if (place === 'mine') {
  await e(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  await page.waitForTimeout(1000);
  await page.locator('.confirm-yes').first().dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(5000);
  if (process.env.DEPTH) { await e((d) => { const r = window.__ph3d.api.state.run; }, 0); }
} else if (place === 'crypt') {
  await e(() => { window.__ph3d.api.state.player.level = 5; void window.__ph3d.crypt.askEnter?.(); });
  await page.waitForTimeout(1000);
  await page.locator('.confirm-yes').first().dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(5000);
} else if (place === 'land') {
  await e(() => window.__ph3d.realm.askEnter());
  await page.waitForTimeout(9000);
  await e(() => window.__ph3d.realm.e2e?.arrivalSkip?.());
  await page.waitForTimeout(2500);
} else {
  await e(() => document.querySelector('[aria-label="Worlds: travel"]').click());
  await page.waitForTimeout(1200);
  await e((k) => (document.querySelector(`.tm-pin.pin-${k}`) ?? document.querySelector('.tm-pin.pin-park'))?.click(), place);
  await page.waitForTimeout(500);
  await page.getByText('Go there').first().click();
  await page.waitForTimeout(6000);
}
if (process.env.ZOOM) { await page.mouse.move(W / 2, H / 2); for (let i = 0; i < +process.env.ZOOM; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(150); } await page.waitForTimeout(1500); }
const info = await e(() => { const i = window.__ph3d.stage?.renderer?.info; return i ? { calls: i.render.calls, tris: i.render.triangles } : null; });
console.log(tag, place, hour, weather, JSON.stringify(info));
await page.screenshot({ path: `${OUT}/wereld-${tag}-${place}-${hour}${weather ? '-' + weather : ''}-${W}.png` });
const off = await e(async () => { const sc = window.__ph3d.stage.scene; const d = sc.getObjectByName('sky-backdrop'); if (!d) return 'nodome'; d.visible = false; await new Promise((r) => setTimeout(r, 600)); const i = window.__ph3d.stage.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; });
console.log('dome hidden', JSON.stringify(off));
await b.close();
