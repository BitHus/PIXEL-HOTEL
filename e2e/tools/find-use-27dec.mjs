// WHAT IS IT FOR (R21-LOOP-3): digs wild finds on the own land and logs every toast; no two texts at once. Local save only.
//   node e2e/tools/find-use-27dec.mjs <port> <outDir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const [w, h, touch] of [[360, 780, true], [1280, 800, false]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    await ctx.routeWebSocket(/.*/, (ws) => ws.close());
    await ctx.addInitScript(() => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
    const wait = (ms) => page.waitForTimeout(ms);
    await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=13`, { timeout: 120000 });
    await page.getByLabel('Display name').fill('Robin', { timeout: 90000 });
    await page.getByText('Open my tavern', { exact: true }).click();
    for (let i = 0; i < 5; i++) {
      await page.waitForFunction(() => !!window.__ph3d?.realm, null, { timeout: 90000 });
      await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
      await wait(5000);
      if (await page.evaluate(() => !!window.__ph3d?.realm.active)) break;
    }
    await page.evaluate(() => {
      window.__ph3d.realm.e2e.arrivalSkip?.();
      window.__log = [];
      let was = '';
      setInterval(() => {
        const t = document.querySelector('#ui .toast:not([hidden])');
        const chips = document.querySelectorAll('.popup-layer:not([hidden]) .gain-popup').length;
        const now = t && t.style.visibility !== 'hidden' ? t.innerText : '';
        if (now !== was) window.__log.push([Math.round(performance.now()), now, `chips ${chips}`, t?.querySelector('.toast-icon')?.tagName]);
        was = now;
      }, 50);
    });
    const finds = await page.evaluate(async () => {
      const f = window.__ph3d.realm.e2e.feet;
      return (await window.__ph3d.api.getRealmWild()).finds.map((x) => x.spot).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)).slice(0, 3);
    });
    for (const [i, s] of finds.entries()) {
      await page.evaluate((g) => Promise.race([window.__ph3d.realm.e2e.walkNear(g.x + 1, g.y, g.z + 1), new Promise((ok) => setTimeout(ok, 15000))]), s);
      await wait(1500);
      await page.evaluate((g) => window.__ph3d.realm.e2e.punch(g.x, g.y, g.z), s);
      await page.waitForFunction(() => /: (for|grows|to show|plant)/.test(document.querySelector('#ui .toast:not([hidden]):not(.fading)')?.innerText ?? ''), null, { timeout: 9000 }).then(() => wait(250)).catch(() => console.log('no line for', JSON.stringify(s)));
      await page.screenshot({ path: `${out}/find-${w}-${i}.png` });
      await wait(6000);
    }
    console.log(w, JSON.stringify(await page.evaluate(() => window.__log), null, 0));
    await ctx.close();
  }
} finally {
  await browser.close();
}
