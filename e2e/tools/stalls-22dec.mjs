// DEV: R21-LOOK-W5 / TR-3 stall look check (know a stall at a glance at 360 px). Starts Vite, opens client/three-town.html (software
// WebGL) at phone 360 x 780 and PC 1280 x 800, saves PNGs under docs/art-sheets/stalls-22dec/<tag>-<name>.png and prints calls / triangles.
// Run: node e2e/tools/stalls-22dec.mjs before|after [name,name]   (TOWN_CHROME = a chromium executable if Playwright's own is not found)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5791;
const OUT = 'docs/art-sheets/stalls-22dec';
mkdirSync(OUT, { recursive: true });
const P = [360, 780];
const D = [1280, 800];
const SHOTS = [
  // name, size, at (cells), yaw (deg), zoom
  ['north-360', P, [23, 9], 45, 1.05],
  ['east-360', P, [31, 12], 45, 1.05],
  ['west-360', P, [15, 11], 45, 1.05],
  ['south-360', P, [20, 26], 45, 1.05],
  ['canal-360', P, [11, 25], 45, 1.05],
  ['close-360', P, [28, 9], 45, 2.0],
  ['north-1280', D, [23, 9], 45, 1.25],
  ['south-1280', D, [22, 27], 45, 1.25],
  ['west-1280', D, [15, 11], 45, 1.25],
];
// One close look per stall (360 x 400, zoom 2): the contact sheet's cells.
const STALL_CELLS = { seed_barrow: [27, 7], plank_peg: [16, 5], hoop_stave: [31, 11], chip_chisel: [14, 10], loose_thread: [33, 15], square_anvil: [12, 14], odd_shelf: [19, 28], parcel_counter: [27, 28], hook_kettle: [8, 24], tinker_rack: [14, 24], bolt_bobbin: [31, 24] };
for (const [id, [c, r]] of Object.entries(STALL_CELLS)) SHOTS.push([`stall-${id}`, [360, 400], [c + 1.5, r + 0.6], 45, 2.0]);
const only = process.argv[3]?.split(',').flatMap((n) => (n === 'stalls' ? Object.keys(STALL_CELLS).map((id) => `stall-${id}`) : [n]));

const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 90_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
  vite.stderr.on('data', (d) => process.stderr.write(d));
});
const browser = await chromium.launch({ executablePath: process.env.TOWN_CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const [name, size, at, yaw, zoom] of SHOTS) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
    page.on('pageerror', (e) => console.error('page error', name, e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('console', name, m.text()); });
    await page.goto(`http://localhost:${PORT}/three-town.html?at=${at.join(',')}&yaw=${yaw}&zoom=${zoom}`);
    await page.waitForFunction(() => document.title === 'town-ready', null, { timeout: 180_000 });
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => window.__town.info());
    await page.screenshot({ path: `${OUT}/${tag}-${name}.png` });
    console.log(name, 'calls', info.calls, 'tris', info.triangles);
    await page.close();
  }
  // R21-TR-3: the town map's stall pins (the real game: a fresh save, the square, Worlds). Names 'map-360' and 'map-1280'.
  for (const [name, size] of [['map-360', P], ['map-1280', D]]) {
    if (only && !only.includes(name)) continue;
    const phone = size === P;
    const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error', name, e.message));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e`);
    await page.waitForTimeout(4000);
    const nm = page.locator('input[type="text"], input:not([type])').first();
    if (await nm.count()) await nm.fill('Tess');
    for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
      const l = page.locator(sel).first();
      if (await l.count()) await l.click().catch(() => {});
      await page.waitForTimeout(900);
    }
    await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90_000 });
    await page.waitForTimeout(3000);
    const tap = async (sel) => {
      const l = page.locator(sel).first();
      if (!(await l.count())) return console.log('missing', sel);
      await l.dispatchEvent('click');
      await page.waitForTimeout(600);
    };
    const worlds = 'button[title*="Worlds"], button[aria-label*="Worlds"], button:has-text("Worlds")';
    await tap(worlds);
    await tap('.travel-map .tm-pin.pin-square');
    await tap('.travel-map .tm-go');
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${OUT}/${tag}-square-${name.slice(4)}.png` });
    await tap(worlds);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${tag}-${name}.png` });
    console.log(name, 'pins', await page.locator('.town-map .tw-pin.kind-stall').count(), 'emblems', await page.locator('.town-map .tw-dot.tw-emblem').count());
    await ctx.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 800);
}
