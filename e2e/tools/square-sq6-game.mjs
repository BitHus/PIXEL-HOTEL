// DEV: SQ6 in the REAL game (not the preview page): a new player lands on the square, shots of the first view by the stage's day and night
// toggle, and a check that the stage's own sky and lights come back when the square closes. Port 5346.
// PNGs docs/art-sheets/square-sq6/game-<name>.png.   Run: node e2e/tools/square-sq6-game.mjs
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 5346;
const OUT = 'docs/art-sheets/square-sq6';
const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 60_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
});
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const look = () => {
  const s = window.__ph3d.stage;
  let hemi = null;
  s.scene.traverse((o) => { if (!hemi && o.isHemisphereLight) hemi = o; });
  return { night: s.night, bg: '#' + s.scene.background.getHexString(), hemi: '#' + hemi.color.getHexString(), hemiI: +hemi.intensity.toFixed(2), room: window.__ph3d.view.room.id };
};
try {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('page error', e.message));
  await page.goto(`http://localhost:${PORT}/three.html?e2e`);
  await page.getByLabel('Display name').fill('Tess', { timeout: 120_000 });
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
  await page.waitForTimeout(9000);
  console.log('arrive', JSON.stringify(await page.evaluate(look)));
  await page.screenshot({ path: `${OUT}/game-first-${(await page.evaluate(look)).night ? 'night' : 'day'}.png` });
  await page.evaluate(() => window.__ph3d.stage.setNight(!window.__ph3d.stage.night));
  await page.waitForTimeout(3000);
  console.log('toggled', JSON.stringify(await page.evaluate(look)));
  await page.screenshot({ path: `${OUT}/game-first-${(await page.evaluate(look)).night ? 'night' : 'day'}.png` });
  // Into your tavern by its door (the square closes): the stage's own sky and lights must be back.
  const r = await page.evaluate(async () => { try { await window.__ph3d.places.openKind('shop'); return 'ok'; } catch (e) { return String(e); } });
  console.log('openKind', r);
  await page.waitForTimeout(6000);
  console.log('left', JSON.stringify(await page.evaluate(look)));
  await ctx.close();
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 500);
}
