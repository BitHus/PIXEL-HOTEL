// DEV: leftovers of 22 Dec at 360 x 780: the loot card over the order marks, the Midwinter disc beside 'Go back to your tavern' in the park.
// Usage: PORT=5879 OUT=<dir> node e2e/tools/polish-22dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5879';
const OUT = process.env.OUT ?? 'test-results/polish';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.routeWebSocket(/.*/, () => {});
await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
await page.waitForTimeout(3000);
const name = page.locator('input[type="text"], input:not([type])').first();
if (await name.count()) await name.fill('Tess');
const go = page.locator('button:has-text("Open my tavern")').first();
if (await go.count()) await go.dispatchEvent('click');
await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 60000 });
await page.waitForTimeout(6000);
await page.evaluate(() => window.__ph3d.surprise.test('gold', 'fish_chest'));
await page.waitForSelector('.surprise-card:not([hidden])', { timeout: 30000 });
await page.waitForTimeout(400);
// Put every shown order mark over the card's first name, the worst case, and ask what is painted on top there.
console.log('marks', await page.evaluate(() => {
  const n = document.querySelector('.surprise-card .rk-name').getBoundingClientRect();
  const layer = document.querySelector('.world-marks');
  const card = document.querySelector('.surprise-card');
  const probe = document.createElement('div');
  probe.id = 'probe-mark';
  probe.style.cssText = `position:absolute;left:${n.left}px;top:${n.top - 10}px;width:36px;height:36px;border-radius:50%;background:red;pointer-events:auto`;
  layer.append(probe);
  const hit = document.elementFromPoint(n.left + 10, n.top + 5);
  return { marks: layer.children.length, zLayer: getComputedStyle(layer).zIndex, zCard: getComputedStyle(card).zIndex, cardOnTop: card.contains(hit) };
}));
await page.screenshot({ path: `${OUT}/card.png` });
await page.evaluate(() => document.getElementById('probe-mark').remove());
await page.keyboard.press('Escape');
await page.evaluate(() => document.querySelector('[aria-label="Worlds: travel"]').click());
await page.waitForTimeout(1200);
console.log(await page.evaluate(() => [...document.querySelectorAll('.tm-pin, .tm-card button, .tm-go')].map((e) => `${e.className}|${e.textContent}`).join(' ; ')));
await page.evaluate(() => (document.querySelector('.tm-pin.pin-lakeside') ?? document.querySelector('.tm-pin.pin-park'))?.click());
await page.waitForTimeout(800);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^(Go|Go there|Travel|Walk there)$/.test(b.textContent.trim()) && b.offsetParent)?.click());
await page.waitForTimeout(7000);
await page.screenshot({ path: `${OUT}/park-asis.png` });
const boxes = () => page.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, cls: e.className, text: e.innerText, shown: getComputedStyle(e).display }; };
  return JSON.stringify({ ui: document.getElementById('ui').className, guide: r('.g2'), short: r('.g2-short'), text: r('.g2-text'), pill: r('.mw-pill') });
});
console.log('room', await page.evaluate(() => window.__ph3d.view.room.kind));
console.log('as is', await boxes());
// The first guest served (the pill's own condition), forced on the class only.
await page.evaluate(() => {
  const ui = document.getElementById('ui');
  new MutationObserver(() => ui.classList.contains('g2-focus') && ui.classList.remove('g2-focus')).observe(ui, { attributes: true, attributeFilter: ['class'] });
  ui.classList.remove('g2-focus');
  document.querySelector('.mw-pill').hidden = false;
});
await page.waitForTimeout(500);
// The guide redraws its words, so they are pinned here: the open line and the folded pill, each with the park's line.
for (const pinned of [false, true]) {
  await page.evaluate((p) => {
    const g = document.querySelector('.g2');
    const put = () => {
      if (g.classList.contains('pinned') !== p) g.classList.toggle('pinned', p);
      for (const s of ['.g2-text', '.g2-short']) { const e = g.querySelector(s); if (e.textContent !== 'Go back to your tavern') e.textContent = 'Go back to your tavern'; }
    };
    window.__keep?.disconnect();
    window.__keep = new MutationObserver(put);
    window.__keep.observe(g, { attributes: true, childList: true, subtree: true, characterData: true });
    put();
  }, pinned);
  await page.waitForTimeout(500);
  console.log(pinned ? 'folded' : 'line', await boxes());
  await page.screenshot({ path: `${OUT}/park-${pinned ? 'folded' : 'line'}.png` });
}
await browser.close();
