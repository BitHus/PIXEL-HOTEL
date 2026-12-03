import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true });
const page = await ctx.newPage();
await page.routeWebSocket(/.*/, () => {});
await page.goto('http://localhost:5291/three.html?notitle&e2e'); await page.waitForTimeout(2500);
const nm = page.locator('input[type="text"], input:not([type])').first(); if (await nm.count()) await nm.fill('Tess');
for (const s of ['button:has-text("Next: your room")','button:has-text("Open my tavern")']) { const l = page.locator(s).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(1500); }
await page.waitForTimeout(2500);
await page.locator('#ui button[aria-label^="Catalog"]').first().dispatchEvent('click'); await page.waitForTimeout(800);
console.log(await page.evaluate(() => {
  const p = document.querySelector('.catalog-panel'); const bn = p.querySelector('.catalog-banner'); const sb = p.querySelector('.sort-bar'); const t = p.querySelector('.panel-tabs');
  const cs = (e) => { const c = getComputedStyle(e); return `${c.display} wrap=${c.flexWrap} pos=${c.position} w=${e.getBoundingClientRect().width}`; };
  return [p.className, 'banner', bn.hidden, cs(bn), bn.querySelector('img').src.slice(0,80), 'sort', sb.hidden, cs(sb), 'tabs', cs(t), t.parentElement.className].join(' | ');
}));
await page.screenshot({ path: "test-results/shop/probe.png" });
console.log(await page.evaluate(() => [...document.querySelector(".catalog-panel .panel-body").children].map((c) => `${c.className} ${Math.round(c.getBoundingClientRect().top)} h${Math.round(c.getBoundingClientRect().height)} ${getComputedStyle(c).display}`).join(" ;; ")));
await b.close();
