// LF2 / LF6 / HI4 check (ui 4 Dec): new game at 360x780 and 412x915; shots of the forced guide card (dots), the folded guide pill +
// left-column compass, the Menu (10 tiles); prints the HUD boxes and every overlap > 2 px between them.
// Usage: node e2e/tools/lf2-hud.mjs <port> [outdir]   (dev server: npx vite --port <port> in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5471';
const out = process.argv[3] ?? 'test-results/lf2';
mkdirSync(out, { recursive: true });
const SEL = ['.hud3d-info', '.hud3d-top', '.g2:not([hidden])', '.rot3d-btn', '.hud3d-col:not(.run3d-corner)', '.letter-env.letter-env-shown', '.quest-card:not([hidden])', '.sb3-chip:not([hidden])'];

async function boxes(page) {
  return page.evaluate((sel) => {
    const r = [];
    for (const s of sel) for (const e of document.querySelectorAll(`#ui ${s}`)) {
      const b = e.getBoundingClientRect();
      if (b.width > 0 && getComputedStyle(e).visibility !== 'hidden') r.push({ s, x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) });
    }
    return r;
  }, SEL);
}
function overlaps(bs) {
  const o = [];
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox > 2 && oy > 2) o.push(`${a.s} x ${b.s} (${ox}x${oy})`);
  }
  return o;
}

const browser = await chromium.launch();
for (const [w, h] of [[360, 780], [412, 915]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.locator('button:has-text("Next: your room")').first().waitFor({ timeout: 90000 }).catch(() => {});
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(4000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${w}-1-start.png` });
  let bs = await boxes(page);
  console.log(w, 'start', JSON.stringify(bs), 'OVERLAP', overlaps(bs));
  // Skip the forced steps (Skip held) so the free phase folds the card to the pill.
  const skip = page.locator('#ui .g2-skip');
  if (await skip.count() && await skip.isVisible()) {
    await skip.dispatchEvent('pointerdown');
    await page.waitForTimeout(900);
    await skip.dispatchEvent('pointerup');
  } else {
    const gb = page.locator('#ui .g2-btn');
    if (await gb.count()) await gb.click();
    await page.waitForTimeout(300);
    const sk = page.locator('#ui .g2-skip');
    if (await sk.count() && await sk.isVisible()) {
      await sk.dispatchEvent('pointerdown');
      await page.waitForTimeout(900);
      await sk.dispatchEvent('pointerup');
    }
  }
  await page.waitForTimeout(800);
  await page.mouse.click(w / 2, h / 2); // folds an auto-opened card
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${w}-2-folded.png` });
  bs = await boxes(page);
  console.log(w, 'folded', JSON.stringify(bs), 'OVERLAP', overlaps(bs));
  console.log(w, 'pill', await page.locator('#ui .g2').evaluate((e) => `${e.className} | ${e.querySelector('.g2-short')?.textContent} | ${e.querySelector('.g2-dots')?.getAttribute('aria-label')}`));
  await page.locator('#ui .g2-btn').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${w}-3-guide-toggled.png` });
  bs = await boxes(page);
  console.log(w, 'toggled', JSON.stringify(bs), 'OVERLAP', overlaps(bs));
  console.log(w, 'pill2', await page.locator('#ui .g2').evaluate((e) => `${e.className} | ${e.querySelector('.g2-short')?.textContent}`));
  await page.locator('#ui .g2-btn').click();
  await page.waitForTimeout(300);
  await page.keyboard.press('m');
  await page.waitForTimeout(500);
  const tiles = await page.evaluate(() => [...document.querySelectorAll('#ui .gm3d-tile')].filter((t) => t.offsetParent !== null).map((t) => t.textContent.trim()));
  console.log(w, 'menu tiles', tiles.length, tiles.join(', '));
  await page.screenshot({ path: `${out}/${w}-4-menu.png` });
  await ctx.close();
}
await browser.close();
