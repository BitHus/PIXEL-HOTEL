// HUD FIT (ui 2 Dec): at 360x780 and 1280x800 prints the boxes of the top bar parts, the hotbar cells and the right/corner
// HUD buttons, and FAILS on: a visible hotbar cell under 44 px wide, a hotbar cell outside the screen, the player chip
// touching or overlapping the OPEN sign / gem pill, and any two visible HUD buttons overlapping.
// Run on a build served at :4191 (cd client && npx vite preview --port 4191): node e2e/tools/hudfit.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const OUT = 'r3d9-shots';
mkdirSync(OUT, { recursive: true });
const VPS = { p: [360, 780, true], p2: [390, 844, true], l: [780, 360, true], d: [1280, 800, false] };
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
  await page.screenshot({ path: `${OUT}/hudfit-${name}.png` });
  const info = await page.evaluate(() => {
    const box = (e) => {
      const b = e.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const vis = (e) => {
      const b = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
    };
    const top = document.querySelector('#ui .hud3d-top');
    const topKids = top ? [...top.querySelectorAll(':scope > *, :scope > * > *')].filter(vis).map((e) => ({ c: e.getAttribute('class') || '', ...box(e) })) : [];
    const cells = [...document.querySelectorAll('#ui .hotbar > *')].filter(vis).map((e) => ({ c: (e.getAttribute('class') || '').split(' ')[0], ...box(e) }));
    const btns = [...document.querySelectorAll('#ui button, #ui [role="button"]')]
      .filter(vis)
      .filter((e) => !e.closest('.hotbar') && !e.closest('.ui-panel') && !e.closest('.gm3d-pop'))
      .map((e) => ({ c: (e.getAttribute('class') || e.tagName).slice(0, 40), l: e.getAttribute('aria-label') || e.title || '', ...box(e) }));
    return { topKids, cells, btns };
  });
  console.log(name, 'TOP', JSON.stringify(info.topKids));
  console.log(name, 'HOTBAR', JSON.stringify(info.cells));
  console.log(name, 'BUTTONS', JSON.stringify(info.btns));
  for (const c of info.cells) {
    if (c.w < 44 && !c.c.includes('plate')) fail(`${name} hotbar cell ${c.c} only ${c.w} px wide`);
    if (c.x < 0 || c.x + c.w > w) fail(`${name} hotbar cell ${c.c} outside the screen`);
  }
  const ov = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
  // Chip + "Lv N" against the left end of the top bar (night time included), now and with worst-case texts.
  const gapLeft = () =>
    page.evaluate(() => {
      const right = Math.max(...[...document.querySelectorAll('#ui .hud3d-info > *')].map((e) => e.getBoundingClientRect().right));
      const left = Math.min(
        ...[...document.querySelectorAll('#ui .hud3d-top > *, #ui .hud3d-night')]
          .filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none')
          .map((e) => e.getBoundingClientRect().left),
      );
      return Math.round(left - right);
    });
  const g0 = await gapLeft();
  await page.evaluate(() => {
    const n = document.querySelector('#ui .hud3d-gems .hud3d-pill-n');
    if (n) n.textContent = '123,456';
    const lv = document.querySelector('#ui .hud3d-lv');
    if (lv) lv.textContent = 'Lv 30';
    const night = document.querySelector('#ui .hud3d-night');
    if (night) {
      night.hidden = false;
      night.textContent = '5:59';
    }
  });
  await page.waitForTimeout(100);
  const g1 = await gapLeft();
  await page.screenshot({ path: `${OUT}/hudfit-${name}-stress.png` });
  console.log(name, 'chip gap', g0, 'stressed', g1);
  if (g0 < 6 || g1 < 6) fail(`${name} chip/Lv touches the top bar (gap ${g0} / stressed ${g1})`);
  for (let i = 0; i < info.btns.length; i++)
    for (let j = i + 1; j < info.btns.length; j++) {
      const a = info.btns[i];
      const b = info.btns[j];
      const inside = (p, q) => p.x >= q.x && p.y >= q.y && p.x + p.w <= q.x + q.w && p.y + p.h <= q.y + q.h;
      if (inside(a, b) || inside(b, a)) continue;
      if (ov(a, b)) fail(`${name} buttons overlap ${a.c}/${a.l} and ${b.c}/${b.l}`);
    }
  await ctx.close();
}
await browser.close();
console.log('FAILS', fails);
process.exit(fails ? 1 : 0);
