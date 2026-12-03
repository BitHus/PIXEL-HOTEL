// I4 PHOTO MODE (coder, 3 Dec): headless at 412 x 915 and 360 x 780. Menu > Photo hides the HUD, the presets change the live view,
// the shutter makes a 2x PNG that shows in the card, Snapshots lists it, Close restores the HUD. 0 console errors.
// Usage: node e2e/_photo.mjs <port> <outDir> [w h]   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? '.';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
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
const tag = `${W}x${H}`;
await page.screenshot({ path: `${out}/0-normal-${tag}.png` });
await click('button[aria-label="Menu (M)"]');
await page.screenshot({ path: `${out}/1-menu-${tag}.png` });
await click('.gm3d-tile[aria-label^="Photo"]');
check('photo overlay shows', await page.locator('.photo-ui').isVisible());
check('HUD hidden', (await page.locator('.hud3d-col').first().evaluate((e) => getComputedStyle(e).visibility)) === 'hidden');
const sizes = await page.evaluate(() => [...document.querySelectorAll('.photo-x, .photo-shutter, .photo-chip, .photo-side')].map((e) => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.width), Math.round(r.height)]; }));
check('touch targets >= 44', sizes.every(([, w, h]) => w >= 44 && h >= 44), JSON.stringify(sizes.filter(([, w, h]) => w < 44 || h < 44)));
await page.screenshot({ path: `${out}/2-overlay-${tag}.png` });
for (const [label, f] of [['Wide', 'wide'], ['Cosy close', 'close'], ['Top-down', 'top']]) {
  await click(`.photo-chip:has-text("${label}")`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/3-${f}-${tag}.png` });
}
await click('.photo-chip:has-text("This view")');
await click('.photo-shutter');
await page.waitForFunction(() => { const i = document.querySelector('.photo-img'); return i && i.naturalWidth > 0; }, null, { timeout: 40000 }).catch(() => {});
check('card shows', await page.locator('.photo-card').isVisible());
const img = await page.locator('.photo-img').evaluate((i) => ({ w: i.naturalWidth, h: i.naturalHeight }));
check('shot is 2x', img.w === W * 2 && img.h === H * 2, JSON.stringify(img));
await page.screenshot({ path: `${out}/4-card-${tag}.png` });
await click('.photo-card .photo-act:has-text("Close")');
await click('.photo-side:has-text("Snapshots")');
check('snapshot listed', (await page.locator('.photo-thumb').count()) === 1);
await page.screenshot({ path: `${out}/5-snaps-${tag}.png` });
await click('.photo-page .photo-act:has-text("Back")');
await click('.photo-x');
check('overlay gone', !(await page.locator('.photo-ui').isVisible()));
check('HUD back', (await page.locator('.hud3d-col').first().evaluate((e) => getComputedStyle(e).visibility)) !== 'hidden');
await page.screenshot({ path: `${out}/6-after-${tag}.png` });
check('0 console errors', errors.length === 0, errors.join(' | ').slice(0, 300));
await browser.close();
console.log(failed ? `${failed} FAILED` : 'ALL OK');
process.exit(failed ? 1 : 0);
