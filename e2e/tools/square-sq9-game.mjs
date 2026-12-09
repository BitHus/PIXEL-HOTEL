// DEV: SQ9 PLAZA LIFE BY THE HOUR in the REAL game (not the preview page): a new player (stage=0) goes onto the castle square by the arch at
// 412 x 915 for each hour (?hour=H), draw calls / triangles of the first view, a shot, then 20 s of life (walk in / out, crier, busker)
// with no page error. Own dev server on port 5367.   Run: node e2e/tools/square-sq9-game.mjs [tag] [morning,midday,...]
// PNGs docs/art-sheets/square-sq9/<tag>-<hour>.png (tag default game).
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 5367;
const OUT = 'docs/art-sheets/square-sq9';
const only = process.argv[3]?.split(',');
const HOURS = [['morning', 7.5], ['midday', 12.5], ['evening', 19.6], ['night', 23]].filter(([n]) => !only || only.includes(n));
const tag = process.argv[2] ?? 'game';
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
  ok({ calls: r.info.render.calls, tris: r.info.render.triangles });
})));
try {
  for (const [name, hour] of HOURS) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0&hour=${hour}`);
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
    const m = await measure(page);
    await page.screenshot({ path: `${OUT}/${tag}-${name}.png` });
    await page.waitForTimeout(20_000);
    console.log(name, 'hour', hour, 'calls', m.calls, 'tris', m.tris, 'errors', errors.length, errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 500);
}
