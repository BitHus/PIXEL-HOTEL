// FIXLIST O19 (owner 3 Dec): phone side panels reach the top safe edge and cover the HUD row; money panels show a header purse.
// Shoots Catalog, Packs, Book, Skills, Workshop, Quests and the bag at 360x780 and 412x915 (and the Catalog at 1000x700) and prints the
// panel / close / purse / title boxes. Usage: node e2e/tools/panelfullshot.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5231';
const out = process.argv[3] ?? 'test-results/panelfull';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [w, h] of [
  [360, 780],
  [412, 915],
  [1000, 700],
]) {
  const phone = w < 680;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(4000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const S = (n) => page.screenshot({ path: `${out}/${w}-${n}.png` });
  const esc = async () => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  };
  const boxes = (label) =>
    page.evaluate((label) => {
      const p = [...document.querySelectorAll('#ui .panel')].find((x) => !x.hidden);
      const r = (e) => {
        if (!e) return '-';
        const b = e.getBoundingClientRect();
        return b.width ? `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}` : 'hidden';
      };
      const vis = (sel) => {
        const e = document.querySelector(`#ui ${sel}`);
        return e ? getComputedStyle(e).visibility : '-';
      };
      const purse = p?.querySelector('.panel-purse');
      return `${label}: panel ${r(p)} frame ${r(p?.querySelector('.panel-frame'))} title ${r(p?.querySelector('.panel-title'))} close ${r(p?.querySelector('.panel-close'))} purse ${purse && getComputedStyle(purse).display !== 'none' ? `${r(purse)} "${purse.textContent}"` : '-'} | hud-top ${vis('.hud3d-top')} chip ${vis('.hud3d-info')} hotbar ${r(document.querySelector('#ui .hotbar'))}`;
    }, label);
  const tile = async (label) => {
    await page.locator('#ui .gm3d-btn').first().dispatchEvent('click');
    await page.waitForTimeout(400);
    await page.locator(`#ui .gm3d-tile[title^="${label}"], #ui .gm3d-tile:has-text("${label}")`).first().dispatchEvent('click');
    await page.waitForTimeout(800);
  };
  await S('00-hud');
  await page.locator('#ui button[aria-label^="Catalog"]').first().dispatchEvent('click');
  await page.waitForTimeout(800);
  await S('01-catalog');
  console.log(w, await boxes('catalog'));
  if (!phone) {
    await esc();
    await ctx.close();
    continue;
  }
  const packs = page.locator('#ui .panel:not([hidden]) .tab-btn[aria-label^="Packs"]').first();
  if (await packs.count()) {
    await packs.dispatchEvent('click');
    await page.waitForTimeout(500);
    await S('02-packs');
  }
  await esc();
  for (const [n, label] of [
    ['03-book', 'Book'],
    ['04-skills', 'Skills'],
    ['05-workshop', 'Workshop'],
    ['06-quests', 'Quests'],
  ]) {
    await tile(label);
    await S(n);
    console.log(w, await boxes(label));
    await esc();
  }
  await page.keyboard.press('i');
  await page.waitForTimeout(800);
  await S('07-bag');
  console.log(w, 'bag hud-top', await page.evaluate(() => getComputedStyle(document.querySelector('#ui .hud3d-top')).visibility));
  await page.keyboard.press('i');
  await page.waitForTimeout(400);
  console.log(w, 'after close hud-top', await page.evaluate(() => getComputedStyle(document.querySelector('#ui .hud3d-top')).visibility));
  console.log(w, 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
