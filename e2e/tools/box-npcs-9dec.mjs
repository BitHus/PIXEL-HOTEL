// DEV: BOX NPCS 9 DEC (owner: "NPCs turning into squares does not work well"). A new player (stage=0, midday) goes onto the castle square
// in the REAL game and shoots the views that showed box people: zoomed all the way out, and play zoom with a two-finger-style pan up the
// screen (rig.pan), at 412 x 915 and 360 x 780; draw calls / triangles of each view; 10 s of life with no page error.
// Run: node e2e/tools/box-npcs-9dec.mjs <tag> [root]   (root = a tree to serve, default this one; port 5382)
// PNGs docs/art-sheets/box-npcs-9dec/<tag>-<screen>-<view>.png (written into THIS tree).
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const PORT = 5382;
const OUT = resolve('docs/art-sheets/box-npcs-9dec');
const tag = process.argv[2] ?? 'after';
const root = process.argv[3] ?? process.cwd();
const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 90_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
});
console.log('vite pid', vite.pid);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const measure = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => {
  const ph = window.__ph3d;
  const r = ph.stage.renderer;
  r.render(ph.stage.scene, ph.rig.camera);
  let boxes = 0;
  ph.stage.scene.traverse((o) => { if (o.name === 'farFigure' && o.visible) { let v = true; for (let x = o; x; x = x.parent) if (!x.visible) v = false; if (v) boxes++; } });
  ok({ calls: r.info.render.calls, tris: r.info.render.triangles, zoom: +ph.rig.camera.zoom.toFixed(2), boxFigures: boxes });
})));
try {
  for (const [w, h] of [[412, 915], [360, 780]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0&hour=12.5`);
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
    await page.evaluate(() => window.__ph3d.places.square().enter());
    await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30_000 });
    await page.waitForTimeout(4500);
    await page.addStyleTag({ content: '#ui > *:not(canvas){visibility:hidden !important}' });
    const screen = `${w}x${h}`;
    // 1) play zoom, panned up the screen (what a two-finger drag shows): the far side of the square.
    await page.evaluate(() => window.__ph3d.rig.pan(0, 380));
    await page.waitForTimeout(400);
    const pan = await measure(page);
    await page.screenshot({ path: `${OUT}/${tag}-${screen}-pan.png` });
    // 2) zoomed all the way out (the square's zoom floor).
    await page.evaluate(() => window.__ph3d.rig.resetYaw());
    await page.evaluate(() => window.__ph3d.rig.zoomBy(0.05));
    await page.waitForTimeout(800);
    const out = await measure(page);
    await page.screenshot({ path: `${OUT}/${tag}-${screen}-zoomout.png` });
    await page.waitForTimeout(10_000);
    const out2 = await measure(page);
    console.log(tag, screen, 'pan', JSON.stringify(pan), 'zoomed out', JSON.stringify(out), 'after 10 s', JSON.stringify(out2), 'errors', errors.length, errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 800);
}
