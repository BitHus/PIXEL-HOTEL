// DEV look check, MIDWINTER BUDGET 19 DEC: ?season=midwinter, a NEW staged save (the land is not open): the Midwinter card (the land line
// above the tasks), then the castle square zoomed all the way out (renderer triangles / calls, a shot), at 412 x 915 and 360 x 780.
// Own dev server on port 5371.   Run: node e2e/tools/midwinter-budget-19dec.mjs [outdir]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = 5371;
const OUT = process.argv[2] ?? 'test-results/midwinter-budget-19dec';
mkdirSync(OUT, { recursive: true });
const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 60_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
});
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const measure = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
  const ph = window.__ph3d;
  const r = ph.stage.renderer;
  r.render(ph.stage.scene, ph.rig.camera);
  ok({ calls: r.info.render.calls, tris: r.info.render.triangles, zoom: Number(ph.rig.camera.zoom.toFixed(3)) });
})));
try {
  for (const [name, w, h] of [['p412', 412, 915], ['p360', 360, 780]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&season=midwinter&hour=19.5`);
    await page.waitForTimeout(4000);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.click().catch(() => {});
      await page.waitForTimeout(900);
    }
    await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 120_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('pb-hub-event', { detail: 'midwinter' })));
    await page.waitForTimeout(1200);
    const card = await page.evaluate(() => {
      const body = document.querySelector('.midwinter-panel');
      const kids = body ? [...body.querySelectorAll('.mw-top, .mw-reward, .mw-stall, .mw-land, .mw-tasks, .mw-intro')].filter((e) => e.style.display !== 'none').map((e) => e.className.split(' ').pop()) : [];
      return { land: document.querySelector('.mw-land')?.textContent ?? null, order: kids };
    });
    console.log(name, 'card', JSON.stringify(card));
    await page.locator('.mw-land').scrollIntoViewIfNeeded().catch(() => {});
    await page.screenshot({ path: `${OUT}/${name}-card.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__ph3d.places.square().enter());
    await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30_000 });
    await page.waitForTimeout(4000);
    for (let i = 0; i < 12; i++) await page.evaluate(() => window.__ph3d.rig.zoomBy(0.7));
    await page.waitForTimeout(1500);
    await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
    const m = await measure(page);
    await page.screenshot({ path: `${OUT}/${name}-square-far.png` });
    console.log(name, 'square far', JSON.stringify(m), 'errors', errors.length, errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 500);
}
