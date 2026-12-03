// Regression (owner bug 2 Dec): opening Quests (or any panel) must never shift the HUD, and the player chip (top-left) must be
// visible with a drawn head at phone sizes. Asserts the top bar, hotbar and corner stack y are identical before opening and
// after closing every panel, that the page never scrolls, and that the chip is inside the viewport with a non-empty head.
// Run on a build served at :4191 (cd client && npx vite preview --port 4191): node e2e/tools/quests-shift.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const OUT = 'r3d9-shots';
mkdirSync(OUT, { recursive: true });
const VPS = { p: [360, 780, true], p2: [390, 844, true], l: [780, 360, true], d: [1280, 800, false] };
const probe = (page) =>
  page.evaluate(() => {
    const r = (sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const se = document.scrollingElement;
    const ui = document.getElementById('ui');
    const head = document.querySelector('.hud3d-chip img, .hud3d-chip canvas, .hud3d-chip .hud3d-head');
    let headSrc = '';
    if (head) headSrc = head.tagName === 'IMG' ? head.src.slice(0, 30) : getComputedStyle(head).backgroundImage.slice(0, 30);
    return {
      scrollY: window.scrollY,
      seTop: se ? se.scrollTop : -1,
      bodyTop: document.body.scrollTop,
      uiTop: ui ? ui.scrollTop : -1,
      vvTop: window.visualViewport ? Math.round(window.visualViewport.offsetTop) : 0,
      top: r('#ui .hud3d-top'),
      chip: r('#ui .hud3d-chip'),
      hotbar: r('#ui .hotbar'),
      stack: r('#ui .hud3d-col'),
      chat: r('#ui .ch3d'),
      ft: ui ? ui.style.getPropertyValue('--ft-bottom') : '',
      headSrc,
      headOk: !!head && (head.tagName !== 'IMG' || (head.complete && head.naturalWidth > 0)),
    };
  });
const key = (p) => JSON.stringify([p.top, p.chip, p.hotbar, p.stack, p.chat, p.ft, p.scrollY, p.seTop, p.bodyTop, p.uiTop]);
let fails = 0;
const fail = (m) => {
  fails++;
  console.log('  FAIL', m);
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, [w, h, touch]] of Object.entries(VPS)) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await ctx.newPage();
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('http://localhost:4191/three.html?notitle&e2e');
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click();
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(3500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const base = await probe(page);
  console.log(name, 'base', JSON.stringify(base));
  await page.screenshot({ path: `${OUT}/${name}-0-base.png` });
  const c = base.chip;
  if (!c || c.w < 20 || c.x < 0 || c.y < 0 || c.x + c.w > w || c.y + c.h > h) fail(`${name} chip not in view ${JSON.stringify(c)}`);
  if (!base.headOk) fail(`${name} chip head not drawn (${base.headSrc})`);
  // The hotbar row (punch toggle + slots + Bag) is fully inside the screen; #ui never scrolls sideways.
  const row = await page.evaluate(() => [...document.querySelectorAll('#ui .hotbar > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [Math.round(r.left), Math.round(r.right)]));
  for (const [l, r] of row) if (l < 0 || r > w) fail(`${name} hotbar cell outside the screen ${l}..${r}`);
  const uiSw = await page.evaluate(() => document.getElementById('ui').scrollWidth);
  if (uiSw > w) fail(`${name} #ui scrollWidth ${uiSw} > ${w}`);
  // The guide card: unfold, fold; the lane (--ft-bottom) must come back to the folded card's bottom.
  const g2 = page.locator('#ui .g2-main');
  if ((await g2.count()) && (await g2.isVisible())) {
    const lane = () => page.evaluate(() => {
      const c = document.querySelector('#ui .g2');
      return { ft: document.getElementById('ui').style.getPropertyValue('--ft-bottom'), want: `${Math.round(c.offsetTop + c.offsetHeight + 6)}px` };
    });
    const l0 = await lane();
    if (touch) await g2.tap(); else await g2.click();
    await page.waitForTimeout(400);
    const l1 = await lane();
    if (touch) await g2.tap(); else await g2.click();
    await page.waitForTimeout(400);
    const l2 = await lane();
    await page.screenshot({ path: `${OUT}/${name}-guide-folded-again.png` });
    console.log(name, 'guide lane', JSON.stringify([l0, l1, l2]));
    for (const l of [l0, l1, l2]) if (l.ft !== l.want) fail(`${name} guide lane stale ${JSON.stringify(l)}`);
    const after = await probe(page);
    if (key(after) !== key(base)) fail(`${name} guide fold: HUD moved`);
  }
  const panels = ['Quests', 'Skills', 'Book', 'Packs', 'Workshop', 'Avatar', 'Quests'];
  for (const p of panels) {
    // Open through the Menu popup tile (the way a player does it).
    const menu = page.locator('#ui .gm3d-btn').first();
    if (!(await menu.count())) {
      fail(`${name} no menu button`);
      break;
    }
    await menu.click();
    await page.waitForTimeout(300);
    const tile = page.locator(`#ui .gm3d-tile[aria-label^="${p}"]`).first();
    if (!(await tile.count())) {
      console.log('  (no tile', p, ')');
      await page.keyboard.press('Escape');
      continue;
    }
    await tile.click();
    await page.waitForTimeout(500);
    // Scroll inside the open panel's body.
    await page.evaluate(() => {
      for (const b of document.querySelectorAll('#ui .panel-body')) b.scrollTop = 9999;
    });
    if (touch) await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);
    const open = await probe(page);
    await page.screenshot({ path: `${OUT}/${name}-${p}-open.png` });
    if (open.scrollY || open.seTop || open.bodyTop || open.uiTop) fail(`${name} ${p} open: page scrolled ${JSON.stringify(open)}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const after = await probe(page);
    await page.screenshot({ path: `${OUT}/${name}-${p}-closed.png` });
    if (key(after) !== key(base)) fail(`${name} ${p} closed: HUD moved\n    before ${key(base)}\n    after  ${key(after)}`);
  }
  await ctx.close();
}
await browser.close();
console.log('FAILS', fails);
process.exit(fails ? 1 : 0);
