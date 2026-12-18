// node wd.mjs <outdir> <tag> <w> <h>
import { chromium } from 'playwright';
const [out, tag, w, h] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror ' + String(e).slice(0, 300)));
page.on('console', (m) => m.type() === 'error' && log.push(m.text().slice(0, 200)));
const shot = (n) => page.screenshot({ path: `${out}/${tag}-${n}.png`, scale: 'css' });
await page.goto('http://localhost:5471/three.html?e2e&notitle&stage=0');
await page.waitForTimeout(6000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (let i = 0; i < 4; i++) {
  const l = page.locator('button:visible').filter({ hasText: /Open my tavern|Next: your room|Thanks|Skip the guide|No, I am new|I'm new|New here/i }).first();
  if (await l.count()) { await l.tap(); await page.waitForTimeout(2500); }
}
await page.waitForTimeout(4000);
await shot('0-game');
await page.evaluate(() => document.querySelector('#ui button[aria-label="Menu (M)"]')?.click());
await page.waitForTimeout(800);
console.log(await page.evaluate(() => [...document.querySelectorAll('#ui button')].filter((e) => /Wardrobe/.test(e.textContent + (e.getAttribute('aria-label') ?? ''))).map((e) => e.outerHTML.slice(0, 160))));
await page.evaluate(() => [...document.querySelectorAll('#ui button')].find((e) => /^Wardrobe/.test((e.getAttribute('aria-label') ?? e.textContent ?? '').trim()))?.click());
await page.waitForTimeout(2500);
await shot('1-open');
const m = await page.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const cards = [...document.querySelectorAll('.wd3d-outfit')].map((e) => Math.round(e.getBoundingClientRect().right));
  const btns = [...document.querySelectorAll('.wardrobe-panel button')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const b = e.getBoundingClientRect(); return Math.round(Math.min(b.width, b.height)); });
  return { panel: r('.wardrobe-panel .panel-frame'), body: r('.wardrobe-panel .panel-body'), fig: r('.wd3d-figure'), outfits: r('.wd3d-outfits'), cardRights: cards, minBtn: Math.min(...btns), vw: innerWidth };
});
console.log(JSON.stringify(m));
// wear a piece: tap the first non-worn cell
const cell = page.locator(".wd3d-cell").first();
if (await cell.count()) { await cell.tap(); await page.waitForTimeout(1800); await shot('2-wore'); }
await page.locator('.wardrobe-panel .panel-body').evaluate((e) => e.scrollTo(0, 400));
await page.waitForTimeout(1200);
await shot('3-scrolled');
// Phase 2: owned hats (a tall one) + a saved outfit, after a reload.
await page.evaluate(() => {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!/save/i.test(k) || /backup/i.test(k)) continue;
    try {
      const v = JSON.parse(localStorage.getItem(k));
      if (!v.state) continue;
      v.state.player.wardrobe = { ...(v.state.player.wardrobe ?? {}), pointed_hat: 1, jester_cap: 1, feather_cap: 2, short_cape: 1 };
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
});
await page.reload();
await page.waitForTimeout(9000);
const cont = page.locator('button:visible').filter({ hasText: /Continue/ }).first();
if (await cont.count()) { await cont.tap(); await page.waitForTimeout(6000); }
await page.evaluate(() => document.querySelector('#ui button[aria-label="Menu (M)"]')?.click());
await page.waitForTimeout(800);
await page.evaluate(() => [...document.querySelectorAll('#ui button')].find((e) => /^Wardrobe/.test((e.getAttribute('aria-label') ?? e.textContent ?? '').trim()))?.click());
await page.waitForTimeout(2500);
for (const id of ['pointed_hat', 'short_cape']) {
  const c = page.locator(`.wd3d-cell[data-id="${id}"]`).first();
  if (await c.count()) { await c.tap(); await page.waitForTimeout(1500); }
}
await shot('4-hat');
await page.locator('.wd3d-save').first().tap();
await page.waitForTimeout(800);
await page.locator('.wd3d-cell[data-id="pointed_hat"]').first().tap();
await page.waitForTimeout(1500);
await shot('5-saved');
console.log('errors', log.length, log.slice(0, 4));
await b.close();
