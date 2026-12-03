// WG8 POND STOCKING (coder, 3 Dec): headless, ?world=one. Forged bucket + 3 caught fish in the bag, walk to the pond bank, open the Menu
// tile "Pond", Release a fish (the row moves to "Swimming here", the bag count drops), the pond shows fish shadows, Take back returns it.
// Usage: node e2e/tools/pondstock.mjs <port> <outdir> [WxH]   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? '.';
const [W, H] = (process.argv[4] ?? '412x915').split('x').map(Number);
const exe = process.env.PW_CHROME ?? '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one`);
await page.waitForTimeout(2500);
const click = async (sel) => {
  const l = page.locator(sel).first();
  if (await l.count()) await l.dispatchEvent('click');
  await page.waitForTimeout(700);
};
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
await click('button:has-text("Next: your room")');
await click('button:has-text("Open my tavern")');
await page.waitForTimeout(3000);
await click('button:has-text("Thanks")');
await page.evaluate(() => {
  const a = window.__ph3d.api;
  const p = a.state.player;
  a.state = { ...a.state, player: { ...p, gear: [...p.gear, 'bucket'], materials: { ...p.materials, mudfin: 2, reed_minnow: 1, lantern_carp: 1, old_king_barbel: 1 } } };
});
await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
await page.waitForTimeout(5000);
check('realm active', await page.evaluate(() => window.__ph3d.realm.active));
await page.waitForTimeout(5500); // the tile follows the bucket every 5 s
const tops = await page.evaluate(() => {
  const r = window.__ph3d.realm.e2e;
  const g = r.grid;
  const f = r.feet;
  const o = [];
  for (let z = g.z0; z < g.z0 + g.size; z++)
    for (let x = g.x0; x < g.x0 + g.size; x++)
      for (let y = g.h - 2; y > 0; y--)
        if (g.cells[(y * g.d + z) * g.w + x] === 255) {
          if (g.cells[((y + 1) * g.d + z) * g.w + x] !== 255) o.push({ x, y, z, d: Math.hypot(x + 0.5 - f.x, z + 0.5 - f.z) });
          break;
        }
  return o.sort((a, b) => a.d - b.d);
});
check('a pond is there', tops.length >= 6, String(tops.length));
const west = Math.min(...tops.map((t) => t.x)) - 2;
const mid = Math.round(tops.reduce((a, c) => a + c.z, 0) / tops.length);
console.log('walk', await page.evaluate((c) => Promise.race([window.__ph3d.realm.e2e.walkNear(c.x, c.y + 1, c.z), new Promise((ok) => setTimeout(() => ok('timeout'), 9000))]), { x: west, y: tops[0].y, z: mid }));
await page.waitForTimeout(3000);
await page.evaluate(() => window.__ph3d.realm.zoom(1.2));
await page.waitForTimeout(1200);
await page.mouse.click(W - 40, 40);
await page.waitForTimeout(700);
const tile = page.locator('button[aria-label^="Pond"]').first();
check('Pond tile shows with a bucket', (await tile.count()) > 0 && (await tile.isVisible()));
await page.screenshot({ path: `${out}/1-menu.png` });
await tile.dispatchEvent('click');
await page.waitForTimeout(800);
const rows = () => page.locator('.pond-panel .pp-row').count();
console.log('rows before', await rows(), await page.locator('.pond-panel').innerText());
await page.screenshot({ path: `${out}/2-panel.png` });
const rel = page.locator('.pond-panel button[aria-label="Release Mudfin"]');
check('Release Mudfin is offered', (await rel.count()) > 0 && !(await rel.first().isDisabled()));
await rel.first().dispatchEvent('click');
await page.waitForTimeout(900);
const bag = await page.evaluate(() => window.__ph3d.api.state.player.materials.mudfin);
check('the bag lost one mudfin', bag === 1, String(bag));
check('the card shows it swimming (Take back)', (await page.locator('.pond-panel button[aria-label="Take Mudfin back"]').count()) === 1);
check('a legendary / rare in a small pond is refused (disabled)', (await page.locator('.pond-panel button[aria-label="Release Old King Barbel"]').count()) === 0);
const carp = page.locator('.pond-panel button[aria-label="Release Lantern Carp"]');
console.log('carp button', (await carp.count()) > 0 ? await carp.first().isDisabled() : 'none');
await page.screenshot({ path: `${out}/3-stocked.png` });
await page.locator('.pond-panel .panel-close, .pond-panel .close').first().dispatchEvent('click').catch(() => {});
await page.keyboard.press('Escape');
await page.waitForTimeout(4500); // the shadows poll every 2.5 s
const shadows = await page.evaluate(() => window.__ph3d.realm.e2e.pondFish());
check('a fish shadow swims in the pond', shadows === 1, String(shadows));
await page.screenshot({ path: `${out}/4-pond.png` });
check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
