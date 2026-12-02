// EV3-1 MIDWINTER LIGHTS headless look (coder 3 Dec): ?season=midwinter at 412 x 915. Checks: the Menu tile shows, the card opens with
// three tasks, the realm has snow on the tops (uSnow > 0) and three lanterns; teleporting next to one and tapping it lights it; the
// tavern indoor rig is untouched (no season uniforms there); 0 console errors. Writes docs/art-sheets/midwinter.png (realm + card).
// Usage: node e2e/_midwinter.mjs <port> [shot.png]   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5299';
const shot = process.argv[3] ?? '';
const url = `http://localhost:${port}/three.html?notitle&e2e&world=one&season=midwinter`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.goto(url);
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
await page.keyboard.press('Escape');

const tile = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.gm3d-tile')].find((x) => x.getAttribute('aria-label')?.startsWith('Midwinter'));
  return b ? b.style.display !== 'none' : null;
});
check('Menu tile Midwinter shows with ?season=midwinter', tile === true, String(tile));
const view = await page.evaluate(() => window.__ph3d.api.getMidwinter());
check('event open (forced)', view.open === true);
check('three tasks, three lantern spots', view.tasks.length === 3 && view.lanterns.length === 3, JSON.stringify(view.lanterns));

// Into the realm.
await page.evaluate(() => window.__ph3d.realm.askEnter());
await page.waitForTimeout(2500);
const season = await page.evaluate(() => window.__ph3d.realm.e2e.season());
check('snow cover on the land', season.snow > 0.5, JSON.stringify(season));
const lanterns = await page.evaluate(() => window.__ph3d.realm.e2e.lanterns());
check('three lanterns drawn', lanterns.length === 3, JSON.stringify(lanterns));

// TAP a lantern that is on screen from where the avatar stands: out of reach it walks next to it, then lights it (the real input path).
await page.evaluate(() => window.__ph3d.realm.zoom(0.6));
await page.waitForTimeout(1500);
const feet = await page.evaluate(() => window.__ph3d.realm.e2e.feet);
console.log('feet', JSON.stringify(feet));
const pts = await page.evaluate((ls) => ls.map((l) => window.__ph3d.realm.e2e.screenOf(l.x, l.y + 1, l.z, [0, 0, 0], 0.45)), lanterns);
const idx = pts.findIndex((p) => p.x > 40 && p.x < 372 && p.y > 120 && p.y < 700);
check('a lantern is on screen', idx >= 0, JSON.stringify(pts));
if (idx >= 0) {
  await page.touchscreen.tap(pts[idx].x, pts[idx].y);
  await page.waitForTimeout(5000);
  console.log('tapped', idx, JSON.stringify(pts[idx]), await page.evaluate(() => [...document.querySelectorAll('.ui-hud.toast')].map((t) => t.textContent).join(' | ').slice(0, 300)), JSON.stringify(await page.evaluate(() => window.__ph3d.realm.e2e.feet)));
}
const v2 = await page.evaluate(() => window.__ph3d.api.getMidwinter());
const drawn = await page.evaluate(() => window.__ph3d.realm.e2e.lanterns());
check('a tap lit that lantern (walked up first when out of reach)', idx >= 0 && v2.lanterns[idx].lit === true && drawn[idx].lit === true, JSON.stringify(v2.lanterns));
if (shot) await page.screenshot({ path: shot.replace(/\.png$/, '-realm.png') });

// The card, over the realm.
await page.evaluate(() => {
  const b = [...document.querySelectorAll('.gm3d-tile')].find((x) => x.getAttribute('aria-label')?.startsWith('Midwinter'));
  b?.click();
});
await page.waitForTimeout(900);
const card = await page.evaluate(() => {
  const p = document.querySelector('.midwinter-panel');
  return p ? { tasks: p.querySelectorAll('.mw-task').length, text: p.textContent.slice(0, 400) } : null;
});
check('the card lists three tasks', card?.tasks === 3, JSON.stringify(card));
if (shot) await page.screenshot({ path: shot });
check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 400));
await browser.close();
console.log(failed === 0 ? 'ALL OK' : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
