// BIG-ALL-8 THE MAPS look check (19 Dec): the World page on a fresh save (clouds) and with everything open (?stage=0), a picked place,
// then Castle Square and the Town page. node e2e/tools/maps-19dec.mjs <port> <outdir> <w> <h> <before|after>
// (dev server: npx vite --port <port> --strictPort in client/). 'before' only looks (a tap on a pin travelled at once then).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5319';
const out = process.argv[3] ?? 'docs/art-sheets/maps-19dec';
const W = Number(process.argv[4] ?? 412);
const H = Number(process.argv[5] ?? 915);
const tag = process.argv[6] ?? 'after';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });

async function run(stage) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e${stage ? '&stage=0' : ''}`);
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const S = async (n, wait = 900) => {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${out}/${tag}-${n}-${W}.png` });
    console.log('shot', n);
  };
  const tap = async (sel) => {
    const l = page.locator(sel).first();
    if (!(await l.count())) return console.log('missing', sel);
    await l.dispatchEvent('click');
    await page.waitForTimeout(600);
  };
  const worlds = 'button[title*="Worlds"], button[aria-label*="Worlds"], button:has-text("Worlds")';
  await tap(worlds);
  await S(stage ? 'world-open' : 'world-fresh');
  // Small targets and words that overlap on the World page.
  const audit = () => page.evaluate(() => {
    const vis = (e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
    const small = [...document.querySelectorAll('.travel-map button, .town-map button')].filter((b) => vis(b) && !b.closest('.tw-legend-sample')).filter((b) => { const r = b.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((b) => b.className + ':' + b.textContent.trim().slice(0, 12));
    const words = [...document.querySelectorAll('.tm-label')].filter(vis).map((e) => e.getBoundingClientRect());
    let overlaps = 0;
    for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i], b = words[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlaps++; }
    const hidden = [...document.querySelectorAll('.tm-label')].filter((e) => e.offsetParent !== null && getComputedStyle(e).visibility === 'hidden').map((e) => e.textContent);
    return { small, words: words.length, overlaps, hidden };
  });
  console.log(stage ? 'open' : 'fresh', JSON.stringify(await audit()));
  if (tag === 'after') {
    await tap('.travel-map .tm-pin.pin-dungeon');
    await S(stage ? 'world-pick-crypt' : 'world-pick-cloud');
    await tap('.travel-map .tm-tab.tab-town');
    await S(stage ? 'world-town-away' : 'world-town-away-fresh');
  }
  if (!stage) {
    await tap('.travel-map .tm-pin.pin-square');
    if (tag === 'after') await tap('.travel-map .tm-go');
    await page.waitForTimeout(5000);
    await tap(worlds);
    await S('town', 1500);
    console.log('town', JSON.stringify(await audit()));
    if (tag === 'after') {
      await tap('.town-map .tm-tab.tab-world');
      await S('world-from-town');
    }
  }
  console.log('errors', errors.join(' | ').slice(0, 400));
  await ctx.close();
}
await run(false);
await run(true);
await browser.close();
