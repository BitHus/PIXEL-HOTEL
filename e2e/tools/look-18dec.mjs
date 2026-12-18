// Look pass 18 Dec: South Beach (noon clock, turned views, the stall up close), the park pond (dragonflies), the fishing card.
// node e2e/tools/look-18dec.mjs <port> <tag> [places]   (dev server: npx vite client --port <port> --strictPort)
// places: comma list of beach,beachturn,beachturn2,beachstall,park,fish (default all). Writes docs/art-sheets/look-18dec/<tag>-<place>.png (412x915)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5487';
const tag = process.argv[3] ?? 'before';
const only = (process.argv[4] ?? 'beach,beachturn,beachturn2,beachstall,park,fish').split(',');
const out = 'docs/art-sheets/look-18dec';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors = [];

async function start() {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    let a = 11;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&hour=12`, { timeout: 240000, waitUntil: 'domcontentloaded' });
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
  return { ctx, page };
}

async function square(page) {
  await page.evaluate(() => window.__ph3d.places.square().enter());
  await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
  await page.waitForTimeout(3000);
}

for (const place of only) {
  const { ctx, page } = await start();
  try {
    const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
    if (place.startsWith('beach')) {
      await square(page);
      await page.evaluate(() => window.__ph3d.places.square().openTownMap());
      await page.waitForTimeout(1200);
      await page.locator('.tw-beach').first().click();
      await page.waitForFunction(() => !!document.querySelector('.shore-bar'), null, { timeout: 60000 });
      await page.waitForTimeout(3500);
      if (place === 'beachturn') { await hold('KeyA', 1000); await page.evaluate(() => window.__ph3d.rig.turn(1)); }
      if (place === 'beachturn2') { await hold('KeyD', 1000); await page.evaluate(() => window.__ph3d.rig.turn(-1)); }
      if (place === 'beachside') { await hold('KeyD', 1300); await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.zoomBy(2.4); }); }
      if (place === 'beachback') { await hold('KeyD', 1300); await page.evaluate(() => { window.__ph3d.rig.turn(1); window.__ph3d.rig.turn(1); window.__ph3d.rig.zoomBy(2.0); }); }
      if (place === 'beachstall') { await hold('KeyD', 900); await page.evaluate(() => window.__ph3d.rig.zoomBy(1.8)); }
      await page.waitForTimeout(2500);
    }
    if (place === 'park') {
      await page.evaluate(() => window.__ph3d.places.enterPark());
      await page.waitForTimeout(5000);
      await page.evaluate(() => window.__ph3d.rig.zoomBy(2.2));
      await page.waitForTimeout(2500);
    }
    if (place === 'fly') {
      await page.evaluate(() => window.__ph3d.places.enterPark());
      await page.waitForTimeout(5000);
      for (let k = 0; k < 2; k++) {
        await page.evaluate(() => {
          const g = window.__ph3d.stage.scene.getObjectByName('dragonfly');
          const p = g.children[0].getWorldPosition(g.position.clone());
          window.__ph3d.rig.frame([p], { x: 150, y: 400, w: 112, h: 115 }, 9);
        });
        await page.waitForTimeout(300);
      }
      await page.evaluate(() => window.__ph3d.rig.zoomBy(2.5));
      await page.waitForTimeout(1500);
      await page.evaluate(() => {
        const g = window.__ph3d.stage.scene.getObjectByName('dragonfly');
        const p = g.children[0].getWorldPosition(g.position.clone());
        window.__ph3d.rig.frame([p], { x: 150, y: 400, w: 112, h: 115 }, 99);
      });
      await page.waitForTimeout(200);
    }
    if (place === 'fish') {
      await page.evaluate(() => window.__ph3d.places.enterPark());
      await page.waitForTimeout(5000);
      // The card's look only: show the reel card in its bite phase over the hotbar (no fishing rule runs).
      await page.evaluate(() => {
        const bar = document.querySelector('.fish-bar');
        if (bar) { bar.hidden = false; bar.dataset.phase = 'bite'; }
        const plate = document.querySelector('.hotbar-name');
        if (plate) { plate.hidden = false; plate.style.display = 'block'; plate.textContent = 'Mithril rod'; }
      });
      await page.waitForTimeout(800);
    }
    await page.screenshot({ path: `${out}/${tag}-${place}.png` });
    console.log('shot', tag, place);
  } catch (e) {
    console.log('fail', place, String(e).slice(0, 200));
  }
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 6));
await browser.close();
