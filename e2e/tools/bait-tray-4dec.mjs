// BAIT TRAY 4 DEC (owner: "a random slideshow with no bait and roast turnip"): shots of the tackle tray at the lakeside (away from the
// water, by the water with no bait, the sheet, a turnip on the hook), with a panel open, and in the crypt (must be gone).
// node e2e/tools/bait-tray-4dec.mjs <port> <outdir> <w> <h>   (production build: npx vite preview --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '4731';
const out = process.argv[3] ?? 'docs/art-sheets/fishing-bait-4dec';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const tag = `${W}`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&square=0`);
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const S = async (n, wait = 700) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${out}/${tag}-${n}.png` });
  console.log('shot', n);
};
const tray = () => page.evaluate(() => {
  const t = document.querySelector('#ui .bait-tray');
  if (!t) return 'none';
  const r = t.getBoundingClientRect();
  const hb = document.querySelector('#ui .hotbar')?.getBoundingClientRect();
  return { shown: getComputedStyle(t).display !== 'none' && r.width > 0, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), hotbarTop: hb ? Math.round(hb.top) : null, text: t.textContent };
});

// To the lakeside, no bait in the bag, standing away from the water.
await page.evaluate(() => window.__ph3d.places.openKind('lakeside'));
await page.waitForTimeout(4000);
console.log('arrive', JSON.stringify(await tray()));
await S('01-lake-arrive', 500);
// Walk to the bank: find a water point, ask the API for the cast plan, follow its path (no cast).
const walked = await page.evaluate(async () => {
  const { lake, api, me } = window.__ph3d;
  for (let y = 40; y < 1400; y += 32)
    for (let x = 40; x < 1600; x += 32)
      if (lake.waterAt({ x, y })) {
        const plan = await api.castAt({ x, y });
        if (plan) {
          me.follow(plan.path, null, false);
          return { x, y, spot: plan.spot };
        }
      }
  return null;
});
console.log('walk', JSON.stringify(walked));
await page.waitForTimeout(6000);
console.log('bank no bait', JSON.stringify(await tray()));
await S('02-bank-nobait', 300);
// Some bait dishes in the bag (the guide grant path), then the tray re-reads the bag (leave + enter is not needed: endFishing/enter refresh).
await page.evaluate(async () => {
  const { api } = window.__ph3d;
  await api.grantGuide(0, { roasted_turnip: 3, grilled_perch: 2, pickled_beets: 1 });
});
await page.evaluate(() => window.__ph3d.lake.enter({ kind: 'lakeside' }).catch(() => {}));
await page.waitForTimeout(1200);
console.log('bank with bait', JSON.stringify(await tray()));
await S('03-bank-hook-empty', 300);
await page.locator('#ui .bait-tray .bait-slot').dispatchEvent('click');
await S('04-sheet', 500);
await page.locator('#ui .bait-sheet .bait-opt').nth(2).dispatchEvent('click');
console.log('picked', JSON.stringify(await tray()));
await S('05-picked', 500);
// A cast with the bait: the bead on the hook, the tray gone while the line is out.
await page.evaluate(async () => {
  const { lake } = window.__ph3d;
  void lake;
});
// A panel open: the Worlds / travel panel must cover, the tray hides.
const worlds = page.locator('#ui button[title^="Worlds"]').first();
if (await worlds.count()) {
  await worlds.dispatchEvent('click');
  await page.waitForTimeout(800);
  console.log('panel open', JSON.stringify(await tray()));
  await S('06-panel-open', 200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
}
// The crypt: the tray must be gone.
await page.evaluate(() => void window.__ph3d.crypt.askEnter());
await page.waitForTimeout(900);
const yes = page.locator('.confirm-yes').first();
if (await yes.count()) await yes.dispatchEvent('click');
await page.waitForTimeout(4000);
console.log('crypt', JSON.stringify(await tray()));
await S('07-crypt', 300);
console.log('errors', errors.slice(0, 5));
await browser.close();
